import {z} from 'zod';

const day=z.iso.date();
export const proSchemas={
 milestone:z.object({name:z.string().trim().min(1).max(200),date:day,description:z.string().trim().max(4000)})
};
const projectDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tashkent'}).format(new Date());
const fail=(res,status,error)=>res.status(status).json({error});

export function pricingConfig(env=process.env){
 const raw=env.PUBLIC_TEAM_MONTHLY_UZS;
 const number=raw&&/^\d{1,12}$/.test(raw)?Number(raw):null;
 const email=z.email().safeParse(env.PUBLIC_SALES_EMAIL);
 return {teamMonthly:number&&number>0?number:null,salesEmail:email.success?email.data:null};
}

export function projectNotices(db,project,today=projectDate()){
 const upcoming=new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10);
 const rows=db.prepare("SELECT id,kind,data FROM entries WHERE project_id=? AND kind IN ('task','inspection','material','expense','milestone') ORDER BY id DESC").all(project.id);
 const notices=[];
 let income=0,expenses=0;
 for(const row of rows){
  const data=JSON.parse(row.data), {id,kind}=row;
  if(kind==='expense'){
   if(data.type==='income')income+=data.amount;
   else expenses+=data.amount;
   continue;
  }
  if(kind==='material'){
   if(data.quantity-data.used-data.waste<=0)notices.push({key:'stock:'+id,kind:'stock',name:data.name,route:'material',priority:1});
   continue;
  }
  if((kind==='task'&&data.progress>=100)||(kind==='inspection'&&data.status==='closed')||!data.date||data.date>upcoming)continue;
  const overdue=data.date<today;
  if(overdue&&kind==='milestone')continue;
  notices.push({key:(overdue?'late:':'due:')+id+':'+data.date,kind:overdue?'late':'due',name:data.name,date:data.date,route:'calendar',priority:overdue?0:2});
 }
 if(expenses>project.budget+income)notices.push({key:'budget',kind:'budget',name:project.name,route:'expense',priority:0,amount:expenses-project.budget-income});
 return notices.sort((a,b)=>a.priority-b.priority||(a.date||'').localeCompare(b.date||'')||a.key.localeCompare(b.key)).slice(0,200)
  .map(({priority:_priority,...notice})=>notice);
}
export function registerPro(api,db){
 api.get('/projects/:id/pro/inventory/:entry',(req,res)=>{
  const id=Number(req.params.entry);
  if(!Number.isSafeInteger(id)||id<1)return fail(res,400,'INVALID');
  const result=db.prepare("SELECT id,data FROM entries WHERE project_id=? AND id=? AND kind='material'").get(req.project.id,id);
  if(!result)return fail(res,404,'NOT_FOUND');
  const data=JSON.parse(result.data);
  res.json({projectId:req.project.id,projectName:req.project.name,id,result:{name:data.name,unit:data.unit,quantity:data.quantity,used:data.used,waste:data.waste,available:data.quantity-data.used-data.waste}});
 });
 api.get('/projects/:id/pro/notifications',(req,res)=>{
  const records=projectNotices(db,req.project);
  const keys=new Set(db.prepare('SELECT notification_key FROM project_notification_reads WHERE project_id=? AND user_id=?').all(req.project.id,req.user.id).map(row=>row.notification_key));
  res.json(records.map(record=>({...record,read:keys.has(record.key)})));
 });
 api.put('/projects/:id/pro/notifications/read',(req,res)=>{
  const input=z.object({keys:z.array(z.string().max(60)).min(1).max(200)}).safeParse(req.body);
  if(!input.success)return fail(res,400,'INVALID');
  const active=new Set(projectNotices(db,req.project).map(record=>record.key));
  const keys=new Set(input.data.keys);
  if([...keys].some(key=>!active.has(key)))return fail(res,400,'INVALID');
  db.exec('BEGIN IMMEDIATE');
  try{
   const update=db.prepare('INSERT OR IGNORE INTO project_notification_reads(project_id,user_id,notification_key) VALUES(?,?,?)');
   for(const key of keys)update.run(req.project.id,req.user.id,key);
   db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error}
  res.json({ok:true});
 });
}
