import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  IsUrl,
  validateSync,
} from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const POSTGRES_URL = /^postgres(ql)?:\/\/.+/;
const POSTGRES_URL_MESSAGE = 'must be a connection string starting with postgresql://';

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  // The connection string the running app uses. On Neon this is the pooled one
  // (the host contains "-pooler").
  @IsString()
  @Matches(POSTGRES_URL, { message: `DATABASE_URL ${POSTGRES_URL_MESSAGE}` })
  DATABASE_URL: string;

  // Optional. Used only by migrations. On Neon this is the direct (non-pooled) string.
  // If it is missing, migrations use DATABASE_URL.
  @IsOptional()
  @IsString()
  @Matches(POSTGRES_URL, { message: `DATABASE_URL_UNPOOLED ${POSTGRES_URL_MESSAGE}` })
  DATABASE_URL_UNPOOLED?: string;

  // Secret used to sign login tokens. Anyone who knows it can forge a login, so keep it private
  // and make it long and random (at least 32 characters).
  @IsString()
  @MinLength(32, { message: 'JWT_SECRET must be at least 32 characters long' })
  JWT_SECRET: string;

  // How long a login token stays valid. The default is 30 days, so the Ustadh does not have
  // to log in again every few days on his phone.
  @IsInt()
  @Min(60)
  JWT_EXPIRES_IN_SECONDS: number = 60 * 60 * 24 * 30;

  // Neon requires SSL, so the default is true. Set to false only for a local Postgres without SSL.
  // The Transform reads the original text from `obj`, because automatic conversion
  // would turn the text "false" into true before this runs.
  @Transform(({ obj }) => {
    const raw: unknown = obj.DATABASE_SSL;
    return raw === undefined || raw === true || raw === 'true';
  })
  @IsBoolean()
  DATABASE_SSL: boolean = true;

  @IsOptional()
  @IsString()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  S3_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  S3_REGION: string = 'auto';

  @IsOptional()
  @IsString()
  S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  S3_SECRET_ACCESS_KEY?: string;

  @Transform(({ obj }) => {
    const raw: unknown = obj.S3_FORCE_PATH_STYLE;
    if (raw === undefined || raw === false || raw === 'false') return false;
    if (raw === true || raw === 'true') return true;
    return raw;
  })
  @IsBoolean()
  S3_FORCE_PATH_STYLE: boolean = false;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(604800)
  UPLOAD_URL_EXPIRES_SECONDS: number = 10800;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(604800)
  DOWNLOAD_URL_EXPIRES_SECONDS: number = 21600;

  @IsOptional()
  @IsString()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  STORAGE_PUBLIC_BASE_URL?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    return value.split(',').map((origin) => origin.trim()).filter(Boolean);
  })
  @IsArray()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] }, { each: true })
  CORS_ORIGINS?: string[];
}

export function validate(config: Record<string, unknown>) {
  const storageKeys = [
    'S3_ENDPOINT',
    'S3_BUCKET',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
  ];
  const configuredStorageKeys = storageKeys.filter((key) => {
    const value = config[key];
    return typeof value === 'string' && value.trim().length > 0;
  });
  if (configuredStorageKeys.length > 0 && configuredStorageKeys.length !== storageKeys.length) {
    throw new Error(`Storage configuration must include all of: ${storageKeys.join(', ')}`);
  }

  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const messages = errors
      .map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${messages}`);
  }

  const invalidCorsOrigin = (validated.CORS_ORIGINS ?? []).some((origin) => {
    try {
      return new URL(origin).origin !== origin;
    } catch {
      return true;
    }
  });
  if (invalidCorsOrigin) {
    throw new Error('CORS_ORIGINS must contain origins without paths, queries, or fragments');
  }

  return validated;
}