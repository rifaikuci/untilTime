// Web'deki tam ekran modunu mobil WebView sayfasına paketler.
// Kullanım: node scripts/zen/build.js [web deposu]  → src/zen/zenHtml.js
const fs = require('fs');
const path = require('path');
const WEB = process.argv[2] || '/Applications/XAMPP/xamppfiles/htdocs/untiltime';
const HERE = __dirname;
const ROOT = path.join(HERE, '../..');
const read = (p) => fs.readFileSync(p, 'utf8');
const js = (name) => read(path.join(WEB, 'assets/js', name));

// Klavye ipuçları telefonda anlamsız.
const zen = js('zen.js').replace(/ · <kbd>←<\/kbd>[^\n]*?<\/p>/, '</p>');
if (zen.includes('<kbd>H</kbd>')) console.log('UYARI: klavye ipucu metni değişmiş');
const sounds = js('tick-sounds.js');
const fx = js('zen-fx.js');
const page = read(path.join(HERE, 'page.js'));
const css = read(path.join(WEB, 'assets/css/main.css'));

const body = `
<div id="toastStack" class="toast-stack"></div>
<section class="focus-card" id="focusCard">
  <div class="zen-scene" id="zenScene" aria-hidden="true"></div>
  <button type="button" class="zen-exit" id="btnZenExit" aria-label="{{Tam ekrandan çık}}"><i class="bi bi-fullscreen-exit"></i></button>
  <div class="phase-tabs">
    <span class="phase-tab active" data-phase-tab="WORK"><span class="dot"></span>{{Odak}}</span>
    <span class="phase-tab" data-phase-tab="SHORT_BREAK"><span class="dot"></span>{{Kısa Mola}}</span>
    <span class="phase-tab" data-phase-tab="LONG_BREAK"><span class="dot"></span>{{Uzun Mola}}</span>
  </div>
  <div class="timer-wrap">
    <svg class="timer-ring" viewBox="0 0 220 220" aria-hidden="true"><circle class="track" cx="110" cy="110" r="96"/><circle class="ticks" cx="110" cy="110" r="80"/><circle class="progress" id="ringProgress" cx="110" cy="110" r="96"/></svg>
    <div class="timer-center"><span class="timer-label" id="timerLabel"></span><span class="timer-time" id="timerTime" role="timer">25:00</span><span class="timer-sub" id="timerSub"></span></div>
  </div>
  <div class="cycle-dots" id="cycleDots"></div>
  <div class="controls">
    <button type="button" class="ctrl-side" id="btnLeft"></button>
    <button type="button" class="ctrl-main" id="btnMain"></button>
    <button type="button" class="ctrl-side" id="btnSkip" aria-label="{{Sonraki faza atla}}"><i class="bi bi-skip-forward-fill"></i></button>
  </div>
  <div class="ctrl-caption" aria-hidden="true"><span id="leftCaption"></span><span id="mainCaption"></span><span>{{Atla}}</span></div>
  <div class="quick-toggles">
    <button type="button" class="pill-toggle" id="btnTick" aria-pressed="false"></button>
    <div class="sound-pick"><button type="button" class="pill-toggle" id="btnSound"><i class="bi bi-music-note-list"></i><span id="soundName"></span><i class="bi bi-chevron-down"></i></button><div class="sound-pop" id="soundPop" hidden></div></div>
  </div>
  <button type="button" class="cdz-nav prev" id="cdzPrev" aria-label="{{Önceki geri sayım}}"><i class="bi bi-chevron-up"></i></button>
  <div class="cdz-body" id="cdzBody"></div>
  <button type="button" class="cdz-nav next" id="cdzNext" aria-label="{{Sonraki geri sayım}}"><i class="bi bi-chevron-down"></i></button>
  <div class="zen-scenes" id="zenScenes" role="group" aria-label="{{Arka plan seç}}"></div>
</section>`;

// Yalnızca kullanılan simgelerin CSS'i; yazı tipi gömülür (çevrimdışı da çalışır).
const used = new Set((zen + sounds + page + body).match(/bi-[a-z0-9-]+/g));
const biCss = read(path.join(HERE, 'bootstrap-icons.css'));
const icons = [...biCss.matchAll(/\.(bi-[a-z0-9-]+)::before \{ content: "([^"]+)"; \}/g)].filter((m) => used.has(m[1])).map((m) => `.${m[1]}::before{content:"${m[2]}"}`).join('');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const face = (family, weight, p, fmt) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/${fmt};base64,${b64(p)})}`;
const fonts = path.join(ROOT, 'assets/fonts');
const faces = face('Outfit', 300, path.join(fonts, 'Outfit-Light.ttf'), 'ttf')
  + face('Plus Jakarta Sans', 500, path.join(fonts, 'PlusJakartaSans-Medium.ttf'), 'ttf')
  + face('bi', 400, path.join(HERE, 'bootstrap-icons.woff2'), 'woff2');
const extra = `${faces}.bi,i.bi{font-style:normal}.bi::before{font-family:bi;font-style:normal;font-weight:400;line-height:1;display:inline-block;vertical-align:-.125em;-webkit-font-smoothing:antialiased}${icons}
html,body{height:100%;background:#050712;overflow:hidden;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;overscroll-behavior:none}
body.zen .focus-card{padding-top:max(20px,env(safe-area-inset-top))}
body:not(.mode-cd) :is(.cdz-body,.cdz-nav){display:none}
body.mode-cd .focus-card>:is(.phase-tabs,.timer-wrap,.cycle-dots,.controls,.ctrl-caption,.quick-toggles){display:none}
.cdz-nav[hidden]{display:none!important}
.zen-upload .name{display:none}
.zen-bar-main{line-height:1.4}.pill-toggle{line-height:1.3}
.zen-panel .zen-weather{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.zen-weather .lbl{flex:0 0 auto}.zen-weather::-webkit-scrollbar{display:none}`;

// Yalnızca bu sayfada geçen metinlerin çevirisi.
const texts = new Set();
for (const src of [zen, sounds, page]) {
  for (const m of src.matchAll(/\b(?:t|tr)\('((?:[^'\\]|\\.)*)'/g)) texts.add(m[1].replace(/\\'/g, "'"));
}
for (const m of body.matchAll(/\{\{([^}]+)\}\}/g)) texts.add(m[1]);
const dicts = {};
for (const lang of ['en', 'ar']) {
  const all = JSON.parse(read(path.join(ROOT, 'i18n', `${lang}.json`)));
  dicts[lang] = Object.fromEntries([...texts].filter((k) => k in all).map((k) => [k, all[k]]));
  const missing = [...texts].filter((k) => !(k in all));
  if (missing.length) console.log(`${lang}: çevirisi olmayan`, missing);
}

const shim = `
Element.prototype.requestFullscreen=undefined;Element.prototype.webkitRequestFullscreen=undefined;
window.onerror=function(m,s,l){try{ReactNativeWebView.postMessage(JSON.stringify({type:'error',message:String(m)+' @'+l}))}catch(e){}};
window.t=function(s,v){var d=DICTS[LANG]||{};var o=Object.prototype.hasOwnProperty.call(d,s)?d[s]:s;if(o&&typeof o==='object'){var n=v&&v.n!=null?Number(v.n):0,c='other';try{c=new Intl.PluralRules(LANG).select(n)}catch(e){}o=o[c]||o.other||s}return v?String(o).replace(/\\{(\\w+)\\}/g,function(m,k){return v[k]!=null?v[k]:m}):o};
var FC=document.getElementById('focusCard');FC.innerHTML=FC.innerHTML.replace(/\\{\\{([^}]+)\\}\\}/g,function(m,k){return t(k)});
window.UT={
 esc:function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})},
 storage:{get:function(k,f){return k in SAVED?SAVED[k]:(f===undefined?null:f)},set:function(k,v){SAVED[k]=v;ReactNativeWebView.postMessage(JSON.stringify({type:'save',saved:SAVED}))}},
 toast:function(m){ReactNativeWebView.postMessage(JSON.stringify({type:'toast',message:m}))},
 confirmDialog:function(o){return Promise.resolve(window.confirm(o.title+'\\n'+o.message))}
};`;

const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
// __BOOT__ uygulamada dil ve kayıtlı seçimlerle doldurulur.
const html = `<!DOCTYPE html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"><style>${css}\n${extra}</style></head><body data-phase="WORK">${body}
<script>__BOOT__;var DICTS=${safe(JSON.stringify(dicts))};${safe(shim)}</script><script>${safe(fx)}</script><script>${safe(sounds)}</script><script>${safe(zen)}</script><script>${safe(page)}</script></body></html>`;

const soundList = [...sounds.matchAll(/^ {8}(\w+): \{\s*\n\s*name: t\('([^']+)'\)/gm)].map((m) => [m[1], m[2]]);
fs.writeFileSync(path.join(ROOT, 'src/zen/zenHtml.js'), `// OTOMATİK ÜRETİLDİ: node scripts/zen/build.js — elle düzenlemeyin.\nexport const TICK_SOUNDS = ${JSON.stringify(soundList)};\nexport default ${JSON.stringify(html)};\n`);
console.log('boyut', Math.round(html.length / 1024), 'KB, ses', soundList.length, 'simge', used.size);
