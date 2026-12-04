import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {logActivity} from './market.js';

const name=z.string().trim().min(1).max(200);
const description=z.string().trim().max(4000);
const dimension=z.number().finite().min(.2).max(1000);
const quantity=z.number().finite().min(0).max(1e8);
const date=z.iso.date();
export const ultimateSchemas={
 design:z.object({name,length:dimension,width:dimension,height:dimension.max(10),floors:z.int().min(1).max(20),rooms:z.int().min(1).max(12),description}),
 finishPlan:z.object({name,length:dimension,width:dimension,height:dimension,openings:quantity,waste:quantity.max(100),price:quantity}).refine(d=>d.openings<=2*(d.length+d.width)*d.height),
 electric:z.object({name,load:quantity,voltage:z.number().min(12).max(1000),factor:z.number().min(.01).max(1),description}),
 water:z.object({name,fixtures:z.int().min(1).max(5000),flow:quantity,minutes:quantity,description}),
 energy:z.object({name,load:quantity,hours:z.number().min(0).max(24),days:z.int().min(1).max(366),price:quantity}),
 bim:z.object({name,category:name,length:dimension,width:dimension,height:dimension,quantity:z.int().min(1).max(100000),description}),
 document:z.object({name,reference:name,date,description}),
 warranty:z.object({name,supplier:name,start:date,finish:date,reference:name,description}).refine(d=>d.start<=d.finish),
 crm:z.object({name,company:name,phone:z.string().trim().max(80),stage:z.enum(['lead','qualified','proposal','won','lost']),date,description})
};
const id=z.int().positive();
const backup=z.object({
 version:z.literal(2),
 project:z.unknown(),
 entries:z.array(z.object({id,kind:z.string().max(30),data:z.record(z.string(),z.unknown()),created:z.string().max(40).optional()})).max(5000),
 postings:z.array(z.object({entry_id:id,ledger_id:id,kind:z.enum(['receipt','purchase','payroll']),reference:z.string().trim().min(1).max(900),posted_at:z.string().max(40)})).max(5000)
});
const fail=(res,status,error)=>res.status(status).json({error});
export const isMarketExpense=(db,project,entry)=>db.prepare('SELECT 1 FROM market_orders WHERE project_id=? AND expense_id=?').get(project,entry);

export function registerUltimate(api,db,schemas,projectSchema){
 api.get('/projects/:id/ultimate/activity',(req,res)=>res.json(db.prepare(`
  SELECT a.id,a.action,a.subject,a.record_id,a.created,u.name AS actor
  FROM project_activity a LEFT JOIN users u ON u.id=a.actor_id WHERE a.project_id=? ORDER BY a.id DESC LIMIT 200`).all(req.project.id)));
 api.get('/projects/:id/ultimate/procurement',(req,res)=>res.json(db.prepare(`
  SELECT o.id,o.title,o.amount,o.status,o.settled_at,o.expense_id,o.created,u.name AS supplier
  FROM market_orders o JOIN market_listings l ON l.id=o.listing_id JOIN users u ON u.id=l.seller
  WHERE o.project_id=? ORDER BY o.id DESC LIMIT 200`).all(req.project.id)));
 const limit=rateLimit({windowMs:60_000,limit:6,message:{error:'RATE_LIMIT'}});
 api.post('/ultimate/restore',limit,(req,res)=>{
  const parsed=backup.safeParse(req.body);
  if(!parsed.success)return fail(res,400,'INVALID');
  const original=projectSchema.safeParse(parsed.data.project);
  if(!original.success)return fail(res,400,'INVALID');
  const {entries,postings}=parsed.data;
  const ids=new Map();
  for(const e of entries){
   if(ids.has(e.id)||!Object.hasOwn(schemas,e.kind))return fail(res,400,'INVALID');
   const validated=schemas[e.kind].safeParse(e.data);
   if(!validated.success)return fail(res,400,'INVALID');
   ids.set(e.id,{...e,data:validated.data});
  }
  const linkedField={purchase:['materialId','material'],payroll:['workerId','worker']};
  const linked=new Set(),journalRefs=new Set();
  for(const p of postings){
   const key=JSON.stringify([p.kind,p.reference]);
   if(ids.get(p.entry_id)?.kind!==p.kind||ids.get(p.ledger_id)?.kind!=='expense'||linked.has(p.entry_id)||linked.has(p.ledger_id)||journalRefs.has(key))return fail(res,400,'INVALID');
   linked.add(p.entry_id);linked.add(p.ledger_id);journalRefs.add(key);
  }
  for(const e of ids.values()){
   const field=linkedField[e.kind];
   if(field&&ids.get(e.data[field[0]])?.kind!==field[1]&&linked.has(e.id))return fail(res,400,'INVALID');
  }
  db.exec('BEGIN IMMEDIATE');
  try{
   const p=original.data;
   const projectId=Number(db.prepare('INSERT INTO projects(owner,name,location,budget,start,finish) VALUES(?,?,?,?,?,?)').run(req.user.id,p.name,p.location,p.budget,p.start,p.finish).lastInsertRowid);
   const insert=db.prepare('INSERT INTO entries(project_id,kind,data,created) VALUES(?,?,?,COALESCE(?,CURRENT_TIMESTAMP))');
   const update=db.prepare('UPDATE entries SET data=? WHERE id=?');
   const map=new Map();
   for(const e of ids.values())map.set(e.id,Number(insert.run(projectId,e.kind,JSON.stringify(e.data),e.created||null).lastInsertRowid));
   for(const e of ids.values()){
    const field=linkedField[e.kind];
    if(field){
     const old=e.data[field[0]];
     e.data[field[0]]=ids.get(old)?.kind===field[1]?(map.get(old)??0):0;
     update.run(JSON.stringify(e.data),map.get(e.id));
    }
   }
   const post=db.prepare('INSERT INTO titan_posts(project_id,entry_id,ledger_id,kind,reference,posted_at) VALUES(?,?,?,?,?,?)');
   for(const p of postings)post.run(projectId,map.get(p.entry_id),map.get(p.ledger_id),p.kind,p.reference,p.posted_at);
   logActivity(db,projectId,req.user.id,'project.restore','project',projectId);
   db.exec('COMMIT');
   res.status(201).json({id:projectId});
  }catch(error){db.exec('ROLLBACK');throw error}
 });
 api.get('/ultimate/ai',(_req,res)=>res.json({configured:Boolean(process.env.BUILDCONTROL_OPENAI_API_KEY)}));
 api.post('/ultimate/ai',limit,async(req,res)=>{
  const key=process.env.BUILDCONTROL_OPENAI_API_KEY;
  if(!key)return fail(res,503,'INTEGRATION_DISABLED');
  const input=z.object({mode:z.enum(['architect','interior']),prompt:z.string().trim().min(5).max(1600),language:z.enum(['uz','ru','en'])}).safeParse(req.body);
  if(!input.success)return fail(res,400,'INVALID');
  try{
   const result=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({
    model:process.env.BUILDCONTROL_OPENAI_MODEL||'gpt-4.1-mini',store:false,max_output_tokens:700,
    instructions:'Produce conceptual architecture or interior design ideas only. Never certify safety or compliance, and flag when licensed local review is required. Reply in the requested language, with a practical concept and assumptions.',
    input:JSON.stringify(input.data)
   }),signal:AbortSignal.timeout(15000)});
   if(!result.ok)return fail(res,502,'INTEGRATION_FAILED');
   const payload=await result.json();
   const message=payload.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
   if(typeof message!=='string'||!message.trim())return fail(res,502,'INTEGRATION_FAILED');
   res.json({text:message.slice(0,12000)});
  }catch{return fail(res,502,'INTEGRATION_FAILED')}
 });
}
