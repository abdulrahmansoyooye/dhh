import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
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
}

export function validate(config: Record<string, unknown>) {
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
  return validated;
}