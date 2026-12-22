import type { DataSourceOptions } from 'typeorm';
import { entities } from '../entities/index.js';

type PostgresOptions = Extract<DataSourceOptions, { type: 'postgres' }>;

// One place that decides how we connect, used by both the running app and the migration CLI.
export function buildDatabaseOptions(url: string, ssl: boolean): PostgresOptions {
  return {
    type: 'postgres',
    url,
    // true = encrypted connection with certificate checking. Neon requires it.
    ssl,  
    entities,
    // Use Postgres's built-in gen_random_uuid() for generated ids (available since Postgres 13,
    // and on Neon). Without this, TypeORM would want the uuid-ossp extension, and it would keep
    // proposing a pointless migration because it misreads gen_random_uuid() defaults.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    extra: {
      max: 10,
      // Neon pauses idle databases, so drop idle connections early and give a sleeping
      // database enough time to wake up on the first request.
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
    },
  };
}