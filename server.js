const express=require('express'),http=require('http'),{Server}=require('socket.io');
const app=express();app.get('/',(q,r)=>r.sendFile(__dirname+'/index.html'));
const srv=http.createServer(app),io=new Server(srv);
const N=['Айва','Бриз','Волна','Гавань','Дюна','Ель','Жемчуг','Закат','Исток','Коралл','Лагуна','Маяк','Нептун'];
const X=[[90,90],[300,60],[520,100],[760,70],[900,200],[170,250],[400,260],[640,270],[860,380],[110,430],[330,470],[560,480],[780,530]];
// [остров A, остров B, длина, цвет 0-4 или 5 = любой]
const RT=[[0,1,2,0],[0,5,2,5],[1,2,2,1],[1,6,3,2],[2,3,2,3],[2,7,2,5],[2,6,2,4],[3,4,2,0],[4,8,2,1],[3,7,3,2],[5,6,3,3],[5,9,3,0],[6,7,2,5],[6,10,2,1],[7,8,3,4],[7,11,2,2],[9,10,3,4],[10,11,2,3],[11,12,2,5],[8,12,3,0],[7,12,3,1],[5,10,4,5]];
const TK=[[0,12,13],[3,9,12],[1,10,8],[4,11,9],[5,8,9],[2,9,9],[0,4,8],[1,12,11],[6,12,7],[0,9,5],[3,8,5],[10,12,6]];
const PT={1:1,2:2,3:4,4:7},BOATS=20,rooms={};
const sh=a=>{for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const done=(g,i,t)=>{const s=new Set([t[0]]);for(let ch=1;ch;){ch=0;g.own.forEach((o,r)=>{if(o==i){const[a,b]=RT[r];if(s.has(a)!=s.has(b)){s.add(a).add(b);ch=1}}})}return s.has(t[1])};
const mk=()=>{let c;do c=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms[c]);
  return rooms[c]={code:c,pl:[],on:0,over:0,own:RT.map(()=>-1),deck:[],disc:[],open:[],tk:[],turn:0,drawn:0,end:-1,ev:{n:0}}};
const fill=g=>{for(let k=0;k<5;k++){while(g.open.length<5){if(!g.deck.length){g.deck=sh(g.disc);g.disc=[]}if(!g.deck.length)break;g.open.push(g.deck.pop())}
  if(g.open.filter(c=>c==5).length<3)break;g.disc.push(...g.open);g.open=[]}};
const start=g=>{g.on=1;for(let c=0;c<6;c++)for(let i=0;i<(c<5?12:10);i++)g.deck.push(c);sh(g.deck);g.tk=sh(TK.map((_,i)=>i));
  g.pl.forEach(p=>{p.hand=[0,0,0,0,0,0];for(let i=0;i<4;i++)p.hand[g.deck.pop()]++;p.pend=g.tk.splice(0,3)});fill(g);emit(g,{t:'start'})};
const fin=g=>{g.over=1;g.pl.forEach((p,i)=>{p.tr=p.tk.map(x=>{const t=TK[x],d=done(g,i,t);return[t[0],t[1],d?t[2]:-t[2]]});p.fin=p.score+p.tr.reduce((a,t)=>a+t[2],0)})};
const next=g=>{g.drawn=0;g.turn=(g.turn+1)%g.pl.length;if(g.end>=0&&g.turn==g.end)fin(g)};
const view=(g,i)=>{const m=g.pl[i];return{code:g.code,on:g.on,over:g.over,turn:g.turn,drawn:g.drawn,me:i,own:g.own,open:g.open,deck:g.deck.length,end:g.end,
  ev:g.ev.t=='draw'&&g.ev.i<0&&g.ev.p!=i?{...g.ev,c:-1}:g.ev,
  pl:g.pl.map(p=>({name:p.name,boats:p.boats,score:p.score,cards:p.hand?p.hand.reduce((a,b)=>a+b):0,tk:p.tk.length,fin:p.fin,tr:p.tr,off:!p.sid})),
  hand:m.hand,pend:m.pend&&m.pend.map(x=>TK[x]),mytk:m.tk.map(x=>[...TK[x],done(g,i,TK[x])])}};
function emit(g,e){if(e)g.ev={...e,n:g.ev.n+1};g.pl.forEach((p,i)=>p.sid&&io.to(p.sid).emit('s',view(g,i)))}
io.on('connection',s=>{
  let g,i;
  s.on('join',({code,name,tok}={})=>{
    const r=code?rooms[String(code).toUpperCase()]:mk();
    if(!r)return s.emit('err','Стол не найден — проверьте код');
    let k=r.pl.findIndex(p=>p.tok==tok);
    if(k<0){if(r.on||r.pl.length>=4)return s.emit('err','Игра уже идёт или стол полон');
      r.pl.push({tok,name:String(name||'Игрок').slice(0,12),i:r.pl.length,boats:BOATS,score:0,tk:[],hand:null});k=r.pl.length-1}
    r.pl[k].sid=s.id;g=r;i=k;s.emit('map',{N,X,RT,PT});emit(g)});
  s.on('act',a=>{
    if(!g||!a)return;const p=g.pl[i];let ev;a.i|=0;
    if(a.t=='start'){if(!g.on&&i==0&&g.pl.length>1)start(g);return}
    if(!g.on||g.over)return;
    if(a.t=='keep'){
      if(!p.pend||!Array.isArray(a.k))return;
      const k=[...new Set(a.k)].filter(x=>p.pend[x]!=null);if(!k.length)return;
      p.tk.push(...k.map(x=>p.pend[x]));g.tk.push(...p.pend.filter((_,x)=>!k.includes(x)));
      p.pend=null;if(p.mid){p.mid=0;next(g)}ev={t:'keep',p:i}}
    else if(g.turn!=i||p.pend)return;
    else if(a.t=='draw'){
      if(g.drawn>1)return;let c;
      if(a.i<0){if(!g.deck.length&&!g.disc.length)return;if(!g.deck.length){g.deck=sh(g.disc);g.disc=[]}c=g.deck.pop()}
      else{c=g.open[a.i];if(c==null||(c==5&&g.drawn))return;g.open.splice(a.i,1)}
      p.hand[c]++;g.drawn+=(c==5&&a.i>=0)?2:1;fill(g);ev={t:'draw',p:i,i:a.i,c};if(g.drawn>1)next(g)}
    else if(a.t=='tdraw'){
      if(g.drawn||!g.tk.length)return;p.pend=g.tk.splice(0,3);p.mid=1;ev={t:'tdraw',p:i}}
    else if(a.t=='claim'){
      const r=a.r,R=RT[r];if(g.drawn||!R||g.own[r]>=0||p.boats<R[2])return;
      const n=R[2],c=R[3]<5?R[3]:a.c;if(!(c>=0&&c<5))return;
      const use=Math.min(p.hand[c],n),j=n-use;if(p.hand[5]<j)return;
      p.hand[c]-=use;p.hand[5]-=j;for(let k=0;k<use;k++)g.disc.push(c);for(let k=0;k<j;k++)g.disc.push(5);
      g.own[r]=i;p.boats-=n;p.score+=PT[n];if(p.boats<=2&&g.end<0)g.end=i;
      ev={t:'claim',p:i,r};next(g)}
    else return;
    emit(g,ev)});
  s.on('disconnect',()=>{if(!g)return;g.pl[i].sid=null;emit(g);
    if(g.pl.every(p=>!p.sid))setTimeout(()=>{if(g.pl.every(p=>!p.sid))delete rooms[g.code]},36e5)});
});
srv.listen(process.env.PORT||3000,()=>console.log('ok'));
