/* Floating settings for the PES browser shell. */
(() => {
  'use strict';
  const canvas = document.querySelector('#game');
  if (!canvas) return;
  const src = document.currentScript.src;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('pes-settings.css?v=ayenaye-downloads-1', src); document.head.append(css);
  const icon = new URL('settings-ball.webp', src).href;
  const $ = (tag, text, cls) => {const el = document.createElement(tag); if (text) el.textContent = text; if (cls) el.className = cls; return el;};
  const storage = 'pes.floating-settings.v1';
  const read = () => {try {return JSON.parse(localStorage.getItem(storage)) || {};} catch {return {};}};
  const defaults = {motion:'system',speed:100,bounce:90,spin:true,throwing:true,remember:true,big:false,hover:true,contacts:true,
    touch:false,left:false,mirror:false,theme:'stadium',pixels:'pixelated',brightness:100,contrast:100,saturation:100,temperature:0,vision:'none',shadow:true,round:true};
  const keys = {ArrowUp:-1,ArrowDown:-2,ArrowLeft:-3,ArrowRight:-4,Enter:-5,KeyB:-6,KeyN:-7,KeyQ:49,KeyW:50,KeyE:51,KeyA:52,KeyI:53,KeyD:54,KeyX:55,KeyS:56,KeyC:57,KeyJ:48,KeyK:42,KeyO:35};
  const actions = {'Move up':-1,'Move down':-2,'Move left':-3,'Move right':-4,'Confirm / fire':-5,'Left soft key':-6,'Right soft key':-7,'Keypad 1':49,'Keypad 2':50,'Keypad 3':51,'Keypad 4':52,'Keypad 5':53,'Keypad 6':54,'Keypad 7':55,'Keypad 8':56,'Keypad 9':57,'Keypad 0':48,'Keypad *':42,'Keypad #':35};
  const saved = read(); let cfg = {...defaults,...saved.options}, binds = {...keys,...saved.keys};
  const netQuery = new URLSearchParams(location.search);
  const urlLead = netQuery.get('netlead');
  cfg.onlineLead = ['0','1','2','3'].includes(String(cfg.onlineLead)) ? String(cfg.onlineLead) : '3';
  cfg.onlineStats = cfg.onlineStats === true;
  let nextLead = ['0','1','2','3'].includes(urlLead) ? urlLead : cfg.onlineLead;
  window.E23InputBufferChoice = () => Number(nextLead);
  let showNetStats = netQuery.get('netstats') === '1' || cfg.onlineStats;
  window.PESNetStats?.setEnabled?.(showNetStats);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => cfg.motion==='off' || (cfg.motion==='system' && reduce.matches);
  const root = $('div', '', 'pfs'); root.dataset.pesSettings='';
  const dialog = $('dialog','','pfs-dialog'); dialog.setAttribute('aria-labelledby','pfs-title'); root.append(dialog);
  document.body.append(root);
  const balls = ['Controls','Graphics','Cheers','PES'].map((title,i) => {
    const btn = $('button','','pfs-ball pfs-ball-'+i); btn.type='button'; btn.setAttribute('aria-haspopup','dialog');
    const img=$('img'); img.src=i===2?new URL('cheers-ball.webp',src).href:icon; img.alt=''; img.draggable=false;
    const label=$('span',title); btn.append(img,label); root.append(btn);
    const old=cfg.remember && saved.positions?.[i];
    return {btn,img,title,i,x:old?.[0]*innerWidth || ((i===1||i===3)?innerWidth-49:49),y:old?.[1]*innerHeight || innerHeight*[.27,.73,.67,.31][i], vx:[73,-61,62,-66][i],vy:[56,-48,-58,51][i],ang:0,impact:0,grab:null,suppress:0};
  });
  let active=null, capture=null, park=null, lastSave=0;
  const save = () => {try {localStorage.setItem(storage,JSON.stringify({options:cfg,keys:binds,positions:cfg.remember?balls.map(b=>[b.x/Math.max(1,innerWidth),b.y/Math.max(1,innerHeight)]):null}));} catch {}};
  const held=new Map(),outputKeys=new Set();let bridge=null,nativeKeys={};
  function setInput(source,keys){
    if(keys.length)held.set(source,keys);else held.delete(source);
    if(!bridge)return;const next=new Set([...held.values()].flat());
    for(const k of outputKeys)if(!next.has(k)){bridge.up(k);outputKeys.delete(k);}
    for(const k of next)if(!outputKeys.has(k)){bridge.down(k);outputKeys.add(k);}
  }
  function releaseAll(){held.clear();setInput('all',[]);}
  window.addEventListener('blur',releaseAll);
  function keyFor(code,native){const k=Object.hasOwn(binds,code)?binds[code]:native;return k==null?undefined:cfg.mirror?(k===-3?-4:k===-4?-3:k):k;}
  window.PESSettings={keyFor,onlineLead:()=>Number(nextLead),attachBridge(io,fallback){releaseAll();bridge=io;nativeKeys=fallback||{};}};
  window.addEventListener('keydown',e=>{
    if(!bridge||active||e.target.closest?.('button,dialog,input,select,textarea,[contenteditable]')||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=keyFor(e.code,nativeKeys[e.code]);if(k===undefined)return;e.preventDefault();if(!e.repeat)setInput('keyboard:'+e.code,[k]);
  });
  window.addEventListener('keyup',e=>{const source='keyboard:'+e.code;if(held.has(source)){e.preventDefault();setInput(source,[]);}});
  const themes={stadium:'#101913',midnight:'#0d1425',graphite:'#151619',retro:'#252015',high:'#000'};
  function apply(){
    document.body.classList.add('pfs-theme'); document.body.style.setProperty('--pfs-back',themes[cfg.theme]||themes.stadium);
    const win=document.querySelector('.pes-window'); if(win){win.classList.toggle('pfs-flat',!cfg.shadow); win.classList.toggle('pfs-square',!cfg.round);}
    canvas.style.imageRendering=cfg.pixels==='smooth'?'auto':'pixelated';
    const neutralColor = +cfg.brightness===100 && +cfg.contrast===100 && +cfg.saturation===100 && !+cfg.temperature && cfg.vision==='none';
    canvas.style.filter=neutralColor?'none':`brightness(${cfg.brightness}%) contrast(${cfg.contrast}%) saturate(${cfg.saturation}%) ${cfg.temperature>0?`sepia(${cfg.temperature/100})`:cfg.temperature<0?`sepia(${-cfg.temperature/150}) hue-rotate(168deg)`:''} ${cfg.vision==='mono'?'grayscale(1)':cfg.vision==='crisp'?'contrast(1.23) saturate(1.2)':''}`;
    root.classList.toggle('pfs-big',cfg.big);
  }
  const display = () => window.PESDisplay?.window || document.querySelector('.pes-window') || canvas;
  function parkDisplay(on){
    const w=display(); if(on && w.classList.contains('pes-window') && !park){park=w; w.classList.add('pfs-tight');}
    else if(!on && park){park.classList.remove('pfs-tight'); park=null;}
  }
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function bounds(){
    const w=innerWidth,h=innerHeight, r=Math.min(cfg.big?45:37, (w-4)/4, (h-4)/4);
    root.style.setProperty('--pfs-size',r*2+'px');
    if(window.PESDisplay?.isFullscreen?.()) {parkDisplay(false);return {r,w,h,block:null};}
    // Preserve a usable corridor on compact screens where the default display fills the viewport.
    parkDisplay(w<550 && h<740);
    const el=display(), rect=getComputedStyle(el).visibility==='hidden'?null:el.getBoundingClientRect();
    let block=rect && rect.width && rect.height ? {l:rect.left-r-3,r:rect.right+r+3,t:rect.top-r-3,b:rect.bottom+r+3}:null;
    if(block && block.l<=r && block.r>=w-r && block.t<=r && block.b>=h-r && el.classList.contains('pes-window') && !park){parkDisplay(true); const q=el.getBoundingClientRect();block={l:q.left-r-3,r:q.right+r+3,t:q.top-r-3,b:q.bottom+r+3};}
    return {r,w,h,block};
  }
  function rebound(b,axis,side){
    const a=axis==='x'?'vx':'vy',other=axis==='x'?'vy':'vx';
    b[a]=side*clamp(Math.abs(b[a])*(cfg.bounce/100+Math.random()*.16),23,570);
    b[other]=clamp(b[other]+(Math.random()-.5)*24,-570,570); b.impact=1;
  }

  // Match the visible button/stick hit areas, including individually moved keys.
  let controlBoxes=null;
  function visibleControls(){
    if(controlBoxes)return controlBoxes;
    controlBoxes=Array.from(document.querySelectorAll('.pwb-region:not([hidden]) .pwb-key-face, .pwb-toolbar:not([hidden])'))
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight);
    return controlBoxes;
  }
  function avoidControls(b,world){
    const pad=world.r+2,rects=visibleControls().map(r=>({l:r.left-pad,r:r.right+pad,t:r.top-pad,b:r.bottom+pad}));
    const inside=(x,y,r)=>x>r.l&&x<r.r&&y>r.t&&y<r.b;
    if(!rects.some(r=>inside(b.x,b.y,r)))return;
    const x0=b.x,y0=b.y;
    const xs=[x0,...rects.flatMap(r=>[r.l,r.r])],ys=[y0,...rects.flatMap(r=>[r.t,r.b])];
    let best=null,dist=Infinity;
    function consider(x,y,keepClearOfGame){
      const q={...b,x,y};
      if(keepClearOfGame)fit(q,world);
      else{
        q.x=clamp(x,pad,Math.max(pad,innerWidth-pad));
        q.y=clamp(y,pad,Math.max(pad,innerHeight-pad));
      }
      const d=(q.x-x0)**2+(q.y-y0)**2;
      if(d>=dist||rects.some(r=>inside(q.x,q.y,r)))return;
      best=q;dist=d;
    }
    // First search the nearest horizontal/vertical escape. Try corner escapes for overlapping layouts.
    for(const x of xs)consider(x,y0,true);
    for(const y of ys)consider(x0,y,true);
    if(!best)for(const x of xs)for(const y of ys)consider(x,y,true);
    if(!best){
      for(const x of xs)consider(x,y0,false);
      for(const y of ys)consider(x0,y,false);
      if(!best)for(const x of xs)for(const y of ys)consider(x,y,false);
    }
    if(!best)return;
    const dx=best.x-x0,dy=best.y-y0;
    b.x=best.x;b.y=best.y;
    if(still())return;
    if(Math.abs(dx)>.01){const sign=Math.sign(dx);if(b.vx*sign<=0)rebound(b,'x',sign);}
    if(Math.abs(dy)>.01){const sign=Math.sign(dy);if(b.vy*sign<=0)rebound(b,'y',sign);}
  }
  function fit(b,world,bounce=false){
    const {r,w,h,block:k}=world; const l=r+2,t=r+2,rr=w-r-2,bb=h-r-2;
    if(b.x<l || b.x>rr){const d=b.x<l?1:-1;b.x=clamp(b.x,l,rr); if(bounce&&b.vx*d<0)rebound(b,'x',d);}
    if(b.y<t || b.y>bb){const d=b.y<t?1:-1;b.y=clamp(b.y,t,bb); if(bounce&&b.vy*d<0)rebound(b,'y',d);}
    if(!k || b.x<=k.l||b.x>=k.r||b.y<=k.t||b.y>=k.b) return;
    const exits=[[b.x-k.l,'x',k.l,-1,k.l>=l],[k.r-b.x,'x',k.r,1,k.r<=rr],[b.y-k.t,'y',k.t,-1,k.t>=t],[k.b-b.y,'y',k.b,1,k.b<=bb]].filter(e=>e[4]).sort((a,b)=>a[0]-b[0]);
    const e=exits[0]; if(e){b[e[1]]=e[2];if(bounce&&b[e[1]==='x'?'vx':'vy']*e[3]<0)rebound(b,e[1],e[3]);}
  }
  function paint(b){ b.btn.style.transform=`translate3d(${b.x}px,${b.y}px,0) translate(-50%,-50%)`;
    const hit=still()?0:b.impact; b.img.style.transform=`rotate(${cfg.spin?b.ang:0}deg) scale(${1+hit*.10},${1-hit*.09})`; }
  function moving(b){return !active && !still() && !b.grab && !(cfg.hover && b.btn.matches(':hover')) && !b.btn.matches(':focus-visible');}
  function pair(world){
    if(!cfg.contacts||active||still()||balls.some(b=>b.grab))return;
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++)collide(balls[i],balls[j],world);
  }
  function collide(a,b,world){
    const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y), gap=world.r*2+2;
    if(d>=gap) return; const nx=d<.001?1:x/d,ny=d<.001?0:y/d;
    const ma=moving(a),mb=moving(b); if(!ma&&!mb)return;
    const p=(gap-d)/(ma&&mb?2:1); if(ma){a.x-=nx*p;a.y-=ny*p;} if(mb){b.x+=nx*p;b.y+=ny*p;}
    const q=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny; if(q>0){const j=q*(ma&&mb?1:1.55);if(ma){a.vx-=j*nx;a.vy-=j*ny;}if(mb){b.vx+=j*nx;b.vy+=j*ny;} a.impact=b.impact=1;}
    fit(a,world);fit(b,world);
  }
  let prev=performance.now(),ballFrame=0;
  function syncBallAnimation(){
    const show=!document.hidden&&!window.PESDisplay?.isFullscreen?.();
    if(!show){cancelAnimationFrame(ballFrame);ballFrame=0;return;}
    if(!ballFrame){prev=performance.now();ballFrame=requestAnimationFrame(frame);}
  }
  function frame(now){
    const dt=Math.min(.032,(now-prev)/1000);prev=now;
    const world=bounds();
    for(const b of balls){
      if(moving(b)){
        const pace=cfg.speed/100; const speed=Math.hypot(b.vx,b.vy);
        if(speed>130){const drag=Math.pow(.48,dt);b.vx*=drag;b.vy*=drag;} else if(speed<54){if(speed<1){b.vx=57;b.vy=b.i?-40:40;}else{b.vx*=1+dt*1.9;b.vy*=1+dt*1.9;}}
        const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*dt*pace/7));
        for(let i=0;i<n;i++){b.x+=b.vx*dt*pace/n;b.y+=b.vy*dt*pace/n;fit(b,world,true);}
        b.ang=(b.ang+b.vx*dt*pace*.57)%360;
      }
      b.impact=Math.max(0,b.impact-dt*5); fit(b,world);
    }
    pair(world);
    controlBoxes=null;
    if(!active)for(const b of balls)if(!b.grab)avoidControls(b,world);
    balls.forEach(paint);
    if(now-lastSave>1600){lastSave=now;if(cfg.remember&&!document.hidden)save();}
    ballFrame=requestAnimationFrame(frame);
  }
  for(const b of balls){
    const btn=b.btn;
    btn.addEventListener('pointerdown',e=>{if(e.button!==0||active||b.grab)return;btn.setPointerCapture(e.pointerId);b.grab={id:e.pointerId,x:e.clientX,y:e.clientY,ox:b.x-e.clientX,oy:b.y-e.clientY,last:performance.now(),vx:0,vy:0,moved:false};});
    btn.addEventListener('pointermove',e=>{
      const g=b.grab;if(!g||g.id!==e.pointerId||!cfg.throwing)return;
      if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>6)g.moved=true;if(!g.moved)return;
      const nextX=e.clientX+g.ox,nextY=e.clientY+g.oy,now=performance.now(),dt=Math.max(.012,(now-g.last)/1000);
      g.vx=clamp((nextX-b.x)/dt,-530,530);g.vy=clamp((nextY-b.y)/dt,-530,530);g.last=now;
      b.x=nextX;b.y=nextY;fit(b,bounds());paint(b);
    });
    function drop(e){const g=b.grab;if(!g||g.id!==e.pointerId)return;b.grab=null;
      if(g.moved){b.suppress=performance.now()+380; const fresh=e.type==='pointerup'&&performance.now()-g.last<145;
        b.vx=fresh?clamp(g.vx/Math.max(.65,cfg.speed/100),-560,560):57; b.vy=fresh?clamp(g.vy/Math.max(.65,cfg.speed/100),-560,560):-41;save();}
    }
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(ev,drop);
    btn.addEventListener('click',e=>{if(e.detail&&performance.now()<b.suppress)return;open(b);});
    // Native button activation must not also fire the game action.
    for(const ev of ['keydown','keyup'])btn.addEventListener(ev,e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
  }
  function set(key,val,out){cfg[key]=val;if(key==='onlineLead'){nextLead=val;save();return;}if(key==='onlineStats'){showNetStats=val;window.PESNetStats?.setEnabled?.(showNetStats);save();return;}if(out)out.textContent=val+'%';apply();save();}
  function row(box,key,name,type,values){
    const line=$('label','','pfs-row'), title=$('span',name);line.append(title);box.append(line);
    let field, out;
    if(type==='select'){field=$('select'); for(const [v,t] of values){const o=$('option',t);o.value=v;field.append(o);}field.value=key==='onlineLead'?nextLead:cfg[key];field.addEventListener('change',()=>set(key,field.value));}
    else if(type==='toggle'){field=$('input');field.type='checkbox';field.checked=key==='onlineStats'?showNetStats:cfg[key];field.addEventListener('change',()=>set(key,field.checked));}
    else {field=$('input');field.type='range';[field.min,field.max,field.step]=values;field.value=cfg[key];out=$('output',cfg[key]+'%');title.append(out);field.addEventListener('input',()=>set(key,+field.value,out));}
    line.append(field);
  }
  const group = (parent,title)=>{const box=$('section','','pfs-group');box.append($('h3',title));parent.append(box);return box;};
  function button(parent,text,fn){const b=$('button',text,'pfs-action');b.type='button';b.addEventListener('click',fn);parent.append(b);return b;}
  function labelFor(k){return k.replace(/^Key(?=[A-Z]$)/,'').replace(/^Digit/,'').replace('Arrow','').replace(/^Space$/,'Spacebar');}

  // Add future PES titles here and put their JARs beside this script.
  const pesGames = [["eFootball 23", "efootball23-java-by-ayenaye.jar", "https://efootball23-java.ayenaye.workers.dev/", "e23-low-memory-hud-stamina-1"], ["PES 2016", "PES2016_Online.jar", "https://pes2016-java.ayenaye.workers.dev/", "jar-match-load-fix-1"]];
  const emulators = [
    ['KEmulator · Windows', 'https://github.com/shinovon/KEmulator/releases/latest'],
    ['J2ME Loader · Android', 'https://github.com/nikita36078/J2ME-Loader/releases/latest'],
  ];
  function external(a,url){a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function pesDownloads(body){
    const games=group(body,'PES games'); const list=$('ul','','pfs-downloads'); games.append(list);
    for(const [title,file,website,version] of pesGames){
      const item=$('li');
      const actions=$('div','','pfs-download-actions');
      const download=$('a','Download .jar','pfs-action');
      download.href=new URL(file+'?v='+version,src);
      download.download=file;
      download.setAttribute('aria-label','Download '+title+' JAR');
      const site=external($('a','Website ↗','pfs-action'),website);
      site.setAttribute('aria-label','Visit '+title+' website (opens in new tab)');
      actions.append(download,site);
      item.append($('span',title),actions);
      list.append(item);
    }
    const players=group(body,'Java ME emulators');const links=$('ul','','pfs-downloads');players.append(links);
    for(const [title,url] of emulators){const item=$('li');const a=external($('a','Downloads ↗','pfs-action'),url);a.setAttribute('aria-label','Download '+title+' (opens in new tab)');item.append($('span',title),a);links.append(item);}
  }
  const socials = [
    ['YouTube','https://www.youtube.com/channel/UClMDGcXmg2I1ILNwPaFOeZA/','#ff5353','<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9v6l6-3z" fill="#101921"/>'],
    ['Facebook','https://www.facebook.com/profile.php?id=61563302035742','#79acff','<path d="M14 22v-9h3l.5-3.5H14V7.2c0-1 .3-1.7 1.8-1.7H18V2.4c-.4-.1-1.4-.4-2.8-.4-2.9 0-4.8 1.7-4.8 4.9v2.6H7V13h3.4v9z"/>'],
    ['X','https://x.com/iAyenaye','#f0f4f6','<path d="M3 3h5l13 18h-5z M21 3 3 21" fill="none" stroke="currentColor" stroke-width="1.7"/>'],
    ['Instagram','https://www.instagram.com/iayenaye/','#ff8cbd','<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.7" r="1.2"/>'],
    ['TikTok','https://www.tiktok.com/@iayenaye','#84f1e8','<path d="M14 2h3c.3 2.5 1.7 4.1 4 4.8v3c-1.6-.2-3-.8-4-1.6V16a6 6 0 1 1-6-6v3a3 3 0 1 0 3 3z"/>'],
    ['Discord','https://discord.gg/6ZQDQhvU7','#a2a9ff','<path d="M19.7 5.3a19 19 0 0 0-4.6-1.4l-.6 1.2a17 17 0 0 0-5 0l-.6-1.2a19 19 0 0 0-4.6 1.4C1.4 9.6.6 13.8 1 18l5.5 2.1 1.2-1.9-1.6-.8.4-.5a14 14 0 0 0 11 0l.4.5-1.6.8 1.2 1.9L23 18c.5-4.8-.8-9-3.3-12.7z"/><circle cx="8.4" cy="12.9" r="1.5" fill="#101921"/><circle cx="15.6" cy="12.9" r="1.5" fill="#101921"/>'],
  ];
  function socialLinks(){
    const row=$('nav','','pfs-socials');row.setAttribute('aria-label','Social links');
    for(const [label,url,color,shape] of socials){const a=external($('a'),url);a.title=label;a.setAttribute('aria-label',label);a.style.color=color;a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">'+shape+'</svg>';row.append(a);}
    return row;
  }
  function cheers(body){
    const intro=$('p','Scan a QR code or copy the address. Check the asset and network before sending.','pfs-cheers-intro');
    const list=$('ul','','pfs-cheers-list');
    const status=$('p','','pfs-cheers-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    body.append(socialLinks(),intro,list,status);
    for(const [asset,network,id,address] of [["Bitcoin (BTC)", "Bitcoin network (BTC)", "btc", "15td5Gw2MhrkaHswE8gVkTqHHy4TxB4ZWi"], ["Ethereum (ETH)", "Ethereum network (ETH)", "eth", "0xa7a2ede2defaaf677426bdd9fc84a93179f234b7"], ["Solana (SOL)", "Solana network (SOL)", "sol", "BRSMNBmakF12suPN1hxPdQxPdxLCiATpEtkk1DqtfxGf"], ["USDT", "Solana network (SOL)", "usdt-sol", "BRSMNBmakF12suPN1hxPdQxPdxLCiATpEtkk1DqtfxGf"], ["USDT", "Ethereum network (ERC-20)", "usdt-eth", "0xa7a2ede2defaaf677426bdd9fc84a93179f234b7"]]){
      const item=$('li','','pfs-cheers-card');
      const qr=$('img','','pfs-cheers-qr');qr.src=new URL('cheers-qr-'+id+'.png',src).href;qr.width=96;qr.height=96;qr.alt='Scan '+asset+' on '+network;
      const info=$('div','','pfs-cheers-info');
      const heading=$('h3',asset), chain=$('p',network,'pfs-cheers-network');
      const line=$('div','','pfs-cheers-copy'); const code=$('code',address);
      line.append(code);
      const copy=button(line,'Copy',async()=>{
        let copied=false;
        try {await navigator.clipboard.writeText(address);copied=true;} catch {
          const temp=$('textarea');temp.value=address;temp.readOnly=true;temp.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
          dialog.append(temp);temp.select();
          try {copied=document.execCommand('copy');} catch {} finally {temp.remove();if(copy.isConnected)copy.focus({preventScroll:true});}
        }
        status.textContent=copied?'Copied '+asset+' · '+network+'.':'Couldn’t copy automatically. Select and copy the address shown.';
        if(!copied){const selection=window.getSelection();if(selection){const range=document.createRange();range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);}}
      });
      copy.setAttribute('aria-label','Copy '+asset+' address on '+network);
      info.append(heading,chain,line);item.append(qr,info);list.append(item);
    }
  }

  function render(){
    capture=null;dialog.replaceChildren();
    const header=$('header','','pfs-header'); const title=$('h2',active.i===2?'cheers 🥂 Thank you for being here ❤️':active.title);title.id='pfs-title';
    const heading=$('div');heading.append($('p',active.i===2?'Ayenaye / Support':active.i===3?'PES GAMES / DOWNLOADS':'eFootball 23 / settings','pfs-kicker'),title);
    header.append(heading); const close=button(header,'×',()=>dialog.close());close.setAttribute('aria-label','Close '+active.title);dialog.append(header);
    const body=$('div','','pfs-body');dialog.append(body);
    if(active.i===2){cheers(body);workbench.panel(header);return;}
    if(active.i===3){pesDownloads(body);workbench.panel(header);return;}
    const footer=$('footer','Changes save automatically.','pfs-foot');
    if(!active.i){
      const play=group(body,'On-screen layouts');workbench.overlays(play);
      const keybox=group(body,'Keyboard and gamepad bindings');
      keybox.append($('p','Select a keyboard binding, then press a key. Escape cancels. Keypad labels are the original mobile inputs.','pfs-note'));
      row(keybox,'mirror','Swap keyboard left and right','toggle');workbench.gamepadSettings(keybox);
      const keygrid=$('div','','pfs-keygrid pwb-bindings');keybox.append(keygrid);
      const labels=$('div','','pfs-row pwb-binding-head');labels.append($('span','Action'),$('span','Keyboard'),$('span','Gamepad'));keygrid.append(labels);
      const cancelKeyboard=()=>{if(capture){capture.b.textContent=capture.original;capture=null;}};
      for(const [name,key] of Object.entries(actions)){
        const line=$('div','','pfs-row');const current=Object.keys(binds).find(k=>binds[k]===key);line.append($('span',name));keygrid.append(line);
        const b=button(line,current?labelFor(current):'Unbound',()=>{workbench.resetCapture();cancelKeyboard();capture={key,b,original:b.textContent};b.textContent='Press a key…';});b.dataset.keyBinding=key;b.setAttribute('aria-label','Rebind '+name);
        workbench.bindButton(line,key,name,cancelKeyboard);
      }
      const padActions=$('div','','pfs-presets');keybox.append(padActions);workbench.padButtons(padActions);
      const nav=group(body,'Floating balls');row(nav,'motion','Motion','select',[['system','Follow system'],['on','Always float'],['off','Stationary']]);row(nav,'speed','Float speed','range',[35,185,5]);row(nav,'bounce','Bounce strength','range',[55,110,5]);row(nav,'spin','Spin','toggle');row(nav,'throwing','Drag and throw','toggle');row(nav,'hover','Pause when pointed at','toggle');row(nav,'contacts','Balls bounce off each other','toggle');row(nav,'remember','Remember positions','toggle');row(nav,'big','Larger labels and balls','toggle');
      button(nav,'Reset ball positions',()=>{const w=bounds();balls.forEach((b,i)=>{b.x=i?w.w-w.r-4:w.r+4;b.y=w.h*(i?.73:.27);b.vx=i?-61:73;b.vy=i?-48:56;fit(b,w);paint(b);});save();});
      button(footer,'Reset Controls',()=>{for(const k of ['motion','speed','bounce','spin','throwing','remember','big','hover','contacts','touch','left','mirror'])cfg[k]=defaults[k];binds={...keys};apply();save();render();dialog.querySelector('.pfs-header button').focus();});
    } else {
      if(window.PESNetStats?.setEnabled){
        const online=group(body,'Online play');
        row(online,'onlineLead','Input buffer','select',[['0','Off'],['1','1 tick'],['2','2 ticks'],['3','3 ticks']]);
        online.append($('p','Applies to new matches. Both players use the higher setting. More ticks add input delay but can reduce stalls.','pfs-note'));
        row(online,'onlineStats','Show network stats','toggle');
      }
      const sizing=group(body,'Display scaling & FPS');workbench.display(sizing);
      const screen=group(body,'Game picture');row(screen,'pixels','Pixel smoothing','select',[['pixelated','Sharp pixels'],['smooth','Smooth']]);row(screen,'brightness','Brightness','range',[60,150,5]);row(screen,'contrast','Contrast','range',[60,150,5]);row(screen,'saturation','Saturation','range',[0,175,5]);row(screen,'temperature','Cool / warm tint','range',[-45,45,5]);row(screen,'vision','Color style','select',[['none','Original'],['mono','Grayscale'],['crisp','High contrast']]);
      const chrome=group(body,'Display frame');row(chrome,'theme','Page backdrop','select',[['stadium','Stadium green'],['midnight','Midnight blue'],['graphite','Graphite'],['retro','Retro amber'],['high','Pure black']]);row(chrome,'round','Rounded corners','toggle');row(chrome,'shadow','Window shadow','toggle');
      const presets=group(body,'Quick presets'); const p=$('div','','pfs-presets');presets.append(p);
      function preset(changes){ Object.assign(cfg,changes);apply();save();const index=[...dialog.querySelectorAll('.pfs-presets button')].indexOf(document.activeElement);render();dialog.querySelectorAll('.pfs-presets button')[Math.max(0,index)]?.focus(); }
      const original={pixels:'pixelated',brightness:100,contrast:100,saturation:100,temperature:0,vision:'none',theme:'stadium',shadow:true,round:true};
      button(p,'Original',()=>preset(original));button(p,'Night match',()=>preset({...original,theme:'midnight',brightness:80,saturation:90,temperature:-12}));button(p,'Broadcast',()=>preset({...original,pixels:'smooth',brightness:105,saturation:120,contrast:110}));button(p,'Retro',()=>preset({...original,theme:'retro',saturation:70,temperature:24,round:false}));
      button(footer,'Reset Graphics',()=>preset(original));
    }
    dialog.append(footer);workbench.panel(header);
  }
  function open(b){if(dialog.open)return;active=b;releaseAll();window.dispatchEvent(new Event('blur'));render();dialog.showModal();workbench.openPanel(b.title.toLowerCase());dialog.querySelector('.pfs-header button').focus();save();}
  dialog.addEventListener('close',()=>{if(dialog.open)return;active=null;capture=null; canvas.focus({preventScroll:true});save();});
  dialog.addEventListener('pointerdown',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(!capture){if(e.code==='Escape'&&workbench.resetCapture())e.preventDefault();return;} e.preventDefault();
    if(e.code==='Escape'){capture.b.textContent=capture.original;capture=null;return;}
    if(!e.code||e.code==='Unidentified'||/^(Tab|Meta|Control|Shift|Alt|F[0-9]|CapsLock)/.test(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;
    const {key}=capture;
    for(const k of Object.keys(binds))if(binds[k]===key)binds[k]=null;
    binds[e.code]=key;save();render();dialog.querySelector(`[data-key-binding="${key}"]`)?.focus();
  });
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  window.addEventListener('pagehide',save);
  window.addEventListener('pesfullscreenchange',syncBallAnimation);
  document.addEventListener('visibilitychange',syncBallAnimation);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){save();releaseAll();}});
  const workbench=window.PESWorkbench.mount({dialog,canvas,setInput,isOpen:()=>!!active,legacyTouch:cfg.touch});
  apply(); {const world=bounds(); balls.forEach(b=>{fit(b,world);paint(b);});} syncBallAnimation();
})();
