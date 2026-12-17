'use strict';
(() => {
  const screen = document.querySelector('#game'), note = document.querySelector('#notice');
  const stat={blits:0,lines:0,reads:0,decodes:0,failedImages:0};
  const memory = new Map(), paths = new Map();
  let assets={}, properties={};
  const classicNameCanvases = new WeakSet();
  const classicNameKey = 0xff00ff;
  function bytes(p){const s=assets[p.replace(/^\/+/, '')];return s===undefined?null:atob(s);}
  function surface(w,h,white=false){const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
    if(white){g.fillStyle='#fff';g.fillRect(0,0,w,h);} return c;}
  function clip(d,x,y,w,h,fn){if(w<=0||h<=0)return;const g=d.getContext('2d');g.save();try{
    g.imageSmoothingEnabled=false;g.beginPath();g.rect(x,y,w,h);g.clip();fn(g);}finally{g.restore();}}
  const matrix=(w,h)=>[[1,0,0,1,0,0],[1,0,0,-1,0,h],[-1,0,0,1,w,0],[-1,0,0,-1,w,h],[0,1,1,0,0,0],[0,1,-1,0,h,0],[0,-1,1,0,0,w],[0,-1,-1,0,h,w]];
  function region(d,cx,cy,cw,ch,s,sx,sy,w,h,t,x,y){
    if(cw<=0||ch<=0||w<=0||h<=0)return;stat.blits++;
    if(t===0&&sx>=0&&sy>=0&&sx+w<=s.width&&sy+h<=s.height){
      const l=Math.max(x,cx),top=Math.max(y,cy),r=Math.min(x+w,cx+cw),b=Math.min(y+h,cy+ch);
      if(l<r&&top<b)d.getContext('2d').drawImage(s,sx+l-x,sy+top-y,r-l,b-top,l,top,r-l,b-top);return;
    }
    clip(d,cx,cy,cw,ch,g=>{g.translate(x,y);g.transform(...matrix(w,h)[t]);g.drawImage(s,sx,sy,w,h,0,0,w,h);});
  }
  function primitive(d,cx,cy,cw,ch,k,x,y,w,h,c){stat.lines++;clip(d,cx,cy,cw,ch,g=>{
    g.fillStyle='#'+(c>>>0).toString(16).padStart(6,'0');
    const line=(a,b,z,q)=>{let dx=Math.abs(z-a),dy=-Math.abs(q-b),sx=a<z?1:-1,sy=b<q?1:-1,e=dx+dy;
      while(true){g.fillRect(a,b,1,1);if(a===z&&b===q)break;const u=e+e;if(u>=dy){e+=dy;a+=sx;}if(u<=dx){e+=dx;b+=sy;}}};
    if(k===0){
      // PES CLASSIC names use a magenta key on a 256×32 work surface.
      if(d!==screen&&d.width===256&&d.height===32&&x===0&&y===0&&w===256&&h===32&&cx===0&&cy===0&&cw===256&&ch===32){
        if(c===classicNameKey)classicNameCanvases.add(d);
        else classicNameCanvases.delete(d);
      }
      g.fillRect(x,y,w,h);
    }
    if(k===1){g.fillRect(x,y,w+1,1);g.fillRect(x,y+h,w+1,1);g.fillRect(x,y,1,h+1);g.fillRect(x+w,y,1,h+1);}
    if(k===2)line(x,y,w,h);
  });}
  function read(s,x,y,w,h){stat.reads++;const p=s.getContext('2d').getImageData(x,y,w,h).data,a=new Int32Array(w*h);
    if(classicNameCanvases.has(s)){
      // Normalize small readback variations before WASM's exact key comparison.
      for(let j=0;j<p.length;j+=4)if(p[j+3]===255&&p[j]>=247&&p[j+1]<=8&&p[j+2]>=247){
        p[j]=255;p[j+1]=0;p[j+2]=255;
      }
    }
    for(let i=0,j=0;i<a.length;i++,j+=4)a[i]=p[j+3]<<24|p[j]<<16|p[j+1]<<8|p[j+2];return a;}
  let scratch;
  function rgb(d,cx,cy,cw,ch,p,off,scan,x,y,w,h,alpha){
    const l=Math.max(cx,x),t=Math.max(cy,y),r=Math.min(cx+cw,x+w),b=Math.min(cy+ch,y+h);
    if(l>=r||t>=b)return;
    const sw=r-l,sh=b-t;
    if(!scratch||scratch.width!==sw||scratch.height!==sh)scratch=surface(sw,sh);
    const sg=scratch.getContext('2d'), img=sg.createImageData(sw,sh), a=img.data;
    for(let j=0,k=0;j<sh;j++)for(let i=0;i<sw;i++,k+=4){const v=p[off+(j+t-y)*scan+i+l-x];a[k]=v>>>16&255;a[k+1]=v>>>8&255;a[k+2]=v&255;a[k+3]=alpha?v>>>24:255;}
    sg.putImageData(img,0,0);d.getContext('2d').drawImage(scratch,l,t);
  }
  const Png=globalThis.png.PNG, ByteBuffer=new Png({width:1,height:1}).data.constructor;
  function decode(raw){try{
    const png=Png.sync.read(ByteBuffer.from(raw, 'latin1'), {checkCRC:false}); const c=surface(png.width,png.height);
    const g=c.getContext('2d'), im=g.createImageData(png.width,png.height);im.data.set(png.data);g.putImageData(im,0,0);stat.decodes++;return c;
  }catch(err){stat.failedImages++;if(stat.failedImages<=8) console.warn('e23 image decode',raw?.length,err?.message);return null;}}
  function image(p){p=p.replace(/^\/+/, '');if(!paths.has(p)){const data=bytes(p);paths.set(p,data===null?null:decode(data));}return paths.get(p);}
  const storageKey=k=>'e23-wasm/rms/'+k;
  function load(k){if(memory.has(k))return memory.get(k);try{return localStorage.getItem(storageKey(k));}catch{return null;}}
  function save(k,v){memory.set(k,v);try{if(v===null)localStorage.removeItem(storageKey(k));else localStorage.setItem(storageKey(k),v);}catch{}}
  window.E23Host={screen,stat,bytes,surface,image,decode,region,primitive,read,rgb,load,save,notice:m=>{note.textContent=m||'';note.hidden=!m;},property:k=>properties[k]??null,
    async init(){const r=await fetch('./assets.json');if(!r.ok)throw Error('assets.json HTTP '+r.status);({assets,properties}=await r.json());}};
})();
