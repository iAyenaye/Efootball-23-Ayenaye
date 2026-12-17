/* PES 2016 settings workbench, shared by the JavaScript and WASM builds. */
(() => {
  'use strict';
  const url = document.currentScript.src;
  const el = (tag, cls, label) => { const e = document.createElement(tag); if (cls) e.className = cls; if (label) e.textContent = label; return e; };
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const nums = {'1':49,'2':50,'3':51,'4':52,'5':53,'6':54,'7':55,'8':56,'9':57,'0':48,'*':42,'#':35};
  const soft = {L:-6,F:-5,R:-7};
  const arrows = {'↑':[-1],'↓':[-2],'←':[-3],'→':[-4],'↖':[-1,-3],'↗':[-1,-4],'↙':[-2,-3],'↘':[-2,-4]};
  const names = {L:'Left soft key',R:'Right soft key',F:'Confirm / fire','↑':'Up','↓':'Down','←':'Left','→':'Right','↖':'Up left','↗':'Up right','↙':'Down left','↘':'Down right'};
  const makeGrid = rows => rows.flatMap((r,y) => r.map((key,x) => key && [key,(x+.06)/3,(y+.07)/rows.length,.88/3,.86/rows.length])).filter(Boolean);
  const layouts = {
    numbers:{name:'Nokia Numbers',size:[234,244],pos:[.03,.96],items:makeGrid([['L','F','R'],['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#']])},
    arrows:{name:'Nokia Arrows',size:[224,218],pos:[.97,.96],items:makeGrid([['L',null,'R'],['↖','↑','↗'],['←','F','→'],['↙','↓','↘']])},
    modern:{name:'Modern',size:[560,184],pos:[.5,.91],items:[['L',.035,.045,.16,.195],['R',.805,.045,.16,.195],['stick',.045,.285,.30,.65],['*',.765,.29,.115,.26],['5',.64,.52,.115,.26],['0',.875,.52,.115,.26],['#',.765,.73,.115,.26]]}
  };
  const defaultGamepad = {'-1':['b12','a1-'],'-2':['b13','a1+'],'-3':['b14','a0-'],'-4':['b15','a0+'],'-5':['b9'],'-6':['b4'],'-7':['b5'],'42':['b2'],'53':['b0'],'48':['b1'],'35':['b3']};
  const padLabel = {0:'A / Cross',1:'B / Circle',2:'X / Square',3:'Y / Triangle',4:'LB / L1',5:'RB / R1',6:'LT / L2',7:'RT / R2',8:'Back / Select',9:'Start / Options',10:'L3',11:'R3',12:'D-pad ↑',13:'D-pad ↓',14:'D-pad ←',15:'D-pad →'};
  function labelPad(code){return code[0]==='b'?(padLabel[code.slice(1)] || 'Button '+(+code.slice(1)+1)):'Axis '+(+code.slice(1,-1)+1)+' '+(code.endsWith('+')?'+':'−');}
  const storeKey = 'pes.workbench.v1';
  function read(){try{return JSON.parse(localStorage.getItem(storeKey))||{};}catch{return {};}}
  function action(parent, text, fn, cls='pfs-action') {const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;}
  function watchPointer(target, start, move, end=()=>{}) {
    let drag=null;
    const stop=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;end(d,e);};
    target.addEventListener('pointerdown',e=>{
      if(drag || e.button!==0) return;
      const data=start(e); if(!data)return;
      drag={...data,id:e.pointerId,px:e.clientX,py:e.clientY};e.preventDefault();e.stopPropagation();target.setPointerCapture(e.pointerId);
    });
    target.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)move(drag,e.clientX-drag.px,e.clientY-drag.py,e);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(event,stop);
  }
  function box(e){const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}
  function rect(e,b){Object.assign(e.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'});}
  function viewBox(b,minW,minH,gap=0){
    const W=Math.max(1,innerWidth-2*gap),H=Math.max(1,innerHeight-2*gap);
    const w=clamp(b.w,Math.min(minW,W),W),h=clamp(b.h,Math.min(minH,H),H);
    return {x:clamp(b.x,gap,gap+W-w),y:clamp(b.y,gap,gap+H-h),w,h};
  }

  window.PESWorkbench={mount({dialog,canvas,setInput,legacyTouch,isOpen}){
    const css=el('link');css.rel='stylesheet';css.href=new URL('pes-workbench.css?v=pes-downloads-1',url);document.head.append(css);
    const data=read();
    const state={scale:'fit',aspect:false,fps:true,locked:!!legacyTouch,advanced:false,opacity:86,enabled:true,dead:.34,...data,panels:{...data.panels},overlays:{...data.overlays},bindings:{...defaultGamepad,...data.bindings}};
    const save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(state));}catch{}};
    const layer=el('div','pwb-layer');document.body.append(layer);
    const toolbar=el('div','pwb-toolbar');toolbar.setAttribute('aria-label','On-screen control layout tools');layer.append(toolbar);
    const mode=el('span','pwb-edit-mode');toolbar.append(mode);
    const toolbarGrip=el('button','pwb-toolbar-grip','⠿');
    toolbarGrip.type='button';toolbarGrip.title='Move layout tools (arrow keys; Home to reset)';
    toolbarGrip.setAttribute('aria-label',toolbarGrip.title);toolbar.prepend(toolbarGrip);
    function toolbarLimits(){
      const {width,height}=toolbar.getBoundingClientRect();
      return {x:Math.max(0,innerWidth-width),y:Math.max(0,innerHeight-height)};
    }
    function placeToolbar(){
      if(toolbar.hidden||!Array.isArray(state.toolbar))return;
      const limit=toolbarLimits(),[x,y]=state.toolbar;
      Object.assign(toolbar.style,{left:clamp(x,0,1)*limit.x+'px',top:clamp(y,0,1)*limit.y+'px',bottom:'auto',translate:'none'});
    }
    function moveToolbar(x,y){
      const limit=toolbarLimits();
      state.toolbar=[clamp(x/Math.max(1,limit.x),0,1),clamp(y/Math.max(1,limit.y),0,1)];
      placeToolbar();
    }
    watchPointer(toolbarGrip,()=>box(toolbar),(d,x,y)=>moveToolbar(d.x+x,d.y+y),save);
    toolbarGrip.addEventListener('keydown',e=>{
      const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(e.key==='Home'){
        delete state.toolbar;toolbar.removeAttribute('style');
      }else if(dirs[e.key]){
        const d=box(toolbar),[x,y]=dirs[e.key];moveToolbar(d.x+x*12,d.y+y*12);
      }else return;
      e.preventDefault();e.stopPropagation();save();
    });
    if(window.ResizeObserver)new ResizeObserver(placeToolbar).observe(toolbar);

    let sequence=0,panelId='',gameCapture=null,captureStatus=null,padStatus='';
    const gameWindow=window.PESDisplay?.window;
    const hud=el('div','pwb-display-hud');
    const full=el('button','pwb-fullscreen');full.type='button';
    const fps=el('output','pwb-fps','— FPS');fps.title='Average completed game paints per second (not display refresh rate)';
    hud.append(full,fps);(gameWindow||layer).append(hud);
    const fullApi=window.PESDisplay;
    if(!fullApi?.toggleFullscreen)full.hidden=true;
    const enterIcon='M8 3H3v5m13-5h5v5m0 8v5h-5M8 21H3v-5';
    const exitIcon='M3 8h5V3m13 5h-5V3m0 18v-5h5M8 21v-5H3';
    let fullscreenIdleTimer=0;
    function showFullscreenControl(){
      hud.classList.remove('pwb-fullscreen-idle');
      clearTimeout(fullscreenIdleTimer);
      if(fullApi?.isFullscreen())fullscreenIdleTimer=setTimeout(()=>{if(fullApi?.isFullscreen())hud.classList.add('pwb-fullscreen-idle');},2000);
    }
    for(const event of ['pointermove','pointerdown','touchstart'])document.addEventListener(event,()=>{if(fullApi?.isFullscreen())showFullscreenControl();},{capture:true,passive:true});
    function updateFullscreenButton(){
      const on=!!fullApi?.isFullscreen();hud.classList.toggle('pwb-is-fullscreen',on);
      if(on)showFullscreenControl();else{clearTimeout(fullscreenIdleTimer);hud.classList.remove('pwb-fullscreen-idle');}
      full.setAttribute('aria-pressed',String(on));full.title=on?'Exit fullscreen':'Fullscreen';full.setAttribute('aria-label',full.title);
      full.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(on?exitIcon:enterIcon)+'"/></svg>';
    }
    full.addEventListener('click',()=>fullApi.toggleFullscreen().catch(err=>console.warn('Could not change fullscreen:',err)));
    window.addEventListener('pesfullscreenchange',updateFullscreenButton);
    updateFullscreenButton();
    let fpsTimer=0;
    const paints=()=>window.e23?.frames||0;
    function updateFpsVisibility(){
      const show=state.fps&&!document.hidden&&!window.PESDisplay?.isFullscreen?.();
      fps.hidden=!show;
      if(!show){clearInterval(fpsTimer);fpsTimer=0;return;}
      if(fpsTimer)return;
      let previous=paints(),last=performance.now(),average=null;
      fps.textContent='— FPS';
      fpsTimer=setInterval(()=>{
        const now=performance.now(), count=paints();
        if(count){
          const rate=Math.max(0,count-previous)*1000/(now-last);
          average=average===null||rate===0?rate:.7*average+.3*rate;
          const text=Math.round(average)+' FPS';
          if(fps.textContent!==text)fps.textContent=text;
        }
        previous=count;last=now;
      },2000);
    }
    window.addEventListener('pesfullscreenchange',updateFpsVisibility);
    document.addEventListener('visibilitychange',updateFpsVisibility);
    const regions={};
    const contacts=new Map();
    const lockBtn=action(toolbar,'',()=>{state.locked=!state.locked;clearContacts();layoutAll();save();canvas.focus({preventScroll:true});},'pwb-toggle');
    const detailBtn=action(toolbar,'',()=>{state.advanced=!state.advanced;layoutAll();save();},'pwb-toggle');
    function groupSize(id){
      const def=layouts[id],o=state.overlays[id];
      if(o.box)return viewBox(o.box,105,100);
      const w=Math.min(def.size[0],innerWidth*.94),h=Math.min(def.size[1],innerHeight*.55);
      return {x:(innerWidth-w)*def.pos[0],y:Math.max(0,(innerHeight-h-34)*def.pos[1]),w,h};
    }
    function freeButton(b){return viewBox(b,27,25);}
    function placeAll(id){
      const rg=regions[id],o=state.overlays[id],g=groupSize(id);
      rect(rg.root,g);
      for(const {spec,wrap} of rg.buttons){
        const [k,x,y,w,h]=spec;
        const v=o.keys?.[k];
        let bb={x:g.x+(v?.[0]??x)*g.w,y:g.y+(v?.[1]??y)*g.h,w:(v?.[2]??w)*g.w,h:(v?.[3]??h)*g.h};
        if(v) bb=freeButton(bb);
        rect(wrap,{...bb,x:bb.x-g.x,y:bb.y-g.y});
        wrap.style.setProperty('--key-font',clamp(Math.min(bb.w,bb.h)*.48,11,43)+'px');
      }
    }
    function layoutAll(){
      layer.dataset.locked=String(state.locked);layer.dataset.advanced=String(state.advanced);
      layer.style.setProperty('--pwb-opacity',clamp(+state.opacity||86,25,100)/100);
      const visible=Object.keys(layouts).filter(id=>state.overlays[id].visible);
      toolbar.hidden=!visible.length;
      placeToolbar();
      mode.textContent=state.locked?'Ready to play':'Editing layouts';
      lockBtn.textContent=state.locked?'Unlock layouts':'Lock & play';
      lockBtn.setAttribute('aria-pressed',String(state.locked));
      detailBtn.hidden=state.locked;detailBtn.textContent=state.advanced?'Per-key: on':'Per-key: off';detailBtn.setAttribute('aria-pressed',String(state.advanced));
      for(const id of Object.keys(layouts)){
        const reg=regions[id];reg.root.hidden=!visible.includes(id);
        for(const {surface} of reg.buttons)surface.disabled=!state.locked;
        if(!reg.root.hidden)placeAll(id);
      }
    }
    function sendSet(source, keys){setInput(source,keys);}
    function stopContact(source){const reset=contacts.get(source);if(reset){contacts.delete(source);reset();}sendSet(source,[]);}
    function clearContacts(){for(const source of contacts.keys())stopContact(source);}
    function playButton(surface,key){
      const id='screen:'+ ++sequence;
      const stick=key==='stick';
      const thumb=stick?el('span','pwb-thumb'):null;
      if(thumb)surface.append(thumb);
      const discrete=arrows[key]||[soft[key]??nums[key]];
      function update(source,e){
        if(!stick){sendSet(source,discrete);return;}
        const b=box(surface),halfX=Math.max(1,b.w/2),halfY=Math.max(1,b.h/2);
        let x=(e.clientX-b.x-halfX)/halfX,y=(e.clientY-b.y-halfY)/halfY;
        const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}
        thumb.style.transform=`translate(${x*halfX*.54}px,${y*halfY*.54}px)`;
        sendSet(source,m<.24?[]:[...(Math.abs(x)>.24?[x<0?-3:-4]:[]),...(Math.abs(y)>.24?[y<0?-1:-2]:[])]);
      }
      watchPointer(surface,e=>{
        if(!state.locked||isOpen())return;
        const source=id+':'+e.pointerId;
        contacts.set(source,()=>{surface.classList.remove('pressed');if(thumb)thumb.style.transform='';});
        surface.classList.add('pressed');canvas.focus({preventScroll:true});update(source,e);return {source};
      },(d,x,y,e)=>{if(contacts.has(d.source)&&stick)update(d.source,e);},d=>stopContact(d.source));
      surface.addEventListener('keydown',e=>{
        if(!state.locked||isOpen())return;
        const dir={'ArrowUp':-1,'ArrowDown':-2,'ArrowLeft':-3,'ArrowRight':-4};
        const keys=stick?(dir[e.code]?[dir[e.code]]:null):(['Space','Enter'].includes(e.code)?discrete:null);
        if(!keys)return;e.preventDefault();e.stopPropagation();const k=id+':key:'+e.code;
        contacts.set(k,()=>surface.classList.remove('pressed'));surface.classList.add('pressed');sendSet(k,keys);
      });
      surface.addEventListener('keyup',e=>{const k=id+':key:'+e.code;if(!contacts.has(k))return;e.preventDefault();e.stopPropagation();stopContact(k);});
      surface.addEventListener('blur',()=>{for(const k of contacts.keys())if(k.startsWith(id+':key:'))stopContact(k);});
    }
    for(const [id,def] of Object.entries(layouts)){
      const o=state.overlays[id]={visible:id==='arrows'&&!!legacyTouch&&!data.overlays,box:null,keys:{},...state.overlays[id]};
      const root=el('div','pwb-region');root.dataset.layout=id;root.setAttribute('aria-label',def.name);layer.insertBefore(root,toolbar);
      const frame=el('div','pwb-frame');root.append(frame);
      const move=el('div','pwb-group-drag','⠿ '+def.name);move.title='Drag the whole layout';root.append(move);
      const grip=el('div','pwb-group-size');grip.title='Resize or stretch layout';root.append(grip);
      const buttons=def.items.map(spec=>{
        const key=spec[0],wrap=el('div','pwb-key');wrap.dataset.key=key;root.append(wrap);
        const surface=el('button','pwb-key-face'+(key==='stick'?' pwb-stick':'')+(key in soft?' pwb-soft':''),key==='stick'?'':key);
        surface.type='button';surface.setAttribute('aria-label',key==='stick'?'Virtual analog stick':names[key]||'Keypad '+key);wrap.append(surface);playButton(surface,key);
        const mover=el('div','pwb-key-drag','⠿');mover.title='Move this control';wrap.append(mover);
        const handle=el('div','pwb-key-size');handle.title='Resize this control';wrap.append(handle);
        const start=()=>!state.locked&&state.advanced?box(wrap):null;
        const change=(d,x,y,resize)=>{
          const b=freeButton({x:d.x+(resize?0:x),y:d.y+(resize?0:y),w:d.w+(resize?x:0),h:d.h+(resize?y:0)}),g=groupSize(id);
          o.keys[key]=[(b.x-g.x)/g.w,(b.y-g.y)/g.h,b.w/g.w,b.h/g.h];placeAll(id);
        };
        watchPointer(mover,start,(d,x,y)=>change(d,x,y,false),save);
        watchPointer(handle,start,(d,x,y)=>change(d,x,y,true),save);
        return {spec,wrap,surface};
      });
      regions[id]={root,buttons};
      const start=()=>!state.locked?box(root):null;
      const groupChange=(d,x,y,resize)=>{o.box=viewBox({x:d.x+(resize?0:x),y:d.y+(resize?0:y),w:d.w+(resize?x:0),h:d.h+(resize?y:0)},105,100);placeAll(id);};
      watchPointer(move,start,(d,x,y)=>groupChange(d,x,y,false),save);
      watchPointer(grip,start,(d,x,y)=>groupChange(d,x,y,true),save);
    }

    function arrangePanel(saved=state.panels[panelId]){
      if(!dialog.open || !saved)return;
      rect(dialog,viewBox(saved,265,210,8));
    }
    function panel(header){
      const grip=el('span','pwb-panel-size');grip.title='Resize options window';dialog.append(grip);
      const adjust=(d,x,y,resize)=>{state.panels[panelId]=viewBox({x:d.x+(resize?0:x),y:d.y+(resize?0:y),w:d.w+(resize?x:0),h:d.h+(resize?y:0)},265,210,8);arrangePanel();};
      watchPointer(header,e=>!e.target.closest('button')?box(dialog):null,(d,x,y)=>adjust(d,x,y,false),save);
      grip.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        e.preventDefault();e.stopPropagation();
        const d=box(dialog),x=e.clientX,y=e.clientY,id=e.pointerId,controller=new AbortController();
        const opts={capture:true,signal:controller.signal};
        window.addEventListener('pointermove',m=>{if(m.pointerId===id)adjust(d,m.clientX-x,m.clientY-y,true);},opts);
        window.addEventListener('pointerup',m=>{if(m.pointerId===id){adjust(d,m.clientX-x,m.clientY-y,true);controller.abort();save();}},opts);
        window.addEventListener('pointercancel',m=>{if(m.pointerId===id){controller.abort();save();}},opts);
        window.addEventListener('blur',()=>{controller.abort();save();},opts);
        grip.setPointerCapture(id);
      });
      const reset=action(header,'↺',()=>{delete state.panels[panelId];dialog.removeAttribute('style');save();});reset.title='Reset settings window size and position';reset.setAttribute('aria-label',reset.title);
    }
    function openPanel(id){
      panelId=id;dialog.removeAttribute('style');clearContacts();sendSet('gamepad',[]);
      if(state.panels[id])arrangePanel();
    }
    for(const event of ['resize','pesfullscreenchange']) window.addEventListener(event,()=>{layoutAll();arrangePanel();});
    window.addEventListener('blur',()=>{clearContacts();padReady=false;});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){clearContacts();padReady=false;sendSet('gamepad',[]);}});
    dialog.addEventListener('close',()=>{gameCapture=null;padReady=false;});

    function applyDisplay(){window.PESDisplay?.setScaling?.(state.scale,state.aspect);updateFpsVisibility();}
    function option(parent,title,field){const row=el('label','pfs-row');row.append(el('span','',title),field);parent.append(row);return row;}
    function check(parent,title,key,fn){const f=el('input');f.type='checkbox';f.checked=!!state[key];option(parent,title,f);f.onchange=()=>{state[key]=f.checked;fn?.();save();};return f;}
    function range(parent,title,key,min,max,step,fn){const f=el('input');f.type='range';Object.assign(f,{min,max,step,value:state[key]});option(parent,title,f);f.oninput=()=>{state[key]=+f.value;fn?.();save();};}
    function display(parent){
      const field=el('select');for(const [v,t] of [['stretch','Stretch to Fill'],['fit','Fit'],['crop','Crop to Fill']]){const o=el('option','',t);o.value=v;field.append(o);}
      field.value=state.scale;option(parent,'Display scaling',field);field.onchange=()=>{state.scale=field.value;applyDisplay();save();};
      check(parent,'Lock Aspect Ratio', 'aspect',applyDisplay);
      check(parent,'Show FPS','fps',updateFpsVisibility);
      const api=window.PESDisplay;
      if(api?.toggleFullscreen){
        const fullscreen=action(parent,api.isFullscreen()?'Exit fullscreen':'Fullscreen',()=>{
          dialog.close();
          api.toggleFullscreen().catch(err=>console.warn('Could not change fullscreen:',err));
        });
        fullscreen.setAttribute('aria-pressed',String(api.isFullscreen()));
      }

      parent.append(el('p','pfs-note','Fit can show black bars. Crop fills the window without stretching. Aspect lock preserves the window’s current shape while resizing; it does not change how the picture is scaled.'));
    }
    function overlays(parent){
      parent.append(el('p','pfs-note','Show any layout, then close settings to move or resize it over or beside the game. Turn on Per-key to edit individual controls; select Lock & play to use them.'));
      for(const [id,def] of Object.entries(layouts)){
        const row=el('div','pfs-row'),o=state.overlays[id],pair=el('div','pwb-pair');row.append(el('span','',def.name),pair);
        const a=action(pair,o.visible?'Hide':'Show',()=>{o.visible=!o.visible;if(o.visible)state.locked=false;clearContacts();a.textContent=o.visible?'Hide':'Show';a.setAttribute('aria-pressed',String(o.visible));layoutAll();save();});
        a.setAttribute('aria-label','Show or hide '+def.name);a.setAttribute('aria-pressed',String(o.visible));
        const b=action(pair,'Reset',()=>{o.box=null;o.keys={};layoutAll();save();});b.setAttribute('aria-label','Reset '+def.name+' layout');parent.append(row);
      }
      range(parent,'Control opacity','opacity',25,100,1,layoutAll);
    }
    function statusText(){if(captureStatus&&captureStatus.isConnected)captureStatus.textContent=padStatus;}
    function resetCapture(){if(gameCapture){gameCapture.button.textContent=gameCapture.text;gameCapture=null;return true;}return false;}
    const bindingLabel=key=>(state.bindings[key]||[]).map(labelPad).join(' / ')||'Unbound';
    function gamepadSettings(parent){
      captureStatus=el('p','pfs-note');captureStatus.setAttribute('role','status');parent.append(captureStatus);statusText();
      check(parent,'Enable gamepad','enabled',()=>{sendSet('gamepad',[]);padReady=false;});
      range(parent,'Stick dead zone','dead',.15,.7,.01,()=>{sendSet('gamepad',[]);padReady=false;});
      parent.append(el('p','pfs-note','To bind, release all controls, then press a button or move a stick. Escape cancels. Left-stick and D-pad both work by default.'));
    }
    function bindButton(parent,key,name,cancelKeyboard){
      const b=action(parent,bindingLabel(key),()=>{cancelKeyboard();resetCapture();gameCapture={button:b,key,text:b.textContent,armed:false};b.textContent='Press button / move stick…';});
      b.classList.add('pwb-pad-bind');b.dataset.padBinding=key;b.setAttribute('aria-label','Bind controller: '+name);return b;
    }
    function refreshBindings(){dialog.querySelectorAll('[data-pad-binding]').forEach(b=>{b.textContent=bindingLabel(b.dataset.padBinding);});}
    function padButtons(parent){
      action(parent,'Reset gamepad bindings',()=>{gameCapture=null;state.bindings={...defaultGamepad};refreshBindings();padReady=false;save();});
      action(parent,'Clear selected binding',()=>{if(gameCapture){state.bindings[gameCapture.key]=[];gameCapture=null;refreshBindings();save();}});
    }
    let padReady=false,activePad=null;
    function signals(p,limit){
      const live=new Map();
      p.buttons.forEach((b,i)=>{if(b.pressed||b.value>.58)live.set('b'+i,1+(b.value||0));});
      p.axes.forEach((a,i)=>{if(Math.abs(a)>limit)live.set('a'+i+(a<0?'-':'+'),Math.abs(a));});
      return live;
    }
    function tick(t){
      let p=null;
      try{const connected=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected);p=connected.find(p=>p.index===activePad)||connected[0];}catch{}
      if(p?.index!==activePad){activePad=p?.index;padReady=false;}
      const status=p?'Connected: '+p.id:typeof navigator.getGamepads==='function'?'No gamepad detected. Connect one and press a button with this tab active.':'This browser does not expose gamepad input.';
      if(status!==padStatus){padStatus=status;statusText();}
      if(gameCapture&&!gameCapture.button.isConnected)gameCapture=null;
      if(gameCapture&&p&&isOpen()&&!document.hidden){
        const live=signals(p,.62);
        if(!gameCapture.armed){if(!live.size)gameCapture.armed=true;}
        else if(live.size){
          const next=[...live].sort((a,b)=>b[1]-a[1])[0][0],target=String(gameCapture.key);
          for(const k of Object.keys(state.bindings))if(k!==target && state.bindings[k].includes(next))state.bindings[k]=state.bindings[k].filter(v=>v!==next);
          state.bindings[target]=[next];gameCapture=null;refreshBindings();save();
        }
      }
      if(!p||!state.enabled||isOpen()||document.hidden||!document.hasFocus()){padReady=false;sendSet('gamepad',[]);}
      else {
        const live=signals(p,state.dead);
        if(!live.size)padReady=true;
        sendSet('gamepad',padReady?Object.entries(state.bindings).filter(([,v])=>v.some(k=>live.has(k))).map(([k])=>+k):[]);
      }
      requestAnimationFrame(tick);
    }
    layoutAll();applyDisplay();requestAnimationFrame(tick);
    return {display,overlays,panel,openPanel,gamepadSettings,bindButton,padButtons,resetCapture,clearContacts};
  }};
})();
