/* A funny cat for when there is no internet. Used by index.html and offline.html. */
(()=>{
const alone=!!document.body.dataset.offline;
const css=`#nonet{position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:16px;box-sizing:border-box;overflow:auto;background:radial-gradient(circle at 50% 30%,#2b2466,#0e0b26 75%);color:#fff;text-align:center;font-family:system-ui,sans-serif}
#nonet[hidden]{display:none}#nonet svg{width:min(340px,88vw,62vh);height:auto;flex:none}#nonet h2{margin:0;font-size:1.35rem}#nonet p{margin:0;max-width:340px;color:#c9c5ee;line-height:1.5}
#nonet div{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px}#nonet button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:11px 18px;cursor:pointer;background:linear-gradient(90deg,#ec4899,#7c6bff,#22b8e6)!important;color:#fff!important}#nonet #nclose{background:#ffffff22!important}
#nonet .tail,#nonet .paw,#nonet .head,#nonet .eye,#nonet .plug,#nonet .huh{transform-box:fill-box}
#nonet .tail{transform-origin:0 100%;animation:ntail 1.4s ease-in-out infinite}#nonet .paw{transform-origin:50% 0;animation:npaw 1s ease-in-out infinite}
#nonet .head{transform-origin:50% 90%;animation:nhead 4s ease-in-out infinite}#nonet .eye{transform-origin:center;animation:nblink 3s infinite}
#nonet .plug{transform-origin:50% 0;animation:nswing 1s ease-in-out infinite}#nonet .huh{animation:nhuh 2s ease-in-out infinite}
@keyframes ntail{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(20deg)}}@keyframes npaw{0%,100%{transform:rotate(0)}50%{transform:rotate(38deg)}}
@keyframes nhead{0%,40%,100%{transform:rotate(0)}55%,80%{transform:rotate(13deg)}}@keyframes nblink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes nswing{0%,100%{transform:rotate(14deg)}50%{transform:rotate(-22deg)}}@keyframes nhuh{50%{transform:translateY(-10px)}}
@media(prefers-reduced-motion:reduce){#nonet *{animation:none!important}}`;
const art=`<svg viewBox="0 0 340 280" role="img" aria-label="A confused cat playing with an unplugged cable">
<ellipse cx="170" cy="252" rx="140" ry="12" fill="#000" opacity=".3"/>
<path class="tail" d="M215 225C285 235 290 180 262 150" fill="none" stroke="#f59e3b" stroke-width="20" stroke-linecap="round"/>
<ellipse cx="170" cy="200" rx="68" ry="52" fill="#f59e3b"/><ellipse cx="170" cy="214" rx="38" ry="34" fill="#ffe4bd"/>
<ellipse cx="138" cy="248" rx="22" ry="11" fill="#ffe4bd"/><ellipse cx="202" cy="248" rx="22" ry="11" fill="#ffe4bd"/>
<g class="head"><path d="M114 98L108 34L158 68ZM226 98L232 34L182 68Z" fill="#f59e3b"/><path d="M121 80L118 49L144 68ZM219 80L222 49L196 68Z" fill="#f9a8c0"/>
<circle cx="170" cy="114" r="66" fill="#f59e3b"/><path d="M156 52l5 22M170 49v27M184 52l-5 22" stroke="#c2660c" stroke-width="7" stroke-linecap="round"/>
<g class="eye"><circle cx="145" cy="108" r="18" fill="#fff"/><circle cx="149" cy="111" r="9" fill="#1b1633"/></g>
<g class="eye"><circle cx="195" cy="108" r="18" fill="#fff"/><circle cx="191" cy="111" r="9" fill="#1b1633"/></g>
<ellipse cx="170" cy="140" rx="28" ry="19" fill="#ffe4bd"/><path d="M163 132h14l-7 8z" fill="#e8628a"/><path d="M170 140v6m-10 3q10-9 20 0" fill="none" stroke="#1b1633" stroke-width="3" stroke-linecap="round"/>
<path d="M140 138l-48-7M140 148l-46 8M200 138l48-7M200 148l46 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>
<g class="paw"><path d="M128 185L88 205" stroke="#f59e3b" stroke-width="22" stroke-linecap="round"/><circle cx="88" cy="205" r="13" fill="#ffe4bd"/></g>
<g class="plug"><path d="M62 0C40 70 88 120 66 190" fill="none" stroke="#8b86b8" stroke-width="6"/><rect x="50" y="186" width="32" height="28" rx="7" fill="#c9c5ee"/><path d="M58 214v14M74 214v14" stroke="#c9c5ee" stroke-width="6"/></g>
<text class="huh" x="262" y="80" font-size="54" font-weight="800" fill="#ffd166">?!</text></svg>`;
const style=document.createElement('style');style.textContent=css;document.head.append(style);
const box=document.createElement('section');box.id='nonet';box.hidden=true;box.setAttribute('role','alert');
box.innerHTML=art+`<h2>Meow! No internet 🙀</h2><p>The cat pulled out the cable. Check your Wi-Fi or mobile data.</p><p id="nmsg" role="status"></p><div><button id="nretry">🔄 Try again</button>${alone?'':'<button id="nclose">Read my chats</button>'}</div>`;
document.body.append(box);
const q=s=>box.querySelector(s),show=()=>{q('#nmsg').textContent='';box.hidden=false};
const back=()=>{if(alone)location.reload();else box.hidden=true};
async function retry(){
 q('#nmsg').textContent='Checking…';
 try{if(!(await fetch('/manifest.json?t='+Date.now(),{cache:'no-store'})).ok)throw 0;back()}
 catch(e){q('#nmsg').textContent='Still no connection. The cat is not sorry.'}
}
q('#nretry').onclick=retry;if(!alone)q('#nclose').onclick=()=>box.hidden=true;
addEventListener('offline',show);addEventListener('online',back);
if(alone||!navigator.onLine)show();
if(!alone){
 /* Wi-Fi can be on while the internet is not: a question that cannot be sent also calls the cat */
 const send=window.fetch.bind(window);
 window.fetch=(u,o)=>send(u,o).catch(e=>{if(String(u).includes('api/chat')&&o?.method==='POST'&&e.name==='TypeError')show();throw e});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
})();
