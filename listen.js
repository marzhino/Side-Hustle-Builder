// SHB read-aloud: uses the browser's own speech voices (free, offline-capable, no data sent to SHB).
(function(){
 const S=window.speechSynthesis;if(!S)return;
 const LANG={en:'en-GB',es:'es-ES',fr:'fr-FR',de:'de-DE',it:'it-IT',pt:'pt-PT',pl:'pl-PL',ru:'ru-RU',tr:'tr-TR',ar:'ar-SA',ur:'ur-PK',hi:'hi-IN',zh:'zh-CN',sw:'sw-KE',am:'am-ET',ha:'ha-NG',yo:'yo-NG',ig:'ig-NG',zu:'zu-ZA',ht:'fr-HT'};
 const lang=()=>{let l='en';try{l=localStorage.getItem('shb-lang')||document.documentElement.lang||'en'}catch{}return LANG[l.slice(0,2)]||'en-GB'};
 const voice=()=>{const want=lang(),vs=S.getVoices();return vs.find(v=>v.lang===want)||vs.find(v=>v.lang.startsWith(want.slice(0,2)))||null};
 let active=null;
 const clean=el=>{const c=el.cloneNode(true);c.querySelectorAll('button,select,input,textarea,script,style,.buy,.kprev,.noread,nav,svg,[aria-hidden=true]').forEach(x=>x.remove());return c.innerText||c.textContent||''};
 const chunks=t=>t.replace(/\s+/g,' ').trim().split(/(?<=[.!?。！？])\s+/).reduce((a,s)=>{if(a.length&&(a[a.length-1]+' '+s).length<220)a[a.length-1]+=' '+s;else a.push(s);return a},[]).filter(x=>x.trim());
 function stop(){S.cancel();if(active){active.setAttribute('aria-pressed','false');active.classList.remove('reading')}active=null}
 function speak(text,btn){stop();const parts=chunks(text);if(!parts.length)return;active=btn||null;if(btn){btn.setAttribute('aria-pressed','true');btn.classList.add('reading')}
  const v=voice(),L=lang();parts.forEach((p,i)=>{const u=new SpeechSynthesisUtterance(p);u.lang=L;if(v)u.voice=v;u.rate=1;if(i===parts.length-1)u.onend=()=>{if(active===btn)stop()};S.speak(u)})}
 function pageText(){const plan=document.getElementById('plan');if(plan&&plan.textContent.trim())return clean(plan);
  const intro=document.querySelector('.intro');if(intro)return clean(intro);const m=document.querySelector('main')||document.body;return clean(m)}
 window.shbListen={speak,stop,pageText};
 function wire(btn){btn.addEventListener('click',()=>{if(btn===active){stop();return}speak(pageText(),btn)})}
 document.addEventListener('DOMContentLoaded',()=>{
  let b=document.getElementById('listenBtn');
  if(!b){b=document.createElement('button');b.type='button';b.id='listenBtn';b.className='listenfab';b.setAttribute('aria-pressed','false');b.innerHTML='<span aria-hidden="true">🎧</span> Listen';
   const st=document.createElement('style');st.textContent='.listenfab{position:fixed;bottom:18px;left:18px;z-index:60;border:0;border-radius:999px;padding:12px 18px;font:700 15px system-ui,sans-serif;background:#c6ff3d;color:#160733;box-shadow:0 6px 20px rgb(0 0 0/.25);cursor:pointer}.listenfab[aria-pressed=true]{background:#160733;color:#c6ff3d}';document.head.appendChild(st);document.body.appendChild(b)}
  wire(b);
  // a small speaker on each plan section
  const plan=document.getElementById('plan');if(plan){new MutationObserver(()=>{plan.querySelectorAll('.sec>h3').forEach(h=>{const sec=h.parentElement;if(sec.classList.contains('buy')||h.querySelector('.secspk'))return;const s=document.createElement('button');s.type='button';s.className='secspk';s.title='Listen';s.setAttribute('aria-label','Listen to this part');s.setAttribute('aria-pressed','false');s.textContent='🔊';s.onclick=e=>{e.stopPropagation();if(s===active){stop();return}speak(clean(sec),s)};h.appendChild(s)})}).observe(plan,{childList:true,subtree:true})}
  window.addEventListener('pagehide',stop);
 });
 if(S.onvoiceschanged!==undefined)S.onvoiceschanged=()=>{};
})();
