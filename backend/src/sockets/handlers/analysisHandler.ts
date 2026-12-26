import type { Socket } from 'socket.io';
import { analysisJoinSchema } from '../../schemas/socketSchema.js';
import { getReportRoom, SOCKET_EVENTS } from '../events.js';

const DEFAULT_MAX_JOIN_EVENTS = 10;
const JOIN_WINDOW_MS = 60_000;

interface JoinThrottleState {
  windowStartMs: number;
  count: number;
}

function notifyJoinAck(ack: unknown, joined: boolean): void {
  if (typeof ack === 'function') {
    ack({ joined });
  }
}

function consumeJoinQuota(state: JoinThrottleState, maxJoinEvents: number, nowMs: number): boolean {
  if (nowMs - state.windowStartMs >= JOIN_WINDOW_MS) {
    state.windowStartMs = nowMs;
    state.count = 0;
  }

  if (state.count >= maxJoinEvents) {
    return false;
  }

  state.count += 1;
  return true;
}

function handleAnalysisJoin(socket: Socket, state: JoinThrottleState, maxJoinEvents: number, payload: unknown, ack?: unknown): void {
  if (!consumeJoinQuota(state, maxJoinEvents, Date.now())) {
    notifyJoinAck(ack, false);
    return;
  }

  const { error, value } = analysisJoinSchema.validate(payload, { abortEarly: false, stripUnknown: true });
  if (error || !value) {
    notifyJoinAck(ack, false);
    return;
  }

  void socket.join(getReportRoom(value.reportId));
  notifyJoinAck(ack, true);
}

/** Registers all `analysis:*` client-to-server socket listeners with per-socket flood throttling. */
export function registerAnalysisHandlers(socket: Socket, maxJoinEvents: number = DEFAULT_MAX_JOIN_EVENTS): void {
  const state: JoinThrottleState = { windowStartMs: Date.now(), count: 0 };
  socket.on(SOCKET_EVENTS.analysis.join, (payload: unknown, ack?: unknown): void => handleAnalysisJoin(socket, state, maxJoinEvents, payload, ack));
}
