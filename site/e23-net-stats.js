/* Browser-only E23 connection diagnostics, controlled by the PES settings shell. */
(() => {
  const box = document.createElement('div');
  box.id='e23-net-stats'; box.hidden=true; box.setAttribute('aria-label','Network statistics');
  document.body.append(box);
  let timer;
  function draw(){
    const s=window.E23Net?.stats();
    box.textContent = !s ? 'Net stats enabled · start an online match' :
      `${s.mode} · ${s.ended?'ended':s.matched?'matched':'waiting'}\nPackets sent / received: ${s.sent} / ${s.received} · Queued: ${s.queued}\nInput buffer: ${s.delay ? s.delay + ' ticks' : 'off'}\nInput ticks sent / received: ${s.ticksOut} / ${s.ticksIn}`;
  }
  window.PESNetStats={setEnabled(on){clearInterval(timer);box.hidden=!on;if(on){draw();timer=setInterval(draw,500);}}};
  window.addEventListener('e23networkchange',()=>{if(!box.hidden)draw();});
})();
