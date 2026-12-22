/* SideStage: let a friend load their own music library (Spotify or Apple Music) and see
   which Ontario shows match THEM. Everything happens in the friend's browser; nothing
   is sent to SideStage or saved anywhere except this browser. */
(function(){
const S=window.SS_SETTINGS||{};
const REDIRECT=location.origin+location.pathname;
const $=id=>document.getElementById(id);

/* The friend's artist counts are kept in THIS browser (localStorage) so a reload or a later
   visit doesn't need a new sign-in. Nothing is uploaded. "Disconnect" deletes it.
   Saved per source, so the source chips can switch them on and off:
   liked = liked/library songs, playlists = saved and own playlists, followed = followed or
   library artists, recent = recently played plus top artists. */
const LEVI=window.SS_DATA, KEY='ss_friend_v2', OLD='ss_friend_v1', VIEW='ss_view';
const SOURCES=[['liked','Liked songs'],['playlists','Saved and own playlists'],['followed','Followed artists'],['recent','Recently played']];
// how much one item from each source counts, in "liked songs" (a followed artist counts like 8 liked songs)
const WEIGHT={liked:1,playlists:.5,followed:8,recent:.5};
const store={
  get(){try{
    let v=JSON.parse(localStorage.getItem(KEY)||'null');
    if(!v){const o=JSON.parse(localStorage.getItem(OLD)||'null');   // older saves: liked songs only
      if(o&&o.counts){v={service:o.source,when:o.when,src:{liked:o.counts},n:{liked:o.total},on:['liked'],old:true};store.set(v);localStorage.removeItem(OLD);}}
    return v;}catch(e){return null;}},
  set(v){try{localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}},
  view(v){try{if(v)localStorage.setItem(VIEW,v);return localStorage.getItem(VIEW)||'you';}catch(e){return v||'you';}},
  clear(){try{[KEY,OLD,VIEW].forEach(k=>localStorage.removeItem(k));}catch(e){}}};
let busy=null;
const fmt=n=>Number(n).toLocaleString('en-CA');
const K=s=>Engine.key(s);
/* the friend's counts: the switched-on sources, weighted and added up */
function mix(f){
  const out={},on=(f.on&&f.on.length?f.on:Object.keys(f.src));
  for(const s of on)for(const [name,n] of Object.entries(f.src[s]||{}))out[name]=(out[name]||0)+n*(WEIGHT[s]||1);
  for(const k in out)out[k]=Math.max(1,Math.round(out[k]));
  return out;}
/* Shared: artists both Levi and the friend like; ranked by the LOWER of the two counts,
   so an artist only ranks high when both of you play them a lot */
function shared(f){
  const you=new Map(Object.entries(mix(f)).map(([n,c])=>[K(n),c])),out={};
  for(const [name,c] of Object.entries(LEVI.library.artists)){const y=you.get(K(name));if(y)out[name]=Math.min(c,y);}
  return out;}
function dataFor(view,f){
  const lib=view==='shared'?shared(f):mix(f);
  const n=Object.keys(lib).length;
  return Object.assign({},LEVI,{library:{asOf:f.when,tracks:view==='shared'?n:Object.values(f.n||{}).reduce((a,b)=>a+b,0)||n,artists:lib}});}
function show(view){
  const f=store.get();if(view!=='levi'&&!f)view='levi';
  store.view(view);
  if(f&&f.genres)window.SS_GENRES=f.genres;
  window.SS_RESETPICK&&SS_RESETPICK();
  /* what each source says per artist, for the ticket: liked-song count, playlists, followed, played recently */
  window.SS_SRC=view==='levi'?{liked:LEVI.library.artists,view}:Object.assign({view,service:f.service},f.src,f.plc?{plc:f.plc}:{},f.rp?{rp:f.rp}:{});
  /* per-artist details for the artist profile (songs, albums, playlists, recent plays); only in "You" and "Shared" */
  window.SS_DET=view==='levi'?null:(f.det||null);
  loadData(view==='levi'?LEVI:dataFor(view,f));
  ui();
}
/* the artist profile keeps details only for artists that have a listed show, so the saved data stays small */
function prune(f){
  if(!f.det)return;
  const counts={};for(const s of Object.values(f.src))for(const n in s)counts[n]=1;
  let keep=new Set();
  try{keep=new Set(Engine.find(LEVI.catalog,{artists:counts},[]).flatMap(e=>e.hits.map(h=>K(h.name))));}catch(e){}
  for(const n of Object.keys(f.det))if(!keep.has(K(n)))delete f.det[n];
}
function use(f){
  f.when=new Date().toISOString().slice(0,10);prune(f);
  f.on=SOURCES.map(s=>s[0]).filter(s=>Object.keys(f.src[s]||{}).length);
  store.set(f);busy=null;show('you');
}
function status(text){busy=text;ui();}
/* header: Connect buttons before; a "Levi's taste / Your taste / Shared" switch after; one status line.
   Under the Concerts tabs: chips to pick which of the friend's sources count. */
function ui(){
  const bar=$('connect'),who=$('who'),f=store.get(),view=store.view();
  bar.replaceChildren();who.replaceChildren();srcbar(f,view);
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
    [['levi','Levi',"'s taste"],['you','You','r taste'],['shared','Shared','']].forEach(([v,t,rest])=>{
      const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',String(view===v));
      if(rest){const r=document.createElement('span');r.className='lg';r.textContent=rest;b.append(r);}  // phones show the short word
      if(v==='shared')b.title='Artists you and Levi both like';
      b.onclick=()=>{if(store.view()!==v)show(v);};sw.append(b);});
    bar.append(sw);
    const src=f.service||'library',mine=Object.keys(mix(f)).length,both=Object.keys(shared(f)).length;
    const long=document.createElement('span');long.className='long';long.textContent=view==='levi'?' is saved in this browser':', saved in this browser';
    who.append(view==='you'?'Your '+src+': '+fmt(mine)+' artists':view==='shared'?(both?fmt(both)+' artists you and Levi both like':'No artists in common with shows yet'):"Levi's picks. Your "+src,long);
    const d=document.createElement('button');d.className='disconnect';d.textContent='Disconnect';
    d.onclick=()=>{store.clear();show('levi');};
    if(window.SS_HISTORY&&SS_HISTORY.ready()&&f.service==='Spotify'){const h=document.createElement('button');h.className='disconnect hist';
      h.textContent=SS_HISTORY.on()?'History':'Keep history';h.title='Listening history: total time and first listen';h.onclick=()=>SS_HISTORY.panel();who.append(h);}
    who.append(d);who.hidden=false;
  }
  window.SS_RELAYOUT&&setTimeout(SS_RELAYOUT);
}
function srcbar(f,view){
  let box=$('srcbar');
  if(!box){box=document.createElement('div');box.id='srcbar';box.className='chipbar';box.setAttribute('role','group');box.setAttribute('aria-label','Which of your music counts');
    const t=document.querySelector('#concerts .tabs');if(!t)return;t.before(box);}
  box.hidden=!f||view==='levi'||!!busy;if(box.hidden)return;
  box.replaceChildren(Object.assign(document.createElement('span'),{className:'cb-h',textContent:'Your taste from'}));
  for(const [s,label] of SOURCES){
    const n=f.n&&f.n[s],has=Object.keys(f.src[s]||{}).length;
    const b=document.createElement('button');b.className='fchip';b.textContent=label+(has&&n?' · '+fmt(n):'');
    b.setAttribute('aria-pressed',String(!!has&&f.on.includes(s)));b.disabled=!has;
    if(!has)b.title=f.old?'Connect again to add this':'Nothing found in your library';
    b.onclick=()=>{const on=new Set(f.on);on.has(s)?on.delete(s):on.add(s);if(!on.size)return;f.on=SOURCES.map(x=>x[0]).filter(x=>on.has(x));store.set(f);show(store.view());};
    box.append(b);}
  if(f.old||SOURCES.some(([s])=>!(s in f.src))){
    const r=document.createElement('button');r.className='cb-link';r.textContent='Add playlists, follows and recent plays';
    r.onclick=()=>(f.service==='Apple Music'?appleStart:spotifyStart)().catch(e=>{busy=null;ui();alert(e.message);});box.append(r);}
}
const add=(c,name,w=1)=>{if(name)c[name]=(c[name]||0)+w;};

/* ---------- Spotify (PKCE, Client ID only; no secret anywhere) ---------- */
const rnd=n=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g,'').slice(0,n);
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const SCOPES='user-library-read user-follow-read playlist-read-private playlist-read-collaborative user-read-recently-played user-top-read';
async function spotifyStart(){
  if(!S.spotifyClientId)return alert('Spotify is not set up yet.');
  const v=rnd(64),state=rnd(16);
  sessionStorage.setItem('ss_pkce',v);sessionStorage.setItem('ss_state',state);sessionStorage.setItem('ss_pending',String(Date.now()));
  const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:S.spotifyClientId,response_type:'code',
    redirect_uri:REDIRECT,scope:SCOPES,state,code_challenge_method:'S256',code_challenge:ch});
}
async function spotifyFinish(code,verifier){
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:REDIRECT,client_id:S.spotifyClientId,code_verifier:verifier})});
  const tj=await r.json(),tok=tj.access_token; if(!tok)return alert('Spotify sign-in did not finish. If you are not on the tester list yet, ask Levi to add your Spotify email.');
  /* "Keep my listening history" was pressed: hand the refresh token to SideStage's history server (connect/history.js),
     which stores it encrypted. Otherwise the refresh token is dropped here, as before. */
  if(window.SS_HISTORY&&SS_HISTORY.wanted()){status('Turning on your listening history…');
    try{const j=await SS_HISTORY.enrol(tj.refresh_token);setTimeout(()=>SS_HISTORY.panel('History is on. '+(j.added?'Saved your last '+j.added+' plays. ':'')+'New plays are added every 30 minutes.'),400);}
    catch(e){setTimeout(()=>alert('History: '+e.message),300);}}
  /* "Shows I went to" sync: trade this sign-in for a sync key once (went.js, history/worker.js /went). The token itself is not kept. */
  if(window.SS_WENT_SYNC)SS_WENT_SYNC.link(tok).catch(e=>console.warn('went sync',e));
  const get=async url=>{for(let i=0;i<4;i++){const x=await fetch(url,{headers:{Authorization:'Bearer '+tok}});
      if(x.status===429){await new Promise(ok=>setTimeout(ok,1000*(+x.headers.get('Retry-After')||2)));continue;}
      if(!x.ok)throw Error('Spotify '+x.status);return x.json();}throw Error('Spotify is busy');};
  const f={service:'Spotify',src:{},n:{},genres:{},plc:{},rp:{},det:{}};
  /* details per artist: liked [song, album, date liked], pl {playlist id: [name, yours 1/0, [songs]]}, rp [song, played at, ms], top rank */
  const D=n=>f.det[n]||(f.det[n]={liked:[],pl:{},rp:[]});
  let me='';try{me=(await get('https://api.spotify.com/v1/me')).id||'';}catch(e){}
  const G=a=>{if(a&&a.name&&a.genres&&a.genres.length&&window.SS_BUCKETS_OF){const b=[...new Set(a.genres.flatMap(SS_BUCKETS_OF))];if(b.length)f.genres[a.name]=b;}};
  const step=async(src,label,fn)=>{f.src[src]={};f.n[src]=0;try{await fn(f.src[src],label);}catch(e){console.warn(label,e);}};
  await step('liked','liked songs',async c=>{let url='https://api.spotify.com/v1/me/tracks?limit=50';
    while(url){const p=await get(url);(p.items||[]).forEach(it=>(it.track?.artists||[]).forEach(a=>{add(c,a.name);if(a.name)D(a.name).liked.push([it.track.name||'',it.track.album?.name||'',(it.added_at||'').slice(0,10)]);}));f.n.liked+=(p.items||[]).length;url=p.next;
      status('Reading your Spotify liked songs… '+fmt(f.n.liked));}});
  await step('followed','followed artists',async c=>{let url='https://api.spotify.com/v1/me/following?type=artist&limit=50';
    while(url){const p=(await get(url)).artists||{};(p.items||[]).forEach(a=>{add(c,a.name);G(a);});f.n.followed+=(p.items||[]).length;url=p.next;
      status('Reading the artists you follow… '+fmt(f.n.followed));}});
  await step('playlists','playlists',async c=>{let url='https://api.spotify.com/v1/me/playlists?limit=50',lists=[];
    while(url&&lists.length<150){const p=await get(url);lists.push(...(p.items||[]).filter(Boolean));url=p.next;}
    let done=0;f.lists=lists.length;
    for(const pl of lists){const h=(pl.items&&pl.items.href)||(pl.tracks&&pl.tracks.href);done++;if(!h)continue;
      let u=h+(h.includes('?')?'&':'?')+'limit=100',pages=0;
      const inList=new Set(),own=pl.owner&&pl.owner.id===me?1:0;
      try{while(u&&pages++<20){const p=await get(u);(p.items||[]).forEach(it=>{const t=it.track||it.item;(t?.artists||[]).forEach(a=>{add(c,a.name);if(a.name){inList.add(a.name);
        const e=D(a.name).pl;(e[pl.id]||(e[pl.id]=[pl.name||'Untitled playlist',own,[]]))[2].push(t.name||'');}});if(t)f.n.playlists++;});u=p.next;}}
      catch(e){/* playlists we can't open (Spotify limits some for test apps) are skipped */}
      inList.forEach(n=>add(f.plc,n));
      status('Reading your playlists… '+done+' of '+lists.length);}});
  await step('recent','recent plays',async c=>{
    const p=await get('https://api.spotify.com/v1/me/player/recently-played?limit=50');
    (p.items||[]).forEach(it=>(it.track?.artists||[]).forEach(a=>{add(c,a.name);add(f.rp,a.name);if(a.name)D(a.name).rp.push([it.track.name||'',it.played_at||'',it.track.duration_ms||0]);}));f.n.recent+=(p.items||[]).length;
    try{const t=await get('https://api.spotify.com/v1/me/top/artists?limit=50&time_range=medium_term');
      (t.items||[]).forEach((a,i)=>{add(c,a.name,8-i*.15);G(a);if(a.name)D(a.name).top=i+1;});f.n.recent+=(t.items||[]).length;
      f.tops={artists:{medium:(t.items||[]).slice(0,20).map(a=>a.name)},tracks:{}};}catch(e){}
    /* the account dashboard's top lists (12-22): Spotify's own rankings for about 4 weeks, 6 months and a year */
    if(f.tops){for(const r of ['short','long'])try{const t=await get('https://api.spotify.com/v1/me/top/artists?limit=20&time_range='+r+'_term');
        f.tops.artists[r]=(t.items||[]).map(a=>a.name);(t.items||[]).forEach(G);}catch(e){}
      for(const r of ['short','medium','long'])try{const t=await get('https://api.spotify.com/v1/me/top/tracks?limit=10&time_range='+r+'_term');
        f.tops.tracks[r]=(t.items||[]).map(x=>[x.name||'',(x.artists||[]).map(a=>a.name).join(', ')]);}catch(e){}}
    status('Reading your recent plays…');});
  use(f);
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
  const f={service:'Apple Music',src:{},n:{},plc:{},rp:{},det:{}};
  const D=n=>f.det[n]||(f.det[n]={liked:[],pl:{},rp:[]});
  const pages=async(path,each,label,max=200)=>{let n=0;while(path&&n++<max){const d=(await mk.api.music(path)).data;(d.data||[]).forEach(each);path=d.next||null;status(label());}};
  const step=async(src,fn)=>{f.src[src]={};f.n[src]=0;try{await fn(f.src[src]);}catch(e){console.warn(src,e);}};
  await step('liked',c=>pages('/v1/me/library/songs?limit=100',s=>{const a=s.attributes||{};add(c,a.artistName);if(a.artistName)D(a.artistName).liked.push([a.name||'',a.albumName||'',(a.dateAdded||'').slice(0,10)]);f.n.liked++;},()=>'Reading your Apple Music library… '+fmt(f.n.liked)));
  await step('followed',c=>pages('/v1/me/library/artists?limit=100',a=>{add(c,a.attributes?.name);f.n.followed++;},()=>'Reading your library artists… '+fmt(f.n.followed)));
  await step('playlists',async c=>{const lists=[];await pages('/v1/me/library/playlists?limit=100',p=>lists.push(p),()=>'Finding your playlists…',10);
    f.lists=lists.length;
    let i=0;for(const p of lists){i++;const id=p.id,nm=p.attributes?.name||'Untitled playlist',own=p.attributes?.canEdit?1:0,inList=new Set();try{await pages('/v1/me/library/playlists/'+encodeURIComponent(id)+'/tracks?limit=100',s=>{const a=s.attributes?.artistName;add(c,a);if(a){inList.add(a);const e=D(a).pl;(e[id]||(e[id]=[nm,own,[]]))[2].push(s.attributes?.name||'');}f.n.playlists++;},()=>'Reading your playlists… '+i+' of '+lists.length,20);}catch(e){}
      inList.forEach(n=>add(f.plc,n));}});
  await step('recent',c=>pages('/v1/me/recent/played/tracks?limit=30',s=>{const a=s.attributes||{};add(c,a.artistName);add(f.rp,a.artistName);if(a.artistName)D(a.artistName).rp.push([a.name||'','',a.durationInMillis||0]);f.n.recent++;},()=>'Reading your recent plays…',5));
  use(f);
}

window.SS_SPOTIFY_START=spotifyStart;
/* for the account dashboard (12-22): read-only access to what this browser keeps, and the same buttons */
window.SS_ACCOUNT={get:()=>store.get(),view:()=>store.view(),mix:f=>mix(f),shared:f=>shared(f),spotify:spotifyStart,apple:appleStart,
  disconnect(){store.clear();show('levi');},run(fn){Promise.resolve(fn()).catch(e=>{busy=null;ui();alert(e.message);});}};   // used by connect/history.js to sign in again for history
function buttons(){
  const bar=document.createElement('div');bar.id='connect';
  const who=document.createElement('div');who.id='who';who.setAttribute('role','status');who.hidden=true;
  const host=document.querySelector('header .bar')||document.querySelector('header');
  host.append(who,bar);
  document.addEventListener('click',e=>{if(!bar.contains(e.target))bar.classList.remove('open');});
  ui();
}
/* Coming back from Spotify: finish ONLY when this tab just started a sign-in (state matches, under 15 minutes).
   The address bar is cleaned first, so a reload, the back button or a bookmark never re-runs it. */
function pendingSpotify(){
  const q=new URLSearchParams(location.search),code=q.get('code'),err=q.get('error'),state=q.get('state');
  if(code||err||state)history.replaceState(null,'',REDIRECT+location.hash);
  const started=+sessionStorage.getItem('ss_pending')||0,verifier=sessionStorage.getItem('ss_pkce'),want=sessionStorage.getItem('ss_state');
  const fresh=started&&Date.now()-started<15*60*1000&&verifier&&state&&state===want;
  if(code||err)['ss_pending','ss_pkce','ss_state'].forEach(k=>sessionStorage.removeItem(k));
  if(!fresh)return null;
  if(err){setTimeout(()=>alert('Spotify sign-in was cancelled.'),300);return null;}
  return code?{code,verifier}:null;
}
window.addEventListener('load',()=>{
  const p=pendingSpotify();buttons();
  if(p){status('Signing in to Spotify…');setTimeout(()=>spotifyFinish(p.code,p.verifier).catch(e=>{busy=null;ui();alert('Spotify: '+e.message);}),200);}
  else if(store.get()&&store.view()!=='levi')setTimeout(()=>show(store.view()));});
})();
