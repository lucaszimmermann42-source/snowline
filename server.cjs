const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const PORT=Number(process.env.PORT)||8080;
const PARKS=new Set(['alpine','forest','glacier','sunset','night','bigair','mega','powder','fir','icefield','suncrest','railvalley','moonlight','alpineflow','tankyard','summit','eagle']);
for(let i=18;i<=100;i++)PARKS.add('tour'+String(i).padStart(3,'0'));
const DATA=process.env.SNOWLINE_DATA||path.join(__dirname,'leaderboards.json');
let db=null;
async function initDatabase(){
 if(process.env.DATABASE_URL){
  const {Pool}=require('pg');
  db=new Pool({connectionString:process.env.DATABASE_URL});
  await db.query('CREATE TABLE IF NOT EXISTS snowline_scores (park TEXT NOT NULL, player_id TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, PRIMARY KEY (park, player_id))');
 }else if(process.env.SNOWLINE_REQUIRE_DB==='1'){
  throw Error('DATABASE_URL fehlt für die dauerhafte Rangliste.');
 }
}
let boards={};
try{boards=JSON.parse(fs.readFileSync(DATA,'utf8'))}catch{}
const rooms=new Map([
 ['public-1',{id:'public-1',public:true,park:null,players:new Map()}],
 ['public-2',{id:'public-2',public:true,park:null,players:new Map()}]
]);
const sessions=new Map();
const token=()=>crypto.randomUUID();
function roomInfo(r){return {id:r.id,public:r.public,park:r.park,count:r.players.size,capacity:8,code:r.public?null:r.id}}
function emit(res,event,data){if(res&&!res.destroyed&&!res.writableEnded)res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n')}
function announce(r){r.dirty=true;for(const p of r.players.values())emit(p.stream,'room',roomInfo(r))}
function remove(id){
 const p=sessions.get(id);if(!p)return;
 sessions.delete(id);const r=rooms.get(p.room);if(!r)return;
 r.players.delete(id);if(p.stream){emit(p.stream,'closed',{});p.stream.end()}
 if(!r.players.size){if(r.public)r.park=null;else rooms.delete(r.id)}else announce(r);
}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function body(req){
 let s='';for await(const chunk of req){s+=chunk;if(s.length>16000)throw Error('Anfrage zu groß')}
 return JSON.parse(s||'{}');
}
function cleanName(n){return String(n||'Rider').trim().slice(0,20)||'Rider'}
function vector(v,n){return Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)?v.map(x=>Math.max(-10000,Math.min(10000,x))):null}
function cleanState(s){
 if(!s||!s.active)return {active:false};
 const p=vector(s.p,3),q=vector(s.q,4),pq=vector(s.pq,4),pp=vector(s.pp,3),uq=vector(s.uq,4),lq=vector(s.lq,4);
 if(!p||!q||!pq||!pp||!uq||!lq)return {active:false};
 return {active:true,p,q,pq,pp,uq,lq,uy:Number.isFinite(s.uy)?s.uy:0,ly:Number.isFinite(s.ly)?s.ly:0,
  arms:[vector(s.arms?.[0],4),vector(s.arms?.[1],4)],skis:[vector(s.skis?.[0],4),vector(s.skis?.[1],4)]};
}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),route=url.pathname;
  if(req.method==='GET'&&route==='/health')return json(res,200,{ok:true});
  if(req.method==='GET'&&(route==='/'||route==='/game.html')){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'game.html')).pipe(res);return;
  }
  if(req.method==='GET'&&route==='/api/lobbies'){
   return json(res,200,[...rooms.values()].filter(r=>r.public).map(roomInfo));
  }
  if(req.method==='POST'&&route==='/api/join'){
   const b=await body(req);let r;
   if(b.mode==='create'){
    if(!PARKS.has(b.park))return json(res,400,{error:'Unbekannter Park'});
    let code;do{code=crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(rooms.has(code));
    r={id:code,public:false,park:b.park,players:new Map()};rooms.set(code,r);
   }else if(b.mode==='code'){
    r=rooms.get(String(b.code||'').trim().toUpperCase());if(!r||r.public)return json(res,404,{error:'Privater Code nicht gefunden'});
   }else{
    r=rooms.get(b.room);if(!r?.public)return json(res,404,{error:'Lobby nicht gefunden'});
   }
   if(r.players.size>=8)return json(res,409,{error:'Lobby ist voll'});
   if(!r.park){if(!PARKS.has(b.park))return json(res,400,{error:'Unbekannter Park'});r.park=b.park}
   const id=token(),p={id,room:r.id,name:cleanName(b.name),seen:Date.now(),state:{active:false},stream:null};
   sessions.set(id,p);r.players.set(id,p);announce(r);return json(res,200,{session:id,room:roomInfo(r)});
  }
  if(req.method==='GET'&&route==='/api/events'){
   const p=sessions.get(url.searchParams.get('session'));if(!p)return json(res,404,{error:'Sitzung beendet'});
   if(p.stream)p.stream.end();
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
   p.stream=res;p.seen=Date.now();rooms.get(p.room).dirty=true;emit(res,'room',roomInfo(rooms.get(p.room)));
   res.on('close',()=>{if(p.stream===res)p.stream=null});return;
  }
  if(req.method==='POST'&&route==='/api/state'){
   const b=await body(req),p=sessions.get(b.session);if(!p)return json(res,404,{error:'Sitzung beendet'});
   p.seen=Date.now();const previous=p.state.active;p.state=cleanState(b.state);if(previous||p.state.active)rooms.get(p.room).dirty=true;return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&route==='/api/leave'){
   const b=await body(req);remove(b.session);return json(res,200,{ok:true});
  }
  if(req.method==='GET'&&route==='/api/leaderboard'){
   const park=url.searchParams.get('park');if(!PARKS.has(park))return json(res,400,{error:'Unbekannter Park'});
   const rows=db?(await db.query('SELECT name, score FROM snowline_scores WHERE park=$1 ORDER BY score DESC, name ASC LIMIT 10',[park])).rows:
    Object.values(boards[park]||{}).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,10);
   return json(res,200,rows.map(({name,score})=>({name,score})));
  }
  if(req.method==='POST'&&route==='/api/score'){
   const b=await body(req);
   if(!PARKS.has(b.park)||typeof b.playerId!=='string'||b.playerId.length>80||!Number.isSafeInteger(b.score)||b.score<0||b.score>1000000000)
    return json(res,400,{error:'Ungültiges Ergebnis'});
   if(db){
    await db.query('INSERT INTO snowline_scores (park, player_id, name, score) VALUES ($1,$2,$3,$4) ON CONFLICT (park, player_id) DO UPDATE SET name=EXCLUDED.name, score=EXCLUDED.score WHERE EXCLUDED.score>snowline_scores.score',
     [b.park,b.playerId,cleanName(b.name),b.score]);
   }else{
    const rows=boards[b.park]||={};
    if(!rows[b.playerId]||b.score>rows[b.playerId].score){
     rows[b.playerId]={name:cleanName(b.name),score:b.score};
     fs.writeFileSync(DATA,JSON.stringify(boards,null,2));
    }
   }
   return json(res,200,{ok:true});
  }
  json(res,404,{error:'Nicht gefunden'});
 }catch(e){if(!res.headersSent)json(res,400,{error:'Anfrage fehlgeschlagen'});else res.end()}
});
setInterval(()=>{
 const now=Date.now();
 for(const [id,p] of sessions){
  if(p.stream&&!p.stream.destroyed&&!p.stream.writableEnded)continue;
  if(now-p.seen>120000)remove(id);
 }
 for(const r of rooms.values()){
  if(!r.dirty)continue;
  for(const p of r.players.values())if(p.stream){
   const peers=[...r.players.values()].filter(q=>q.id!==p.id).map(q=>({id:q.id,name:q.name,state:q.state}));
   emit(p.stream,'peers',peers);
  }
  r.dirty=false;
 }
},200);
// Keep event streams open while the game is idle or a browser tab is in the background.
setInterval(()=>{
 for(const p of sessions.values()){
  if(p.stream&&!p.stream.destroyed&&!p.stream.writableEnded)p.stream.write(': keepalive\n\n');
 }
},15000).unref();
initDatabase().then(()=>server.listen(PORT,'0.0.0.0',()=>console.log('SNOWLINE läuft auf http://localhost:'+PORT)))
 .catch(e=>{console.error('Datenbank konnte nicht gestartet werden:',e.message);process.exit(1)});
