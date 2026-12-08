// Cria o grupo de demonstração para os revisores da Apple/Google (e para prints).
// Uso:  node scripts/seed-demo.js SEU_PROJECT_ID SENHA_DO_REVISOR
// Precisa de credencial de admin: `gcloud auth application-default login`
// ou GOOGLE_APPLICATION_CREDENTIALS apontando para uma chave de conta de serviço.
// Rode de novo perto do envio para a revisão: ele recria o próximo jogo para a semana seguinte.
const path=require('path');const P=path.join(__dirname,'../functions/node_modules/firebase-admin/lib/');
const {initializeApp}=require(P+'app/index.js');const {getFirestore}=require(P+'firestore/index.js');const {getAuth}=require(P+'auth/index.js');
const projectId=process.argv[2]||process.env.GCLOUD_PROJECT||'demo-pelada';
const reviewerPassword=process.argv[3]||'demo1234';
initializeApp({projectId});const db=getFirestore(),auth=getAuth();
const names=['Matheus','Lucas Silva','Jack Wilson','Rafa','Liam Murphy','Diego','Noah Chen','Tiago','Ethan Brown','Joel','Carlos','Ben Taylor','Sam Patel','Bruno','Kai'];
const uid=i=>'demo-p'+i;
const email=i=>i===0?'review@example.com':`demo-p${i}@example.com`;
async function upsertUser(i){const props={email:email(i),password:i===0?reviewerPassword:require('crypto').randomBytes(12).toString('hex'),displayName:names[i]};
 try{await auth.updateUser(uid(i),props)}catch{await auth.createUser({uid:uid(i),...props})}}
async function clear(gid){for(const sub of ['members','messages','private','reports']){const q=await db.collection(`groups/${gid}/${sub}`).get();for(const d of q.docs)await d.ref.delete()}
 const gs=await db.collection(`groups/${gid}/games`).get();for(const g of gs.docs){const r=await g.ref.collection('rsvps').get();for(const d of r.docs)await d.ref.delete();await g.ref.delete()}}
const seed=async()=>{
 for(let i=0;i<names.length;i++){await upsertUser(i);await db.doc('users/'+uid(i)).set({name:names[i]},{merge:true})}
 const gid='demo-group';await clear(gid);await clear('demo-group-2');const members=names.map((_,i)=>uid(i));
 await db.doc('groups/'+gid).set({name:'Thursday Kickabout',location:'Bondi Futsal Centre',payInfo:'PayID: 0412 345 678 (Matheus)',currency:'AUD',price:15,spots:14,format:7,ownerId:uid(0),admins:[uid(0),uid(3)],members,code:'DEMO01',timeZone:'Australia/Sydney'});
 await db.doc('groups/demo-group-2').set({name:'Sunday 11-a-side',location:'Centennial Park',payInfo:'',currency:'AUD',price:10,spots:22,format:11,ownerId:uid(0),admins:[uid(0)],members:[uid(0),uid(1),uid(2),uid(4)],code:'DEMO02'});
 const POS=['mid','gk','def','fwd','mid','def','gk','fwd','mid','def','fwd','mid','def','fwd','mid'],SELF=[4,3,3,4,2,3,2,3,4,3,4,2,3,4,3];
 const TEAMS=[['BR:Flamengo','Flamengo','BR'],['ENG:Liverpool','Liverpool','ENG'],['AU:Sydney FC','Sydney FC','AU'],['ES:Real Madrid','Real Madrid','ES'],['AR:Boca Juniors','Boca Juniors','AR'],['BR:Corinthians','Corinthians','BR'],['IT:Juventus','Juventus','IT']];
 for(let i=0;i<names.length;i++){const tm=TEAMS[i%TEAMS.length];await db.doc(`groups/${gid}/members/${uid(i)}`).set({name:names[i],joinedAt:i,pos:POS[i%POS.length],selfLevel:SELF[i%SELF.length],team:{id:tm[0],name:tm[1],cc:tm[2]}});}
 // a couple of levels corrected by the organiser; the rest start from self-assessment and adjust from results
 await db.doc(`groups/${gid}/private/ratings`).set({[uid(3)]:5,[uid(6)]:2,at:{[uid(3)]:0,[uid(6)]:0}});
 const day=24*3600e3;const base=new Date();base.setHours(19,30,0,0);
 const next=new Date(base.getTime()+((4-base.getDay()+7)%7||7)*day).getTime();
 // past games with results
 // past games with results: a weekly season with mixed teams, so the league table has a real story
 let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 const skill=i=>SELF[i%SELF.length]+(i===3?1:0);
 const NPAST=8;const past=[...Array(NPAST)].map((_,k)=>next-(NPAST-k)*7*day);
 for(let k=0;k<NPAST;k++){
  const idx=[...Array(names.length).keys()].sort(()=>rnd()-0.5).slice(0,14);
  const t1=idx.slice(0,7),t2=idx.slice(7);
  const stats={};idx.forEach(i=>stats[uid(i)]={goals:0,assists:0});
  const scores=[t1,t2].map(tm=>Math.round(2+rnd()*4+tm.reduce((a,i)=>a+skill(i),0)/7-3));
  [t1,t2].forEach((tm,ti)=>{for(let n=0;n<scores[ti];n++){
   const pick=()=>{const w=tm.map(i=>skill(i)**2);let r=rnd()*w.reduce((a,b)=>a+b,0);for(let j=0;j<tm.length;j++){r-=w[j];if(r<=0)return tm[j]}return tm[0]};
   const sc=pick();stats[uid(sc)].goals++;if(rnd()<0.7){let as=pick();if(as!==sc)stats[uid(as)].assists++;}}});
  const win=scores[0]>=scores[1]?t1:t2;const mvp=win.reduce((b,i)=>stats[uid(i)].goals+stats[uid(i)].assists>stats[uid(b)].goals+stats[uid(b)].assists?i:b,win[0]);
  const ref=await db.collection(`groups/${gid}/games`).add({when:past[k],price:15,spots:14,format:7,place:'',notes:'',createdAt:1,createdBy:uid(0),teams:[{players:t1.map(uid)},{players:t2.map(uid)}],scores,stats,mvp:uid(mvp),resultAt:past[k]});
  for(const i of idx)await ref.collection('rsvps').doc(uid(i)).set({uid:uid(i),going:true,at:1,status:'paid'});}
 const g=await db.collection(`groups/${gid}/games`).add({when:next,price:15,spots:14,format:7,place:'',notes:'Bring a light and a dark shirt',createdAt:2,createdBy:uid(0)});
 const st=['paid','review','paid','paid','review','paid','pending','paid','paid','review','paid','pending','paid','paid','pending'];
 for(let i=0;i<15;i++){const r={uid:uid(i),going:true,at:100+i,status:st[i]};if(st[i]==='review'||st[i]==='paid')Object.assign(r,{receiptUrl:'data:image/png;base64,iVBORw0KGgo=',receiptPath:'x.png',receiptAt:200+i});await g.collection('rsvps').doc(uid(i)).set(r)}
 const ord=[0,3,10,1,2,5,4,7,8,13,12,9,6,11];
 await g.update({teams:[{players:ord.filter((_,i)=>i%2==0).map(uid)},{players:ord.filter((_,i)=>i%2==1).map(uid)}],scores:[0,0]});
 const chat=[[2,"Who's bringing the ball this week?"],[0,'I got it 👍 and the bibs'],[3,'Teams are out, good luck lads'],[5,'Team 2 is stacked 😂'],[10,"Running 10 min late, don't start without me"],[1,'Paid! Receipt is in the app'],[4,'Same, see you Thursday']];
 for(let i=0;i<chat.length;i++)await db.collection(`groups/${gid}/messages`).add({uid:uid(chat[i][0]),name:names[chat[i][0]],text:chat[i][1],at:Date.now()-(chat.length-i)*600e3});
};
// códigos de convite
const codes=async()=>{await db.doc('codes/DEMO01').set({gid:'demo-group'});await db.doc('codes/DEMO02').set({gid:'demo-group-2'})};
if(require.main===module){seed().then(codes).then(()=>{console.log(`Pronto. Login do revisor: review@example.com / ${reviewerPassword}`);process.exit(0)}).catch(e=>{console.error(e);process.exit(1)})}
module.exports=seed;
