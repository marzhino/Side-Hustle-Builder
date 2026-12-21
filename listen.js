// SHB read-aloud.
// Plans and the plan video use a natural AI voice (/api/voice). Everything else, and any time the AI voice
// isn't available, uses the best voice built into the visitor's device.
(function(){
 const S=window.speechSynthesis;
 const LANG={en:'en-GB',es:'es-ES',fr:'fr-FR',de:'de-DE',it:'it-IT',pt:'pt-PT',pl:'pl-PL',ru:'ru-RU',tr:'tr-TR',ar:'ar-SA',ur:'ur-PK',hi:'hi-IN',zh:'zh-CN',sw:'sw-KE',am:'am-ET',ha:'ha-NG',yo:'yo-NG',ig:'ig-NG',zu:'zu-ZA',ht:'fr-HT'};
 const code=()=>{let l='en';try{l=localStorage.getItem('shb-lang')||document.documentElement.lang||'en'}catch{}return l.slice(0,2)};
 const lang=()=>LANG[code()]||'en-GB';
 // Prefer the most natural-sounding voice the device has.
 const score=v=>(/natural|neural|premium|enhanced|wavenet|online/i.test(v.name)?4:0)+(/google|microsoft|siri|apple/i.test(v.name)?2:0)+(v.localService?0:1);
 const voice=()=>{if(!S)return null;const want=lang(),vs=S.getVoices();const pick=l=>vs.filter(l).sort((a,b)=>score(b)-score(a))[0];return pick(v=>v.lang===want)||pick(v=>v.lang.startsWith(want.slice(0,2)))||null};
 let active=null,run=0;
 const player=window.Audio?new Audio():null;let unlocked=false;
 const SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQAAAAA=';
 const unlock=()=>{if(unlocked||!player)return;unlocked=true;try{player.src=SILENT;player.play().catch(()=>{})}catch{}};
 ['pointerdown','keydown','touchstart'].forEach(e=>document.addEventListener(e,unlock,{capture:true,passive:true}));
 const PREF='shb-read';const pref=()=>{try{return localStorage.getItem(PREF)}catch{return null}};const setPref=v=>{try{localStorage.setItem(PREF,v)}catch{}};
 const clean=el=>{const c=el.cloneNode(true);c.querySelectorAll('button,select,input,textarea,script,style,.buy,.coach,.kprev,.noread,nav,svg,[aria-hidden=true]').forEach(x=>x.remove());return c.innerText||c.textContent||''};
 const split=(t,max)=>t.replace(/\s+/g,' ').trim().split(/(?<=[.!?。！？])\s+/).reduce((a,s)=>{const lim=a.length===0?Math.min(max,110):a.length===1?Math.min(max,240):max;if(a.length&&(a[a.length-1]+' '+s).length<lim)a[a.length-1]+=' '+s;else a.push(s);return a},[]).filter(x=>x.trim());
 const cache=new Map();
 function clip(text){const k=code()+'|'+text;if(!cache.has(k)){cache.set(k,fetch('/api/voice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,lang:code()})}).then(r=>{if(!r.ok)throw new Error('voice '+r.status);return r.blob()}).then(b=>URL.createObjectURL(b)).catch(e=>{cache.delete(k);throw e}))}return cache.get(k)}
 function mark(btn,on){if(!btn)return;btn.setAttribute('aria-pressed',on?'true':'false');btn.classList.toggle('reading',on)}
 function stop(){run++;if(S)S.cancel();if(player){try{player.pause()}catch{}}mark(active,false);active=null}
 function device(parts,id,done){if(!S||!parts.length){done();return}const v=voice(),L=lang();parts.forEach((p,i)=>{const u=new SpeechSynthesisUtterance(p);u.lang=L;if(v)u.voice=v;u.rate=1.02;u.pitch=1.05;if(i===parts.length-1)u.onend=()=>{if(id===run)done()};S.speak(u)})}
 async function ai(parts,id,done){
  for(let i=0;i<parts.length;i++){
   if(id!==run)return;
   let url;try{url=await clip(parts[i]);if(parts[i+1])clip(parts[i+1]).catch(()=>{})}catch{return device(parts.slice(i),id,done)} // fall back to the device voice
   if(id!==run)return;
   const ok=await new Promise(res=>{player.onended=()=>res(true);player.onerror=()=>res(false);player.src=url;player.play().catch(()=>res(false))});
   if(!ok){if(id===run)device(parts.slice(i),id,done);return}
  }
  if(id===run)done();
 }
 // speak(text, button, {ai:true, onend}) — ai uses the natural voice.
 function speak(text,btn,o={}){stop();const id=run;active=btn||null;mark(btn,true);
  const done=()=>{if(id!==run)return;mark(btn,false);active=null;o.onend&&o.onend()};
  if(o.ai!==false&&window.fetch&&player){const parts=split(text,450);if(!parts.length)return done();ai(parts,id,done)}
  else{const parts=split(text,220);if(!parts.length)return done();device(parts,id,done)}
  return true}
 const prefetch=t=>{try{split(t,450).slice(0,1).forEach(p=>clip(p).catch(()=>{}))}catch{}};
 function pageText(){const plan=document.getElementById('plan');if(plan&&plan.textContent.trim())return {text:clean(plan),ai:true};
  const intro=document.querySelector('.intro');if(intro)return {text:clean(intro),ai:false};const m=document.querySelector('main')||document.body;return {text:clean(m),ai:false}}
 window.shbListen={speak,stop,prefetch,pageText:()=>pageText().text};
 function wire(btn){btn.addEventListener('click',()=>{if(btn===active){stop();return}setPref('yes');const p=pageText();speak(p.text,btn)})}
 document.addEventListener('DOMContentLoaded',()=>{
  let b=document.getElementById('listenBtn');
  if(!b){b=document.createElement('button');b.type='button';b.id='listenBtn';b.className='listenfab';b.setAttribute('aria-pressed','false');b.innerHTML='<span aria-hidden="true">🎧</span> Listen';
   const st=document.createElement('style');st.textContent='.listenfab{position:fixed;bottom:18px;left:18px;z-index:60;border:0;border-radius:999px;padding:12px 18px;font:700 15px system-ui,sans-serif;background:#c6ff3d;color:#160733;box-shadow:0 6px 20px rgb(0 0 0/.25);cursor:pointer}.listenfab[aria-pressed=true]{background:#160733;color:#c6ff3d}';document.head.appendChild(st);document.body.appendChild(b)}
  wire(b);
  // a small speaker on each plan section (natural voice)
  const plan=document.getElementById('plan');if(plan){new MutationObserver(()=>{plan.querySelectorAll('.sec>h3').forEach(h=>{const sec=h.parentElement;if(sec.classList.contains('buy')||sec.classList.contains('coach')||h.querySelector('.secspk'))return;const s=document.createElement('button');s.type='button';s.className='secspk';s.title='Listen';s.setAttribute('aria-label','Listen to this part');s.setAttribute('aria-pressed','false');s.textContent='🔊';s.onclick=e=>{e.stopPropagation();if(s===active){stop();return}speak(clean(sec),s,{ai:true})};h.appendChild(s)})}).observe(plan,{childList:true,subtree:true})}
  window.addEventListener('pagehide',stop);
  const ask=()=>{if(pref()||/\/pay(\.html)?$/.test(location.pathname))return;const d=document.createElement('div');d.className='readask';d.setAttribute('role','dialog');d.setAttribute('aria-label','Read aloud');
   d.innerHTML='<p><span aria-hidden="true">🎧</span> Want this page read to you?</p><div><button type="button" class="ra-yes">Yes, read it</button><button type="button" class="ra-no">No thanks</button></div><small>You can change this any time with the Listen button.</small>';
   const st=document.createElement('style');st.textContent='.readask{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:90;width:min(92vw,380px);background:#160733;color:#fff;border-radius:18px;padding:14px 16px;box-shadow:0 12px 40px rgb(0 0 0/.35);font:15px/1.4 system-ui,sans-serif}.readask p{margin:0 0 10px;font-weight:700;font-size:17px}.readask div{display:flex;gap:8px}.readask button{flex:1;border:0;border-radius:999px;padding:11px 10px;font:700 15px system-ui,sans-serif;cursor:pointer}.ra-yes{background:#c6ff3d;color:#160733}.ra-no{background:rgb(255 255 255/.14);color:#fff}.readask small{display:block;margin-top:8px;opacity:.7}';
   document.head.appendChild(st);document.body.appendChild(d);
   d.querySelector('.ra-yes').onclick=()=>{setPref('yes');d.remove();const p=pageText();speak(p.text,b)};
   d.querySelector('.ra-no').onclick=()=>{setPref('no');d.remove()}};
  setTimeout(ask,900);
  // when a new plan appears and they said yes, read the whole plan out
  if(plan){let last='';new MutationObserver(()=>{if(pref()!=='yes')return;const n=plan.querySelector('#pname');const t=n&&n.textContent.trim();if(!t||t===last)return;last=t;setTimeout(()=>{const p=pageText();speak(p.text,b)},900)}).observe(plan,{childList:true,subtree:true})}
 });
 if(S&&S.onvoiceschanged!==undefined)S.onvoiceschanged=()=>{};
})();
