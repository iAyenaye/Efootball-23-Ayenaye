import { DurableObject } from 'cloudflare:workers';
import { Relay, route } from './protocol.mjs';

function http(result) {
  return new Response(result.body, { status: result.status, headers: {
    'Cache-Control': 'no-store', ...result.headers
  } });
}
function resolve(request, env) {
  return route(new URL(request.url), request.method, name => request.headers.get(name), env.E23_ALLOWED_ORIGINS);
}
function open(socket) { return socket.readyState === 1; }

export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const result = resolve(request, env);
    if (!result.key) return http(result);
    return env.E23_ROOMS.get(env.E23_ROOMS.idFromName(result.key)).fetch(request);
  }
};

export class E23Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.roomEnv = env;
    this.roomCtx = ctx;
    this.relay = new Relay({
      list: () => ctx.getWebSockets(),
      open,
      read: s => s.deserializeAttachment(),
      write: (s, state) => s.serializeAttachment(state),
      send: (s, data) => {
        if (!open(s)) return false;
        try { s.send(data); return true; } catch { return false; }
      },
      close: (s, code, reason) => { try { s.close(code, reason); } catch {} }
    });
  }

  fetch(request) {
    const result = resolve(request, this.roomEnv);
    if (!result.key) return http(result);
    const [client, server] = Object.values(new WebSocketPair());
    this.roomCtx.acceptWebSocket(server);
    this.relay.accept(server, result.mode, result.sprint, result.delay);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, message) { this.relay.message(socket, message); }
  webSocketClose(socket, code) {
    // A WebSocket implementation must not send reserved codes like 1005 or 1006.
    const sendable = code === 1000 || (code >= 1001 && code <= 1003) ||
      (code >= 1007 && code <= 1014) || (code >= 3000 && code <= 4999);
    this.relay.end(socket, sendable ? code : 1000);
  }
  webSocketError(socket) { this.relay.end(socket, 1011, 'Transport error'); }
}
