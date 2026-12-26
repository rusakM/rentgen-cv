import { EventEmitter } from 'node:events';
import type { Socket } from 'socket.io';
import { describe, expect, it, vi } from 'vitest';
import { registerAnalysisHandlers } from '../../../../sockets/handlers/analysisHandler.js';

class MockSocket extends EventEmitter {
  join = vi.fn();
}

describe('registerAnalysisHandlers', () => {
  it('joins report:${reportId} and acknowledges joined: true when analysis:join receives valid UUID v4', () => {
    const mockSocket = new MockSocket();
    registerAnalysisHandlers(mockSocket as unknown as Socket);

    const ack = vi.fn();
    mockSocket.emit('analysis:join', { reportId: '44444444-4444-4444-8444-444444444444' }, ack);

    expect(mockSocket.join).toHaveBeenCalledWith('report:44444444-4444-4444-8444-444444444444');
    expect(ack).toHaveBeenCalledWith({ joined: true });
  });

  it('rejects non-UUIDv4 payloads without joining a room and acknowledges joined: false', () => {
    const mockSocket = new MockSocket();
    registerAnalysisHandlers(mockSocket as unknown as Socket);

    const ack = vi.fn();
    mockSocket.emit('analysis:join', { reportId: 'invalid-id' }, ack);

    expect(mockSocket.join).not.toHaveBeenCalled();
    expect(ack).toHaveBeenCalledWith({ joined: false });
  });

  it('handles analysis:join safely without ack callback and throttles excessive join floods', () => {
    const mockSocket = new MockSocket();
    registerAnalysisHandlers(mockSocket as unknown as Socket, 2);

    const validId = '55555555-5555-4555-8555-555555555555';
    expect(() => mockSocket.emit('analysis:join', { reportId: validId })).not.toThrow();

    const ack2 = vi.fn();
    mockSocket.emit('analysis:join', { reportId: validId }, ack2);
    expect(ack2).toHaveBeenCalledWith({ joined: true });

    const ackThrottled = vi.fn();
    mockSocket.emit('analysis:join', { reportId: validId }, ackThrottled);
    expect(ackThrottled).toHaveBeenCalledWith({ joined: false });
    expect(mockSocket.join).toHaveBeenCalledTimes(2);
  });
});
