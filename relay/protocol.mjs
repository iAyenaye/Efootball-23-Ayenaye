export const SOCKET_PATH = '/api/e23/socket';
export const HEALTH_PATH = '/api/e23/health';
export const MAX_MESSAGE_BYTES = 255;
export const MAX_ACTIVE_PER_BUCKET = 256;

// Returns a room key only for requests that may proceed to a WebSocket handshake.
export function route(url, method, header, extraOrigins = '') {
  if (url.pathname === HEALTH_PATH) {
    if (method !== 'GET' && method !== 'HEAD') return fail(405, 'Method not allowed', { Allow: 'GET, HEAD' });
    return { status: 200, body: method === 'HEAD' ? null : '{"ok":true,"relay":"e23"}',
      headers: { 'Content-Type': 'application/json; charset=utf-8' } };
  }
  if (url.pathname !== SOCKET_PATH) return fail(404, 'Not found');
  if (method !== 'GET') return fail(405, 'Method not allowed', { Allow: 'GET' });
  if (header('upgrade')?.trim().toLowerCase() !== 'websocket') {
    return fail(426, 'WebSocket required', { Upgrade: 'websocket', 'Sec-WebSocket-Version': '13' });
  }
  const origin = header('origin');
  if (origin != null && origin !== url.origin &&
      (origin === 'null' || !extraOrigins.split(',').map(s => s.trim()).filter(Boolean).includes(origin))) {
    return fail(403, 'Origin not allowed');
  }
  const modes = url.searchParams.getAll('mode');
  const [mode] = modes;
  if (modes.length !== 1 || !['online', 'host', 'join'].includes(mode)) return fail(400, 'Invalid mode');
  const values = url.searchParams.getAll('sprint');
  if (values.length > 1 || (values.length === 1 && !['0', '1'].includes(values[0]))) return fail(400, 'Invalid sprint setting');
  const sprint = Number(values[0] ?? '0');
  const choices = url.searchParams.getAll('delay');
  if (choices.length > 1 || (choices.length && !['0','1','2','3'].includes(choices[0]))) return fail(400, 'Invalid input buffer');
  const delay = choices.length ? Number(choices[0]) : null;
  const version = delay === null ? 'v1' : 'delay-v1';
  if (mode === 'online') return { mode, sprint, delay, key: `e23:online:${version}` };
  const codes = url.searchParams.getAll('code');
  const [code] = codes;
  if (codes.length !== 1 || code.length !== 10 || !/^[A-Z2-9]+$/.test(code)) {
    return fail(400, 'Invalid room code');
  }
  return { mode, sprint, delay, key: `e23:room:${version}:${code}` };
}

function fail(status, body, headers) { return { status, body, headers }; }

// All transitions are synchronous. Adapters provide socket state and transport;
// the Worker stores this state in WebSocket attachments across DO hibernation.
export class Relay {
  constructor(io) { this.io = io; }

  active() {
    const { list, open, read } = this.io;
    return list().filter(socket => open(socket) && ['queued', 'matched'].includes(read(socket)?.phase));
  }

  json(socket, payload) { return this.io.send(socket, JSON.stringify(payload)); }

  accept(socket, mode, sprint = 0, delay = null) {
    const { read, write, close } = this.io;
    const active = this.active();
    const first = active.find(s => read(s).phase === 'queued');
    const reject = message => {
      write(socket, { phase: 'closed' });
      this.json(socket, { type: 'error', message });
      close(socket, 1008, 'Room or queue unavailable');
    };
    if (mode === 'host' && active.length) return reject('Room code already in use.');
    if (mode === 'join' && !first) return reject('Room not found or already in a match.');
    if (active.length >= MAX_ACTIVE_PER_BUCKET) return reject('Matchmaking is busy. Try again.');
    write(socket, { phase: 'queued', sprint, delay });
    if (!this.json(socket, { type: 'queued' })) return this.end(socket, 1011, 'Send failed');
    if (!first) return;

    const match = globalThis.crypto.randomUUID();
    const hostSprint = read(first).sprint;
    const buffer = delay === null ? {} : {delay: Math.max(delay, read(first).delay ?? 0)};
    write(first, { phase: 'matched', match, role: 0 });
    write(socket, { phase: 'matched', match, role: 1 });
    // Both controls are sent before any subsequent message event can forward bytes.
    const sentFirst = this.json(first, { type: 'match', role: 0, sprint: hostSprint, ...buffer });
    const sentSecond = this.json(socket, { type: 'match', role: 1, sprint: hostSprint, ...buffer });
    if (!sentFirst || !sentSecond) this.end(sentFirst ? socket : first, 1011, 'Send failed');
  }

  peer(socket, state) {
    const { list, open, read } = this.io;
    return list().find(candidate => {
      if (candidate === socket || !open(candidate)) return false;
      const other = read(candidate);
      return other?.phase === 'matched' && other.match === state.match && other.role !== state.role;
    });
  }

  message(socket, payload) {
    const state = this.io.read(socket);
    if (!state || state.phase === 'closed') return;
    if (state.phase !== 'matched') return this.invalid(socket, 1008, 'Wait for a match before sending data.');
    const binary = payload instanceof ArrayBuffer || ArrayBuffer.isView(payload);
    if (!binary) return this.invalid(socket, 1008, 'Only binary messages are accepted.');
    if (payload.byteLength === 0) return this.invalid(socket, 1008, 'Binary message cannot be empty.');
    if (payload.byteLength > MAX_MESSAGE_BYTES) return this.invalid(socket, 1009, 'Binary message exceeds 255 bytes.');
    const peer = this.peer(socket, state);
    if (!peer) return this.end(socket, 1011, 'Peer disconnected');
    if (!this.io.send(peer, payload)) this.end(peer, 1011, 'Send failed');
  }

  invalid(socket, code, message) {
    if (this.io.read(socket)?.phase === 'closed') return;
    this.json(socket, { type: 'error', message });
    this.end(socket, code, 'Invalid application message');
  }

  end(socket, code = 1000, reason = '') {
    const { read, write, close } = this.io;
    const state = read(socket);
    if (state?.phase !== 'closed') {
      write(socket, { phase: 'closed' });
      if (state?.phase === 'matched') {
        const peer = this.peer(socket, state);
        if (peer) {
          write(peer, { phase: 'closed' });
          this.json(peer, { type: 'peer-left' });
          close(peer, 1000, 'Peer left');
        }
      }
    }
    close(socket, code, reason);
  }
}
