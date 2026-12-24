/** Generic database row shape with unparsed column values. */
export type DbRow = Record<string, unknown>;

/** Minimal query result shape shared across pg pools, clients, and test doubles. */
export interface DbQueryResult {
  rows: DbRow[];
  rowCount: number | null;
}

/** Minimal SQL executor abstraction used for dependency injection. */
export interface DbQueryExecutor {
  query(text: string, params?: unknown[]): Promise<DbQueryResult>;
}
