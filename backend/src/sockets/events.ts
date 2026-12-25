/** Domain-grouped Socket.io event names shared across handlers and emitters. */
export const SOCKET_EVENTS = {
  analysis: {
    join: 'analysis:join',
    progress: 'analysis:progress',
    completed: 'analysis:completed',
    error: 'analysis:error',
  },
} as const;

/** Builds the deterministic Socket.io room name for a report session. */
export function getReportRoom(reportId: string): string {
  return `report:${reportId}`;
}
