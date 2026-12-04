import {z} from 'zod';

const selection=['usta','material','equipment','architect','auction'];
const day=z.union([z.iso.date(),z.literal('')]);
const text=z.string().trim().min(1).max(160);
const price=z.number().int().min(0).max(1e12);
const listing=z.object({category:z.enum(selection),title:text,city:text,description:z.string().trim().min(1).max(2000),price,closeAt:day}).refine(x=>x.category!=='auction'||x.closeAt>new Date().toISOString().slice(0,10));
const order=z.object({quantity:z.number().int().min(1).max(10000),start:day,finish:day,note:z.string().trim().max(1200),projectId:z.number().int().nonnegative().default(0),bid:price.default(0)});
const transition=z.object({status:z.enum(['quoted','accepted','completed','declined','cancelled','settled','ledger']),amount:price.optional(),reference:text.optional()});
const review=z.object({stars:z.number().int().min(1).max(5),comment:z.string().trim().min(1).max(800)});
const fail=(res,status,error)=>res.status(status).json({error});
const isoDay=()=>new Date().toISOString().slice(0,10);
export function logActivity(db,project,user,action,subject,record=null){
 if(project)db.prepare('INSERT INTO project_activity(project_id,actor_id,action,subject,record_id) VALUES(?,?,?,?,?)').run(project,user,action,subject,record);
}
const listingFields="l.id,l.seller,l.category,l.title,l.city,l.description,l.price,l.close_at,l.active,u.name AS seller_name";
const orderFields="o.id,o.listing_id,o.buyer,o.title,o.category,o.quantity,o.start,o.finish,o.note,o.amount,o.status,o.settled_at,o.settlement_ref,o.created,l.close_at,l.seller,s.name AS seller_name,b.name AS buyer_name,r.stars,r.comment";
const joins="FROM market_orders o JOIN market_listings l ON l.id=o.listing_id JOIN users s ON s.id=l.seller JOIN users b ON b.id=o.buyer LEFT JOIN market_reviews r ON r.order_id=o.id";
function transact(db,fn){
 db.exec('BEGIN IMMEDIATE');
 try{const result=fn();db.exec('COMMIT');return result}
 catch(error){db.exec('ROLLBACK');throw error}
}
export function registerMarket(api,db){
 api.get('/market/listings',(req,res)=>{
  const filters=z.object({q:z.string().max(100).default(''),city:z.string().max(100).default(''),category:z.enum(['',...selection]).default('')}).safeParse(req.query);
  if(!filters.success)return fail(res,400,'INVALID');
  const {q,city,category}=filters.data;
  res.json(db.prepare(`SELECT ${listingFields},
   (SELECT AVG(r.stars) FROM market_reviews r JOIN market_orders o ON o.id=r.order_id WHERE o.listing_id=l.id) AS rating,
   (SELECT COUNT(*) FROM market_reviews r JOIN market_orders o ON o.id=r.order_id WHERE o.listing_id=l.id) AS review_count,
   (SELECT MAX(o.amount) FROM market_orders o WHERE o.listing_id=l.id AND o.status IN ('bid','accepted','completed')) AS top_bid
   FROM market_listings l JOIN users u ON u.id=l.seller
   WHERE l.active=1 AND u.suspended=0 AND (?='' OR l.category=?) AND instr(lower(l.city),lower(?))>0
   AND instr(lower(l.title||' '||l.description),lower(?))>0
   AND (l.category<>'auction' OR l.close_at>?) ORDER BY l.id DESC LIMIT 100`).all(category,category,city,q,isoDay()));
 });
 api.get('/market/listings/:listing/reviews',(req,res)=>{
  const id=Number(req.params.listing);
  if(!Number.isSafeInteger(id))return fail(res,400,'INVALID');
  res.json(db.prepare(`SELECT r.stars,r.comment,r.created FROM market_reviews r JOIN market_orders o ON o.id=r.order_id
   JOIN market_listings l ON l.id=o.listing_id JOIN users u ON u.id=l.seller WHERE l.id=? AND l.active=1 AND u.suspended=0 ORDER BY r.created DESC LIMIT 50`).all(id));
 });
 api.get('/market/mine',(req,res)=>{
  const id=req.user.id;
  const listings=db.prepare(`SELECT ${listingFields} FROM market_listings l JOIN users u ON u.id=l.seller WHERE l.seller=? ORDER BY l.id DESC LIMIT 200`).all(id);
  const orders=db.prepare(`SELECT ${orderFields},CASE WHEN o.buyer=? THEN o.project_id ELSE NULL END AS project_id,CASE WHEN o.buyer=? THEN o.expense_id ELSE NULL END AS expense_id ${joins} WHERE o.buyer=? OR l.seller=? ORDER BY o.id DESC LIMIT 200`).all(id,id,id,id);
  res.json({listings,orders});
 });
 api.post('/market/listings',(req,res)=>{
  const parsed=listing.safeParse(req.body);
  if(!parsed.success)return fail(res,400,'INVALID');
  const d=parsed.data;
  const id=db.prepare('INSERT INTO market_listings(seller,category,title,city,description,price,close_at) VALUES(?,?,?,?,?,?,?)').run(req.user.id,d.category,d.title,d.city,d.description,d.price,d.closeAt).lastInsertRowid;
  res.status(201).json({id:Number(id)});
 });
 api.patch('/market/listings/:listing',(req,res)=>{
  const id=Number(req.params.listing);
  const d=listing.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!d.success)return fail(res,400,'INVALID');
  const current=db.prepare('SELECT * FROM market_listings WHERE id=? AND seller=?').get(id,req.user.id);
  if(!current)return fail(res,404,'NOT_FOUND');
  const v=d.data;
  const existing=db.prepare('SELECT 1 FROM market_orders WHERE listing_id=? LIMIT 1').get(id);
  if(existing&&(current.category!==v.category||current.close_at!==v.closeAt||(current.category==='auction'&&current.price!==v.price)))return fail(res,409,'MARKET_CONFLICT');
  db.prepare('UPDATE market_listings SET category=?,title=?,city=?,description=?,price=?,close_at=? WHERE id=? AND seller=?').run(v.category,v.title,v.city,v.description,v.price,v.closeAt,id,req.user.id);
  res.json({ok:true});
 });
 api.delete('/market/listings/:listing',(req,res)=>{
  const id=Number(req.params.listing);
  if(!Number.isSafeInteger(id))return fail(res,400,'INVALID');
  const archived=transact(db,()=>{
   const result=db.prepare('UPDATE market_listings SET active=0 WHERE id=? AND seller=? AND active=1').run(id,req.user.id);
   if(!result.changes)return false;
   db.prepare("UPDATE market_orders SET status='declined' WHERE listing_id=? AND status IN ('requested','quoted','bid')").run(id);
   return true;
  });
  if(!archived)return fail(res,404,'NOT_FOUND');
  res.json({ok:true});
 });
 api.post('/market/listings/:listing/orders',(req,res)=>{
  const id=Number(req.params.listing);
  const parsed=order.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!parsed.success)return fail(res,400,'INVALID');
  const d=parsed.data,user=req.user.id;
  const result=transact(db,()=>{
   const l=db.prepare('SELECT l.* FROM market_listings l JOIN users u ON u.id=l.seller WHERE l.id=? AND l.active=1 AND u.suspended=0').get(id);
   if(!l||l.seller===user)return {http:404,error:'NOT_FOUND'};
   if(d.projectId&&!db.prepare(`SELECT 1 FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.user_id=?
      WHERE p.id=? AND (p.owner=? OR m.role='editor')`).get(user,d.projectId,user))return {http:403,error:'FORBIDDEN'};
   if((Boolean(d.start)!==Boolean(d.finish))||(d.start&&d.finish<d.start))return {http:400,error:'INVALID'};
   if(l.category==='equipment'&&(!d.start||d.start<isoDay()||d.quantity!==1))return {http:400,error:'INVALID'};
   const auction=l.category==='auction';
   if(auction){
    if(l.close_at<=isoDay()||d.quantity!==1||d.start||d.finish)return {http:409,error:'MARKET_CONFLICT'};
    const top=db.prepare("SELECT MAX(amount) AS max FROM market_orders WHERE listing_id=? AND status='bid'").get(id).max;
    if(d.bid<Math.max(1,l.price)||d.bid<=(top??0))return {http:409,error:'MARKET_CONFLICT'};
   }
   const status=auction?'bid':'requested';
   const units=l.category==='equipment'?(Date.parse(d.finish)-Date.parse(d.start))/86400000+1:d.quantity;
   const estimate=units*l.price;
   const amount=auction?d.bid:estimate<=1e12?estimate:0;
   const created=Number(db.prepare(`INSERT INTO market_orders(listing_id,buyer,project_id,title,category,quantity,start,finish,note,amount,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id,user,d.projectId||null,l.title,l.category,d.quantity,d.start,d.finish,d.note,amount,status).lastInsertRowid);
   logActivity(db,d.projectId,user,'market.request','market_order',created);
   return {id:created,status};
  });
  if(result.error)return fail(res,result.http,result.error);
  res.status(201).json(result);
 });
 api.patch('/market/orders/:order',(req,res)=>{
  const id=Number(req.params.order), user=req.user.id;
  const parsed=transition.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!parsed.success)return fail(res,400,'INVALID');
  const d=parsed.data;
  const result=transact(db,()=>{
   const o=db.prepare(`SELECT o.*,l.seller,l.close_at,l.active FROM market_orders o JOIN market_listings l ON l.id=o.listing_id
     WHERE o.id=? AND (o.buyer=? OR l.seller=?)`).get(id,user,user);
   if(!o)return {http:404,error:'NOT_FOUND'};
   const seller=o.seller===user;
   if(d.status==='ledger'){
    if(seller||!o.project_id||!o.settled_at||!db.prepare(`SELECT 1 FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.user_id=?
       WHERE p.id=? AND (p.owner=? OR m.role='editor')`).get(user,o.project_id,user))return {http:403,error:'FORBIDDEN'};
    if(o.expense_id)return {ok:true};
    const data={name:o.title,type:'expense',category:'Marketplace',amount:o.amount,date:o.settled_at.slice(0,10)};
    const entry=Number(db.prepare("INSERT INTO entries(project_id,kind,data) VALUES(?,'expense',?)").run(o.project_id,JSON.stringify(data)).lastInsertRowid);
    db.prepare('UPDATE market_orders SET expense_id=? WHERE id=?').run(entry,id);
    logActivity(db,o.project_id,user,'market.ledger','expense',entry);
    return {ok:true};
   }
   if(d.status==='settled'){
    if(!seller||o.status!=='completed'||!d.reference)return {http:409,error:'MARKET_CONFLICT'};
    db.prepare('UPDATE market_orders SET settled_at=COALESCE(settled_at,CURRENT_TIMESTAMP),settlement_ref=COALESCE(settlement_ref,?) WHERE id=?').run(d.reference,id);
    if(!o.settled_at)logActivity(db,o.project_id,user,'market.settled','market_order',id);
    return {ok:true};
   }
   const valid={
    quoted:seller&&o.status==='requested'&&d.amount>0,
    accepted:(!seller&&o.status==='quoted')||(seller&&o.status==='bid'&&o.close_at<=isoDay()),
    completed:seller&&o.status==='accepted',
    declined:seller&&['requested','quoted'].includes(o.status),
    cancelled:!seller&&['requested','quoted'].includes(o.status)
   };
   if(!valid[d.status]||(!o.active&&['quoted','accepted'].includes(d.status)))return {http:409,error:'MARKET_CONFLICT'};
   if(d.status==='accepted'&&o.category==='equipment'){
    if(o.finish<isoDay()||db.prepare(`SELECT 1 FROM market_orders WHERE listing_id=? AND id<>? AND status IN ('accepted','completed') AND start<=? AND finish>=? LIMIT 1`).get(o.listing_id,id,o.finish,o.start))return {http:409,error:'RENTAL_CONFLICT'};
   }
   if(d.status==='accepted'&&o.category==='auction'){
    const top=db.prepare("SELECT id FROM market_orders WHERE listing_id=? AND status='bid' ORDER BY amount DESC,id LIMIT 1").get(o.listing_id);
    if(top?.id!==id)return {http:409,error:'MARKET_CONFLICT'};
    db.prepare("UPDATE market_orders SET status='declined' WHERE listing_id=? AND status='bid' AND id<>?").run(o.listing_id,id);
    db.prepare('UPDATE market_listings SET active=0 WHERE id=?').run(o.listing_id);
   }
   db.prepare('UPDATE market_orders SET status=?,amount=? WHERE id=?').run(d.status,d.status==='quoted'?d.amount:o.amount,id);
   logActivity(db,o.project_id,user,'market.'+d.status,'market_order',id);
   return {ok:true};
  });
  if(result.error)return fail(res,result.http,result.error);
  res.json(result);
 });
 api.post('/market/orders/:order/review',(req,res)=>{
  const id=Number(req.params.order);
  const d=review.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!d.success)return fail(res,400,'INVALID');
  if(!db.prepare("SELECT 1 FROM market_orders WHERE id=? AND buyer=? AND status='completed'").get(id,req.user.id))return fail(res,404,'NOT_FOUND');
  const result=db.prepare('INSERT INTO market_reviews(order_id,stars,comment) VALUES(?,?,?) ON CONFLICT(order_id) DO NOTHING').run(id,d.data.stars,d.data.comment);
  if(!result.changes)return fail(res,409,'MARKET_CONFLICT');
  res.status(201).json({ok:true});
 });
}
