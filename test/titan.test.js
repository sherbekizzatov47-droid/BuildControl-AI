import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server/app.js';
import {extractReviewFields} from '../src/ocr.ts';

test('OCR only proposes explicit meter dimensions and labeled receipt totals',()=>{
 assert.deepEqual(extractReviewFields('blueprint','PLAN: 12,4 × 8.5 m'),{length:12.4,width:8.5});
 assert.deepEqual(extractReviewFields('blueprint','6000 x 3000 mm'),{});
 assert.deepEqual(extractReviewFields('receipt','TOTAL: 123 450,50 UZS\n2026-12-04'),{amount:123450.5,date:'2026-12-04'});
 assert.deepEqual(extractReviewFields('receipt','reference 12345'),{});
});

test('V1 migration preserves sessions and records; TITAN posting is atomic, scoped and repeatable',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'titan-test-'));
 const file=join(dir,'db.sqlite');
 let db,http,root;
 async function start(){
  const a=createApp(file);db=a.db;http=a.app.listen(0,'127.0.0.1');
  await once(http,'listening');root='http://127.0.0.1:'+http.address().port+'/api';
 }
 async function stop(){
  await new Promise(resolve=>http.close(resolve));db.close();
 }
 async function call(path,method='GET',data={},cookie=''){
  const res=await fetch(root+path,{method,headers:{cookie,...(method==='GET'?{}:{'content-type':'application/json'})},body:method==='GET'?undefined:JSON.stringify(data)});
  return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
 }
 try{
  await start();
  const account=await call('/register','POST',{name:'Owner',email:'owner@titan.test',password:'titan-test-password'});
  const owner=account.cookie;
  assert.equal(account.status,200);
  const p={name:'Residence',location:'Toshkent',budget:1e6,start:'2026-12-01',finish:'2027-01-01'};
  const id=(await call('/projects','POST',p,owner)).data.id;
  const path='/projects/'+id;
  await call(path+'/entries/material','POST',{name:'Brick',unit:'pcs',quantity:5,used:1,waste:0},owner);
  await call(path+'/entries/worker','POST',{name:'Crew',work:'Walls',amount:2000,advance:100,paid:900},owner);
  const entries=async()=> (await call(path,'GET',{},owner)).data.entries;
  const getKind=async kind=>(await entries()).find(e=>e.kind===kind);
  const insert=async(kind,data)=>{
   assert.equal((await call(path+'/entries/'+kind,'POST',data,owner)).status,201);
   return (await getKind(kind)).id;
  };
  const materialId=(await getKind('material')).id;
  const workerId=(await getKind('worker')).id;
  db.exec('DROP TABLE titan_posts; DELETE FROM migrations WHERE version=3;');
  await stop();await start();
  assert.equal((await call('/me','GET',{},owner)).data.name,'Owner');
  assert.equal((await getKind('material')).id,materialId);
  assert.equal(db.prepare('SELECT max(version) AS v FROM migrations').get().v,5);
  const peer=(await call('/register','POST',{name:'Peer',email:'peer@titan.test',password:'titan-test-password'})).cookie;
  assert.equal((await call(path+'/members','PUT',{email:'peer@titan.test',role:'viewer'},owner)).status,200);
  const purchaseData={name:'Brick order',supplier:'Supply Co',reference:'INV-001',date:'2026-12-04',materialId,quantity:12,price:100};
  const purchase=await insert('purchase',purchaseData);
  const post=(entry,c=owner)=>call(path+'/titan/post/'+entry,'POST',{},c);
  assert.equal((await post(purchase,peer)).status,403);
  assert.equal((await call(path+'/titan/backup','GET',{},peer)).status,403);
  const results=await Promise.all([post(purchase),post(purchase)]);
  assert.equal(results[0].status,200);
  assert.equal(results[0].data.id,results[1].data.id);
  assert.equal((await getKind('material')).data.quantity,17);
  assert.equal((await call(path+'/entries/'+materialId,'DELETE',{},owner)).status,409);
  assert.equal((await getKind('expense')).data.amount,1200);
  assert.equal((await call(path+'/entries/'+purchase,'DELETE',{},owner)).status,409);
  assert.equal((await call(path+'/entries/'+results[0].data.id,'DELETE',{},owner)).status,409);
  const receiptData={name:'Receipt',supplier:'supply co',reference:'inv-001',date:'2026-12-04',amount:1200,description:'OCR verified'};
  const receipt=await insert('receipt',receiptData);
  assert.equal((await post(receipt)).data.error,'DUPLICATE_REFERENCE');
  const different=await insert('receipt',{...receiptData,reference:'INV-002'});
  assert.equal((await post(different)).status,200);
  const otherProject=(await call('/projects','POST',{...p,name:'Other'},owner)).data.id;
  const missing=await insert('purchase',{...purchaseData,reference:'INV-003',materialId:workerId});
  assert.equal((await post(missing)).data.error,'INVALID_LINK');
  assert.equal((await call('/projects/'+otherProject+'/titan/post/'+purchase,'POST',{},owner)).status,404);
  const salary=await insert('payroll',{name:'Crew payment',reference:'W-001',date:'2026-12-04',workerId,amount:500});
  assert.equal((await post(salary)).status,200);
  const overpay=await insert('payroll',{name:'Crew payment',reference:'W-002',date:'2026-12-04',workerId,amount:501});
  assert.equal((await post(overpay)).data.error,'OVERPAYMENT');
  assert.equal((await getKind('worker')).data.paid,1400);
  assert.equal((await entries()).filter(e=>e.kind==='expense').length,3);
  assert.equal((await call(path+'/entries/photo','POST',{name:'Invalid',date:'2026-12-04',url:'data:image/png;base64,ZGF0YQ=='},owner)).status,400);
  assert.equal((await call(path+'/entries/site','POST',{name:'Site',latitude:99,longitude:69,description:''},owner)).status,400);
  const projectBackup=(await call(path+'/titan/backup','GET',{},owner)).data;
  assert.equal(projectBackup.postings.length,3);
  assert.equal(projectBackup.entries.some(e=>e.kind==='payroll'),true);
  assert.equal(Object.hasOwn(projectBackup,'users'),false);
  await stop();await start();
  assert.equal((await getKind('purchase')).posted,undefined);
  assert.equal((await entries()).find(e=>e.id===purchase).posted,true);
 }finally{
  if(http?.listening)await stop();
  rmSync(dir,{recursive:true,force:true});
 }
});
