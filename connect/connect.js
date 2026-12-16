/* SideStage: let a friend load their own liked songs (Spotify or Apple Music) and see
   which Ontario shows match THEM. Everything happens in the friend's browser; nothing
   is sent to SideStage or saved anywhere except this browser tab. */
(function(){
const S=window.SS_SETTINGS||{};
const REDIRECT=location.origin+location.pathname;
const mine=()=>window.SS_DATA;
const $=id=>document.getElementById(id);

function use(counts,total,who){
  const lib={asOf:new Date().toISOString().slice(0,10),tracks:total,reported:total,artists:counts};
  loadData(Object.assign({},mine(),{library:lib}));
  banner(who+': '+Object.keys(counts).length+' artists from '+total+' songs');
}
function banner(text){
  let b=$('who');
  if(!b){b=document.createElement('div');b.id='who';document.querySelector('header').after(b);}
  b.replaceChildren(text+'  ');
  const back=document.createElement('button');back.textContent="Back to Levi's picks";
  back.onclick=()=>{sessionStorage.removeItem('ss_friend');loadData(mine());b.remove();};
  b.append(back);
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
  use(tally(names),total,'Your Spotify');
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
  use(tally(names),names.length,'Your Apple Music');
}

/* ---------- No account: type artists ---------- */
function typeStart(){
  const t=prompt('Type artists you like, separated by commas');
  if(!t)return; const list=t.split(',').map(x=>x.trim()).filter(Boolean);
  const c={};list.forEach(n=>c[n]=5); use(c,list.length,'Your picks');
}

function buttons(){
  const bar=document.createElement('div');bar.id='connect';
  [['Spotify',spotifyStart],['Apple Music',appleStart]].forEach(([t,f])=>{
    const b=document.createElement('button');b.textContent=t==='Type artists'?t:'Connect '+t;b.onclick=()=>f().catch?.(e=>alert(t+': '+e.message));b.className='connect-'+t.split(' ')[0].toLowerCase();bar.append(b);});
  const h=document.querySelector('header');(h.querySelector('.brand')?.parentElement===h?h:h).append(bar);h.style.display='flex';h.style.alignItems='center';
}
window.addEventListener('load',()=>{buttons();
  const code=new URLSearchParams(location.search).get('code');
  if(code)setTimeout(()=>spotifyFinish(code).catch(e=>alert('Spotify: '+e.message)),400);});
})();
