import { Pool } from 'pg';
import { DB } from '../core/env';

const defaultConnectionString = DB.DATABASE_URL.replace('<POSTGRES_USER>', DB.POSTGRES_USER).replace('<POSTGRES_PASSWORD>', DB.POSTGRES_PASSWORD).replace('<POSTGRES_DB>', DB.POSTGRES_DB);

export function createPgPool(connectionString: string = defaultConnectionString): Pool {
  return new Pool({ connectionString });
}
