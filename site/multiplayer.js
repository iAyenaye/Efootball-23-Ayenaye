(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const panel = $('multiplayer-status'), text = $('network-message'), codeBox = $('room-code-box');
  const codeOut = $('room-code'), copy = $('copy-room'), cancel = $('cancel-network');
  const dialog = $('join-room-dialog'), form = $('join-room-form'), input = $('join-room-code');
  const formError = $('join-room-error');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codePattern = /^[A-Z2-9]{10}$/;
  const queueLimit = 64;
  const startupTimeout = 15000;
  const onlineRetryDelays = [400, 1200];
  const retryableClose = new Set([1001, 1006, 1011, 1012, 1013]);
  let current = null, hideTimer = 0;
  function revealMatch(event) {
    if (!current?.matched || current.ended ||
        (event.type === 'pointermove' && event.pointerType !== 'mouse') ||
        (event.type === 'click' && (event.detail === 0 || (event.pointerType && event.pointerType !== 'mouse')))) return;
    panel.hidden = false;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (panel.contains(document.activeElement)) $('game').focus({preventScroll:true});
      panel.hidden = true;
    }, 2500);
  }
  window.addEventListener('pointermove', revealMatch, {passive:true});
  window.addEventListener('click', revealMatch);
  const broadcast = () => { window.dispatchEvent(new Event('e23networkchange')); };
  function show(message, session = current) {
    clearTimeout(hideTimer);
    const inMatch = Boolean(session?.matched && !session.ended);
    panel.classList.toggle('is-matched', inMatch);
    panel.hidden = inMatch || !message; text.textContent = message;
    const roomVisible = Boolean(session?.code && session.mode === 'host' && !session.ended);
    codeBox.hidden = !roomVisible; codeOut.textContent = roomVisible ? session.code : '';
    copy.textContent = 'Copy code'; cancel.hidden = !session || session.ended;
    cancel.textContent = session?.matched ? 'Leave match' : 'Cancel';
    broadcast();
  }
  // Buffered input and menu/control messages travel in independent ordered lanes.
  const tickLane = s => s?.delay && s.expected === 3;
  const primed = s => s.warm && s.prime > 0;
  const availableBytes = s => tickLane(s) ? primed(s) || s.remote.length : s?.inbox.length;
  const tickReady = s => !!(s?.awaitingTick && !s.ended && s.expected === 3 &&
    (s.delay ? availableBytes(s) : s.inbox[0]?.length === 3));
  function wake(s) {
    const available = !!availableBytes(s) && !s.ended;
    for (const resolve of s.waiters.splice(0)) resolve(available);
    if (tickReady(s)) window.dispatchEvent(new Event('e23tickready'));
  }
  function packetAvailable(s) {
    const available = !!availableBytes(s);
    if (!available && s?.matched && !s.ended && s.expected === 3) s.awaitingTick = true;
    return available;
  }
  function releaseSocket(s) {
    clearTimeout(s.timer);
    s.timer = 0;
    const ws = s.ws;
    // Detach before closing: late events must not change the session or its next socket.
    s.ws = null;
    if (ws && ws.readyState < WebSocket.CLOSING) ws.close();
  }
  function end(s, message) {
    if (current !== s || s.ended) return;
    s.ended = true; s.status = 0; s.inbox.length = s.remote.length = s.local.length = 0;
    clearTimeout(s.retryTimer); s.retryTimer = 0;
    releaseSocket(s); wake(s);
    if (dialog.open && s.mode === 'join') dialog.close();
    show(message, s);
  }
  const activeSocket = (s, ws) => s === current && !s.ended && s.ws === ws;
  function transportFailed(s, ws, message, transient = true) {
    if (!activeSocket(s, ws)) return;
    // Keep the game's pending status until the relay answers or retries run out.
    // Do not requeue after an acknowledgement, a match, or a protocol rejection.
    if (!transient || s.mode !== 'online' || s.status !== 1 || s.retries >= onlineRetryDelays.length) {
      end(s, message); return;
    }
    releaseSocket(s);
    s.retryTimer = setTimeout(() => {
      s.retryTimer = 0;
      connect(s);
    }, onlineRetryDelays[s.retries++]);
    show('Reconnecting to the multiplayer server…', s);
  }
  function connect(s) {
    if (s !== current || s.ended || s.ws || s.retryTimer) return;
    const url = new URL('/api/e23/socket', location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('mode', s.mode);
    url.searchParams.set('sprint', String(s.sprint));
    url.searchParams.set('delay', String(s.choice));
    if (s.code) url.searchParams.set('code', s.code);
    let ws;
    try { ws = new WebSocket(url); }
    catch { end(s, 'Can’t open the multiplayer server. Open the multiplayer site over HTTP or HTTPS.'); return; }
    s.ws = ws; ws.binaryType = 'arraybuffer';
    s.timer = setTimeout(() => transportFailed(s, ws, 'The server didn’t respond. Try again.'), startupTimeout);
    ws.addEventListener('message', event => {
      if (!activeSocket(s, ws)) return;
      if (typeof event.data !== 'string') {
        if (!s.matched || !(event.data instanceof ArrayBuffer) || event.data.byteLength < 1 ||
            event.data.byteLength > 255 || s.inbox.length + s.remote.length >= queueLimit) {
          end(s, 'The game connection went out of sync. Start a new match.'); return;
        }
        const bytes = new Uint8Array(event.data);
        if (s.delay && bytes.length === 8 && bytes[0] === 0xa7) {
          if (!(bytes[7] & 64) || new DataView(bytes.buffer).getUint32(1) !== (s.ticksIn >>> 0)) {
            end(s, 'Input ticks arrived out of sequence. Start a new match.'); return;
          }
          s.ticksIn++; s.warm = true; s.remote.push(bytes.subarray(5));
        } else {
          if (bytes.length === 3) {
            if (s.delay) { end(s, 'Opponent uses an incompatible game build.'); return; }
            s.ticksIn++;
          }
          s.inbox.push(bytes);
        }
        s.received++; wake(s); return;
      }
      let data;
      try { data = JSON.parse(event.data); } catch { end(s, 'Invalid reply from the multiplayer server.'); return; }
      if (data.type === 'queued' && !s.matched) {
        clearTimeout(s.timer); s.timer = 0; s.status = 2;
        show(s.mode === 'host' ? 'Room open. Share this code with your friend.' :
             s.mode === 'online' ? 'Searching for an opponent…' : 'Joining your friend…', s);
      } else if (data.type === 'match' && !s.matched && (data.role === 0 || data.role === 1)) {
        if (![0,1,2,3].includes(data.delay) || data.delay < s.choice) {
          end(s, 'The multiplayer relay needs the input buffer update.'); return;
        }
        s.delay = s.prime = data.delay;
        clearTimeout(s.timer); s.timer = 0; s.matched = true; s.status = data.role === 0 ? 6 : 8;
        s.sprint = data.sprint === 1 ? 1 : 0;
        show(data.role === 0 ? 'Opponent connected. You’re Player 1.' : 'Opponent connected. You’re Player 2.', s);
        $('game').focus({preventScroll:true});
      } else if (data.type === 'error') {
        end(s, typeof data.message === 'string' ? data.message.slice(0,240) : 'Could not join a match.');
      } else if (data.type === 'peer-left') {
        end(s, 'Your opponent left the match.');
      }
    });
    ws.addEventListener('error', () => transportFailed(s, ws, s.matched ? 'Match connection closed.' :
      'Could not reach the multiplayer server. Try again.'));
    ws.addEventListener('close', event => transportFailed(s, ws, s.matched ? 'Match connection closed.' :
      event.reason || 'Could not connect to matchmaking. Try again.', retryableClose.has(event.code)));
    show(s.retries ? 'Reconnecting to the multiplayer server…' : 'Connecting to the multiplayer server…', s);
  }
  function start(choice, sprint = 0) {
    const mode = choice === 121 || choice === 'online' ? 'online' :
      choice === 117 || choice === 'host' ? 'host' :
      choice === 118 || choice === 119 || choice === 'join' ? 'join' : null;
    if (!mode) return true;
    // A second invocation of the same action must not abort the in-flight handshake.
    if (current && !current.ended) {
      if (current.mode === mode) return false;
      end(current, '');
    }
    const s = current = {mode,sprint:sprint === 1 ? 1 : 0,status:1,matched:false,ended:false,
      ws:null,timer:0,retryTimer:0,retries:0,inbox:[],waiters:[],code:'',sent:0,received:0,ticksOut:0,ticksIn:0,
      choice:window.E23InputBufferChoice?.() ?? 3, delay:0, expected:0, awaitingTick:false, prime:0, warm:false, pending:null, local:[], remote:[]};
    if (mode === 'host') {
      s.code = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => alphabet[b & 31]).join('');
    }
    if (mode === 'join') {
      input.value = ''; formError.textContent = ''; show('Enter your friend’s room code.', s);
      dialog.showModal(); input.focus();
    } else connect(s);
    return false;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const s = current;
    if (!s || s.ended || s.mode !== 'join' || s.ws) return;
    const code = input.value.toUpperCase().replace(/[\s-]+/g, '');
    if (!codePattern.test(code)) {
      formError.textContent = 'Enter the full 10-character code.'; input.focus(); return;
    }
    s.code = code;
    dialog.close(); connect(s);
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); if (current) end(current, 'Join cancelled.'); });
  $('cancel-join').addEventListener('click', () => { if (current) end(current, 'Join cancelled.'); });
  cancel.addEventListener('click', () => { if (current) end(current, current.matched ? 'You left the match.' : 'Matchmaking cancelled.'); $('game').focus({preventScroll:true}); });
  copy.addEventListener('click', async () => {
    const s = current;
    if (!s?.code || s.ended) return;
    try { await navigator.clipboard.writeText(s.code); }
    catch {
      const sel = window.getSelection(), range = document.createRange();
      range.selectNodeContents(codeOut); sel.removeAllRanges(); sel.addRange(range);
      copy.textContent = 'Code selected'; return;
    }
    if (current === s) copy.textContent = 'Copied';
  });
  const E23Net = window.E23Net = Object.freeze({
    start,
    status: () => current?.status || 0,
    sprint: () => current?.sprint || 0,
    bufferImports: Object.freeze({
      local(raw, online) {
        const s = current;
        if (!online || !s?.matched || s.ended || !s.delay) return raw;
        s.pending = raw & 0x3fffff;
        return s.local.length < s.delay ? raw : s.local[0];
      },
      wire(original) {
        const s = current;
        if (!s?.matched || s.ended || !s.delay) return original;
        const raw = s.pending ?? (original & 0x3fffff);
        s.pending = null;
        if (s.local.length === s.delay) s.local.shift();
        s.local.push(raw | 0x400000 | (s.sprint << 23));
        return raw;
      },
      expect(bytes) {
        if (!current) return;
        current.expected = bytes;
        if (bytes !== 3) current.awaitingTick = false;
      }
    }),
    takeTickRetry() {
      if (!tickReady(current)) return false;
      current.awaitingTick = false;
      return true;
    },
    ready: () => packetAvailable(current) || !!(current?.matched && current.ended),
    peek: () => packetAvailable(current) ? (tickLane(current) ? 3 : current.inbox[0].length) : -1,
    read() {
      const s = current;
      if (!packetAvailable(s)) return null;
      const tick = tickLane(s);
      s.expected = 0;
      s.awaitingTick = false;
      if (!tick) return s.inbox.shift();
      if (!primed(s)) return s.remote.shift();
      s.prime--;
      return Uint8Array.of(0, 0, 0x40 | (s.sprint << 7));
    },
    waitPacket(callback) {
      const s = current;
      const promise = !s || s.ended ? Promise.resolve(false) : availableBytes(s) ?
        Promise.resolve(true) : new Promise(r => s.waiters.push(r));
      if (typeof callback === 'function') promise.then(callback);
      return promise;
    },
    send(bytes) {
      const s = current;
      if (!s || s.ended || !s.matched || s.ws.readyState !== WebSocket.OPEN ||
          bytes.byteLength < 1 || bytes.byteLength > 255) return true;
      if (s.ws.bufferedAmount > 16 * 1024) { end(s, 'The connection is too slow.'); return true; }
      try {
        const tick = bytes.byteLength === 3;
        let packet = bytes;
        if (s.delay && tick) {
          packet = new Uint8Array(8); packet[0] = 0xa7;
          new DataView(packet.buffer).setUint32(1, s.ticksOut >>> 0);
          packet.set(bytes, 5);
        }
        s.ws.send(packet); s.sent++;
        if (tick) { s.ticksOut++; s.warm = true; wake(s); }
        return false;
      }
      catch { end(s, 'The game connection closed.'); return true; }
    },
    close() { if (current && !current.ended) end(current, current.matched ? 'Match ended.' : 'Matchmaking cancelled.'); },
    stats() {
      const s = current;
      return s && {mode:s.mode,status:s.status,matched:s.matched,ended:s.ended,code:s.code,
        sent:s.sent,received:s.received,ticksOut:s.ticksOut,ticksIn:s.ticksIn,queued:s.inbox.length+s.remote.length,delay:s.delay};
    },
  });
  addEventListener('pagehide', () => E23Net.close());
})();
