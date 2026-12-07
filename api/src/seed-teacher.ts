import { hashPassword } from '../auth/password.js';
import dataSource from '../data-source.js';
import { Teacher } from '../entities/index.js';

// Creates a teacher account. Reads its values from environment variables, for example:
//   SEED_TEACHER_NAME="Ustadh Example"
//   SEED_TEACHER_SLUG="ustadh-example"
//   SEED_TEACHER_EMAIL="ustadh@example.com"
//   SEED_TEACHER_PASSWORD="a long password"
// It never overwrites an existing teacher.

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name} before running the seed.`);
  }
  return value;
}

async function main() {
  const name = required('SEED_TEACHER_NAME');
  const slug = required('SEED_TEACHER_SLUG').toLowerCase();
  const email = required('SEED_TEACHER_EMAIL').toLowerCase();
  const password = required('SEED_TEACHER_PASSWORD');

  if (!SLUG_PATTERN.test(slug)) {
    throw new Error('SEED_TEACHER_SLUG may only use lowercase letters, numbers and single hyphens.');
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error('SEED_TEACHER_EMAIL is not a valid email address.');
  }
  if (password.length < 10 || password.length > 72) {
    throw new Error('SEED_TEACHER_PASSWORD must be between 10 and 72 characters.');
  }

  await dataSource.initialize();
  try {
    const teachers = dataSource.getRepository(Teacher);

    const existing = await teachers.findOne({ where: [{ email }, { slug }] });
    if (existing) {
      console.error('A teacher with that email or slug already exists. Nothing was changed.');
      process.exitCode = 1;
      return;
    }

    const teacher = await teachers.save(
      teachers.create({ name, slug, email, passwordHash: await hashPassword(password) }),
    );
    console.log(`Created teacher "${teacher.name}" (${teacher.email}) with id ${teacher.id}`);
  } finally {
    await dataSource.destroy();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}