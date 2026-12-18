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
function view(room,viewer){const round=room.rounds?.[room.index];return {code:room.code,status:room.status,hostId:room.hostId,me:viewer?.id||null,players:room.players.map(p=>({id:p.id,name:p.name,online:!!p.online})),index:room.index,round:round?{pos:round.pos,slot:round.slot,title:round.title,order:round.order,picks:round.picks,cards:round.cards.map((p,j)=>({...p,name:round.picks.some(x=>x.card===j)?p.name:null,club:round.picks.some(x=>x.card===j)?p.club:null,league:round.picks.some(x=>x.card===j)?p.league:null,r:round.picks.some(x=>x.card===j)?p.r:null}))}:null,teams:room.rounds?room.players.map(p=>({id:p.id,picks:room.rounds.flatMap(r=>r.picks.filter(x=>x.player===p.id).map(x=>({slot:r.slot,pos:r.pos,player:r.cards[x.card]})))})):[],finished:room.status==='finished'};}
function broadcast(room){for(const p of room.players){for(const sid of p.sockets||[])io.to(sid).emit('room',view(room,p))}}
function getPlayer(room,auth){return room.players.find(p=>p.secret===auth)}
function identity(socket,data,cb){let room=rooms[String(data?.code||'').toUpperCase()],p=room&&getPlayer(room,data?.secret);if(!p){error(cb,'Room or player session not found');return null}return {room,p}}
function joinSocket(socket,room,p){p.sockets=p.sockets||[];if(!p.sockets.includes(socket.id))p.sockets.push(socket.id);p.online=true;socket.join(room.code);socket.data.room=room.code;socket.data.pid=p.id}
io.on('connection',socket=>{
 socket.on('create',(data,cb)=>{const name=clean(data?.name);if(!name)return error(cb,'Enter a manager name');let code=newCode(),p={id:crypto.randomUUID(),secret:token(),name,online:true,sockets:[]};let room={code,hostId:p.id,players:[p],status:'lobby',index:0,rounds:null};rooms[code]=room;joinSocket(socket,room,p);save();reply(cb,{code,secret:p.secret});broadcast(room)});
 socket.on('join',(data,cb)=>{let code=String(data?.code||'').trim().toUpperCase(),room=rooms[code],name=clean(data?.name);if(!room)return error(cb,'Room not found');if(room.status!=='lobby')return error(cb,'Draft already started. Reconnect with your original device/session.');if(room.players.length>=6)return error(cb,'Room full');if(!name)return error(cb,'Enter a manager name');if(room.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return error(cb,'Name already taken');let p={id:crypto.randomUUID(),secret:token(),name,online:true,sockets:[]};room.players.push(p);joinSocket(socket,room,p);save();reply(cb,{code,secret:p.secret});broadcast(room)});
 socket.on('resume',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;joinSocket(socket,found.room,found.p);reply(cb,{code:found.room.code,secret:found.p.secret});broadcast(found.room)});
 socket.on('start',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found;if(room.hostId!==p.id)return error(cb,'Host only');if(room.status!=='lobby')return error(cb,'Already started');if(room.players.length<2)return error(cb,'At least two managers required');room.rounds=generate(room.players);room.status='draft';room.index=0;save();reply(cb,{});broadcast(room)});
 socket.on('pick',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found,r=room.rounds?.[room.index];if(room.status!=='draft'||!r)return error(cb,'Draft not active');if(r.picks.length>=room.players.length)return error(cb,'Round complete');if(r.order[r.picks.length]!==p.id)return error(cb,'Not your turn');let card=Number(data?.card);if(!Number.isInteger(card)||card<0||card>=r.cards.length)return error(cb,'Invalid card');if(r.picks.some(x=>x.card===card))return error(cb,'Card already taken');r.picks.push({player:p.id,card});save();reply(cb,{});broadcast(room)});
 socket.on('next',(data,cb)=>{let found=identity(socket,data,cb);if(!found)return;let {room,p}=found,r=room.rounds?.[room.index];if(p.id!==room.hostId)return error(cb,'Host only');if(room.status!=='draft'||!r||r.picks.length!==room.players.length)return error(cb,'Finish all picks first');room.index++;if(room.index>=room.rounds.length)room.status='finished';save();reply(cb,{});broadcast(room)});
 socket.on('disconnect',()=>{let room=rooms[socket.data.room],p=room?.players.find(x=>x.id===socket.data.pid);if(p){p.sockets=(p.sockets||[]).filter(x=>x!==socket.id);p.online=p.sockets.length>0;broadcast(room)}});
});
const port=Number(process.env.PORT||3000);server.listen(port,()=>console.log('Blind XI listening on '+port));
