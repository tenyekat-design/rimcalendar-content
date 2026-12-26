/*
 * نسخة الويب من «التقويم الموريتاني» (13 ديسمبر 2026): للآيفون وكل متصفح، على erriwaya.com/app.
 * الصفحة نفسها التي يعرضها تطبيق أندرويد، وهذا الملف يقوم مقام جسر أندرويد (window.AndroidApp) في المتصفح:
 *  - الحساب: يدخل المشترك برقم هاتفه (رسالة SMS) أو ببريده وكلمة سر (Firebase Auth)، ورقم «الجهاز» الذي يظهر في شاشة الاشتراك
 *    يُشتق من حسابه (idOf("web|"+uid)) فيبقى هو نفسه على أي متصفح يدخل منه؛ والناشر يفعّله كما يفعّل هاتفًا.
 *  - التجربة المجانية (24 ساعة) تبدأ من أول دخول للحساب ومن أول فتح للمتصفح، أيهما أقدم (sub_trials): فلا يعيدها مسح المتصفح
 *    ولا حساب جديد على المتصفح نفسه.
 *  - رمز التفعيل يُتحقق منه بالمفتاح العام نفسه (ECDSA P-256) كما في Sub.java، ويُسترجع من sub_codes عند الدخول.
 *  - الأذان والإشعارات: إشعارات الويب (Web Push)، يرسلها خادم المشروع في أوقات الصلاة التي تحسبها الصفحة (web_push/<uid>).
 *  - المحتوى (c/*.json) من مستودع المحتوى العام كما يجلبه التطبيق.
 * كل ما ليس في هذا الجسر (الودجتات، تنزيل المصاحف، اللاقط…) تراه الصفحة غير موجود فتخفيه كما تفعل في المتصفح.
 */
(function () {
  'use strict';
  var N = window.__noble;
  var RAW = 'https://raw.githubusercontent.com/tenyekat-design/rimcalendar-content/calendar-content/';
  var FS = 'https://firestore.googleapis.com/v1/projects/erriwaya-68022/databases/(default)/documents';
  var DOCS = 'projects/erriwaya-68022/databases/(default)/documents';
  var DAY = 86400000, TRIAL = DAY;
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var KEYS = [
    'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEmpp6jaY8qEcB5elMPxvKDOPF3EaShcTScHdYnyJgdEZRrHFcUgIhisV1h9rvT6UdLv3stWHDGgUEXKS2Xp9nGw==',
    'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE8mi5D5MBX+dWiXK7KfLKC7CxLhrqPk/wN3TTryLfAa/IcqUhk96DUt74+p/94V2T7sypG+mHeZoTjgWQF63Vyw=='];
  var FB = { apiKey: 'AIzaSyBAPju15XYiYBEq7_AKVzqdd6KpVvH6Orc', authDomain: 'erriwaya-68022.firebaseapp.com', projectId: 'erriwaya-68022' };

  // ---------- storage ----------
  var ls = window.localStorage;
  function jget(k, d) { try { var v = JSON.parse(ls.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { if (v == null) ls.removeItem(k); else ls.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function cookie(k, v) {
    if (v === undefined) { var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; }
    document.cookie = k + '=' + encodeURIComponent(v) + ';path=/;max-age=' + (5 * 365 * 86400) + ';SameSite=Lax';
  }

  // ---------- the ids (as Sub.idOf) ----------
  var enc = new TextEncoder();
  function b32(d) { var s = '', buf = 0, bits = 0; for (var i = 0; i < d.length; i++) { buf = (buf << 8) | d[i]; bits += 8; while (bits >= 5) { s += B32[(buf >> (bits - 5)) & 31]; bits -= 5; } buf &= 255; } if (bits > 0) s += B32[(buf << (5 - bits)) & 31]; return s; }
  function unb32(s, n) { var out = new Uint8Array(n), buf = 0, bits = 0, k = 0; for (var i = 0; i < s.length && k < n; i++) { var v = B32.indexOf(s[i]); if (v < 0) return null; buf = ((buf << 5) | v) & 0xffff; bits += 5; if (bits >= 8) { out[k++] = (buf >> (bits - 8)) & 255; bits -= 8; } } return k === n ? out : null; }
  function idOf(seed) { return b32(N.sha256(enc.encode('mrcal-device|' + seed))).substring(0, 10); }
  function browserSeed() {
    var s = jget('web.bseed', null) || cookie('mrcal_b');
    if (!s) { s = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); }
    jset('web.bseed', s); cookie('mrcal_b', s); return s;
  }
  var BID = idOf('webbrowser|' + browserSeed());

  // ---------- codes (as Sub.extract / Sub.lastDay) ----------
  function extract(text) {
    if (!text) return null; var up = String(text).toUpperCase(), run = '', all = '';
    for (var i = 0; i <= up.length; i++) { var c = i < up.length ? up[i] : ' ';
      if (B32.indexOf(c) >= 0) { run += c; all += c; } else if (c !== '-') { if (run.length === 106) return run; run = ''; } }
    return all.length === 106 ? all : null;
  }
  var pubs = KEYS.map(function (k) { var der = Uint8Array.from(atob(k), function (c) { return c.charCodeAt(0); }); return der.slice(der.length - 65); });
  function lastDay(id, pasted) {
    try {
      var code = extract(pasted); if (!code) return -1;
      var raw = unb32(code, 66); if (!raw) return -1;
      var day = (raw[0] << 8) | raw[1], sig = raw.slice(2, 66), msg = N.sha256(enc.encode('mrcal-sub-1|' + id + '|' + day));
      for (var i = 0; i < pubs.length; i++) { try { if (N.p256.verify(sig, msg, pubs[i], { prehash: false, lowS: false })) return day; } catch (e) { } }
      return -1;
    } catch (e) { return -1; }
  }

  // ---------- the account ----------
  var acct = jget('web.acct', null);          // {uid, who, id}
  var ID = acct && acct.id;
  function seen(t) { var s = jget('web.seen', 0); if (t > s + 60000) jset('web.seen', t); return Math.max(Date.now(), s, t || 0); }
  function now() { return seen(Date.now()); }

  function state() {
    var n = now(), t0 = jget('web.t0', 0), tEnd = t0 ? t0 + TRIAL : 0, code = jget('web.code', null), d = code && ID ? lastDay(ID, code) : -1;
    var until = d >= 0 ? (d + 1) * DAY : 0;
    return { id: ID || 'AAAAAAAAAA', now: n, trialEnd: tEnd, until: until, open: n < tEnd || n < until, verified: t0 > 0, moved: jget('web.moved', '') };
  }

  function net(url, o, ms) { var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 12000);
    return fetch(url, Object.assign({ signal: c.signal, cache: 'no-store' }, o || {})).finally(function () { clearTimeout(t); }); }
  function stamp(iso) { return Date.parse(String(iso).slice(0, 19) + 'Z'); }
  function serverDate(r) { var d = r && r.headers && Date.parse(r.headers.get('Date') || ''); if (d > 0) seen(d); }

  /** The free day's start for one id: read it, or register it now with the server's time (sub_trials, as Sub.verify). */
  async function trialStart(id) {
    var r = await net(FS + '/sub_trials/' + id); serverDate(r);
    if (r.status === 200) return stamp((await r.json()).fields.t.timestampValue);
    if (r.status !== 404) throw new Error('net');
    var body = { writes: [{ update: { name: DOCS + '/sub_trials/' + id, fields: {} }, currentDocument: { exists: false },
      updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] }] };
    var w = await net(FS.replace(/\/documents$/, '') + '/documents:commit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    serverDate(w);
    if (w.ok) return stamp((await w.json()).commitTime);
    var g = await net(FS + '/sub_trials/' + id); if (g.status === 200) return stamp((await g.json()).fields.t.timestampValue);
    throw new Error('net');
  }
  /** Both the account's and this browser's free day, the older one counting. */
  async function verify() {
    if (!ID) return false;
    var a = 0, b = 0;
    try { a = await trialStart(ID); } catch (e) { console.warn('trial (account)', e); }
    try { b = await trialStart(BID); } catch (e) { console.warn('trial (browser)', e); }
    var t0 = a && b ? Math.min(a, b) : (a || 0);   // the account's record is what counts; the browser's only shortens it
    if (t0 > 0) { jset('web.t0', t0); return true; }
    return jget('web.t0', 0) > 0;
  }
  /** The code the publisher wrote for this account (sub_codes), and whether its subscription moved or was cut. */
  async function pullCode() {
    if (!ID) return;
    try {
      var r = await net(FS + '/sub_codes/' + ID); serverDate(r); if (r.status !== 200) return;
      var F = (await r.json()).fields || {}, code = F.code && extract(F.code.stringValue), mv = F.moved && F.moved.stringValue;
      var nk = F.nk && F.nk.stringValue; if (nk && /^[0-9a-f]{64}$/.test(nk)) jset('web.nk', nk);
      if (mv && /^[A-Z2-7]{10}$/.test(mv)) { jset('web.code', null); jset('web.moved', mv); return; }
      if (code && lastDay(ID, code) >= 0) { var mine = jget('web.code', null);
        if (!mine || F.cut || lastDay(ID, code) > lastDay(ID, mine)) { jset('web.code', code); jset('web.moved', ''); } }
    } catch (e) { }
  }

  // ---------- content (c/*.json), as Content.sync ----------
  function contentGet(path) { return ls.getItem('wc:' + path) || ''; }
  async function syncContent() {
    var have = jget('wc.ver', {}), changed = false;
    try {
      var m = await (await net(RAW + 'manifest.json?t=' + Math.floor(Date.now() / 60000))).json(), files = m.files || {};
      var want = Object.keys(files).filter(function (p) { return /^c\/[\w.-]+\.json$/.test(p) && (have[p] || 0) < files[p]; });
      await Promise.all(want.map(async function (p) {
        try { var t = await (await net(RAW + p + '?v=' + files[p])).text(); JSON.parse(t); ls.setItem('wc:' + p, t); have[p] = files[p]; changed = true; } catch (e) { }
      }));
      jset('wc.ver', have); if (m.news) jset('wc.news', m.news);
    } catch (e) { }
    return changed;
  }

  // ---------- notifications (Web Push) ----------
  var sched = jget('web.sched', []);
  async function idToken() { try { var u = window.firebase && firebase.auth().currentUser; return u ? await u.getIdToken() : null; } catch (e) { return null; } }
  function fsVal(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal) } };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'object') { var f = {}; for (var k in v) f[k] = fsVal(v[k]); return { mapValue: { fields: f } }; }
    return { stringValue: String(v) };
  }
  var pushTimer = 0;
  function pushLater() { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1500); }
  async function pushNow() {
    var sub = jget('web.push', null), tok = await idToken(); if (!sub || !tok || !ID || !acct) return;
    var t = Date.now(), all = sched.concat(lockNotes()).sort(function (a, b) { return a[0] - b[0]; });
    var list = all.filter(function (x) { return x[0] > t; }).slice(0, 140).map(function (x) { var o = { t: x[0], ti: x[1], b: x[2], f: !!x[3] }; if (x[4]) o.g = x[4]; if (x[5]) o.u = x[5]; return o; });
    var next = list.length ? list[0].t : 0;
    var fields = { id: fsVal(ID), sub: fsVal(JSON.stringify(sub)), sched: fsVal(list), next: fsVal(next), on: fsVal(list.length > 0) };
    try {
      await net(FS + '/web_push/' + acct.uid + '?updateMask.fieldPaths=id&updateMask.fieldPaths=sub&updateMask.fieldPaths=sched&updateMask.fieldPaths=next&updateMask.fieldPaths=on',
        { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ fields: fields }) });
    } catch (e) { }
  }
  function b64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  async function subscribePush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { say('الإشعارات تحتاج إضافة الموقع إلى الشاشة الرئيسية (الآيفون: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»)، وiOS 16.4 أو أحدث.'); return; }
    var p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p !== 'granted') { say('لم يُسمح بالإشعارات. افتح إعدادات الهاتف ← الإشعارات ← التقويم الموريتاني وفعّلها.'); return; }
    try {
      var key = jget('web.vapid', null);
      if (!key) { var r = await net(FS + '/web_cfg/public'); if (r.ok) { var F = (await r.json()).fields || {}; key = F.vapid && F.vapid.stringValue; jset('web.vapid', key); } }
      if (!key) { say('خادم الإشعارات لم يُجهَّز بعد. حاول لاحقًا.'); return; }
      var reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription();
      if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
      jset('web.push', s.toJSON()); pushNow();
    } catch (e) { say('تعذّر تفعيل الإشعارات: ' + (e && e.message || e)); }
  }
  function say(t) { try { (window.say || window.toast || alert)(t); } catch (e) { alert(t); } }

  // ---------- ظامت: the server hands the game to an open account (webGame), never kept in the site ----------
  var GAME_URL = 'https://us-central1-erriwaya-68022.cloudfunctions.net/webGame', game = '', gameAsk = null;
  function fetchGame() {
    if (gameAsk || game) return; var s = state(); if (!s.open) return;
    gameAsk = idToken().then(function (tok) { if (!tok) throw new Error('auth');
      return net(GAME_URL, { headers: { Authorization: 'Bearer ' + tok } }, 30000); })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.text(); })
      .then(function (t) { game = t;
        if (location.hash === '#dhamet') { var e = document.getElementById('v-dhm'); if (e) e.innerHTML = ''; window.dispatchEvent(new HashChangeEvent('hashchange')); } })
      .catch(function () { }).then(function () { gameAsk = null; });
  }
  window.addEventListener('hashchange', function () { if (location.hash === '#dhamet') fetchGame(); });

  // ---------- «التقويم والصلاة على شاشة القفل»: on the web, a notification each day at midnight (Mauritania time) with the
  // day's dates and prayer times; each replaces the one before it (same tag), so the lock screen keeps today's ----------
  function lockNotes() {
    if (!jget('web.lockNote', false)) return [];
    return (jget('web.lockSched', []) || []).map(function (x) { return [x[0], x[1], x[2], false, 'lock-note', './#cal']; });
  }

  // ---------- the bridge the page expects ----------
  var watch = 0;
  window.AndroidApp = {
    web: true,
    contentGet: contentGet,
    secretBook: function (k) { if (k !== 'dhamet') return ''; if (!game) fetchGame(); return game; },
    subState: function () { return JSON.stringify(state()); },
    /** The key of the sealed wallpapers: only while the subscription runs; fetched on demand when this browser has none yet. */
    wallKey: function () { var st = state(); if (!(st.until > st.now)) return ''; var k = jget('web.nk', ''); if (!k) pullCode(); return k || ''; },
    subActivate: function (pasted) {
      if (!ID) return 'bad'; var d = lastDay(ID, pasted); if (d < 0) return 'bad';
      if ((d + 1) * DAY <= now()) return 'old';
      jset('web.code', extract(pasted)); jset('web.moved', ''); return 'ok';
    },
    subVerify: function () { verify().then(function (ok) { trialChip(); if (window.onSubVerify) window.onSubVerify(ok); }); },
    subWatch: function (on) { clearInterval(watch); if (on) watch = setInterval(pullCode, 30000); },
    requestNotifications: function () { subscribePush(); },
    notificationsAllowed: function () { return 'Notification' in window && Notification.permission === 'granted' && !!jget('web.push', null); },
    setAdhanSchedule: function (json) { try { sched = JSON.parse(json) || []; jset('web.sched', sched); pushLater(); } catch (e) { } },
    setAdhanConfig: function (json) { jset('web.adhanCfg', json); },
    setLockSchedule: function (json) { try { jset('web.lockSched', JSON.parse(json) || []); pushLater(); } catch (e) { } },
    lockNote: function () { return !!jget('web.lockNote', false); },
    setLockNote: function (on) { jset('web.lockNote', !!on); if (on && !jget('web.push', null)) subscribePush(); else pushLater(); },
    copy: function (t) { try { navigator.clipboard.writeText(t); return true; } catch (e) { return false; } },
    paste: function () { return ''; },
    vibrate: function (ms) { try { navigator.vibrate && navigator.vibrate(ms || 30); } catch (e) { } },
    locate: function () {
      if (!navigator.geolocation) { if (window.onLocated) window.onLocated(0, 0, false); return; }
      navigator.geolocation.getCurrentPosition(function (p) { if (window.onLocated) window.onLocated(p.coords.latitude, p.coords.longitude, true); },
        function () { if (window.onLocated) window.onLocated(0, 0, false); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 600000 });
    },
    signOut: function () { signOut(); }
  };

  // ---------- an adhan opened from a notification: #adhan=fajr ----------
  function adhanFromHash() {
    var m = /(?:^#|&)adhan=(\w+)/.exec(location.hash); if (!m) return;
    var a = new Audio(m[1] === 'fajr' ? 'sounds/adhan_fajr.m4a' : 'sounds/adhan.m4a');
    a.play().catch(function () { document.addEventListener('click', function once() { document.removeEventListener('click', once); a.play(); }); });
    history.replaceState(null, '', location.pathname + '#cal');
  }

  // the account on the subscription screen: who is signed in, and a way out (another account on this browser)
  function accountRow() {
    var lk = document.getElementById('lock'), st = document.getElementById('lkSt'); if (!lk || !st || !acct || document.getElementById('webAcct')) return;
    var p = document.createElement('p'); p.id = 'webAcct'; p.style.cssText = 'font-size:.85rem;opacity:.85;margin:6px 0;text-align:center';
    p.innerHTML = 'حسابك: <b dir="ltr"></b> · <button type="button" style="background:none;border:0;color:inherit;text-decoration:underline;font:inherit;padding:0">خروج</button>';
    p.querySelector('b').textContent = acct.who || acct.id; p.querySelector('button').onclick = function () { if (confirm('تخرج من حسابك على هذا المتصفح؟')) signOut(); };
    st.parentNode.insertBefore(p, st.nextSibling);
  }
  document.addEventListener('DOMContentLoaded', accountRow);

  // ---------- the free day's countdown, always in sight (on Android it is on the widgets and the lock screen) ----------
  function trialChip() {
    if (!acct) return;
    var c = document.getElementById('webTrial');
    if (!c) {
      c = document.createElement('a'); c.id = 'webTrial'; c.href = '#sub';
      c.style.cssText = 'position:fixed;z-index:2147482000;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));'
        + 'background:rgba(15,86,65,.94);color:#ffe3a6;border:1px solid rgba(255,215,140,.55);border-radius:999px;padding:6px 14px;'
        + 'font:600 13px/1.4 "IBM Plex Sans Arabic",system-ui,sans-serif;direction:rtl;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.25);white-space:nowrap';
      c.onclick = function (e) { e.preventDefault(); var t = document.querySelector('[data-open="sub"]'); if (t) t.click(); };
      document.body.appendChild(c);
    }
    var st = state(), paid = st.until > st.now, left = st.trialEnd - st.now;
    if (paid) { c.hidden = true; return; }
    if (!st.verified) { c.hidden = false; c.textContent = 'تبدأ تجربتك المجانية… تأكد من الإنترنت'; return; }
    if (left <= 0) { c.hidden = true; return; }
    var h = Math.floor(left / 3600000), m = Math.floor(left % 3600000 / 60000);
    c.hidden = false; c.textContent = '⏳ تجربة مجانية: بقي ' + (h ? h + ' ساعة و' : '') + m + ' دقيقة · اشترك';
  }
  document.addEventListener('DOMContentLoaded', function () { trialChip(); setInterval(trialChip, 30000); });
  window.addEventListener('storage', trialChip);

  // ---------- the sign-in screen ----------
  function css() {
    var s = document.createElement('style');
    s.textContent = '#webIn{position:fixed;inset:0;z-index:2147483000;background:linear-gradient(160deg,#0f5641,#0a3528);color:#fff;display:flex;align-items:center;justify-content:center;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;direction:rtl;padding:20px;overflow:auto}'
      + '#webIn .bx{width:100%;max-width:380px;background:rgba(255,255,255,.07);border:1px solid rgba(255,215,140,.35);border-radius:22px;padding:22px 18px;text-align:center}'
      + '#webIn img{width:84px;height:84px;border-radius:22px}#webIn h1{font-size:1.35rem;margin:10px 0 4px}#webIn p{opacity:.85;font-size:.92rem;line-height:1.6;margin:6px 0}'
      + '#webIn .tb{display:flex;gap:6px;margin:14px 0 10px}#webIn .tb button{flex:1;padding:10px;border-radius:12px;border:1px solid rgba(255,215,140,.5);background:transparent;color:#ffe3a6;font:inherit;font-weight:600}'
      + '#webIn .tb button[aria-pressed=true]{background:#ffd27a;color:#0f5641}'
      + '#webIn input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:0;margin:6px 0;font:inherit;font-size:17px;direction:ltr;text-align:center;background:#fff!important;color:#10261d!important;-webkit-text-fill-color:#10261d!important;caret-color:#0f5641;opacity:1!important;-webkit-appearance:none;appearance:none}#webIn input::placeholder{color:#7a8a83!important;-webkit-text-fill-color:#7a8a83!important}'
      + '#webIn .go{width:100%;padding:13px;border-radius:14px;border:0;background:#ffd27a;color:#0f5641;font:inherit;font-weight:700;font-size:1.05rem;margin-top:8px}'
      + '#webIn .go[disabled]{opacity:.6}#webIn .ms{min-height:1.4em;color:#ffe3a6;font-size:.9rem;margin-top:8px}#webIn a{color:#ffd27a}#webIn .lk{background:none;border:0;color:#ffd27a;font:inherit;text-decoration:underline;margin-top:10px}';
    document.head.appendChild(s);
  }
  function loadSdk() {
    if (window.firebase && firebase.auth) return Promise.resolve();
    function js(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    var v = '';   // Firebase 10.14.1 (compat), served with the page: no outside script to wait for
    return js(v + 'firebase-app-compat.js').then(function () { return js(v + 'firebase-auth-compat.js'); })
      .then(function () { if (!firebase.apps.length) firebase.initializeApp(FB); firebase.auth().languageCode = 'ar'; });
  }
  function signedIn(user) {
    var who = user.phoneNumber || user.email || '';
    acct = { uid: user.uid, who: who, id: idOf('web|' + user.uid) }; ID = acct.id; jset('web.acct', acct);
    return Promise.all([verify(), pullCode()]).then(function () { location.reload(); });
  }
  function signOut() {
    loadSdk().then(function () { return firebase.auth().signOut(); }).catch(function () { }).then(function () {
      ['web.acct', 'web.code', 'web.t0', 'web.push', 'web.sched', 'web.moved', 'mrcal.subReq'].forEach(function (k) { jset(k, null); });
      location.reload();
    });
  }
  function showSignIn() {
    css();
    var d = document.createElement('div'); d.id = 'webIn';
    d.innerHTML = '<div class="bx"><img src="icon-192.png" alt=""><h1>التقويم الموريتاني</h1>'
      + '<p>ادخل ببريدك الإلكتروني. بحسابك تبدأ تجربتك المجانية (24 ساعة)، وبه يبقى اشتراكك على أي هاتف أو متصفح.</p>'
      + '<div class="tb" hidden><button type="button" data-m="ph" aria-pressed="true">رقم الهاتف</button><button type="button" data-m="em" aria-pressed="false">البريد الإلكتروني</button></div>'
      + '<div data-f="ph" hidden><input id="wiPh" inputmode="tel" placeholder="رقم هاتفك: 8 أرقام" autocomplete="tel"><div id="wiCap"></div>'
      + '<input id="wiOtp" inputmode="numeric" placeholder="الرمز الذي وصلك في رسالة" autocomplete="one-time-code" hidden>'
      + '<button type="button" class="go" id="wiPhGo">أرسل رمز الدخول</button></div>'
      + '<div data-f="em"><input id="wiEm" type="email" placeholder="بريدك الإلكتروني" autocomplete="email">'
      + '<input id="wiPw" type="password" placeholder="كلمة السر (6 أحرف على الأقل)" autocomplete="current-password">'
      + '<button type="button" class="go" id="wiEmGo">دخول</button><button type="button" class="lk" id="wiReset">نسيت كلمة السر</button></div>'
      + '<div class="ms" id="wiMs"></div>'
      + '<p style="font-size:.8rem;margin-top:14px">على أندرويد؟ <a href="https://erriwaya.com/calendar.html">نزّل التطبيق</a> ففيه الودجتات وكل الميزات.</p></div>';
    document.documentElement.appendChild(d);
    var $ = function (id) { return document.getElementById(id); }, ms = $('wiMs');
    var msg = function (t) { ms.textContent = t; };
    d.querySelectorAll('.tb button').forEach(function (b) {
      b.onclick = function () { d.querySelectorAll('.tb button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        d.querySelectorAll('[data-f]').forEach(function (f) { f.hidden = f.dataset.f !== b.dataset.m; }); msg(''); };
    });
    var err = function (e) {
      var c = e && e.code || '';
      msg(c.indexOf('invalid-phone') >= 0 ? 'رقم الهاتف غير صحيح.' : c.indexOf('invalid-verification-code') >= 0 ? 'الرمز غير صحيح.'
        : c.indexOf('too-many-requests') >= 0 ? 'محاولات كثيرة. انتظر قليلًا ثم حاول.' : c.indexOf('wrong-password') >= 0 || c.indexOf('invalid-credential') >= 0 ? 'كلمة السر غير صحيحة.'
        : c.indexOf('weak-password') >= 0 ? 'كلمة السر قصيرة: 6 أحرف على الأقل.' : c.indexOf('invalid-email') >= 0 ? 'البريد غير صحيح.'
        : c.indexOf('network') >= 0 ? 'تحقق من الإنترنت.' : 'تعذّر الدخول' + (c ? ' (' + c + ')' : '') + '.');
    };
    var conf = null, cap = null;
    $('wiPhGo').onclick = function () {
      var b = this; b.disabled = true; msg('');
      loadSdk().then(function () {
        if (conf) { return conf.confirm($('wiOtp').value.replace(/\D/g, '')).then(function (r) { msg('جارٍ تجهيز حسابك…'); return signedIn(r.user); }); }
        var n = $('wiPh').value.replace(/[٠-٩]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(x); }).replace(/\D/g, '');
        if (/^\d{8}$/.test(n)) n = '+222' + n; else if (/^222\d{8}$/.test(n)) n = '+' + n; else if (n.length > 8) n = '+' + n.replace(/^00/, '');
        else { throw { code: 'invalid-phone' }; }
        if (!cap) cap = new firebase.auth.RecaptchaVerifier('wiCap', { size: 'invisible' });
        return firebase.auth().signInWithPhoneNumber(n, cap).then(function (c) { conf = c; $('wiOtp').hidden = false; $('wiOtp').focus(); b.textContent = 'تأكيد الرمز'; msg('أُرسل رمز إلى ' + n + '.'); });
      }).catch(err).then(function () { b.disabled = false; });
    };
    $('wiEmGo').onclick = function () {
      var b = this, em = $('wiEm').value.trim(), pw = $('wiPw').value; b.disabled = true; msg('');
      loadSdk().then(function () {
        return firebase.auth().signInWithEmailAndPassword(em, pw).catch(function (e) {
          if (e && (e.code === 'auth/user-not-found' || e.code === 'auth/invalid-credential' || e.code === 'auth/invalid-login-credentials'))
            return firebase.auth().createUserWithEmailAndPassword(em, pw).catch(function (e2) { throw e2.code === 'auth/email-already-in-use' ? e : e2; });
          throw e;
        });
      }).then(function (r) { msg('جارٍ تجهيز حسابك…'); return signedIn(r.user); }).catch(err).then(function () { b.disabled = false; });
    };
    $('wiReset').onclick = function () {
      var em = $('wiEm').value.trim(); if (!em) { msg('اكتب بريدك أولًا.'); return; }
      loadSdk().then(function () { return firebase.auth().sendPasswordResetEmail(em); }).then(function () { msg('أرسلنا إلى بريدك رابطًا لتغيير كلمة السر.'); }).catch(err);
    };
  }

  window.__webcore = { lastDay: lastDay, idOf: idOf, extract: extract, BID: BID, pubs: pubs, lockNotes: function () { return lockNotes(); } };   // for tools/test-web-shim.mjs

  // ---------- start ----------
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
  if (!acct) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showSignIn); else showSignIn();
  } else {
    loadSdk().then(function () {
      firebase.auth().onAuthStateChanged(function (u) { if (u && u.uid === acct.uid) { if (jget('web.push', null)) pushLater(); } else if (u === null && navigator.onLine) { /* session gone */ } });
    }).catch(function () { });
    pullCode();
    if (!jget('web.t0', 0)) verify().then(trialChip);
  }
  syncContent().then(function (ch) { if (ch) { if (window.rcUpdated) window.rcUpdated(); else window.__rcLate = 1; } });
  window.addEventListener('hashchange', adhanFromHash); document.addEventListener('DOMContentLoaded', adhanFromHash);
})();
