import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  AudioModule,
  RecordingPresets,
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import type { RecordingOptions } from 'expo-audio';

// Speech does not need stereo or a high bit rate. Mono at 64 kbps keeps a
// one-hour lecture to roughly 30 MB. 'document' stores the file somewhere the
// system will not clear when storage runs low (the default, 'cache', can be wiped).
const RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  directory: 'document',
};

// If the file stops growing for this long while we think we are recording, warn the user.
const STALL_SECONDS = 20;

type Phase = 'idle' | 'recording' | 'paused' | 'interrupted' | 'stopped';

// A lecture is one or more parts. A phone call can cut a part short, so we keep each
// part as its own file and let the user continue with a new part afterwards.
type Segment = { uri: string; durationMs: number };

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export default function App() {
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 250);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);

  const [phase, setPhase] = useState<Phase>('idle');
  const [segments, setSegments] = useState<Segment[]>([]);
  const [playingUri, setPlayingUri] = useState<string | null>(null);

  const segmentStartedAt = useRef(0);
  const handlingInterruption = useRef(false);
  const lastFileSize = useRef(0);
  const lastGrowthAt = useRef(0);

  useEffect(() => {
    (async () => {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert(
          'Microphone permission needed',
          'Allow microphone access in your phone settings to record lectures.',
        );
        return;
      }
      // Needed so recording continues when the screen locks or the app is in the background.
      // This also requires "enableBackgroundRecording": true in the expo-audio plugin (app.json).
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
        allowsBackgroundRecording: true,
      });
      // Android 13+: lets the "Recording audio" notification show in the notification drawer.
      // Recording still works if this is refused.
      if (Platform.OS === 'android') {
        try {
          await requestNotificationPermissionsAsync();
        } catch {
          // ignore: the notification will only show in the Task Manager
        }
      }
    })();
  }, []);

  // Remember when the file last grew, so we can warn if audio stops being written.
  useEffect(() => {
    if (recorderState.fileSize !== lastFileSize.current) {
      lastFileSize.current = recorderState.fileSize;
      lastGrowthAt.current = Date.now();
    }
  }, [recorderState.fileSize]);

  // Stop the current part and keep it as a segment. Used by Stop and by interruption handling.
  const saveCurrentSegment = async () => {
    const durationMs = recorderState.durationMillis;
    try {
      await recorder.stop();
    } catch {
      // the recorder may already be stopped by the system
    }
    const uri = recorder.uri;
    if (uri) {
      setSegments((previous) => [...previous, { uri, durationMs }]);
    }
  };

  // Detect the recorder stopping by itself while we think we are recording (for example a phone call).
  useEffect(() => {
    if (phase !== 'recording') return;
    if (recorderState.isRecording) return;
    if (Date.now() - segmentStartedAt.current < 3000) return; // ignore start-up lag
    if (handlingInterruption.current) return;
    handlingInterruption.current = true;

    (async () => {
      await saveCurrentSegment();
      setPhase('interrupted');
      Alert.alert(
        'Recording stopped',
        'The recording stopped by itself, for example because of a phone call. What was recorded so far is saved. Tap Continue when you are ready.',
      );
    })();
  }, [phase, recorderState.isRecording, recorderState.durationMillis]);

  const beginSegment = async () => {
    await recorder.prepareToRecordAsync();
    recorder.record();
    segmentStartedAt.current = Date.now();
    lastFileSize.current = 0;
    lastGrowthAt.current = Date.now();
    handlingInterruption.current = false;
    setPhase('recording');
  };

  const startRecording = async () => {
    try {
      player.pause();
      setSegments([]);
      setPlayingUri(null);
      await beginSegment();
    } catch (error) {
      Alert.alert('Could not start recording', String(error));
    }
  };

  const continueRecording = async () => {
    try {
      await beginSegment();
    } catch (error) {
      Alert.alert(
        'Could not continue recording',
        `If a call is still active, finish it and try again.\n\n${String(error)}`,
      );
    }
  };

  const pauseRecording = () => {
    recorder.pause();
    setPhase('paused');
  };

  const resumeRecording = () => {
    recorder.record();
    setPhase('recording');
  };

  const stopRecording = async () => {
    try {
      await saveCurrentSegment();
      setPhase('stopped');
    } catch (error) {
      Alert.alert('Could not stop recording', String(error));
    }
  };

  const playSegment = async (uri: string) => {
    if (playingUri === uri) {
      if (playerStatus.playing) {
        player.pause();
        return;
      }
      const atEnd =
        playerStatus.duration > 0 && playerStatus.currentTime >= playerStatus.duration - 0.1;
      if (playerStatus.didJustFinish || atEnd) {
        await player.seekTo(0);
      }
    } else {
      player.replace(uri);
      setPlayingUri(uri);
    }
    player.play();
  };

  const isRecordingActive = phase === 'recording' || phase === 'paused';
  const savedMs = segments.reduce((sum, s) => sum + s.durationMs, 0);
  const totalMs = savedMs + (isRecordingActive ? recorderState.durationMillis : 0);
  const sizeMb = (recorderState.fileSize / (1024 * 1024)).toFixed(1);
  const secondsWithoutData =
    phase === 'recording' ? Math.floor((Date.now() - lastGrowthAt.current) / 1000) : 0;
  const stalled = secondsWithoutData >= STALL_SECONDS;

  const statusLabel: Record<Phase, string> = {
    idle: 'Ready',
    recording: 'Recording',
    paused: 'Paused',
    interrupted: 'Interrupted',
    stopped: 'Saved',
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={[styles.status, phase === 'interrupted' && styles.statusWarning]}>
        {statusLabel[phase]}
      </Text>

      <Text style={styles.timer}>{formatDuration(totalMs)}</Text>

      {isRecordingActive && <Text style={styles.meta}>{sizeMb} MB in this part</Text>}

      {phase === 'interrupted' && (
        <Text style={styles.warning}>
          Recording stopped by itself. Parts saved so far: {segments.length}.
        </Text>
      )}

      {stalled && (
        <Text style={styles.warning}>
          No audio has been written for {secondsWithoutData} seconds. The recording may have stopped.
        </Text>
      )}

      <View style={styles.row}>
        {(phase === 'idle' || phase === 'stopped') && (
          <Button label="Record" onPress={startRecording} />
        )}
        {phase === 'recording' && <Button label="Pause" onPress={pauseRecording} />}
        {phase === 'paused' && <Button label="Resume" onPress={resumeRecording} />}
        {isRecordingActive && <Button label="Stop" onPress={stopRecording} danger />}
        {phase === 'interrupted' && <Button label="Continue (new part)" onPress={continueRecording} />}
        {phase === 'interrupted' && (
          <Button label="Finish" onPress={() => setPhase('stopped')} danger />
        )}
      </View>

      {(phase === 'stopped' || phase === 'interrupted') && segments.length > 0 && (
        <View style={styles.playback}>
          {segments.map((segment, index) => {
            const isThisPlaying = playingUri === segment.uri && playerStatus.playing;
            return (
              <View key={segment.uri} style={styles.segment}>
                <Button
                  label={`${isThisPlaying ? 'Pause' : 'Play'} part ${index + 1} (${formatDuration(segment.durationMs)})`}
                  onPress={() => playSegment(segment.uri)}
                />
                <Text style={styles.uri} selectable>
                  {segment.uri}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <StatusBar style="auto" />
    </ScrollView>
  );
}

function Button({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        danger && styles.buttonDanger,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  status: { fontSize: 18, color: '#555', marginBottom: 8 },
  statusWarning: { color: '#b3261e', fontWeight: '600' },
  timer: { fontSize: 56, fontVariant: ['tabular-nums'], fontWeight: '600', marginBottom: 8 },
  meta: { fontSize: 14, color: '#777', marginTop: 4 },
  warning: {
    fontSize: 14,
    color: '#b3261e',
    marginTop: 12,
    textAlign: 'center',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 24 },
  playback: { marginTop: 32, alignItems: 'center', gap: 16, width: '100%' },
  segment: { alignItems: 'center', gap: 6 },
  uri: { fontSize: 11, color: '#999', textAlign: 'center' },
  button: {
    backgroundColor: '#1f6f4a',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  buttonDanger: { backgroundColor: '#b3261e' },
  buttonPressed: { opacity: 0.7 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});