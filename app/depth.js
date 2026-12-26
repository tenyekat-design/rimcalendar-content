// «القص الذكي»: the subject of a picture is found on the phone (U²-Net small, run by ONNX Runtime inside the page; nothing
// is sent anywhere), then the app draws the time behind it (DepthArt). A tile on the home screen opens #depth.
(function(){
  const A=window.AndroidApp, app=!!(A&&typeof A.depthSave==='function');
  const BASE='https://depth.local/', W=1080, H=1920;
  // pictures with a precise mask made beforehand (mask-<key>.png)
  const PICS=[['badiya','البادية'],['naana','أتاي بالنعناع'],['shati','شاطئ الصيادين'],['kharif','الخريف'],['khiyam','خيام الخريف'],['ghanam','الغنم'],['baqar','البقر'],['ibilmawrid','الإبل عند المورد'],['ibil','قافلة الإبل'],['marsa','المرسى'],['arguin','آرغين'],['nahr','النهر']];
  const MADE=new Set(PICS.map(p=>p[0]));
  // pictures with nothing that can be cut cleanly are not offered here
  const NOCUT=new Set(['adrar','bab','chinguetti','jild','mahdara','nouakchott','nujum','qsar','waha','walata']);
  let session=null, busy=false, box=null;
  const css=document.createElement('style');
  css.textContent=`#v-dp .dp-hero{border-radius:22px;padding:16px 18px;color:#fff;background:linear-gradient(135deg,#0b1f5c,#4b2a8a 55%,#c9632b)}
#v-dp .dp-hero h1{margin:0 0 4px;font-size:1.35rem;color:#fff}#v-dp .dp-hero p{margin:0;opacity:.9;font-size:.9rem;line-height:1.7}
#v-dp .dp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}
#v-dp .dp-grid button{border:0;padding:0;border-radius:16px;overflow:hidden;position:relative;aspect-ratio:9/14;background:#223;color:#fff;font:inherit;box-shadow:0 6px 16px rgba(0,0,0,.22)}
#v-dp .dp-grid img{width:100%;height:100%;object-fit:cover;display:block}
#v-dp .dp-grid span{position:absolute;inset-inline:0;bottom:0;padding:18px 4px 6px;font-size:.78rem;background:linear-gradient(transparent,rgba(0,0,0,.75))}
#v-dp .dp-grid .dp-own{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;background:linear-gradient(160deg,#6a3de8,#e0245e);font-weight:700}
#v-dp .dp-grid .dp-own b{font-size:2rem;line-height:1}
#v-dp .dp-state{text-align:center;min-height:1.6em;font-weight:700}
#v-dp .dp-out img{display:block;width:min(78%,320px);margin:6px auto 14px;border-radius:28px;border:7px solid #15171c;box-shadow:0 14px 34px rgba(0,0,0,.35)}
#v-dp .dp-move{display:block;width:min(86%,340px);margin:0 auto 12px;text-align:center;font-weight:700}#v-dp .dp-move input{display:block;width:100%;margin:8px 0 2px;accent-color:#6a3de8}#v-dp .dp-move small{font-weight:400;opacity:.75}
#v-dp .dp-pray{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin:0 auto 14px;font-weight:700}#v-dp .dp-pray i{width:34px;height:34px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #0f5138;cursor:pointer}#v-dp .dp-pray b{width:34px;height:34px;border-radius:10px;border:3px solid #fff;box-shadow:0 0 0 1px #0f5138;cursor:pointer}#v-dp .dp-pray b.on,#v-dp .dp-pray i.on{box-shadow:0 0 0 3px #0f5138}#v-dp .dp-pray label{flex-basis:100%;text-align:center}#v-dp .dp-size{display:flex;align-items:center;justify-content:center;gap:14px;margin:0 auto 14px;font-weight:700}#v-dp .dp-size button{width:52px;height:44px;border:0;border-radius:14px;background:#0f5138;color:#fff;font:700 1.1rem sans-serif}
#v-dp .dp-act{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:24px}`;
  document.head.appendChild(css);
  const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('engine'));document.head.appendChild(s)});
  const bytes=u=>new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('GET',u);x.responseType='arraybuffer';x.onload=()=>x.response&&x.response.byteLength?ok(x.response):no(new Error('file'));x.onerror=()=>no(new Error('file'));x.send()});
  async function engine(){
    if(session)return session;
    if(!window.ort)await load('depth/ort.wasm.min.js');
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    // the engine's .wasm from the served address too: a file page may not read file:// files itself
    ort.env.wasm.wasmPaths=BASE+'depth/';
    session=await ort.InferenceSession.create(new Uint8Array(await bytes(BASE+'depth/u2netp.onnx')),{executionProviders:['wasm']});
    return session;
  }
  const image=src=>new Promise((ok,no)=>{const i=new Image();if(!src.startsWith('data:'))i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>no(new Error('picture'));i.src=src});
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  // the picture cropped to a phone screen, its mask, and where the time should sit
  // the model sees a 320 x 320 square: here the part (sx,sy,sw,sh) of the picture; its answer, stretched to 0..1
  async function infer(src,sx,sy,sw,sh){
    const N=320, small=canvas(N,N), g=small.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,sx,sy,sw,sh,0,0,N,N);
    const d=g.getImageData(0,0,N,N).data, x=new Float32Array(3*N*N), M=[.485,.456,.406], S=[.229,.224,.225];
    for(let i=0;i<N*N;i++)for(let c=0;c<3;c++)x[c*N*N+i]=(d[i*4+c]/255-M[c])/S[c];
    const s=await engine(), out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,N,N])});
    const o=out[s.outputNames[0]].data;let lo=1e9,hi=-1e9;
    for(let i=0;i<N*N;i++){if(o[i]<lo)lo=o[i];if(o[i]>hi)hi=o[i]}
    const mk=canvas(N,N), md=mk.getContext('2d').createImageData(N,N);
    for(let i=0;i<N*N;i++){md.data[i*4]=md.data[i*4+1]=md.data[i*4+2]=255*(o[i]-lo)/(hi-lo+1e-9);md.data[i*4+3]=255}
    mk.getContext('2d').putImageData(md,0,0);return mk;
  }
  const gray=(c,w,h)=>{const k=canvas(w,h), g=k.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,w,h);
    const d=g.getImageData(0,0,w,h).data, a=new Float32Array(w*h);for(let i=0;i<w*h;i++)a[i]=(.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2])/255;return a};
  function blur(a,w,h,r){
    const t=new Float32Array(w*h), o=new Float32Array(w*h);
    for(let y=0;y<h;y++){let s=0;const q=y*w;for(let x=-r;x<w+r;x++){if(x+r<w)s+=a[q+x+r];if(x-r-1>=0)s-=a[q+x-r-1];if(x>=0&&x<w)t[q+x]=s/(Math.min(w-1,x+r)-Math.max(0,x-r)+1)}}
    for(let x=0;x<w;x++){let s=0;for(let y=-r;y<h+r;y++){if(y+r<h)s+=t[(y+r)*w+x];if(y-r-1>=0)s-=t[(y-r-1)*w+x];if(y>=0&&y<h)o[y*w+x]=s/(Math.min(h-1,y+r)-Math.max(0,y-r)+1)}}
    return o;
  }
  // guided filter: the soft mask's edge is pulled onto the picture's own edges
  function guided(I,p,w,h,r,eps){
    const mul=(a,b)=>a.map((v,i)=>v*b[i]), mI=blur(I,w,h,r), mp=blur(p,w,h,r), cIp=blur(mul(I,p),w,h,r), cII=blur(mul(I,I),w,h,r);
    const a=new Float32Array(w*h), b=new Float32Array(w*h);
    for(let i=0;i<w*h;i++){a[i]=(cIp[i]-mI[i]*mp[i])/(cII[i]-mI[i]*mI[i]+eps);b[i]=mp[i]-a[i]*mI[i]}
    const ma=blur(a,w,h,r), mb=blur(b,w,h,r);
    return I.map((v,i)=>Math.max(0,Math.min(1,ma[i]*v+mb[i])));
  }
  // only solid pieces of some size stay: no haze, specks or crumbs to nibble the digits
  function clean(a,w,h){
    const lab=new Int32Array(w*h), st=[], parts=[];
    for(let i=0;i<w*h;i++){if(lab[i]||a[i]<=.25)continue;const id=parts.length+1;let area=0,sum=0;st.push(i);lab[i]=id;
      while(st.length){const j=st.pop();area++;sum+=a[j];const x=j%w;
        for(const k of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<w*h&&!lab[k]&&a[k]>.25){lab[k]=id;st.push(k)}}
      parts.push({area,mean:sum/area})}
    const big=parts.reduce((m,p)=>p.mean>=.65?Math.max(m,p.area):m,0), keep=parts.map(p=>p.mean>=.65&&p.area>=Math.max(w*h*.001,big*.05));
    return a.map((v,i)=>lab[i]&&keep[lab[i]-1]?v:0);
  }
  // a photo of the phone's: a first look finds the subject, a second one looks closer at it, then the edge is refined
  async function find(bg){
    const w=540, h=960, first=await infer(bg,0,0,W,H);
    let a=gray(first,w,h), x0=w,y0=h,x1=0,y1=0;
    for(let i=0;i<w*h;i++)if(a[i]>.5){const x=i%w,y=(i/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1>x0&&y1>y0){
      const px=(x1-x0)*.12+8, py=(y1-y0)*.12+8;x0=Math.max(0,x0-px);x1=Math.min(w,x1+px);y0=Math.max(0,y0-py);y1=Math.min(h,y1+py);
      if((x1-x0)*(y1-y0)<w*h*.72){
        const near=await infer(bg,x0*2,y0*2,(x1-x0)*2,(y1-y0)*2), full=canvas(w,h), g=full.getContext('2d');
        g.fillStyle='#000';g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';g.drawImage(near,x0,y0,x1-x0,y1-y0);a=gray(full,w,h)}
    }
    a=a.map(v=>Math.max(0,Math.min(1,(v-.3)/.45)));
    a=guided(gray(bg,w,h),a,w,h,6,1e-3).map(v=>Math.max(0,Math.min(1,(v-.2)/.6)));
    return {a:clean(a,w,h),w,h};
  }
  // Where the time sits. It stays behind the subject, and the cut must read well: the upper half of the digits clear,
  // the subject reaching only into the lower part, no digit more than half hidden
  function place(a,w,h){
    const n=135, m=240, g=new Uint8Array(n*m);
    for(let y=0;y<m;y++)for(let x=0;x<n;x++)g[y*n+x]=a[((y+.5)*h/m|0)*w+((x+.5)*w/n|0)]>.5?1:0;
    const x0=Math.round(.09*n), x1=Math.round(.91*n), q=(x1-x0)/8, ch=520/H*m;
    let best=-1,score=1e9,spare=.45,least=1e9;
    for(let t=.27;t<=.5201;t+=.005){
      const top=Math.round(t*m), mid=Math.round(top+ch*.55), end=Math.round(top+ch);let up=0,low=0,nu=0,nl=0,worst=0;
      for(let k=0;k<8;k++){let c=0,all=0;
        for(let y=top;y<end;y++)for(let x=Math.round(x0+q*k);x<Math.round(x0+q*(k+1));x++){const v=g[y*n+x];all++;c+=v;if(y<mid){up+=v;nu++}else{low+=v;nl++}}
        worst=Math.max(worst,c/all)}
      up/=nu;low/=nl;
      // how much of the digits shows again under the subject: the clock should end where the subject does
      let last=top;for(let y=top;y<end;y++){let c=0;for(let x=x0;x<x1;x++)c+=g[y*n+x];if(c>=(x1-x0)*.05)last=y}
      const tail=(end-1-last)/ch;
      if(up<=.05&&worst<=.45){const s=.5*Math.abs(low-.32)+tail-t*.02;if(s<score){score=s;best=t}}
      const bad=up*3+worst;if(bad<least){least=bad;spare=t}
    }
    return best<0?spare:best;
  }
  async function cut(src){
    const im=await image(src), bg=canvas(W,H), g=bg.getContext('2d');
    const k=Math.max(W/im.naturalWidth,H/im.naturalHeight);
    g.drawImage(im,(W-im.naturalWidth*k)/2,(H-im.naturalHeight*k)/2,im.naturalWidth*k,im.naturalHeight*k);
    const made=/\/wallpapers\/([a-z0-9_-]+)\.jpg$/.exec(src), full=canvas(W,H), fg=full.getContext('2d');
    fg.fillStyle='#000';fg.fillRect(0,0,W,H);let a,w,h;
    if(made&&MADE.has(made[1])){
      fg.drawImage(await image(BASE+'depth/mask-'+made[1]+'.png'),0,0,W,H);w=540;h=960;a=gray(full,w,h);
    }else{
      ({a,w,h}=await find(bg));
      const mk=canvas(w,h), md=mk.getContext('2d').createImageData(w,h);
      for(let i=0;i<w*h;i++){md.data[i*4]=md.data[i*4+1]=md.data[i*4+2]=a[i]*255;md.data[i*4+3]=255}
      mk.getContext('2d').putImageData(md,0,0);fg.imageSmoothingQuality='high';fg.drawImage(mk,0,0,W,H);
    }
    let area=0;for(let i=0;i<w*h;i++)if(a[i]>.6)area++;
    return {bg:bg.toDataURL('image/jpeg',.92),mask:full.toDataURL('image/jpeg',.95),clockTop:place(a,w,h),part:area/(w*h)};
  }
  const say=t=>{const e=box&&box.querySelector('.dp-state');if(e)e.textContent=t};
  async function use(src){
    if(busy)return;busy=true;const out=box.querySelector('.dp-out');out.innerHTML='';
    say('✨ يقص الذكاء الاصطناعي العنصر…');box.querySelector('.dp-state').scrollIntoView({block:'center',behavior:'smooth'});
    try{
      await new Promise(r=>setTimeout(r,60));
      const c=await cut(src);
      if(c.part<.006||c.part>.85){say('لم أجد عنصرًا واضحًا في هذه الصورة. جرّب صورة فيها شخص أو حيوان أو بناء بارز.');return}
      const e=app?A.depthSave(c.bg.split(',')[1],c.mask.split(',')[1],c.clockTop):'';
      if(e){say('تعذّر الحفظ: '+e);return}
      A.depthEdit();say('');
    }catch(x){say('القص لا يعمل على هذا الهاتف ('+(x&&x.message||x)+')')}
    finally{busy=false}
  }
  // other pages replace window.onPickImage as they load, so ours is chained at the moment of picking
  let mine=null;
  function listen(){if(window.onPickImage===mine&&mine)return;const prev=window.onPickImage;
    mine=function(tag,url){if(tag==='depth'){if(url)use(url);return}if(prev)prev.apply(this,arguments)};window.onPickImage=mine}
  // every app wallpaper (the list of «الخلفيات», with those added later); the ones that cut best come first
  function grid(){
    const all=new Map(PICS);(window.WALL_LIST||[]).forEach(([k,n])=>{if(/^[a-z0-9_-]+$/.test(k)&&!NOCUT.has(k)&&!all.has(k))all.set(k,n)});
    const g=box.querySelector('.dp-grid');if(g.childElementCount===all.size+1)return;
    g.innerHTML='<button type="button" class="dp-own" data-own><b>＋</b>صورة من هاتفي</button>';
    all.forEach((n,k)=>{const b=document.createElement('button');b.type='button';b.dataset.p=k;
      const i=new Image();i.alt='';i.draggable=false;i.loading='lazy';i.src='wallpapers/'+k+'-s.jpg';
      const t=document.createElement('span');t.textContent=n;b.append(i,t);g.appendChild(b)});
  }
  function view(el){
    box=el;
    if(el.dataset.ready){grid();return}el.dataset.ready='1';
    el.innerHTML='<a class="qback" href="#">› التقويم</a><div class="dp-hero"><h1>✨ القص الذكي</h1><p>اختر صورة، فيقص الهاتف عنصرها ويضع الساعة خلفه، ثم تحرّك الساعة والتاريخ والمواقيت بإصبعك وتنسّقها وتطبّقها خلفية لشاشتك. صورتك لا تغادر هاتفك.</p></div>'+
      '<div class="dp-grid"></div><p class="dp-state" role="status"></p><div class="dp-out"></div>';
    grid();setTimeout(grid,1500);
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(!app){say('الميزة في تطبيق أندرويد');return}
      if(b.dataset.p){use(BASE+'wallpapers/'+b.dataset.p+'.jpg');return}
      if(b.hasAttribute('data-own')){listen();A.pickImage('depth');return}
      if(b.dataset.k){const r=A.depthApply(b.dataset.k);
        if(r==='locked'){if(window.subSheet)window.subSheet();else say('للمشتركين')}
        else if(r==='updated')say('حُدّثت صورة الويدجت');
        else if(r==='manual')say('اضغط مطوّلًا على أيقونة التطبيق ← Widgets ← القص الذكي');
        else if(r)say('تعذّر: '+r)}});
  }
  window.DEPTH={view,cut};
  const tiles=document.getElementById('tiles');
  if(tiles&&app){const b=document.createElement('button');b.type='button';b.dataset.open='depth';b.setAttribute('aria-expanded','false');
    b.innerHTML='<span class="tile-ic"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M4 20c2-3 4-3 6-1s4 2 6 0 3-2 4-1"/></svg></span><span>القص الذكي</span>';
    b.addEventListener('click',e=>{e.stopPropagation();location.hash='#depth'});
    tiles.insertBefore(b,tiles.querySelector('[data-open="set"]'));
    const n=tiles.querySelectorAll('button').length;if(tiles.style.gridTemplateColumns)tiles.style.gridTemplateColumns='repeat('+(n<=5?n:Math.ceil(n/2))+',minmax(0,1fr))'}
})();
