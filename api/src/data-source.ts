import { DataSource } from 'typeorm';
import { buildDatabaseOptions } from './config/database.js';


// Used only by the TypeORM command line (migrations). The running app gets its
// database settings from app.module.ts. Values come from .env via `node --env-file`.
// Migrations should use the direct (non-pooled) Neon connection string.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  throw new Error('Set DATABASE_URL_UNPOOLED (or DATABASE_URL) in your .env file');
}
const ssl = process.env.DATABASE_SSL !== 'false';

export default new DataSource({
  ...buildDatabaseOptions(url, ssl),
  migrations: ['dist/migrations/*.js'],
});
