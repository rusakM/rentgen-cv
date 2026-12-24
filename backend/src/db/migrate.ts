import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createPgPool } from './pool.js';
import type { DbQueryExecutor } from './types.js';

const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, 'migrations');

/**
 * Applies pending `.sql` migrations inside per-file transactions and records each
 * applied filename in `schema_migrations`.
 */
export async function runMigrations(
  executor: DbQueryExecutor,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<string[]> {
  await executor.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );
  `);

  const appliedResult = await executor.query(
    'SELECT filename FROM schema_migrations ORDER BY filename ASC;',
  );
  const appliedFilenames = new Set(
    appliedResult.rows
      .map((row) => row.filename)
      .filter((filename): filename is string => typeof filename === 'string'),
  );

  const entries = await readdir(migrationsDir, { withFileTypes: true });
  const pendingFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))
    .filter((filename) => !appliedFilenames.has(filename));

  const newlyApplied: string[] = [];

  for (const filename of pendingFiles) {
    const sql = await readFile(path.join(migrationsDir, filename), 'utf8');
    await executor.query('BEGIN');

    try {
      await executor.query(sql);
      await executor.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      await executor.query('COMMIT');
      newlyApplied.push(filename);
    } catch (error) {
      try {
        await executor.query('ROLLBACK');
      } catch {
        // Ignore rollback failure so the original migration error propagates.
      }
      throw error;
    }
  }

  return newlyApplied;
}

async function runCli(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required to run migrations');
  }

  const pool = createPgPool(databaseUrl);
  // Acquire a dedicated client so BEGIN/COMMIT/ROLLBACK execute on a single connection.
  const client = await pool.connect();

  try {
    const applied = await runMigrations(client);
    if (applied.length === 0) {
      console.log('Database migrations are up to date.');
    } else {
      console.log(`Applied migrations: ${applied.join(', ')}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  void runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Migration failed: ${message}`);
    process.exitCode = 1;
  });
}
