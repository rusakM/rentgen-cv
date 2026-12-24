import { Pool } from 'pg';

/** Creates a configured PostgreSQL connection pool from a connection URI. */
export function createPgPool(connectionString: string): Pool {
  return new Pool({ connectionString });
}
