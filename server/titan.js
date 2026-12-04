import {logActivity} from './market.js';
import {z} from 'zod';
import {rateLimit} from 'express-rate-limit';

const amount=z.number().finite().min(0).max(1e12);
const positive=amount.positive();
const payment=positive.min(.01).refine(n=>Math.abs(n-Math.round(n*100)/100)<1e-9);
const name=z.string().trim().min(1).max(200);
const details=z.string().trim().max(4000);
const day=z.iso.date();
const linked=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const titanSchemas={
 blueprint:z.object({name,length:positive.max(10000),width:positive.max(10000),description:details}),
 receipt:z.object({name,supplier:name,reference:name,date:day,amount:payment,description:details}),
 purchase:z.object({name,supplier:name,reference:name,date:day,materialId:linked,quantity:positive,price:positive}).refine(x=>x.quantity*x.price>=.01&&x.quantity*x.price<=1e12),
 payroll:z.object({name,reference:name,date:day,workerId:linked,amount:payment}),
 inspection:z.object({name,date:day,assignee:name,status:z.enum(['open','closed']),description:details}),
 quality:z.object({name,date:day,assignee:name,status:z.enum(['pass','fail','pending']),description:details}),
 tender:z.object({name,contractor:name,reference:name,date:day,amount:amount,status:z.enum(['submitted','shortlisted','awarded','rejected']),description:details}),
 contract:z.object({name,contractor:name,reference:name,date:day,amount:amount,status:z.enum(['draft','active','closed']),description:details}),
 passport:z.object({name,reference:name,date:day,description:details}),
 site:z.object({name,latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),description:details}),
 house:z.object({name,length:positive.max(200),width:positive.max(200),floors:z.number().int().min(1).max(30),height:positive.min(2).max(8)})
};

const found=(db,p,id)=>db.prepare('SELECT id,kind,data FROM entries WHERE project_id=? AND id=?').get(p,id);
export const isPosted=(db,p,id)=>db.prepare('SELECT 1 FROM titan_posts WHERE project_id=? AND (entry_id=? OR ledger_id=?)').get(p,id,id);
export const isLinkedPosting=(db,p,id)=>db.prepare(
 "SELECT 1 FROM titan_posts AS posting JOIN entries AS source ON source.id=posting.entry_id AND source.project_id=posting.project_id WHERE posting.project_id=? AND ((posting.kind='purchase' AND json_extract(source.data,'$.materialId')=?) OR (posting.kind='payroll' AND json_extract(source.data,'$.workerId')=?)) LIMIT 1"
).get(p,id,id);
const fail=(res,status,error)=>res.status(status).json({error});

export function registerTitan(api,db){
 api.post('/projects/:id/titan/post/:entry',(req,res)=>{
  const projectId=req.project.id;
  const entryId=Number(req.params.entry);
  if(!Number.isSafeInteger(entryId))return fail(res,400,'INVALID');
  const row=found(db,projectId,entryId);
  if(!row||!['receipt','purchase','payroll'].includes(row.kind))return fail(res,404,'NOT_FOUND');

  db.exec('BEGIN IMMEDIATE');
  let committed=false;
  try{
   const source=found(db,projectId,entryId);
   if(!source||source.kind!==row.kind)return fail(res,404,'NOT_FOUND');
   const existing=db.prepare('SELECT ledger_id FROM titan_posts WHERE project_id=? AND entry_id=?').get(projectId,entryId);
   if(existing)return res.json({ok:true,id:existing.ledger_id});
   const data=titanSchemas[source.kind].parse(JSON.parse(source.data));
   const normalize=value=>value.normalize('NFKC').toLowerCase().trim();
   const reference=JSON.stringify([data.supplier?normalize(data.supplier):'',normalize(data.reference)]);
   const duplicate=db.prepare("SELECT 1 FROM titan_posts WHERE project_id=? AND reference=? AND (kind=? OR (kind IN ('receipt','purchase') AND ? IN ('receipt','purchase')))").get(projectId,reference,source.kind,source.kind);
   if(duplicate)return fail(res,409,'DUPLICATE_REFERENCE');
   const update=db.prepare('UPDATE entries SET data=? WHERE project_id=? AND id=?');
   let amount=data.amount;
   if(source.kind==='purchase'){
    const material=found(db,projectId,data.materialId);
    if(material?.kind!=='material')return fail(res,409,'INVALID_LINK');
    const inventory=JSON.parse(material.data);
    if(inventory.quantity+data.quantity>1e15)return fail(res,400,'INVALID');
    inventory.quantity+=data.quantity;
    amount=Math.round(data.quantity*data.price*100)/100;
    update.run(JSON.stringify(inventory),projectId,material.id);
   }
   if(source.kind==='payroll'){
    const worker=found(db,projectId,data.workerId);
    if(worker?.kind!=='worker')return fail(res,409,'INVALID_LINK');
    const wages=JSON.parse(worker.data);
    if(Math.round(((wages.advance||0)+wages.paid+amount)*100)>Math.round(wages.amount*100))return fail(res,409,'OVERPAYMENT');
    wages.paid=Math.round((wages.paid+amount)*100)/100;
    update.run(JSON.stringify(wages),projectId,worker.id);
   }
   const ledger={name:data.name,amount,type:'expense',date:data.date,category:'TITAN / '+source.kind};
   const id=Number(db.prepare("INSERT INTO entries(project_id,kind,data) VALUES(?,'expense',?)").run(projectId,JSON.stringify(ledger)).lastInsertRowid);
   db.prepare('INSERT INTO titan_posts(project_id,entry_id,ledger_id,kind,reference) VALUES(?,?,?,?,?)').run(projectId,entryId,id,source.kind,reference);
   logActivity(db,projectId,req.user.id,'entry.post',source.kind,entryId);
   db.exec('COMMIT');committed=true;
   return res.json({ok:true,id});
  }finally{if(!committed)db.exec('ROLLBACK');}
 });
 api.get('/projects/:id/titan/backup',(req,res)=>{
  if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
  const {id,name,location,budget,start,finish}=req.project;
  const entries=db.prepare('SELECT id,kind,data,created FROM entries WHERE project_id=? ORDER BY id').all(id)
   .map(e=>({...e,data:JSON.parse(e.data)}));
  const postings=db.prepare('SELECT entry_id,ledger_id,kind,reference,posted_at FROM titan_posts WHERE project_id=?').all(id);
  res.attachment('buildcontrol-project-'+id+'.json').json({version:2,project:{id,name,location,budget,start,finish},entries,postings});
 });
 const limit=rateLimit({windowMs:60_000,limit:10,message:{error:'RATE_LIMIT'}});
 const configured=()=>Boolean(process.env.TELEGRAM_BOT_TOKEN&&process.env.TELEGRAM_CHAT_ID);
 api.get('/projects/:id/titan/integrations',(_req,res)=>res.json({weather:process.env.ENABLE_OPEN_METEO==='1',telegram:configured()}));
 api.get('/projects/:id/titan/weather',limit,async(req,res)=>{
  if(process.env.ENABLE_OPEN_METEO!=='1')return fail(res,503,'INTEGRATION_DISABLED');
  const site=found(db,req.project.id,Number(req.query.site));
  if(site?.kind!=='site')return fail(res,404,'NOT_FOUND');
  const s=titanSchemas.site.parse(JSON.parse(site.data));
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:String(s.latitude),longitude:String(s.longitude),daily:'temperature_2m_max,precipitation_sum,wind_speed_10m_max',forecast_days:'5',timezone:'auto'});
  try{
   const reply=await fetch(url,{signal:AbortSignal.timeout(6000)});
   if(!reply.ok)return fail(res,502,'INTEGRATION_FAILED');
   const payload=z.object({daily:z.object({time:z.array(day),temperature_2m_max:z.array(z.number().nullable()),precipitation_sum:z.array(z.number().nullable()),wind_speed_10m_max:z.array(z.number().nullable())})}).parse(await reply.json());
   return res.json(payload.daily);
  }catch{return fail(res,502,'INTEGRATION_FAILED')}
 });
 api.post('/projects/:id/titan/telegram',limit,async(req,res)=>{
  if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
  if(!configured())return fail(res,503,'INTEGRATION_DISABLED');
  const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat}=process.env;
  if(!/^\d+:[\w-]+$/.test(token)||!/^-?\d+$/.test(chat))return fail(res,503,'INTEGRATION_DISABLED');
  const text='BuildControl AI · '+req.project.name+'\nBudget: '+req.project.budget+' UZS';
  try{
   const reply=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text}),signal:AbortSignal.timeout(6000)});
   if(!reply.ok||!(await reply.json()).ok)return fail(res,502,'INTEGRATION_FAILED');
   return res.json({ok:true});
  }catch{return fail(res,502,'INTEGRATION_FAILED')}
 });
}
