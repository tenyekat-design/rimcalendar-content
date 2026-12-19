/* «خزنتي»: the user's own numbers, accounts and dates. Plain fields stay in this phone's storage (mrcal.vault); numbers
   marked protected and passwords are held by the Android app, encrypted (Vault.java), and never reach this page. */
(function(root){
'use strict';
const KEY='mrcal.vault';
const x=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY));return v&&typeof v==='object'?v:{}}catch(e){return{}}};
const save=v=>{try{localStorage.setItem(KEY,JSON.stringify(v));return true}catch(e){return false}};
const rid=()=>Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
const app=()=>root.AndroidApp&&typeof root.AndroidApp.secState==='function'?root.AndroidApp:null;
const BASE=[['n-nni','الرقم الوطني'],['n-pass','رقم جواز السفر'],['n-lic','رقم رخصة السياقة']];
// each kind: title, hint, fields [key,label,type,dir], pass = a protected password per record, remind = field with a date
const K={
  mail:{t:'حسابات البريد والتواصل',h:'الإيميل ورقم الاسترجاع',pass:1,f:[['name','اسم الحساب','text','auto'],['user','الإيميل أو اسم المستخدم','text','ltr'],['phone','رقم الاسترجاع','tel','ltr'],['notes','ملاحظات','area','auto']]},
  util:{t:'الكهرباء والماء',h:'أرقام العدادات والاشتراكات',f:[['name','الاسم (المنزل، المحل…)','text','auto'],['company','الشركة','text','auto'],['meter','رقم العداد','text','ltr'],['sub','رقم الاشتراك','text','ltr'],['notes','ملاحظات','area','auto']]},
  lines:{t:'خطوط الهاتف والإنترنت',h:'الأرقام ومواعيد التجديد',remind:['date',0,'تجديد'],f:[['name','رقم الخط أو اسمه','text','auto'],['op','المشغل','text','auto'],['kind','النوع (مكالمات، إنترنت…)','text','auto'],['date','تاريخ التجديد','date','ltr'],['notes','ملاحظات','area','auto']]},
  docs:{t:'مواعيد الوثائق',h:'تذكير قبل انتهاء الصلاحية بثلاثين يومًا',remind:['date',30,'قرب انتهاء'],f:[['name','اسم الوثيقة','text','auto'],['date','تاريخ الانتهاء','date','ltr'],['notes','ملاحظات (دون رقم الوثيقة)','area','auto']]},
  med:{t:'المواعيد الطبية',h:'تذكير قبل الموعد بيوم',remind:['date',1,'موعد طبي غدًا (خزنتي)',1],f:[['name','الموعد أو الغرض','text','auto'],['doctor','الطبيب أو العيادة','text','auto'],['date','تاريخ الموعد','date','ltr'],['time','الساعة','time','ltr'],['place','المكان','text','auto'],['notes','ملاحظات','area','auto']]},
  free:{t:'بطاقات حرة',h:'سمِّها كما تشاء',pass:1,f:[['name','العنوان','text','auto'],['notes','المحتوى','area','auto']]}
};
const WARN='لا تحفظ هنا الأرقام السرية للتطبيقات المصرفية ولا أرقام البطاقات البنكية.';

/* the buttons of one protected value */
function secret(id,title,hide){const A=app();
  if(!A)return'<p class="note">القيم المحمية متاحة في تطبيق أندرويد.</p>';
  const st=String(A.secState(id)),a=`data-id="${x(id)}" data-t="${x(title)}" data-h="${hide?1:0}"`;
  if(st==='no-lock')return'<p class="note">تتاح على هاتف أندرويد 6 فأحدث وعليه قفل شاشة. فعّل قفل الشاشة ثم عد إلى هنا.</p>';
  return'<div class="vt-b">'+(st==='saved'?`<span class="vt-m" dir="ltr">••••••</span><button type="button" class="btn primary" data-s="copy" ${a}>نسخ</button><button type="button" class="btn" data-s="show" ${a}>إظهار</button><button type="button" class="btn" data-s="set" ${a}>تغيير</button><button type="button" class="btn" data-s="del" ${a}>حذف</button>`
    :`<button type="button" class="btn primary" data-s="set" ${a}>${hide?'حفظ كلمة السر':'إدخال الرقم'}</button>`)+'</div>'}
function click(e,redraw){const b=e.target.closest('button[data-s]'),A=app();if(!b||!A)return false;const{id,t,h}=b.dataset,a=b.dataset.s;
  if(a==='set')A.secSet(id,t,h==='1');else if(a==='show')A.secShow(id,t);else if(a==='copy')A.secCopy(id,t);
  else if(!b.dataset.sure){b.dataset.sure='1';b.textContent='اضغط ثانية للحذف'}
  else{A.secDelete(id);redraw()}
  return true}
const sure=(b,t)=>{if(b.dataset.sure)return true;b.dataset.sure='1';b.textContent=t;return false};
function share(t){const A=root.AndroidApp;try{if(A&&A.share){A.share(t);return}}catch(e){}if(navigator.share)navigator.share({text:t}).catch(()=>{});else navigator.clipboard&&navigator.clipboard.writeText(t)}
function copy(t){const A=root.AndroidApp;try{if(A&&A.copy&&A.copy(t))return}catch(e){}navigator.clipboard&&navigator.clipboard.writeText(t)}
/* the user's own extra fields: pairs [name, value] */
const xrow=(k,v)=>`<div class="vt-x"><input class="xk" maxlength="40" placeholder="اسم الخانة" aria-label="اسم الخانة" value="${x(k)}"><input class="xv" maxlength="200" placeholder="القيمة" aria-label="القيمة" value="${x(v)}"><button type="button" class="btn" data-xrm aria-label="إزالة">✕</button></div>`;
const extras=list=>`<div class="vt-xs w">${(list||[]).map(e=>xrow(e[0],e[1])).join('')}</div>`;
const readX=form=>[...form.querySelectorAll('.vt-x')].map(r=>[r.querySelector('.xk').value.trim(),r.querySelector('.xv').value.trim()]).filter(e=>e[1]).map(e=>[e[0]||'خانة',e[1]]);
function xclick(e,form){const rm=e.target.closest('[data-xrm]');if(rm){rm.parentNode.remove();return true}
  if(!e.target.closest('[data-xadd]'))return false;const box=form.querySelector('.vt-xs');
  if(box.children.length<12){box.insertAdjacentHTML('beforeend',xrow('',''));box.lastChild.querySelector('.xk').focus()}return true}
function css(){if(document.getElementById('vtCss'))return;const s=document.createElement('style');s.id='vtCss';
  s.textContent='#v-vt:has(.sf),#v-sl:has(.sf){padding-top:8px;padding-bottom:0}:is(#v-vt,#v-sl) .sf{display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:12px;border:6px solid #8b928f;border-radius:22px;color:#f3ecd6;background:radial-gradient(circle at 9px 9px,#d8dcda 0 3px,#59615f 4px,transparent 5px),radial-gradient(circle at calc(100% - 9px) 9px,#d8dcda 0 3px,#59615f 4px,transparent 5px),radial-gradient(circle at 9px calc(100% - 9px),#d8dcda 0 3px,#59615f 4px,transparent 5px),radial-gradient(circle at calc(100% - 9px) calc(100% - 9px),#d8dcda 0 3px,#59615f 4px,transparent 5px),linear-gradient(160deg,#3b4745,#161e1d);box-shadow:inset 0 0 0 2px #2a3332,inset 0 6px 18px rgba(0,0,0,.45),0 8px 22px rgba(0,0,0,.3)}#v-vt .sf-top{display:flex;align-items:center;justify-content:center;gap:12px}#v-vt .sf-dial{width:58px;height:58px;flex:none}:is(#v-vt,#v-sl) .sf h1{margin:0;font-size:1.35rem;color:#e9cc77}#v-vt .sf-top p{margin:0;font-size:.76rem;opacity:.85}#v-vt .sf-grid{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(0,1fr);gap:8px}#v-vt .sf-box{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:0;overflow:hidden;text-decoration:none;color:#1f2a28;border-radius:12px;border:2px solid #c9a34a;background:linear-gradient(155deg,#eef0ee,#b3bab8 55%,#d7dbd9);box-shadow:inset 0 1px 0 #fff,0 3px 0 #0e1413}#v-vt .sf-box:active{transform:translateY(2px);box-shadow:inset 0 1px 0 #fff,0 1px 0 #0e1413}#v-vt .sf-box::after{content:"";position:absolute;inset-inline-start:8px;top:50%;width:5px;height:22px;margin-top:-11px;border-radius:3px;background:linear-gradient(#6d7573,#3c4442)}#v-vt .sf-box svg{width:32px;height:32px;flex:none;fill:none;stroke:#14573f;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}#v-vt .sf-box b{font-size:.9rem;text-align:center}#v-vt .sf-box i{position:absolute;top:6px;inset-inline-end:8px;min-width:20px;padding:0 5px;border-radius:10px;background:#14573f;color:#fff;font-style:normal;font-size:.75rem;text-align:center}#v-vt .sf-foot{display:flex;justify-content:space-around}#v-vt .sf-info{text-decoration:none;border:0;background:none;color:#e9cc77;font:inherit;font-size:.8rem;padding:2px}.sf-shut{justify-content:center;align-items:center;text-align:center;position:relative}.sf-shut .sf-dial{width:150px!important;height:150px!important}.sf-shut p{margin:0 18px;line-height:1.8}.sf-open{border:2px solid #c9a34a;border-radius:14px;background:linear-gradient(155deg,#eef0ee,#b3bab8);color:#1f2a28;font:inherit;font-weight:700;padding:12px 28px;box-shadow:0 3px 0 #0e1413}.sf-sos{border:2px solid #e9cc77;border-radius:14px;background:#8c2f2a;color:#fff;font:inherit;font-weight:700;padding:10px 22px}.sf-card{min-height:70vh}.sos{margin:0;width:100%;display:grid;gap:6px;text-align:start}.sos div{background:#f3ecd6;color:#1f2a28;border-radius:10px;padding:6px 12px}.sos dt{font-size:.72rem;opacity:.75}.sos dd{margin:0;font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere;text-align:right}.sos-call{color:#e9cc77;font-weight:700;text-decoration:none;border:2px solid #c9a34a;border-radius:14px;padding:8px 18px}:is(#v-vt) .vt-ck{display:flex;gap:8px;align-items:center;font-size:.8rem}:is(#v-vt) .vt-ck input{width:auto;flex:none}#v-vt select{width:100%;padding:7px 9px;border:1.5px solid var(--orn);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit}.zk-n{display:grid;text-align:center;gap:2px}.zk-n b{font-size:1.3rem;color:var(--green)}@media(max-height:740px){#v-vt .sf-box{flex-direction:row;justify-content:flex-start;padding-inline:20px 6px;gap:8px}#v-vt .sf-box b{font-size:.82rem;text-align:start}#v-vt .sf-box svg{width:26px;height:26px}#v-vt .sf-box i{top:2px;inset-inline-end:4px}#v-vt .sf-dial{width:44px;height:44px}}.sf-back{position:absolute;top:18px;inset-inline-start:22px;color:#e9cc77;text-decoration:none;font-size:.9rem}#v-vt .sf-more{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px}#v-vt .sf-more[hidden]{display:none}#v-vt .sf-more>div{background:var(--surface);color:var(--ink);border-radius:16px;padding:16px;line-height:1.8;max-width:420px;max-height:80vh;overflow:auto}#v-vt:not(:has(.sf)),#v-sl{padding-top:8px}.vt-h{display:flex;align-items:center;gap:10px;margin-bottom:6px}.vt-h h1{flex:1;margin:0;font-size:1.15rem;color:var(--green);text-align:center}.vt-h .qback{margin:0}.vt-h span{min-width:56px}:is(#v-vt,#v-sl) .card{margin-bottom:7px;padding:8px 10px}:is(#v-vt,#v-sl) h3{margin:0;font-size:.95rem}:is(#v-vt,#v-sl) .note{margin:0 0 6px;font-size:.76rem;line-height:1.6}.vt-g{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:end}.vt-g>.w{grid-column:1/-1}.vt-g label{display:grid;gap:1px;font-size:.72rem;font-weight:600}:is(#v-vt,#v-sl) :is(input,textarea){width:100%;min-width:0;box-sizing:border-box;padding:7px 9px;border:1.5px solid var(--orn);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit;font-size:.88rem;font-weight:400}:is(#v-vt,#v-sl) textarea{resize:none}:is(#v-vt,#v-sl) :is(input,textarea)::placeholder{direction:rtl;text-align:right;opacity:.65}.vt-xs{display:grid;gap:6px}.vt-xs:empty{display:none}.vt-x{display:grid;grid-template-columns:2fr 3fr auto;gap:5px;align-items:center}.vt-b{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:6px}:is(#v-vt,#v-sl) .btn{padding:5px 10px;font-size:.82rem;min-height:0}.vt-m{letter-spacing:2px;font-weight:700}.vt-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px}.vt-row .vt-b{margin:0}.vt-add{display:flex;gap:6px}.vt-add input{flex:1}:is(#v-vt,#v-sl) summary{cursor:pointer;font-weight:700;color:var(--green);font-size:.92rem}:is(#v-vt,#v-sl) details>summary+*{margin-top:6px}:is(#v-vt,#v-sl) ul,:is(#v-vt,#v-sl) ol{margin:6px 0;padding-inline-start:20px;line-height:1.8;font-size:.86rem}#v-vt .vt-v{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--orn);padding:4px 0;margin-top:4px}#v-vt .vt-v small{display:block;opacity:.7}#v-vt .vt-v bdi{white-space:pre-wrap;overflow-wrap:anywhere}:is(#v-vt,#v-sl) [role=status]{margin:0;color:var(--green);font-weight:600;text-align:center;font-size:.85rem}';
  document.head.append(s)}
const head=(back,backT,t)=>`<div class="vt-h"><a class="qback" href="${back}">› ${backT}</a><h1>${t}</h1><span></span></div><p id="vtMsg" role="status"></p>`;

/* the emergency card: plain on purpose, so it can be read without opening the vault if its owner allows it */
const SOS=[['blood','فصيلة الدم'],['allergy','الحساسية'],['cond','أمراض مزمنة'],['meds','أدوية دائمة'],['cname','قريب يُتصل به'],['cphone','رقم القريب'],['notes','ملاحظات']];
const sosFull=s=>!!s&&SOS.some(([k])=>s[k]);
const sosShown=()=>{const s=load().sos;return !!(s&&s.open&&sosFull(s))};
function sosCard(s){const tel=String(s.cphone||'').replace(/[^0-9+]/g,'');
  return'<dl class="sos">'+SOS.filter(([k])=>s[k]).map(([k,l])=>`<div><dt>${l}</dt><dd${k==='cphone'||k==='blood'?' dir="ltr"':''}>${x(s[k])}</dd></div>`).join('')+'</dl>'+(tel?`<a class="sos-call" href="tel:${tel}">📞 اتصل بالقريب</a>`:'')}

/* the door: the vault opens after the phone's lock, and shuts on leaving it or after a minute away */
let opened=false,again=null,away=0;
const lock=()=>{opened=false;again=null;root.onVaultOpen=null};
function door(el,redraw){const A=app();
  if(opened||!root.AndroidApp)return false;
  css();again=()=>{opened=false;redraw()};
  const none=!A||typeof A.secDoor!=='function'||String(A.secState('door'))==='no-lock';
  el.onclick=null;el.onsubmit=null;
  el.innerHTML=`<div class="sf sf-shut"><a class="sf-back" href="#cal">› الرئيسية</a>${DIAL}<h1>خزنتي</h1>`
    +(none?'<p>لفتح الخزنة يلزم هاتف أندرويد 6 فأحدث وعليه قفل شاشة. فعّل قفل الشاشة ثم عد إلى هنا.</p>'
      :'<p>بابها مقفل. يُفتح بقفل هاتفك.</p><button type="button" class="sf-open">🔓 افتح الخزنة</button>')
    +(sosShown()?'<button type="button" class="sf-sos">🚑 بطاقة الطوارئ</button>':'')+'</div>';
  const s=el.querySelector('.sf-sos');
  if(s)s.onclick=()=>{el.innerHTML=`<div class="sf sf-shut sf-card"><h1>🚑 بطاقة الطوارئ</h1>${sosCard(load().sos)}<button type="button" class="sf-open">رجوع</button></div>`;
    el.querySelector('.sf-open').onclick=redraw;root.scrollTo(0,0)};
  const b=el.querySelector('.sf-open');
  if(b){root.onVaultOpen=()=>{opened=true;redraw()};b.onclick=()=>A.secDoor()}
  root.scrollTo(0,0);
  requestAnimationFrame(()=>{const f=el.querySelector('.sf:not(.sf-card)');if(f&&!el.hidden)f.style.height=Math.max(430,root.innerHeight-f.getBoundingClientRect().top-root.scrollY-8)+'px'});
  return true}
document.addEventListener('visibilitychange',()=>{if(document.hidden)away=Date.now();
  else if(opened&&away&&Date.now()-away>60000&&again&&/^#(vault|starlink)/.test(location.hash))again()});

function view(el,kind){css();if(kind)root.scrollTo(0,0);
  if(door(el,()=>view(el,kind)))return;
  again=()=>{opened=false;view(el,kind)};
  const msg=t=>{const m=el.querySelector('#vtMsg');if(m){m.textContent=t;m.scrollIntoView({block:'nearest'})}};
  const redraw=()=>view(el,kind);root.onSecret=redraw;
  if(kind==='nums')return nums(el,redraw,msg);
  if(kind==='sos')return sosView(el,redraw,msg);
  if(kind==='zk')return zakatDay(el,redraw,msg);
  if(kind==='move')return move(el,msg);
  if(K[kind])return list(el,kind,redraw,msg);
  safe(el)}

/* the home of «خزنتي»: an iron safe whose compartments all fit on one screen */
const IC={
  nums:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10.5" r="2"/><path d="M5.5 16c.6-1.7 1.7-2.5 3-2.5s2.4.8 3 2.5M14 10h4.5M14 13.5h4.5"/>',
  starlink:'<path d="M4.5 11a8.5 8.5 0 0 0 8.5 8.5zM8.7 15.3L13 11M13 7a4 4 0 0 1 4 4M13 3.5a7.5 7.5 0 0 1 7.5 7.5"/>',
  mail:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7.5l8 6 8-6"/>',
  util:'<path d="M9.5 3L4 12.5h4.5L7.5 21 14 10.5H9.5l2-7.5zM18 11.5c2 2.600 3 4.200 3 5.600a3 3 0 0 1-6 0c0-1.400 1-3 3-5.600z"/>',
  lines:'<rect x="7" y="2.8" width="10" height="18.4" rx="2.5"/><path d="M10.5 18h3M10 6h4"/>',
  docs:'<path d="M6 3h8.5L19 7.5V21H6zM14.5 3v4.500H19"/><circle cx="12.5" cy="14" r="3.600"/><path d="M12.500 12.200V14l1.300 1"/>',
  med:'<path d="M12 20s-8-4.7-8-10.6C4 6.4 6.2 4.5 8.6 4.5c1.5 0 2.700.8 3.400 2 .7-1.200 1.900-2 3.400-2 2.400 0 4.600 1.900 4.600 4.900C20 15.300 12 20 12 20z"/><path d="M7 12h2.500l1.500-2.500 2 5 1.500-2.500H17"/>',
  free:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.500v7M8.500 12h7"/>',
  sos:'<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  zk:'<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500zM16 5.500v4M14 7.500h4"/>'
};
const SHORT={mail:'البريد والتواصل',util:'الكهرباء والماء',lines:'الهاتف والإنترنت',docs:'مواعيد الوثائق',med:'المواعيد الطبية',free:'بطاقات حرة'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const DIAL='<svg class="sf-dial" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#232c2b" stroke="#c9a34a" stroke-width="3"/><circle cx="32" cy="32" r="22" fill="none" stroke="#e8d9a8" stroke-width="3" stroke-dasharray="1.2 4.56"/><circle cx="32" cy="32" r="13" fill="#b9bfbd" stroke="#6d7573" stroke-width="2"/><path d="M32 22v20M23.3 27l17.4 10M23.3 37l17.4-10" stroke="#4a5250" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#c9a34a"/></svg>';
function safe(el){const d=load();
  const box=(h,k,t,n)=>`<a class="sf-box" href="#${h}">${ico(k)}<b>${t}</b>${n?`<i>${n}</i>`:''}</a>`;
  const saved=A=>BASE.concat((d.nums||[]).map(n=>[n.id])).filter(([id])=>String(A.secState(id))==='saved').length;
  el.onclick=null;el.onsubmit=null;
  el.innerHTML=`<div class="sf"><div class="sf-top">${DIAL}<div><h1>خزنتي</h1><p>في هاتفك، لا تُرسل إلى أي خادم</p></div></div>
    <nav class="sf-grid" aria-label="خزنتي">${box('vault-nums','nums','أرقامي',app()?saved(app()):0)}${box('starlink','starlink','ستارلينك',0)}${Object.keys(K).map(k=>box('vault-'+k,k,SHORT[k],(d[k]||[]).length)).join('')}${box('vault-sos','sos','بطاقة الطوارئ',0)}${box('vault-zk','zk','موعد زكاتي',0)}</nav>
    <div class="sf-foot"><a class="sf-info" href="#vault-move">⇄ نقل لهاتف آخر</a><button type="button" class="sf-info">ⓘ الحفظ والأمان</button></div>
    <div class="sf-more" hidden><div><p>تُحفظ في هاتفك، ولا يرسلها التطبيق إلى أي خادم. الأرقام المحمية وكلمات السر مشفرة ولا تدخل النسخ الاحتياطي، أما بقية الخانات فقد يشملها النسخ الاحتياطي لهاتفك. حذف التطبيق قد يمحو كل ذلك.</p><p><b>${WARN}</b></p><button type="button" class="btn primary">فهمت</button></div></div></div>`;
  const more=el.querySelector('.sf-more');
  el.querySelector('button.sf-info').onclick=()=>{more.hidden=false};more.onclick=e=>{if(e.target===more||e.target.closest('button'))more.hidden=true};
  // as tall as what is left of the screen, so nothing needs scrolling
  const fit=()=>{const f=el.querySelector('.sf');if(!f||el.hidden)return;f.style.height=Math.max(430,root.innerHeight-f.getBoundingClientRect().top-root.scrollY-8)+'px'};
  root.scrollTo(0,0);requestAnimationFrame(fit);root.onresize=fit}

function nums(el,redraw,msg){const d=load(),mine=d.nums||[];
  const card=(id,name,own)=>`<section class="card"><div class="vt-row"><h3>${x(name)}</h3>${secret(id,name,false)}${own?`<div class="vt-b"><button type="button" class="btn" data-rm="${x(id)}">إزالة الخانة</button></div>`:''}</div></section>`;
  el.innerHTML=head('#vault','خزنتي','أرقامي')+'<p class="note">تظهر وتُنسخ بعد قفل هاتفك.</p>'
    +BASE.map(([id,n])=>card(id,n,false)).join('')+mine.map(n=>card(n.id,n.name,true)).join('')
    +`<section class="card"><form id="vtAdd" class="vt-add" autocomplete="off"><input name="name" maxlength="40" placeholder="أضف رقمًا آخر: ما اسمه؟" aria-label="اسم رقم آخر"><button type="submit" class="btn primary">إضافة</button></form></section><p class="note"><b>${WARN}</b></p>`;
  el.onsubmit=e=>{e.preventDefault();const name=e.target.elements.name.value.trim();if(!name)return;const v=load();(v.nums=v.nums||[]).push({id:'n-'+rid(),name});save(v);redraw()};
  el.onclick=e=>{if(click(e,redraw))return;const b=e.target.closest('button[data-rm]');if(!b||!sure(b,'اضغط ثانية: يُمحى الرقم'))return;
    const v=load();v.nums=(v.nums||[]).filter(n=>n.id!==b.dataset.rm);save(v);const A=app();if(A)A.secDelete(b.dataset.rm);redraw()}}

function sosView(el,redraw,msg){const s=load().sos||{};
  const f=([k,l])=>k==='notes'||k==='meds'?`<textarea class="w" name="${k}" rows="1" maxlength="300" dir="auto" placeholder="${l}" aria-label="${l}">${x(s[k])}</textarea>`
    :`<input name="${k}" type="${k==='cphone'?'tel':'text'}" dir="${k==='cphone'||k==='blood'?'ltr':'auto'}" maxlength="${k==='blood'?12:120}" placeholder="${l}" aria-label="${l}" value="${x(s[k])}">`;
  el.innerHTML=head('#vault','خزنتي','بطاقة الطوارئ')+`<section class="card"><p class="note">ما يحتاجه المسعف. غير مشفرة، ولا تظهر على قفل الهاتف.</p><form id="sosF" autocomplete="off"><div class="vt-g">${SOS.map(f).join('')}
    <label class="w vt-ck"><input type="checkbox" name="open"${s.open?' checked':''}> أظهرها على باب الخزنة دون فتحها</label>
    <button type="submit" class="btn primary w">حفظ</button></div></form></section>`;
  el.onclick=null;
  el.onsubmit=e=>{e.preventDefault();const F=e.target,r={};SOS.forEach(([k])=>{const t=F.elements[k].value.trim();if(t)r[k]=t});r.open=F.elements.open.checked;
    const v=load();v.sos=r;msg(save(v)?'حُفظت البطاقة':'تعذر الحفظ')}}

/* «موعد زكاتي»: the user chooses his own Hijri day; the app only reminds */
function zakatDay(el,redraw,msg){const z=load().zk||{},months=root.hijriMonths?root.hijriMonths():[],set=!!(z.m&&root.hasZakatNote&&root.hasZakatNote()),n=z.m&&root.nextHijri?root.nextHijri(z.m,z.d):null;
  const opt=(v,t,c)=>`<option value="${v}"${v===c?' selected':''}>${t}</option>`;
  el.innerHTML=head('#vault','خزنتي','موعد زكاتي')+(n?`<section class="card zk-n"><b>${n.days===0?'اليوم':'بقي '+n.days+' يومًا'}</b><span>${n.h}</span><span>${n.g}</span>${set?'':'<span>التذكير غير مفعّل، اضغط «حفظ».</span>'}</section>`:'')
    +`<section class="card"><p class="note">اختر يوم حلول حولك بالتاريخ الهجري، ويذكّرك التطبيق به كل سنة.</p><form id="zkF"><div class="vt-g">
    <label>اليوم<select name="d">${Array.from({length:29},(_,i)=>opt(i+1,i+1,z.d||1)).join('')}</select></label>
    <label>الشهر<select name="m">${months.map((t,i)=>opt(i+1,t,z.m||1)).join('')}</select></label>
    <button type="submit" class="btn primary">حفظ</button><button type="button" class="btn" data-a="off">إلغاء التذكير</button></div></form></section>
    <p class="note">التاريخ حسابي وقد يختلف بيوم عن رؤية الهلال. إن وافق حولك يوم 30 فاختر 29. التطبيق يذكّرك فقط ولا يحدد حكمًا؛ لمعرفة متى يبدأ حولك وما تجب فيه الزكاة اسأل جهة الإفتاء.</p>`;
  el.onsubmit=e=>{e.preventDefault();if(!root.setZakatNote)return;const m=+e.target.elements.m.value,d=+e.target.elements.d.value,v=load();v.zk={m,d};if(!save(v)){msg('تعذر الحفظ');return}
    const can=root.setZakatNote(m,d);redraw();const t=el.querySelector('#vtMsg');t.textContent=can?'سيذكّرك التطبيق في موعده':'أضيفت ملاحظة سنوية'};
  el.onclick=e=>{if(!e.target.closest('[data-a=off]'))return;const v=load();delete v.zk;save(v);if(root.setZakatNote)root.setZakatNote(0,0);redraw();el.querySelector('#vtMsg').textContent='أُلغي التذكير'}}

/* carrying everything to another phone: the Android app seals it with the user's password (Backup.java) */
const PAGE_SL='mrcal.sl';
const readSl=()=>{try{const v=JSON.parse(localStorage.getItem(PAGE_SL));return v&&typeof v==='object'?v:{}}catch(e){return{}}};
const secretIds=v=>['sl'].concat(BASE.map(b=>b[0]),(v.nums||[]).map(n=>n.id),...Object.keys(K).filter(k=>K[k].pass).map(k=>(v[k]||[]).map(r=>k+'-'+r.id)));
// what the file holds is added to what is here; a record with the same id is replaced by the file's
function merge(mine,theirs){const r=Object.assign({},mine);
  ['nums'].concat(Object.keys(K)).forEach(k=>{const add=(Array.isArray(theirs[k])?theirs[k]:[]).filter(o=>o&&/^[a-z0-9-]{1,32}$/.test(o.id));if(!add.length)return;
    const m=new Map((mine[k]||[]).map(o=>[o.id,o]));add.forEach(o=>m.set(o.id,o));r[k]=[...m.values()]});
  ['sos','zk'].forEach(k=>{if(theirs[k]&&typeof theirs[k]==='object')r[k]=theirs[k]});return r}
root.onVaultImport=(json,failed)=>{let ok=false,t='تعذر الاسترجاع';
  try{const d=JSON.parse(json),v=merge(load(),d.vault||{});ok=save(v);
    if(d.sl&&Object.keys(d.sl).length)localStorage.setItem(PAGE_SL,JSON.stringify(Object.assign(readSl(),d.sl)));
    if(ok&&v.zk&&root.setZakatNote)root.setZakatNote(v.zk.m,v.zk.d);
    if(ok)t=failed?'استُرجعت البيانات، وتعذر حفظ '+failed+' من القيم المحمية':'استُرجعت خزنتك'}catch(e){}
  const m=document.querySelector('#v-vt #vtMsg');if(m)m.textContent=t};
function move(el,msg){const A=app(),can=!!A&&typeof A.backupExport==='function'&&String(A.secState('door'))!=='no-lock';
  el.innerHTML=head('#vault','خزنتي','نقل لهاتف آخر')+(can?`<section class="card"><h3>في الهاتف القديم</h3><p class="note">احفظ ملفًا مشفرًا بكلمة سر تختارها، ثم انقله إلى الهاتف الجديد.</p><button type="button" class="btn primary" data-b="out">حفظ نسخة مشفرة</button></section>
    <section class="card"><h3>في الهاتف الجديد</h3><p class="note">اختر الملف واكتب كلمة سره. تُضاف بياناته إلى ما في الهاتف، وتحل محل المتطابقة.</p><button type="button" class="btn primary" data-b="in">استرجاع من ملف</button></section>
    <p class="note"><b>إن نسيت كلمة سر النسخة فلا يمكن لأحد فتحها.</b> لا تشمل النسخة ملاحظات التقويم ولا تذكيراته، ما عدا موعد الزكاة.</p>`
    :'<p class="note">النقل متاح في تطبيق أندرويد على هاتف عليه قفل شاشة.</p>');
  el.onsubmit=null;
  el.onclick=e=>{const b=e.target.closest('button[data-b]');if(!b)return;
    if(b.dataset.b==='in'){A.backupImport();return}
    const v=load();A.backupExport(JSON.stringify({data:{vault:v,sl:readSl()},ids:secretIds(v)}))}}

function list(el,kind,redraw,msg){const k=K[kind];let edit=null,open=null,adding=false;
  const label=l=>l.replace(/ \(.*\)$/,'');
  const card=(r,one)=>`<section class="card" data-r="${x(r.id)}"><details${one||open===r.id?' open':''}><summary>${x(r.name||label(k.f[0][1]))}</summary><div>`
    +k.f.slice(1).filter(f=>r[f[0]]).map(f=>`<div class="vt-v"><span><small>${label(f[1])}</small><bdi${f[3]==='ltr'?' dir="ltr"':''}>${x(r[f[0]])}</bdi></span><button type="button" class="btn" data-cp="${f[0]}">نسخ</button></div>`).join('')
    +(r.extra||[]).map((e,i)=>`<div class="vt-v"><span><small>${x(e[0])}</small><bdi>${x(e[1])}</bdi></span><button type="button" class="btn" data-cx="${i}">نسخ</button></div>`).join('')
    +(k.pass?'<div class="vt-v"><span><small>كلمة السر (محمية)</small></span></div>'+secret(kind+'-'+r.id,'كلمة سر: '+(r.name||''),true):'')
    +`<div class="vt-b"><button type="button" class="btn" data-a="edit">تعديل</button><button type="button" class="btn" data-a="share">مشاركة</button>${k.remind&&r[k.remind[0]]?'<button type="button" class="btn" data-a="remind">ذكّرني</button>':''}<button type="button" class="btn" data-a="del">حذف</button></div></div></details></section>`;
  const half=f=>f[2]!=='area'&&f[0]!=='user';
  const field=([f,l,t,d],r)=>{const v=x(r&&r[f]),w=half([f,l,t,d])?'':' class="w"';
    if(t==='area')return`<textarea class="w" name="${f}" rows="2" maxlength="1000" dir="${d}" placeholder="${l}" aria-label="${l}">${v}</textarea>`;
    if(t==='date'||t==='time')return`<label${w}>${l}<input name="${f}" type="${t}" value="${v}"></label>`;
    return`<input${w} name="${f}" type="${t}" dir="${d}" maxlength="120" value="${v}" placeholder="${l}" aria-label="${l}">`};
  // the password button sits with the account in the form: it saves the record first, then asks for the password
  const passBtn=r=>{if(!k.pass)return'';const A=app();if(!A)return'';const st=String(A.secState(kind+'-'+(r?r.id:'new')));
    return st==='no-lock'?'<p class="note w">كلمة السر المحمية تتاح على هاتف أندرويد 6 فأحدث وعليه قفل شاشة.</p>'
      :`<button type="button" class="btn w" data-pass>🔒 ${st==='saved'?'تغيير كلمة السر (محفوظة)':'كلمة سر محمية'}</button>`};
  const form=r=>{const f=k.f.map(f=>field(f,r)),at=kind==='mail'?2:f.length;f.splice(at,0,passBtn(r));
    return`<section class="card"><form id="vtF" autocomplete="off" novalidate><div class="vt-g">${f.join('')}${extras(r&&r.extra)}<button type="button" class="btn" data-xadd>+ خانة</button><button type="submit" class="btn primary">${r?'حفظ التعديل':'حفظ'}</button></div></form></section>`};
  const keep=form=>{const r={};k.f.forEach(([f])=>{const t=form.elements[f].value.trim();if(t)r[f]=t});const e=readX(form);if(e.length)r.extra=e;
    if(!r.name&&r.user)r.name=r.user;
    if(!r.name){form.elements.name.focus();msg('اكتب '+label(k.f[0][1])+' أولًا');return null}
    const v=load(),l=v[kind]=v[kind]||[],i=l.findIndex(o=>o.id===edit);r.id=i<0?rid():edit;if(i<0)l.push(r);else l[i]=r;
    if(!save(v)){msg('تعذر الحفظ');return null}return r};
  const draw=()=>{const cur=(load()[kind]||[]),r=cur.find(o=>o.id===edit);
    el.innerHTML=head('#vault','خزنتي',k.t)+(r||adding||!cur.length?form(r):'<div class="vt-b" style="margin:0 0 7px"><button type="button" class="btn primary" data-new>+ إضافة</button></div>')+(r?'':cur.map(o=>card(o,cur.length===1)).join(''))
    +(k.pass?`<p class="note">احفظ كلمة السر بزر «كلمة سر محمية» فقط، ولا تكتبها في الخانات.<br><b>${WARN}</b></p>`:'')};
  draw();root.onSecret=draw;
  el.onsubmit=e=>{e.preventDefault();const r=keep(e.target);if(!r)return;edit=null;adding=false;open=r.id;draw();msg('حُفظ')};
  el.onclick=e=>{if(click(e,draw))return;if(e.target.closest('button[data-new]')){adding=true;draw();return}
    const F=e.target.closest('#vtF');if(F){if(xclick(e,F))return;
      if(e.target.closest('[data-pass]')){const r=keep(F);if(!r)return;edit=null;adding=false;open=r.id;draw();app().secSet(kind+'-'+r.id,'كلمة سر: '+r.name,true)}
      return}
    const b=e.target.closest('button[data-a],button[data-cp],button[data-cx]');if(!b)return;
    const id=open=b.closest('[data-r]').dataset.r,v=load(),r=(v[kind]||[]).find(o=>o.id===id);if(!r)return;
    if(b.dataset.cp){copy(r[b.dataset.cp]);msg('نُسخ')}
    else if(b.dataset.cx){copy(r.extra[+b.dataset.cx][1]);msg('نُسخ')}
    else if(b.dataset.a==='edit'){edit=id;draw();root.scrollTo(0,0)}
    else if(b.dataset.a==='share')share(k.f.filter(f=>r[f[0]]).map(f=>label(f[1])+': '+r[f[0]]).concat((r.extra||[]).map(e=>e[0]+': '+e[1])).join('\n'));
    else if(b.dataset.a==='remind'){const[f,before,what,hide]=k.remind,j=root.jdnOfIso?root.jdnOfIso(r[f]):0;msg(j?root.addDayNote(hide?what:what+': '+r.name,j-before):'تعذرت إضافة التذكير')}
    else if(sure(b,'اضغط ثانية للحذف')){v[kind]=v[kind].filter(o=>o.id!==id);save(v);const A=app();if(A&&k.pass)A.secDelete(kind+'-'+id);draw()}}}
root.VAULT={view,secret,click,css,head,extras,readX,xclick,door,lock};
})(window);
