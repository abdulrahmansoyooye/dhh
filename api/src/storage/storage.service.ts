import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string | null;
  readonly uploadExpiresSeconds: number;
  readonly downloadExpiresSeconds: number;
  readonly publicBaseUrl: string | null;

  constructor(config: ConfigService) {
    const endpoint = config.get<string>('S3_ENDPOINT');
    const region = config.get<string>('S3_REGION') ?? 'auto';
    const bucket = config.get<string>('S3_BUCKET');
    const accessKeyId = config.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('S3_SECRET_ACCESS_KEY');

    this.bucket = bucket ?? null;
    this.client = endpoint && bucket && accessKeyId && secretAccessKey
      ? new S3Client({
          endpoint,
          region,
          forcePathStyle: config.get<boolean>('S3_FORCE_PATH_STYLE') ?? false,
          credentials: { accessKeyId, secretAccessKey },
        })
      : null;
    this.uploadExpiresSeconds = config.get<number>('UPLOAD_URL_EXPIRES_SECONDS') ?? 10800;
    this.downloadExpiresSeconds = config.get<number>('DOWNLOAD_URL_EXPIRES_SECONDS') ?? 21600;
    this.publicBaseUrl = config.get<string>('STORAGE_PUBLIC_BASE_URL')?.replace(/\/+$/, '') ?? null;
  }

  isConfigured(): boolean {
    return this.client !== null && this.bucket !== null;
  }

  async createUploadUrl(key: string, contentType: string, sizeBytes: number): Promise<string> {
    const { client, bucket } = this.requireStorage();
    return getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
      }),
      {
        expiresIn: this.uploadExpiresSeconds,
        signableHeaders: new Set(['content-type', 'content-length']),
      },
    );
  }

  async getObjectSize(key: string): Promise<number | null> {
    const { client, bucket } = this.requireStorage();
    try {
      const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return result.ContentLength ?? null;
    } catch (error) {
      const details = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (
        details.name === 'NotFound' ||
        details.name === 'NoSuchKey' ||
        details.$metadata?.httpStatusCode === 404
      ) {
        return null;
      }
      throw new ServiceUnavailableException('Storage is unavailable');
    }
  }

  async createDownloadUrl(key: string): Promise<string> {
    const { client, bucket } = this.requireStorage();
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: this.downloadExpiresSeconds },
    );
  }

  publicUrl(key: string): string {
    if (!this.publicBaseUrl) throw new ServiceUnavailableException('Storage is unavailable');
    return `${this.publicBaseUrl}/${key}`;
  }

  async deleteObject(key: string): Promise<void> {
    if (!this.client || !this.bucket) return;
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch {
      this.logger.warn('Failed to delete an audio object from storage');
    }
  }

  private requireStorage(): { client: S3Client; bucket: string } {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException('Storage is not configured');
    }
    return { client: this.client, bucket: this.bucket };
  }
}