/* SideStage: let a friend load their own liked songs (Spotify or Apple Music) and see
   which Ontario shows match THEM. Everything happens in the friend's browser; nothing
   is sent to SideStage or saved anywhere except this browser tab. */
(function(){
const S=window.SS_SETTINGS||{};
const REDIRECT=location.origin+location.pathname;
const mine=()=>window.SS_DATA;
const $=id=>document.getElementById(id);

/* The friend's artist counts are kept in THIS browser (localStorage) so a reload or a later
   visit doesn't need a new sign-in. Nothing is uploaded. "Disconnect" deletes it. */
const LEVI=window.SS_DATA, KEY='ss_friend_v1', VIEW='ss_view';
const store={
  get(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){return null;}},
  set(v){try{localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}},
  view(v){try{if(v)localStorage.setItem(VIEW,v);return localStorage.getItem(VIEW)||'you';}catch(e){return v||'you';}},
  clear(){try{localStorage.removeItem(KEY);localStorage.removeItem(VIEW);}catch(e){}}};
let friendData=null,busy=null;
const fmt=n=>Number(n).toLocaleString('en-CA');
function show(view){
  const f=store.get();if(view==='you'&&!f)view='levi';
  store.view(view);
  if(view==='you'&&!friendData)friendData=Object.assign({},LEVI,{library:{asOf:f.when,tracks:f.total,reported:f.total,artists:f.counts}});
  window.SS_RESETPICK&&SS_RESETPICK();
  loadData(view==='you'?friendData:LEVI);
  ui();
}
function use(counts,total,source){
  store.set({counts,total,source,when:new Date().toISOString().slice(0,10)});
  friendData=null;busy=null;show('you');
}
function status(text){busy=text;ui();}
function banner(text){status(text);}
/* header: Connect buttons before; a "Levi's taste / Your taste" switch after; one status line */
function ui(){
  const bar=$('connect'),who=$('who'),f=store.get(),view=store.view();
  bar.replaceChildren();who.replaceChildren();
  if(busy){who.append(busy);who.hidden=false;bar.hidden=true;return;}
  bar.hidden=false;
  if(!f){
    const opts=document.createElement('div');opts.className='opts';opts.id='connect-opts';
    [['Spotify',spotifyStart],['Apple Music',appleStart]].forEach(([t,fn])=>{
      const b=document.createElement('button');b.textContent='Connect '+t;b.className='connect-'+t.split(' ')[0].toLowerCase();
      b.onclick=()=>{bar.classList.remove('open');Promise.resolve(fn()).catch(e=>{busy=null;ui();alert(t+': '+e.message);});};opts.append(b);});
    const more=document.createElement('button');more.className='more';more.textContent='Connect';
    more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','connect-opts');
    more.onclick=()=>{const o=bar.classList.toggle('open');more.setAttribute('aria-expanded',String(o));};
    bar.append(more,opts);who.hidden=true;
  }else{
    const sw=document.createElement('div');sw.className='taste';sw.setAttribute('role','group');sw.setAttribute('aria-label','Whose taste');
    [['levi',"Levi's taste"],['you','Your taste']].forEach(([v,t])=>{
      const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',String(view===v));
      b.onclick=()=>{if(store.view()!==v)show(v);};sw.append(b);});
    bar.append(sw);
    const src=f.source||'your library';
    const long=document.createElement('span');long.className='long';
    long.textContent=view==='you'?', saved in this browser':' is saved in this browser';
    who.append(view==='you'?'Your '+src+': '+fmt(Object.keys(f.counts).length)+' artists from '+fmt(f.total)+' songs':"Levi's picks. Your "+src,long);
    const d=document.createElement('button');d.className='disconnect';d.textContent='Disconnect';
    d.onclick=()=>{store.clear();friendData=null;show('levi');};
    who.append(d);who.hidden=false;
  }
  window.SS_SNAPCHECK&&setTimeout(SS_SNAPCHECK);
}
const tally=names=>{const c={};names.forEach(n=>{if(n)c[n]=(c[n]||0)+1});return c;};

/* ---------- Spotify (PKCE, Client ID only; no secret anywhere) ---------- */
const rnd=n=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g,'').slice(0,n);
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function spotifyStart(){
  if(!S.spotifyClientId)return alert('Spotify is not set up yet.');
  const v=rnd(64);sessionStorage.setItem('ss_pkce',v);
  const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:S.spotifyClientId,response_type:'code',
    redirect_uri:REDIRECT,scope:'user-library-read',code_challenge_method:'S256',code_challenge:ch});
}
async function spotifyFinish(code){
  history.replaceState(null,'',REDIRECT);
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:REDIRECT,client_id:S.spotifyClientId,code_verifier:sessionStorage.getItem('ss_pkce')||''})});
  const tok=(await r.json()).access_token; if(!tok)return alert('Spotify sign-in did not finish. If you are not on the tester list yet, ask Levi to add your Spotify email.');
  banner('Reading your Spotify liked songs…');
  const names=[];let url='https://api.spotify.com/v1/me/tracks?limit=50',total=0;
  while(url){const p=await (await fetch(url,{headers:{Authorization:'Bearer '+tok}})).json();
    (p.items||[]).forEach(it=>(it.track?.artists||[]).forEach(a=>names.push(a.name)));total=p.total||total;url=p.next;
    banner('Reading your Spotify liked songs… '+names.length);}
  use(tally(names),total,'Spotify');
}

/* ---------- Apple Music (MusicKit JS; developer token made by Levi on his Mac) ---------- */
function loadMusicKit(){return new Promise((ok,no)=>{if(window.MusicKit)return ok();
  const s=document.createElement('script');s.src='https://js-cdn.music.apple.com/musickit/v3/musickit.js';s.onload=()=>document.addEventListener('musickitloaded',ok,{once:true});s.onerror=no;document.head.append(s);
  setTimeout(()=>window.MusicKit&&ok(),3000);});}
async function appleStart(){
  if(!S.appleToken)return alert('Apple Music is not set up yet.');
  await loadMusicKit();
  const mk=await MusicKit.configure({developerToken:S.appleToken,app:{name:'SideStage',build:'1'}});
  await mk.authorize();
  banner('Reading your Apple Music library…');
  const names=[];let path='/v1/me/library/songs?limit=100';
  while(path){const r=await mk.api.music(path);const d=r.data;
    (d.data||[]).forEach(s=>names.push(s.attributes?.artistName));path=d.next||null;
    banner('Reading your Apple Music library… '+names.length);}
  use(tally(names),names.length,'Apple Music');
}

/* ---------- No account: type artists ---------- */
function typeStart(){
  const t=prompt('Type artists you like, separated by commas');
  if(!t)return; const list=t.split(',').map(x=>x.trim()).filter(Boolean);
  const c={};list.forEach(n=>c[n]=5); use(c,list.length,'typed artists');
}

function buttons(){
  const bar=document.createElement('div');bar.id='connect';
  const who=document.createElement('div');who.id='who';who.setAttribute('role','status');who.hidden=true;
  const host=document.querySelector('header .bar')||document.querySelector('header');
  host.append(who,bar);
  document.addEventListener('click',e=>{if(!bar.contains(e.target))bar.classList.remove('open');});
  ui();
}
window.addEventListener('load',()=>{buttons();
  const code=new URLSearchParams(location.search).get('code');
  if(code)setTimeout(()=>spotifyFinish(code).catch(e=>{busy=null;ui();alert('Spotify: '+e.message);}),400);
  else if(store.get()&&store.view()==='you')setTimeout(()=>show('you'));});
})();
