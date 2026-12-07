import { Lecture } from "./lecture.entity.js";
import { LectureAudioPart } from "./lecturepart.entity.js";
import { Section } from "./section.entity.js";
import { Teacher } from "./teacher.entity.js";


export {Lecture,LectureAudioPart,Section,Teacher};
export {LectureStatus} from "./lecture.entity.js"
export {UploadStatus} from "./lecturepart.entity.js"
export const entities = [Teacher,Section,Lecture,LectureAudioPart]