import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runMigrations } from '../../../db/migrate.js';
import type { DbQueryExecutor } from '../../../db/types.js';

const tempDirs: string[] = [];

async function createTempMigrationsDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rentgencv-migrations-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('runMigrations', () => {
  it('applies unapplied SQL files in lexicographical order inside transactions and ignores non-SQL files', async () => {
    const dir = await createTempMigrationsDir();
    await writeFile(path.join(dir, '002_second.sql'), 'CREATE INDEX idx_b ON b(id);', 'utf8');
    await writeFile(path.join(dir, '001_first.sql'), 'CREATE TABLE b (id INT);', 'utf8');
    await writeFile(path.join(dir, 'README.md'), '# ignore me', 'utf8');

    const executedSql: string[] = [];
    const query = vi.fn<DbQueryExecutor['query']>(async (sql) => {
      executedSql.push(sql.trim());
      if (sql.includes('SELECT filename FROM schema_migrations')) {
        return { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 0 };
    });

    const applied = await runMigrations({ query }, dir);

    expect(applied).toEqual(['001_first.sql', '002_second.sql']);
    expect(executedSql[0]).toMatch(/CREATE TABLE IF NOT EXISTS schema_migrations/i);
    expect(executedSql[1]).toMatch(/SELECT filename FROM schema_migrations/i);
    expect(executedSql.slice(2)).toEqual([
      'BEGIN',
      'CREATE TABLE b (id INT);',
      'INSERT INTO schema_migrations (filename) VALUES ($1)',
      'COMMIT',
      'BEGIN',
      'CREATE INDEX idx_b ON b(id);',
      'INSERT INTO schema_migrations (filename) VALUES ($1)',
      'COMMIT',
    ]);
  });

  it('skips migrations already recorded in schema_migrations', async () => {
    const dir = await createTempMigrationsDir();
    await writeFile(path.join(dir, '001_first.sql'), 'CREATE TABLE a (id INT);', 'utf8');
    await writeFile(path.join(dir, '002_second.sql'), 'CREATE TABLE b (id INT);', 'utf8');

    const query = vi.fn<DbQueryExecutor['query']>(async (sql) => {
      if (sql.includes('SELECT filename FROM schema_migrations')) {
        return { rows: [{ filename: '001_first.sql' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });

    const applied = await runMigrations({ query }, dir);

    expect(applied).toEqual(['002_second.sql']);
    expect(query).toHaveBeenCalledWith('CREATE TABLE b (id INT);');
    expect(query).not.toHaveBeenCalledWith('CREATE TABLE a (id INT);');
  });

  it('rolls back the transaction and rethrows if a migration SQL statement fails', async () => {
    const dir = await createTempMigrationsDir();
    await writeFile(path.join(dir, '001_broken.sql'), 'INVALID SQL;', 'utf8');

    const executedSql: string[] = [];
    const query = vi.fn<DbQueryExecutor['query']>(async (sql) => {
      executedSql.push(sql.trim());
      if (sql.includes('SELECT filename FROM schema_migrations')) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.trim() === 'INVALID SQL;') {
        throw new Error('syntax error at or near "INVALID"');
      }
      return { rows: [], rowCount: 0 };
    });

    await expect(runMigrations({ query }, dir)).rejects.toThrow('syntax error');
    expect(executedSql).toContain('BEGIN');
    expect(executedSql).toContain('ROLLBACK');
    expect(executedSql).not.toContain('COMMIT');
  });

  it('returns an empty list cleanly when no SQL migration files exist', async () => {
    const dir = await createTempMigrationsDir();
    const query = vi.fn<DbQueryExecutor['query']>(async () => ({ rows: [], rowCount: 0 }));

    const applied = await runMigrations({ query }, dir);

    expect(applied).toEqual([]);
  });
});
