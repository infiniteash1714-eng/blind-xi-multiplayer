'use strict';
const express=require('express'),http=require('http'),{Server}=require('socket.io'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const pools=require('./players');
const app=express(),server=http.createServer(app),io=new Server(server,{cors:{origin:false}});
app.disable('x-powered-by');app.use(express.static(path.join(__dirname,'public')));
app.get('/health',(_,res)=>res.json({ok:true}));
const store=process.env.DATA_DIR||path.join(__dirname,'data');fs.mkdirSync(store,{recursive:true});
const dbfile=path.join(store,'rooms.json');let rooms={};try{rooms=JSON.parse(fs.readFileSync(dbfile,'utf8'))}catch{};for(const r of Object.values(rooms))for(const p of r.players){p.online=false;p.sockets=[]}
const roles=['GK','RB','CB','CB','LB','DM','CM','AM','RW','LW','ST'];
const titles=['Goalkeeper','Right Back','Centre Back','Centre Back','Left Back','Defensive Midfielder','Central Midfielder','Attacking Midfielder','Right Winger','Left Winger','Striker'];
const rand=n=>crypto.randomInt(n),shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const token=()=>crypto.randomBytes(24).toString('hex');
const PICK_MS=120000;
const clean=s=>String(s||'').trim().slice(0,28).replace(/[<>]/g,'');
const save=()=>{const tmp=dbfile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(rooms));fs.renameSync(tmp,dbfile)};
const error=(cb,msg)=>typeof cb==='function'&&cb({ok:false,error:msg});
const reply=(cb,payload)=>typeof cb==='function'&&cb({ok:true,...payload});
function newCode(){let code;do{code=Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rand(32)]).join('')}while(rooms[code]);return code}
function generate(players){let used=new Set(),base=[];return shuffle(roles.map((pos,slot)=>({pos,slot,title:titles[slot]}))).map((slot,i)=>{
 if(i%2===0)base=shuffle(players.map(p=>p.id));else base=[...base].reverse();
 let eligible=shuffle(pools[slot.pos].filter(p=>!used.has(p.name.toLocaleLowerCase())));
 if(eligible.length<6)throw Error('Insufficient pool for '+slot.pos);
 let best=eligible.slice().sort((a,b)=>b.r-a.r)[rand(Math.min(5,eligible.length))];
 let bait=eligible.filter(p=>p!==best&&p.r<best.r-.15).sort((a,b)=>(b.MIN||0)-(a.MIN||0))[0];
 let cards=shuffle([best,...shuffle(bait?[bait,...eligible.filter(p=>p!==best&&p!==bait)]:eligible.filter(p=>p!==best)).slice(0,5)]);
 cards.forEach(p=>used.add(p.name.toLocaleLowerCase()));return {...slot,order:[...base],cards,picks:[]};
})}

// Transparent server-authoritative XI score. Rating is mapped from 5.0–8.5 to 0–100;
// sample reliability gently shrinks small-minute samples toward 6.5.
// Fit is 100 when the selected player was sourced from the drafted role's pool.
// Balance rewards contributions in defence, progression and attack, not club/nationality.
function scoreTeam(picks){
 const n=picks.length||1;
 const q=picks.reduce((sum,x)=>{const p=x.player;const minutes=Number(p.MIN||0);const reliability=Math.min(1,minutes/1800);const adjusted=6.5+(Number(p.r||6.5)-6.5)*(0.55+0.45*reliability);return sum+Math.max(0,Math.min(100,(adjusted-5)/3.5*100));},0)/n;
 const fit=picks.reduce((sum,x)=>sum+(pools[x.pos]?.some(p=>p.name===x.player.name)?100:75),0)/n;
 const def=picks.filter(x=>['GK','RB','LB','CB','DM'].includes(x.pos));
 const mid=picks.filter(x=>['DM','CM','AM'].includes(x.pos));
 const att=picks.filter(x=>['RW','LW','ST','AM'].includes(x.pos));
 const per90=(p,k)=>Number(p[k]||0)*90/Math.max(450,Number(p.MIN||0));
 const defense=def.length?def.reduce((v,x)=>v+per90(x.player,'TKL')+per90(x.player,'INT')+per90(x.player,'CLR')*.15,0)/def.length:0;
 const progression=mid.length?mid.reduce((v,x)=>v+per90(x.player,'A')*3+per90(x.player,'TCH')*.025,0)/mid.length:0;
 const attack=att.length?att.reduce((v,x)=>v+per90(x.player,'G')*3+per90(x.player,'A')*2+per90(x.player,'SOT')*.2,0)/att.length:0;
 // Balance is intentionally a small bonus and has a published, deterministic cap.
 const balance=Math.min(100,35+Math.min(25,defense*4)+Math.min(20,progression*8)+Math.min(20,attack*10));
 const parts={quality:+(q*.8).toFixed(2),fit:+(fit*.15).toFixed(2),balance:+(balance*.05).toFixed(2)};
 return {...parts,total:+(parts.quality+parts.fit+parts.balance).toFixed(2)};
}

function view(room,viewer){const round=room.rounds?.[room.index];return {code:room.code,status:room.status,hostId:room.hostId,me:viewer?.id||null,players:room.players.map(p=>({id:p.id,name:p.name,online:!!p.online})),index:room.index,deadline:room.deadline||null,pickSeconds:PICK_MS/1000,round:round?{pos:round.pos,slot:round.slot,title:round.title,order:round.order,picks:round.picks,cards:round.cards.map((p,j)=>({...p,name:(round.picks.length===room.players.length||round.picks.some(x=>x.card===j))?p.name:null,club:(round.picks.length===room.players.length||round.picks.some(x=>x.card===j))?p.club:null,league:(round.picks.length===room.players.length||round.picks.some(x=>x.card===j))?p.league:null,r:(round.picks.length===room.players.length||round.picks.some(x=>x.card===j))?p.r:null}))}:null,teams:room.rounds?room.players.map(p=>({id:p.id,picks:room.rounds.flatMap(r=>r.picks.filter(x=>x.player===p.id).map(x=>({slot:r.slot,pos:r.pos,player:r.cards[x.card]})))})):[],scores:room.status==='finished'?room.players.map(p=>{const picks=room.rounds.flatMap(r=>r.picks.filter(x=>x.player===p.id).map(x=>({slot:r.slot,pos:r.pos,player:r.cards[x.card]})));return {id:p.id,...scoreTeam(picks)}}):null,finished:room.status==='finished'};}
function resetClock(room){let r=room.rounds?.[room.index];room.deadline=room.status==='draft'&&r&&r.picks.length<room.players.length?Date.now()+PICK_MS:null}
function autopick(room){let r=room.rounds?.[room.index];if(room.status!=='draft'||!r||r.picks.length>=room.players.length)return;let available=r.cards.map((_,i)=>i).filter(i=>!r.picks.some(p=>p.card===i));let player=r.order[r.picks.length];let card=available[rand(available.length)];r.picks.push({player,card,auto:true});resetClock(room);save();broadcast(room)}
setInterval(()=>{for(const room of Object.values(rooms)){if(room.status==='draft'&&room.deadline&&Date.now()>=room.deadline)autopick(room)}},1000).unref();
function broadcast(room){for(const p of room.players){for(const sid of p.sockets||[])io.to(sid).emit('room',view(room,p))}}
function getPlayer(room,auth){return room.players.find(p=>p.secret===auth)}
function identity(socket,data,cb){let room=rooms[String(data?.code||'').toUpperCase()],p=room&&getPlayer(room,data?.secret);if(!p){error(cb,'Room or player session not found');return null}return {room,p}}
function joinSocket(socket,room,p){p.sockets=p.sockets||[];if(!p.sockets.includes(socket.id))p.sockets.push(socket.id);p.online=true;socket.join(room.code);socket.data.room=room.code;socket.data.pid=p.id}
io.on('connection',socket=>{
 socket.on('create',(data,cb)=>{const name=clean(data?.name);if(!name)return error(cb,'Enter a manager name');let code=newCode(),p={id:crypto.randomUUID(),secret:token(),name,online:true,sockets:[]};let room={code,hostId:p.id,players:[p],status:'lobby',index:0,rounds:null};rooms[code]=room;joinSocket(socket,room,p);save();reply(cb,{code,secret:p.secret});broadcast(room)});
 socket.on('join',(data,cb)=>{let code=String(data?.code||'').trim().toUpperCase(),room=rooms[code],name=clean(data?.name);if(!room)return error(cb,'Room not found');if(room.status!=='lobby')return error(cb,'Draft already started. Reconnect with your original device/session.');if(room.players.length>=6)return error(cb,'Room full');if(!name)return error(cb,'Enter a manager name');if(room.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return error(cb,'Name already taken');let p={id:crypto.randomUUID(),secret:token(),name,online:true,sockets:[]};room.players.push(p);joinSocket(socket,room,p);save();reply(cb,{code,secret:p.secret});broadcast(room)});
 socket.on('resume',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;joinSocket(socket,found.room,found.p);reply(cb,{code:found.room.code,secret:found.p.secret});broadcast(found.room)});
 socket.on('start',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found;if(room.hostId!==p.id)return error(cb,'Host only');if(room.status!=='lobby')return error(cb,'Already started');if(room.players.length<2)return error(cb,'At least two managers required');room.rounds=generate(room.players);room.status='draft';room.index=0;resetClock(room);save();reply(cb,{});broadcast(room)});
 socket.on('pick',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found,r=room.rounds?.[room.index];if(room.status!=='draft'||!r)return error(cb,'Draft not active');if(r.picks.length>=room.players.length)return error(cb,'Round complete');if(r.order[r.picks.length]!==p.id)return error(cb,'Not your turn');let card=Number(data?.card);if(!Number.isInteger(card)||card<0||card>=r.cards.length)return error(cb,'Invalid card');if(r.picks.some(x=>x.card===card))return error(cb,'Card already taken');r.picks.push({player:p.id,card});resetClock(room);save();reply(cb,{});broadcast(room)});
 socket.on('next',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found,r=room.rounds?.[room.index];if(p.id!==room.hostId)return error(cb,'Host only');if(room.status!=='draft'||!r||r.picks.length!==room.players.length)return error(cb,'Finish all picks first');room.index++;if(room.index>=room.rounds.length)room.status='finished';resetClock(room);save();reply(cb,{});broadcast(room)});
 socket.on('disconnect',()=>{let room=rooms[socket.data.room],p=room?.players.find(x=>x.id===socket.data.pid);if(p){p.sockets=(p.sockets||[]).filter(x=>x!==socket.id);p.online=p.sockets.length>0;broadcast(room)}});
});
for(const room of Object.values(rooms))if(room.status==='draft'&&!room.deadline)resetClock(room);
const port=Number(process.env.PORT||3000);server.listen(port,()=>console.log('Footy Rumble listening on '+port));
