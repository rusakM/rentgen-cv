import type { Pool } from 'pg';
import { createPgPool } from './pool.js';

let sharedPool: Pool | null = null;

/** Returns the lazily initialized shared PostgreSQL connection pool. */
export function getSharedPgPool(): Pool {
  if (!sharedPool) {
    sharedPool = createPgPool();
  }
  return sharedPool;
}

/** Verifies PostgreSQL connectivity using a lightweight `SELECT 1` probe. */
export async function checkPostgresHealth(): Promise<boolean> {
  await getSharedPgPool().query('SELECT 1');
  return true;
}

/** Closes the lazily initialized shared pool during graceful server shutdown. */
export async function closePgPool(): Promise<void> {
  if (sharedPool) {
    const poolToClose = sharedPool;
    sharedPool = null;
    await poolToClose.end();
  }
}
