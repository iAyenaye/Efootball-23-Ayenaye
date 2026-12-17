'use strict';
(async()=>{
  const status=document.querySelector('#e23-status'), canvas=document.querySelector('#game');
  const s=window.e23={ready:false,frames:0,error:null};let timer=0;
  const fatal=e=>{s.error=String(e?.stack||e);clearTimeout(timer);status.hidden=false;status.textContent='WASM stopped: '+(e?.message||e);console.error(e);};
  try{
    await E23Host.init();
    const vm=await TeaVM.wasmGC.load('./e23-buffer.wasm?v=e23-low-memory-hud-stamina-1', {installImports(imports){imports.e23Buffer = E23Net.bufferImports;}});
    s.vm=vm; s.instance=vm.instance;
    const ex=vm.exports; if(typeof ex.main!=='function') throw Error('Wasm entry point is not available');
    const keys={ArrowUp:-1,ArrowDown:-2,ArrowLeft:-3,ArrowRight:-4,Enter:-5,KeyB:-6,KeyN:-7,KeyQ:49,KeyW:50,KeyE:51,KeyA:52,KeyI:53,KeyD:54,KeyX:55,KeyS:56,KeyC:57,KeyJ:48,KeyK:42,KeyO:35};
    for(let i=0;i<10;i++){keys['Digit'+i]=48+i;keys['Numpad'+i]=48+i;}
    const input=[];
    canvas.addEventListener('pointerdown',()=>canvas.focus({preventScroll:true}));
    await ex.main([]);s.ready=true;status.hidden=true;window.PESSettings.attachBridge({
      down:k=>input.push(['down',String(k)]),up:k=>input.push(['up',String(k)])
    },keys);
    const frameMs=52;
    let busy=false;
    function schedule(ms){
      clearTimeout(timer);
      timer=setTimeout(frame,Math.max(0,ms));
    }
    async function frame(){
      if(busy||s.error)return;
      busy=true;
      const started=performance.now();
      try{
        for(const command of input.splice(0)) await ex.main(command);
        await ex.main(['frame']);s.frames++;
      }catch(e){fatal(e);}finally{busy=false;}
      if(!s.error) schedule(E23Net.takeTickRetry() ? 0 : frameMs-(performance.now()-started));
    }
    // A missed gameplay tick can retry as soon as it arrives, without waiting for
    // the next 52 ms poll. Ordinary ticks, menus and replay keep the usual cadence.
    window.addEventListener('e23tickready',()=>{
      if(!busy&&!s.error&&E23Net.takeTickRetry())schedule(0);
    });
    frame();
  }catch(e){fatal(e);}
})();
