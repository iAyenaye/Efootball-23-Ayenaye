// MIDP Player lifecycle backed by Web Audio and the e23 MP3 mapping.
(() => {
  'use strict';
  const url = new URL('audio/', document.currentScript.src);
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map(), pending = new Set(), prefetch = new Set();
  let ctx;
  function load(id) {
    if (!buffers.has(id)) {
      const file = 'track_' + String(id + 1).padStart(2, '0') + '.mp3';
      buffers.set(id, fetch(new URL(file, url)).then(r => {
        if (!r.ok) throw new Error(file + ': HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)).catch(error => {
        buffers.delete(id);
        throw error;
      }));
    }
    return buffers.get(id);
  }
  function warm(id) { load(id).catch(error => console.warn('e23 prefetch:', error)); }
  function release(p) {
    ++p.generation;
    p.loading = false;
    pending.delete(p);
    if (!p.node) return;
    const node = p.node;
    p.node = null;
    node.onended = null;
    try { node.stop(); } catch (_) { /* Never started. */ }
    node.disconnect();
  }
  function play(p) {
    if (p.node || p.loading) return;
    pending.add(p);
    if (!ctx || ctx.state !== 'running') return;
    const generation = p.generation;
    p.loading = true;
    load(p.id).then(buffer => {
      if (generation !== p.generation) return;
      p.loading = false;
      if (ctx.state !== 'running') return;
      pending.delete(p);
      p.duration = buffer.duration;
      p.offset %= p.duration;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.loop = p.loops < 0;
      node.connect(ctx.destination);
      p.startedAt = ctx.currentTime;
      p.node = node;
      node.onended = () => {
        if (p.node !== node) return;
        node.disconnect();
        p.node = null;
        p.offset = 0;
        if (--p.remaining > 0) play(p);
        else p.state = 300;
      };
      node.start(0, p.offset);
    }).catch(error => {
      if (generation !== p.generation) return;
      release(p);
      p.state = 300;
      console.warn('e23 audio:', error);
    });
  }
  function sync() {
    const running = ctx.state === 'running';
    if (running) {
      for (const p of pending) play(p);
      for (const id of prefetch) warm(id);
      prefetch.clear();
    }
  }
  function unlock(event) {
    if (!event.isTrusted || !AudioCtx) return;
    try {
      if (!ctx) { ctx = new AudioCtx(); ctx.onstatechange = sync; }
      if (ctx.state === 'running') sync();
      else ctx.resume().then(sync).catch(error => console.warn('e23 audio unlock:', error));
    } catch (error) { console.warn('e23 audio unlock:', error); }
  }
  for (const name of ['click', 'keydown', 'pointerup']) window.addEventListener(name, unlock, true);
  window.E23Audio = {
    create(id) { return {id, state:100, loops:1, offset:0, generation:0}; },
    call(p, op, n) {
      if (op === 'state') return p.state;
      if (!p.state) return 0;
      switch (op) {
        case 'prefetch':
          if (p.state < 300) p.state = 300;
          if (ctx && ctx.state === 'running') warm(p.id);
          else prefetch.add(p.id);
          break;
        case 'loops': if (n === -1 || n > 0) p.loops = n; break;
        case 'start':
          if (p.state === 400 || !AudioCtx) break;
          p.state = 400;
          p.remaining = p.loops;
          play(p);
          break;
        case 'stop':
          if (p.node) p.offset = (p.offset + ctx.currentTime - p.startedAt) % p.duration;
          release(p);
          p.state = 300;
          break;
        case 'close':
          release(p);
          p.state = 0;
          break;
        case 'seek':
          release(p);
          p.offset = n / 1000000;
          if (p.state === 400) play(p);
          return n;
      }
      return 0;
    }
  };
})();
