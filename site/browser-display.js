/* PES 2016 movable/resizable browser display with mirrored floating window. */
(function (global) {
  'use strict';
  const doc = global.document;
  const canvas = doc.getElementById('game');
  if (!canvas || !canvas.parentNode) return;
  const body = doc.body, status = doc.getElementById('status'), help = doc.getElementById('help');
  const style = doc.createElement('style');
  style.textContent = `
    html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101010;color:#eee;font:14px Arial,sans-serif}
    body{display:block}
    #status{display:none!important}
    #help{display:none}
    .pes-window{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:380px;height:540px;min-width:260px;min-height:180px;display:block;background:#000;border:1px solid #555;border-radius:7px;box-shadow:0 12px 38px #000a;overflow:visible;box-sizing:border-box;z-index:10}
    .pes-stage{position:absolute;inset:0;min-width:0;min-height:0;overflow:hidden;background:#000;border-radius:7px;touch-action:none;cursor:grab}
    .pes-stage:active{cursor:grabbing}
    #game{position:absolute;left:50%;top:50%;display:block;max-width:none;max-height:none;min-width:0;min-height:0;width:240px;height:320px;margin:0;padding:0;border:0;outline:none;background:#000;image-rendering:pixelated;touch-action:none;pointer-events:none;transform:translate(-50%,-50%)}
    .pes-grip{position:absolute;width:15px;height:15px;z-index:12;background:#777;border:1px solid #bbb;box-sizing:border-box;opacity:.9;touch-action:none;transition:opacity .18s}
    .pes-grip:after{content:'';position:absolute;inset:3px;border-top:1px solid #eee;border-left:1px solid #eee;opacity:.8}
    .pes-grip.nw{left:-1px;top:-1px;cursor:nwse-resize}.pes-grip.ne{right:-1px;top:-1px;cursor:nesw-resize;transform:rotate(90deg)}
    .pes-grip.sw{left:-1px;bottom:-1px;cursor:nesw-resize;transform:rotate(-90deg)}.pes-grip.se{right:-1px;bottom:-1px;cursor:nwse-resize;transform:rotate(180deg)}
    .pes-window.pes-idle .pes-grip{opacity:0;pointer-events:none}
    .pes-window.pes-idle #status{opacity:0}

    .pes-window.pes-idle .pes-stage:not(:active),.pes-pip-stage.pes-idle{cursor:none!important}
    .pes-window{max-width:100vw;max-height:100dvh;min-width:min(260px,100vw);min-height:min(180px,100dvh)}
    :root:fullscreen .pes-window, :root.pes-fullscreen .pes-window {
      position:fixed!important;inset:0!important;width:100%!important;height:100%!important;
      max-width:none!important;max-height:none!important;transform:none!important;
      border:0!important;border-radius:0!important;box-shadow:none!important;
    }
    :root:fullscreen .pes-stage, :root.pes-fullscreen .pes-stage{border-radius:0;cursor:default}
    :root:fullscreen .pes-grip, :root.pes-fullscreen .pes-grip{display:none!important}
    .pes-pip-body{margin:0;width:100%;height:100%;overflow:hidden;background:#101010;display:block}
    .pes-pip-wrap{position:relative;width:100%;height:100%;display:block;background:#000}
    .pes-pip-stage{position:absolute;inset:0;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden}
    .pes-pip-canvas{display:block;position:absolute;left:50%;top:50%;max-width:none;max-height:none;width:auto;height:auto;image-rendering:pixelated;touch-action:none}
  `;
  doc.head.appendChild(style);

  const win=doc.createElement('section');win.className='pes-window';win.setAttribute('aria-label','Movable eFootball 23 game window');
  const stage=doc.createElement('div');stage.className='pes-stage';win.appendChild(stage);
  canvas.parentNode.insertBefore(win,canvas);stage.appendChild(canvas);if(help)help.remove();if(status)status.remove();body.style.display='block';

  let landscape=false,mode='fit',aspectLocked=false,drag=null,resize=null,pipWindow=null,idleTimer=0,mirrorFrame=0,mirrorCanvas=null,mirrorCtx=null;
  const grips=['nw','ne','sw','se'].map(name=>{const el=doc.createElement('div');el.className='pes-grip '+name;el.dataset.corner=name;win.appendChild(el);return el;});

  function showUI(){
    win.classList.remove('pes-idle');global.clearTimeout(idleTimer);
    idleTimer=global.setTimeout(()=>{if(!drag&&!resize)win.classList.add('pes-idle');},2000);
  }
  for(const type of ['pointerenter','pointermove','pointerdown','pointerup','pointercancel']){
    win.addEventListener(type,e=>{if(e.pointerType!=='touch')showUI();},{passive:true});
  }
  showUI();

  function dims(){const cw=canvas.width||240,ch=canvas.height||320;return landscape?[ch,cw]:[cw,ch];}
  function borders(){const s=getComputedStyle(win);return [(parseFloat(s.borderLeftWidth)||0)+(parseFloat(s.borderRightWidth)||0),(parseFloat(s.borderTopWidth)||0)+(parseFloat(s.borderBottomWidth)||0)];}
  function layoutFor(target,w,h){
    const [iw,ih]=dims(),factor=mode==='crop'?Math.max(w/iw,h/ih):Math.min(w/iw,h/ih);
    const cw=mode==='stretch'?w:iw*factor,ch=mode==='stretch'?h:ih*factor;
    target.style.setProperty('width',(landscape?ch:cw)+'px','important');
    target.style.setProperty('height',(landscape?cw:ch)+'px','important');
    target.style.transform='translate(-50%,-50%)'+(landscape?' rotate(90deg)':'');return factor;
  }
  function mirrorLayout(){if(mirrorCanvas){const p=mirrorCanvas.parentElement;layoutFor(mirrorCanvas,p.clientWidth,p.clientHeight);}}
  function updateCanvas(){
    const w=stage.clientWidth,h=stage.clientHeight,scale=layoutFor(canvas,w,h),ctx=canvas.getContext('2d');
    if(ctx)ctx.imageSmoothingEnabled=false;mirrorLayout();
    api.state={orientation:landscape?'landscape':'portrait',scale,mode,aspectLocked,backingWidth:canvas.width,backingHeight:canvas.height,stageWidth:w,stageHeight:h,floating:!!pipWindow};
  }
  function setSize(w,h){win.style.width=w+'px';win.style.height=h+'px';updateCanvas();}
  let windowRatio=0;
  function aspectSize(w,h,axis,minW=260,minH=180){
    const [bx,by]=borders(),[iw,ih]=dims(),ratio=windowRatio||iw/ih;
    const limit=Math.min(Math.max(1,innerWidth-bx)/ratio,Math.max(1,innerHeight-by));
    const minimum=Math.min(limit,Math.max(1,(minW-bx)/ratio,minH-by));
    const requested=axis==='w'?(w-bx)/ratio:h-by;
    const size=Math.min(limit,Math.max(minimum,requested));
    return [size*ratio+bx,size+by];
  }
  function setScaling(next,lock){
    mode=['fit','stretch','crop'].includes(next)?next:'fit';
    if(lock&&!aspectLocked){
      const [iw,ih]=dims();
      windowRatio=!isFullscreen()&&stage.clientWidth&&stage.clientHeight?stage.clientWidth/stage.clientHeight:iw/ih;
    }
    aspectLocked=!!lock;
    win.dataset.aspectLocked=String(aspectLocked);
    updateCanvas();
  }
  function startDrag(e){
    if(e.button!==0||e.target.closest('button'))return;
    if(isFullscreen()){canvas.focus({preventScroll:true});return;}
    e.preventDefault();canvas.focus({preventScroll:true});const r=win.getBoundingClientRect();
    drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};
    try{win.setPointerCapture(e.pointerId);}catch(_){}
  }
  function startResize(e){
    if(e.button!==0||isFullscreen())return;e.preventDefault();const r=win.getBoundingClientRect();
    resize={corner:e.currentTarget.dataset.corner,x:e.clientX,y:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height};
    try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}
  }
  function movePointer(e){
    if(drag){win.style.left=(drag.left+e.clientX-drag.x)+'px';win.style.top=(drag.top+e.clientY-drag.y)+'px';win.style.transform='none';}
    else if(resize){
      const dx=e.clientX-resize.x,dy=e.clientY-resize.y,west=resize.corner.includes('w'),north=resize.corner.includes('n');
      let width=resize.width+(west?-dx:dx),height=resize.height+(north?-dy:dy);
      const small=win.classList.contains('pfs-tight');
      if(aspectLocked){const [iw,ih]=dims();[width,height]=aspectSize(width,height,Math.abs(dx)/iw>=Math.abs(dy)/ih?'w':'h',small?90:260,small?90:180);}
      else{width=Math.max(small?90:260,Math.min(12000,width));height=Math.max(small?90:180,Math.min(12000,height));}
      win.style.transform='none';win.style.left=(resize.left+(west?resize.width-width:0))+'px';
      win.style.top=(resize.top+(north?resize.height-height:0))+'px';setSize(width,height);
    }
  }
  function stopPointer(){const moving=!!(drag||resize);drag=null;resize=null;if(moving)showUI();}
  stage.addEventListener('pointerdown',startDrag);

  grips.forEach(g=>g.addEventListener('pointerdown',startResize));
  doc.addEventListener('pointermove',movePointer);doc.addEventListener('pointerup',stopPointer);doc.addEventListener('pointercancel',stopPointer);

  function docPiP(){return global.documentPictureInPicture&&typeof global.documentPictureInPicture.requestWindow==='function'?global.documentPictureInPicture:null;}
  function stopMirror(){if(pipWindow&&mirrorFrame)pipWindow.cancelAnimationFrame(mirrorFrame);mirrorFrame=0;mirrorCanvas=null;mirrorCtx=null;}
  function closePip(){if(pipWindow){const p=pipWindow;pipWindow=null;try{p.close();}catch(_){}}}
  function startMirror(){
    const draw=()=>{if(!pipWindow||!mirrorCanvas||!mirrorCtx)return;try{if(mirrorCanvas.style.filter!==canvas.style.filter)mirrorCanvas.style.filter=canvas.style.filter;if(mirrorCanvas.style.imageRendering!==canvas.style.imageRendering)mirrorCanvas.style.imageRendering=canvas.style.imageRendering;mirrorCtx.imageSmoothingEnabled=false;mirrorCtx.clearRect(0,0,mirrorCanvas.width,mirrorCanvas.height);mirrorCtx.drawImage(canvas,0,0,mirrorCanvas.width,mirrorCanvas.height);}catch(_){}mirrorFrame=pipWindow.requestAnimationFrame(draw);};
    draw();
  }
  async function toggleFloat(){
    if(pipWindow){closePip();return;}
    const manager=docPiP();if(!manager){global.alert('Floating windows require a recent desktop version of Chrome or Edge.');return;}
    try{
      const r=win.getBoundingClientRect();const p=await manager.requestWindow({width:Math.max(320,Math.round(r.width)),height:Math.max(260,Math.round(r.height))});
      pipWindow=p;const ps=p.document.createElement('style');ps.textContent=style.textContent;p.document.head.appendChild(ps);p.document.body.className='pes-pip-body';
      const wrap=p.document.createElement('div');wrap.className='pes-pip-wrap';
      const pipStage=p.document.createElement('div');pipStage.className='pes-pip-stage';mirrorCanvas=p.document.createElement('canvas');mirrorCanvas.className='pes-pip-canvas';
      mirrorCanvas.width=canvas.width;mirrorCanvas.height=canvas.height;mirrorCtx=mirrorCanvas.getContext('2d',{alpha:false});pipStage.appendChild(mirrorCanvas);wrap.appendChild(pipStage);p.document.body.appendChild(wrap);
      p.addEventListener('pagehide',()=>{stopMirror();pipWindow=null;win.style.visibility='visible';updateCanvas();showUI();});
      p.addEventListener('resize',mirrorLayout);
      let pipIdle=0;
      const wake=()=>{pipStage.classList.remove('pes-idle');p.clearTimeout(pipIdle);pipIdle=p.setTimeout(()=>pipStage.classList.add('pes-idle'),2000);};
      for(const event of ['pointerenter','pointermove','pointerdown'])pipStage.addEventListener(event,wake,{passive:true});
      wake();
      p.document.addEventListener('keydown',e=>doc.dispatchEvent(new global.KeyboardEvent('keydown',{key:e.key,code:e.code,location:e.location,repeat:e.repeat,bubbles:true,cancelable:true,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey,altKey:e.altKey,metaKey:e.metaKey})));
      p.document.addEventListener('keyup',e=>doc.dispatchEvent(new global.KeyboardEvent('keyup',{key:e.key,code:e.code,location:e.location,repeat:e.repeat,bubbles:true,cancelable:true,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey,altKey:e.altKey,metaKey:e.metaKey})));
      win.style.visibility='hidden';startMirror();updateCanvas();
    }catch(err){pipWindow=null;win.style.visibility='visible';global.alert('Could not open floating window: '+(err&&err.message?err.message:String(err)));}
  }

  // Delay and combine resize events during browser fullscreen changes.
  let resizeFrame=0, resizeTimer=0;

  function scheduleCanvasUpdate(){
    global.clearTimeout(resizeTimer);

    if(resizeFrame){
      global.cancelAnimationFrame(resizeFrame);
    }

    resizeTimer=global.setTimeout(()=>{
      resizeFrame=global.requestAnimationFrame(()=>{
        resizeFrame=0;

        if(stage.clientWidth>0 && stage.clientHeight>0){
          updateCanvas();
        }
      });
    },120);
  }

  global.addEventListener('resize',scheduleCanvasUpdate);


  const root=doc.documentElement;
  const fullscreenElement=()=>doc.fullscreenElement||doc.webkitFullscreenElement;
  const isFullscreen=()=>root.classList.contains('pes-fullscreen')||fullscreenElement()===root;
  function fullscreenLayout(){
    stopPointer();
    updateCanvas();
    scheduleCanvasUpdate();
    global.dispatchEvent(new Event('pesfullscreenchange'));
  }
  async function toggleFullscreen(){
    if(fullscreenElement()===root){
      const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
      if(exit) await exit.call(doc);
      return;
    }
    if(root.classList.contains('pes-fullscreen')){
      root.classList.remove('pes-fullscreen');fullscreenLayout();return;
    }
    if(pipWindow) closePip();
    const request=(!fullscreenElement()&&(root.requestFullscreen||root.webkitRequestFullscreen));
    if(request){
      try {await request.call(root);canvas.focus({preventScroll:true});return;}
      catch (_) { /* an embedded or mobile browser may block native fullscreen */ }
    }
    root.classList.add('pes-fullscreen');fullscreenLayout();canvas.focus({preventScroll:true});
  }
  doc.addEventListener('fullscreenchange',fullscreenLayout);
  doc.addEventListener('webkitfullscreenchange',fullscreenLayout);
  doc.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&root.classList.contains('pes-fullscreen')&&!doc.querySelector('dialog[open]')){
      e.preventDefault();root.classList.remove('pes-fullscreen');fullscreenLayout();
    }
  },true);
  new MutationObserver(updateCanvas).observe(canvas,{attributes:true,attributeFilter:['width','height']});

  const api=global.PESDisplay={
    isFullscreen,toggleFullscreen,
    layout:updateCanvas,
    setScaling,
    state:null,
    window:win,
    float:toggleFloat
  };

  if(global.ResizeObserver)new ResizeObserver(updateCanvas).observe(stage);
  global.requestAnimationFrame(updateCanvas);
})(window);
