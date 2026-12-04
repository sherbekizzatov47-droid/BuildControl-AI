import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes, createHash, timingSafeEqual, scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {z} from 'zod';
import {logActivity,registerMarket} from './market.js';
import {pricingConfig,proSchemas,registerPro} from './pro.js';
import {isMarketExpense,registerUltimate,ultimateSchemas} from './ultimate.js';
import {isLinkedPosting,isPosted,registerTitan,titanSchemas} from './titan.js';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const now = () => Math.floor(Date.now()/1000);
const cookie = 'bc_session';
const kinds = {
  estimate:['name','contractor','quantity','unit','price'],
  price:['name','supplier','unit','price','date'],
  expense:['name','type','amount','category','date'],
  material:['name','unit','quantity','used','waste'],
  task:['name','stage','date','progress'],
  worker:['name','work','amount','advance','paid'],
  debt:['name','type','amount','paid','date'],
  photo:['name','url','date'],
  delivery:['name','distance','rate','amount'],
  supplier:['name','phone','location','description'],
  calculation:['name','quantity','unit','description']
};
const numeric = new Set(['budget','price','quantity','amount','used','waste','progress','advance','paid','distance','rate']);
const text = z.string().trim().min(1).max(200);
const date = z.union([z.literal(''),z.iso.date()]);
const money = z.number().finite().min(0).max(1e15);
const project = z.object({name:text,location:z.string().trim().max(200),budget:money,start:date,finish:date})
  .refine(p=>!p.start || !p.finish || p.start<=p.finish);
const email = z.email().max(254).transform(v=>v.toLowerCase());
const credentials = z.object({email,password:z.string().min(12).max(128)});
function validPhoto(value){
  if(value.length>2_000_000)return false;
  const match=value.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/);
  if(!match)return false;
  const header=Buffer.from(match[2].slice(0,16),'base64');
  if(match[1]==='jpeg')return header.subarray(0,3).toString('hex')==='ffd8ff';
  if(match[1]==='png')return header.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
  return header.subarray(0,4).toString()==='RIFF'&&header.subarray(8,12).toString()==='WEBP';
}
const schemas = Object.fromEntries(Object.entries(kinds).map(([kind,fields])=>[kind,z.object(Object.fromEntries(fields.map(field=>[field,
  field==='url'?z.string().refine(validPhoto):
  field==='advance'?money.default(0):
  field==='progress'?z.number().min(0).max(100):
  field==='date'?date:
  field==='type'?z.enum(kind==='expense'?['expense','income']:['payable','receivable']):
  numeric.has(field)?money:field==='name'?text:z.string().trim().max(200)
]))).refine(d=>kind!=='material'||d.used+d.waste<=d.quantity).refine(d=>!('paid' in d)||d.paid+(d.advance||0)<=d.amount)]));
Object.assign(schemas,titanSchemas,ultimateSchemas,proSchemas);
const fail = (res, status, error) => res.status(status).json({error});

export function createApp(filename,{dev=false}={}) {
  if(filename!==':memory:') mkdirSync(dirname(filename),{recursive:true});
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY)');
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const version of [1,2,3,4,5]) {
      if(db.prepare('SELECT 1 FROM migrations WHERE version=?').get(version))continue;
      const filename=String(version).padStart(3,'0')+'.sql';
      db.exec(readFileSync(new URL('./migrations/'+filename,import.meta.url),'utf8'));
      db.prepare('INSERT INTO migrations VALUES(?)').run(version);
    }
    db.exec('COMMIT');
  } catch(error) {db.exec('ROLLBACK');throw error;}

  const app=express();
  if(process.env.TRUST_PROXY==='1') app.set('trust proxy',1);
  app.disable('x-powered-by');
  app.use(helmet({contentSecurityPolicy:{directives:{imgSrc:["'self'",'data:','blob:'],scriptSrc:["'self'","'wasm-unsafe-eval'"],connectSrc:dev?["'self'","ws:","wss:"]:["'self'"],workerSrc:["'self'"],upgradeInsecureRequests:null}},strictTransportSecurity:process.env.NODE_ENV==='production'?undefined:false}));
  const ocrRoot = new URL('../node_modules/',import.meta.url);
  const ocrFiles={
    'worker.min.js':'tesseract.js/dist/worker.min.js',
    'core.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
    'eng.traineddata.gz':'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
    'rus.traineddata.gz':'@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz',
    'uzb.traineddata.gz':'@tesseract.js-data/uzb/4.0.0_best_int/uzb.traineddata.gz'
  };
  app.get('/ocr/:file',(req,res)=>{
    if(!Object.hasOwn(ocrFiles,req.params.file))return fail(res,404,'NOT_FOUND');
    res.sendFile(fileURLToPath(new URL(ocrFiles[req.params.file],ocrRoot)),{maxAge:'1d'});
  });
  const api=express.Router();
  app.use('/api',api);
  api.use((req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(!['GET','HEAD','OPTIONS'].includes(req.method) && (!req.is('application/json') || req.get('sec-fetch-site')==='cross-site')) return fail(res,415,'JSON_REQUIRED');
    next();
  });
  const ordinaryJson=express.json({limit:'2.1mb'});
  const restoreJson=express.json({limit:'16mb'});
  api.use((req,res,next)=>(req.method==='POST'&&req.path==='/ultimate/restore'?restoreJson:ordinaryJson)(req,res,next));
  const sessionToken = req => req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
  const config = {httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/'};
  const identity = req => {
    const token=sessionToken(req);
    if(token) return db.prepare('SELECT users.id,name,email,admin FROM sessions JOIN users ON users.id=user_id WHERE token=? AND expires>? AND users.suspended=0').get(hash(token),now());
  };
  function openSession(req,res,user) {
    const token=randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(now(),hash(sessionToken(req)||''));
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),user.id,now()+604800);
    res.cookie(cookie,token,{...config,maxAge:604800000}).json(user);
  }
  api.get('/health',(_req,res)=>res.json({ok:db.prepare('SELECT 1 AS ok').get().ok===1}));
  api.get('/pro/pricing',(_req,res)=>res.json(pricingConfig()));
  api.get('/me',(req,res)=>res.json(identity(req)||null));
  const authLimit=rateLimit({windowMs:900000,limit:20,message:{error:'RATE_LIMIT'}});
  api.post('/register',authLimit,async(req,res)=>{
    const parsed=credentials.extend({name:text}).safeParse(req.body);
    if(!parsed.success) return fail(res,400,'INVALID');
    const {name,email,password}=parsed.data;
    const salt=randomBytes(16).toString('hex');
    const stored=salt+':'+(await derive(password,salt,64)).toString('hex');
    let id;
    try {id=Number(db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name,email,stored).lastInsertRowid);}
    catch(e){if(e.errcode===2067)return fail(res,409,'EMAIL_EXISTS');throw e;}
    openSession(req,res,{id,name,email,admin:0});
  });
  api.post('/login',authLimit,async(req,res)=>{
    const parsed=credentials.safeParse(req.body);
    if(!parsed.success) return fail(res,401,'LOGIN_FAILED');
    const {email,password}=parsed.data;
    const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const [salt,key]=(user?.password||'0:'.concat('0'.repeat(128))).split(':');
    if(!timingSafeEqual(Buffer.from(key,'hex'),await derive(password,salt,64))||!user||user.suspended) return fail(res,401,'LOGIN_FAILED');
    delete user.password;
    delete user.suspended;
    openSession(req,res,user);
  });
  api.post('/logout',(req,res)=>{
    db.prepare('DELETE FROM sessions WHERE token=?').run(hash(sessionToken(req)||''));
    res.clearCookie(cookie,config).json({ok:true});
  });
  api.use((req,res,next)=>{req.user=identity(req);if(!req.user)return fail(res,401,'LOGIN_REQUIRED');next();});
  api.get('/projects',(req,res)=>res.json(db.prepare(`SELECT p.*,CASE WHEN owner=? THEN 'owner' ELSE m.role END AS role
    FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.user_id=? WHERE p.owner=? OR m.role IS NOT NULL ORDER BY p.id DESC`).all(req.user.id,req.user.id,req.user.id)));
  api.post('/projects',(req,res)=>{
    const p=project.safeParse(req.body);
    if(!p.success) return fail(res,400,'INVALID');
    const {name,location,budget,start,finish}=p.data;
    const id=db.prepare('INSERT INTO projects(owner,name,location,budget,start,finish) VALUES(?,?,?,?,?,?)').run(req.user.id,name,location,budget,start,finish).lastInsertRowid;
    logActivity(db,Number(id),req.user.id,'project.create','project',Number(id));
    res.status(201).json({id:Number(id)});
  });
  api.use('/admin',(req,res,next)=>req.user.admin?next():fail(res,403,'FORBIDDEN'));
  api.get('/admin',(_req,res)=>{
    res.json({users:db.prepare('SELECT id,name,email,admin,suspended FROM users ORDER BY id').all(),
      projects:db.prepare('SELECT id,name,owner,budget,location FROM projects ORDER BY id').all(),
      prices:db.prepare("SELECT id,project_id,data FROM entries WHERE kind='price'").all().map(r=>({...r,data:JSON.parse(r.data)}))});
  });
  api.patch('/admin/users/:id',(req,res)=>{
    const id=Number(req.params.id);
    const payload=z.object({suspended:z.boolean()}).safeParse(req.body);
    if(!Number.isSafeInteger(id)||!payload.success)return fail(res,400,'INVALID');
    const target=db.prepare('SELECT admin FROM users WHERE id=?').get(id);
    if(!target)return fail(res,404,'NOT_FOUND');
    if(target.admin)return fail(res,403,'FORBIDDEN');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE users SET suspended=? WHERE id=?').run(Number(payload.data.suspended),id);
      if(payload.data.suspended)db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    res.json({ok:true});
  });
  api.patch('/admin/prices/:id',(req,res)=>{
    const data=schemas.price.safeParse(req.body);
    if(!data.success)return fail(res,400,'INVALID');
    const result=db.prepare("UPDATE entries SET data=? WHERE id=? AND kind='price'").run(JSON.stringify(data.data),Number(req.params.id));
    if(!result.changes)return fail(res,404,'NOT_FOUND');
    res.json({ok:true});
  });
  api.use('/projects/:id',(req,res,next)=>{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id))return fail(res,404,'NOT_FOUND');
    const found=db.prepare(`SELECT p.*,CASE WHEN owner=? THEN 'owner' ELSE m.role END AS role FROM projects p
      LEFT JOIN members m ON m.project_id=p.id AND m.user_id=? WHERE p.id=?`).get(req.user.id,req.user.id,id);
    if(!found?.role)return fail(res,404,'NOT_FOUND');
    const readsOwnNotifications=req.method==='PUT'&&/^\/pro\/notifications\/read\/?$/i.test(req.path);
    if(found.role==='viewer' && req.method!=='GET'&&!readsOwnNotifications)return fail(res,403,'FORBIDDEN');
    req.project=found;next();
  });
  registerPro(api,db);
  registerTitan(api,db);
  registerMarket(api,db);
  registerUltimate(api,db,schemas,project);
  api.get('/projects/:id',(req,res)=>{
    const entries=db.prepare('SELECT id,kind,data,created FROM entries WHERE project_id=? ORDER BY id DESC').all(req.project.id);
    const posted=new Set(db.prepare('SELECT entry_id,ledger_id FROM titan_posts WHERE project_id=?').all(req.project.id).flatMap(r=>[r.entry_id,r.ledger_id]));
    for(const row of db.prepare('SELECT expense_id FROM market_orders WHERE project_id=? AND expense_id IS NOT NULL').all(req.project.id))posted.add(row.expense_id);
    res.json({...req.project,entries:entries.map(e=>({...e,data:JSON.parse(e.data),...(posted.has(e.id)?{posted:true}:{})}))});
  });
  api.patch('/projects/:id',(req,res)=>{
    if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
    const p=project.safeParse(req.body);
    if(!p.success)return fail(res,400,'INVALID');
    const {name,location,budget,start,finish}=p.data;
    db.prepare('UPDATE projects SET name=?,location=?,budget=?,start=?,finish=? WHERE id=?').run(name,location,budget,start,finish,req.project.id);
    logActivity(db,req.project.id,req.user.id,'project.edit','project',req.project.id);
    res.json({ok:true});
  });
  api.delete('/projects/:id',(req,res)=>{
    if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
    db.prepare('DELETE FROM projects WHERE id=?').run(req.project.id);res.json({ok:true});
  });
  api.get('/projects/:id/members',(req,res)=>{
    if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
    res.json(db.prepare('SELECT users.id,name,email,role FROM members JOIN users ON users.id=user_id WHERE project_id=?').all(req.project.id));
  });
  api.put('/projects/:id/members',(req,res)=>{
    if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
    const p=z.object({email,role:z.enum(['viewer','editor'])}).safeParse(req.body);
    if(!p.success)return fail(res,400,'INVALID');
    const person=db.prepare('SELECT id FROM users WHERE email=?').get(p.data.email);
    if(!person||person.id===req.user.id)return fail(res,404,'NOT_FOUND');
    db.prepare('INSERT INTO members VALUES(?,?,?) ON CONFLICT(project_id,user_id) DO UPDATE SET role=excluded.role').run(req.project.id,person.id,p.data.role);
    logActivity(db,req.project.id,req.user.id,'member.set','member',person.id);
    res.json({ok:true});
  });
  api.delete('/projects/:id/members/:member',(req,res)=>{
    if(req.project.role!=='owner')return fail(res,403,'FORBIDDEN');
    db.prepare('DELETE FROM members WHERE project_id=? AND user_id=?').run(req.project.id,Number(req.params.member));
    logActivity(db,req.project.id,req.user.id,'member.remove','member',Number(req.params.member));
    res.json({ok:true});
  });
  api.post('/projects/:id/entries/:kind',(req,res)=>{
    const schema=Object.hasOwn(schemas,req.params.kind)&&schemas[req.params.kind];
    if(!schema)return fail(res,404,'NOT_FOUND');
    const payload=z.array(schema).min(1).max(500).safeParse(Array.isArray(req.body)?req.body:[req.body]);
    if(!payload.success)return fail(res,400,'INVALID');
    db.exec('BEGIN IMMEDIATE');
    try {
      const statement=db.prepare('INSERT INTO entries(project_id,kind,data) VALUES(?,?,?)');
      for(const data of payload.data)statement.run(req.project.id,req.params.kind,JSON.stringify(data));
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    res.status(201).json({ok:true,count:payload.data.length});
  });
  api.patch('/projects/:id/entries/:entry',(req,res)=>{
    const row=db.prepare('SELECT kind FROM entries WHERE project_id=? AND id=?').get(req.project.id,Number(req.params.entry));
    if(!row)return fail(res,404,'NOT_FOUND');
    if(isMarketExpense(db,req.project.id,Number(req.params.entry))||isPosted(db,req.project.id,Number(req.params.entry)))return fail(res,409,'POSTED_LOCK');
    const data=schemas[row.kind].safeParse(req.body);
    if(!data.success)return fail(res,400,'INVALID');
    db.prepare('UPDATE entries SET data=? WHERE project_id=? AND id=?').run(JSON.stringify(data.data),req.project.id,Number(req.params.entry));
    logActivity(db,req.project.id,req.user.id,'entry.edit',row.kind,Number(req.params.entry));
    res.json({ok:true});
  });
  api.delete('/projects/:id/entries/:entry',(req,res)=>{
    if(isMarketExpense(db,req.project.id,Number(req.params.entry))||isPosted(db,req.project.id,Number(req.params.entry))||isLinkedPosting(db,req.project.id,Number(req.params.entry)))return fail(res,409,'POSTED_LOCK');
    const result=db.prepare('DELETE FROM entries WHERE project_id=? AND id=? RETURNING kind').get(req.project.id,Number(req.params.entry));
    if(!result)return fail(res,404,'NOT_FOUND');
    logActivity(db,req.project.id,req.user.id,'entry.delete',result.kind,Number(req.params.entry));
    res.json({ok:true});
  });
  api.use((_req,res)=>fail(res,404,'NOT_FOUND'));
  app.use((err,_req,res,_next)=>{
    if(err.status===413)return fail(res,413,'TOO_LARGE');
    if(err.status===400)return fail(res,400,'INVALID');
    console.error(err);fail(res,500,'SERVER_ERROR');
  });
  return {app,db};
}
