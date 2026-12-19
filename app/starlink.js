/* «بطاقة ستارلينك»: the user writes down his Starlink account details so he can find them later. Kept only in this
   phone's storage (mrcal.sl); the app sends them nowhere. No password field, on purpose. */
(function(root){
'use strict';
const KEY='mrcal.sl',HELP='https://starlink.com/support/article/7d87da5b-ff9c-1d52-a433-4a78c20b6fd5';
const F=[['email','إيميل الحساب','email','ltr'],['phone','رقم الهاتف المسجل في الحساب','tel','ltr'],['serial','الرقم التسلسلي للجهاز','text','ltr'],
  ['date','تاريخ الشراء','date','ltr'],['seller','البائع أو من فعّل الجهاز','text','auto'],['notes','ملاحظات (لا تكتب كلمة السر)','area','auto']];
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY));return v&&typeof v==='object'?v:{}}catch(e){return{}}};
const toast=(el,t)=>{el.querySelector('#slMsg').textContent=t};
function text(v){const l=F.filter(f=>v[f[0]]).map(f=>f[1].replace(' (لا تكتب كلمة السر)','')+': '+v[f[0]]).concat((v.extra||[]).map(e=>e[0]+': '+e[1]));
  return l.length?'بطاقة ستارلينك\n'+l.join('\n')+'\n\nاحفظ هذه النسخة لنفسك ولا ترسلها لغيرك.':''}
function view(el){
  root.VAULT.css();root.scrollTo(0,0);
  if(root.VAULT.door(el,()=>view(el)))return;
  const field=([k,l,t,d])=>t==='area'?`<textarea class="w" name="${k}" rows="2" maxlength="500" dir="${d}" placeholder="${l}" aria-label="${l}"></textarea>`
    :t==='date'?`<label>${l}<input name="${k}" type="date"></label>`
    :`<input${k==='email'?' class="w"':''} name="${k}" type="${t}" dir="${d}" maxlength="120" placeholder="${l.replace(' المسجل في الحساب','').replace(' أو من فعّل الجهاز',' أو المفعّل')}" aria-label="${l}">`;
  el.innerHTML=`<div class="vt-h"><a class="qback" href="#vault">› خزنتي</a><h1>ستارلينك</h1><span></span></div>
  <section class="card"><p class="note">في هاتفك فقط (قد يشملها نسخه الاحتياطي). <b>لا تكتب هنا كلمة السر ولا رمز التحقق.</b></p>
  <form id="slF" autocomplete="off"><div class="vt-g">${field(F[0])}<div class="w" id="slP" hidden></div>${F.slice(1).map(field).join('')}${root.VAULT.extras(load().extra)}<button type="button" class="btn w" data-xadd>+ خانة</button></div>
  <div class="vt-b"><button type="submit" class="btn primary">حفظ</button><button type="button" class="btn" data-a="share">مشاركة</button><button type="button" class="btn" data-a="remind">تذكير سنوي</button><button type="button" class="btn" data-a="del">مسح</button></div><p id="slMsg" role="status"></p></form></section>
  <section class="card"><details><summary>حتى لا تفقد حسابك</summary><ul><li>استعمل إيميلًا تملكه أنت وتفتحه دائمًا، لا إيميل الوسيط.</li><li>تأكد من أن رقم هاتفك مسجل في الحساب.</li><li>احتفظ بفاتورة الشراء وصورة الرقم التسلسلي.</li></ul></details></section>
  <section class="card"><details><summary>نسيت إيميلك؟</summary><div><ol><li>ابحث في كل صناديق بريدك عن كلمة Starlink.</li><li>في صفحة استرجاع الحساب جرّب الاسترجاع برقم الهاتف.</li><li>إن تعذر وقد دفعت فعلًا، فاتبع طريقة الحساب المقفل في صفحة المساعدة، وجهّز تاريخ الدفع ومبلغه ووسيلته.</li><li>إن فعّل لك الجهازَ وسيط فاسأله عن الإيميل الذي استعمله.</li></ol>
  <p><a class="btn" href="${HELP}" target="_blank" rel="noopener">صفحة مساعدة ستارلينك الرسمية</a></p><p class="note">لا علاقة للتطبيق بشركة ستارلينك، ولا يستطيع استرجاع الحساب.</p></div></details></section>`;
  const form=el.querySelector('#slF'),saved=load();
  F.forEach(([k])=>{form.elements[k].value=saved[k]||''});
  const read=()=>{const v={};F.forEach(([k])=>{const x=form.elements[k].value.trim();if(x)v[k]=x});const e=root.VAULT.readX(form);if(e.length)v.extra=e;return v};
  const write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v));return true}catch(e){return false}};
  // the password: kept by the Android app, encrypted (see vault.js)
  const A0=root.AndroidApp,P=el.querySelector('#slP'),vault=!!A0&&typeof A0.secState==='function';
  const drawPass=()=>{if(!vault)return;P.hidden=false;P.innerHTML='<div class="vt-row"><h3>🔒 كلمة السر <small>(محمية)</small></h3>'+root.VAULT.secret('sl','كلمة سر ستارلينك',true)+'</div>'};
  drawPass();root.onSecret=drawPass;P.onclick=e=>root.VAULT.click(e,drawPass);
  form.addEventListener('submit',e=>{e.preventDefault();toast(el,write(read())?'حُفظت البطاقة في هاتفك':'تعذر الحفظ')});
  form.addEventListener('click',e=>{if(root.VAULT.xclick(e,form))return;const b=e.target.closest('button[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='share'){const t=text(read());if(!t){toast(el,'البطاقة فارغة');return}const A=root.AndroidApp;
      try{if(A&&A.share){A.share(t);return}}catch(x){}
      if(navigator.share){navigator.share({text:t}).catch(()=>{});return}
      navigator.clipboard&&navigator.clipboard.writeText(t).then(()=>toast(el,'نُسخت البطاقة'))}
    else if(a==='remind')toast(el,root.addYearlyNote&&root.addYearlyNote('راجع بيانات بطاقة ستارلينك')||'تعذرت إضافة التذكير');
    else if(a==='del'){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='اضغط ثانية للمسح';return}
      try{localStorage.removeItem(KEY)}catch(x){}if(vault){A0.secDelete('sl');drawPass()}form.reset();form.querySelector('.vt-xs').innerHTML='';delete b.dataset.sure;b.textContent='مسح';toast(el,'مُسحت البطاقة')}});
}
root.STARLINK={view};
})(window);
