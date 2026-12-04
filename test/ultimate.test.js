import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from '../server/app.js';
import {workbook} from '../src/workbook.ts';

test('Excel export stores untrusted strings as text and numbers as numeric cells',async()=>{
 const file=workbook([{name:'Ledger',rows:[['=2+2 & <test>',540]]}]);
 const bytes=Buffer.from(await file.arrayBuffer());
 assert.equal(bytes.readUInt32LE(0),0x04034b50);
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 assert.match(bytes.toString(),/t="inlineStr"><is><t xml:space="preserve">=2\+2 &amp; &lt;test&gt;/);
 assert.match(bytes.toString(),/<c r="B1"><v>540<\/v><\/c>/);
});

test('Marketplace authorization, rental conflicts, auction award, settlement, activity and project restore',async()=>{
 const {app,db}=createApp(':memory:');
 const http=app.listen(0,'127.0.0.1');await once(http,'listening');
 const base='http://127.0.0.1:'+http.address().port+'/api';
 async function request(path,cookie,method='GET',data={}){
  const response=await fetch(base+path,{method,headers:{cookie:cookie||'',...(method!=='GET'?{'Content-Type':'application/json'}:{})},body:method==='GET'?undefined:JSON.stringify(data)});
  return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 const account=async name=>(await request('/register','','POST',{name,email:name+'@ultimate.test',password:'ultimate-test-password'})).cookie;
 try{
  const seller=await account('seller'),buyer=await account('buyer'),other=await account('other');
  const p={name:'Site',location:'Tashkent',budget:3000000,start:'',finish:''};
  const project=(await request('/projects',buyer,'POST',p)).body.id;
  const root='/projects/'+project;
  assert.equal((await request('/market/listings','')).status,401);
  const listing={category:'equipment',title:'Mixer',description:'Single unit',city:'Tashkent',price:150000,closeAt:''};
  const listed=await request('/market/listings',seller,'POST',listing);
  assert.equal(listed.status,201);
  const listingPath='/market/listings/'+listed.body.id;
  assert.equal((await request('/market/listings?category=equipment&q=mix&city=tash',buyer)).body.length,1);
  assert.equal((await request(listingPath,buyer,'PATCH',listing)).status,404);
  const from=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
  const until=new Date(Date.now()+4*86400000).toISOString().slice(0,10);
  const order={quantity:1,start:from,finish:until,note:'Site B',projectId:project,bid:0};
  assert.equal((await request(listingPath+'/orders',other,'POST',order)).status,403);
  const placed=await request(listingPath+'/orders',buyer,'POST',order);
  assert.equal(placed.status,201);
  const fresh=await request(listingPath+'/orders',buyer,'POST',order);
  const orderPath='/market/orders/'+placed.body.id,second='/market/orders/'+fresh.body.id;
  const transition=(path,cookie,status,extra={})=>request(path,cookie,'PATCH',{status,...extra});
  assert.equal((await transition(orderPath,other,'quoted',{amount:250000})).status,404);
  assert.equal((await transition(orderPath,seller,'quoted',{amount:250000})).status,200);
  assert.equal((await transition(second,seller,'quoted',{amount:250000})).status,200);
  const race=await Promise.all([transition(orderPath,buyer,'accepted'),transition(second,buyer,'accepted')]);
  assert.equal(race.filter(r=>r.status===200).length,1);
  assert.equal(race.filter(r=>r.body.error==='RENTAL_CONFLICT').length,1);
  const active= race[0].status===200?orderPath:second;
  const activeBuyer=buyer;
  assert.equal((await transition(active,seller,'completed')).status,200);
  assert.equal((await transition(active,seller,'settled',{reference:'BANK-12'})).status,200);
  assert.equal((await request(active+'/review',seller,'POST',{stars:5,comment:'On time'})).status,404);
  assert.equal((await request(active+'/review',activeBuyer,'POST',{stars:5,comment:'On time'})).status,201);
  assert.equal((await request(active+'/review',activeBuyer,'POST',{stars:5,comment:'Twice'})).status,409);
  assert.equal((await request(listingPath+'/reviews',buyer)).body[0].stars,5);
  {
   assert.equal((await transition(active,buyer,'ledger')).status,200);
   assert.equal((await transition(active,buyer,'ledger')).status,200);
   const ledger=(await request(root,buyer)).body.entries.filter(e=>e.kind==='expense');
   assert.equal(ledger.length,1);
   assert.equal(ledger[0].data.amount,250000);
   assert.equal((await request(root+'/entries/'+ledger[0].id,buyer,'DELETE')).status,409);
  }
  assert.ok((await request(root+'/ultimate/activity',buyer)).body.length>=2);
  assert.equal((await request(root+'/ultimate/activity',other)).status,404);
  assert.equal((await request(root+'/ultimate/procurement',buyer)).body[0].title,'Mixer');
  assert.equal((await request(root+'/entries/design',buyer,'POST',{name:'Plan',length:12,width:8,height:3,floors:2,rooms:4,description:''})).status,201);
  assert.equal((await request(root+'/entries/electric',buyer,'POST',{name:'Load',load:3,voltage:0,factor:.9,description:''})).status,400);
  await request(root+'/entries/material',buyer,'POST',{name:'Tile',unit:'pcs',quantity:5,used:0,waste:0});
  const material=(await request(root,buyer)).body.entries.find(e=>e.kind==='material');
  await request(root+'/entries/purchase',buyer,'POST',{name:'Invoice',supplier:'Tiles',reference:'T-9',date:'2026-12-04',quantity:2,price:500,materialId:material.id});
  const purchase=(await request(root,buyer)).body.entries.find(e=>e.kind==='purchase');
  assert.equal((await request(root+'/titan/post/'+purchase.id,buyer,'POST')).status,200);
  const snapshot=(await request(root+'/titan/backup',buyer)).body;
  const restored=await request('/ultimate/restore',buyer,'POST',snapshot);
  assert.equal(restored.status,201);
  assert.notEqual(restored.body.id,project);
  const restoredPath='/projects/'+restored.body.id;
  const restoredEntries=(await request(restoredPath,buyer)).body.entries;
  assert.equal(restoredEntries.some(e=>e.kind==='design'),true);
  const restoredPurchase=restoredEntries.find(e=>e.kind==='purchase');
  const restoredMaterial=restoredEntries.find(e=>e.kind==='material');
  assert.notEqual(restoredMaterial.id,material.id);
  assert.equal(restoredPurchase.data.materialId,restoredMaterial.id);
  assert.equal(restoredPurchase.posted,true);
  assert.equal(restoredMaterial.data.quantity,7);
  assert.equal((await request(restoredPath+'/titan/post/'+restoredPurchase.id,buyer,'POST')).status,200);
  assert.equal((await request(restoredPath,buyer)).body.entries.find(e=>e.kind==='material').data.quantity,7);
  assert.equal((await request('/ultimate/restore',buyer,'POST',{...snapshot,entries:[...snapshot.entries,snapshot.entries[0]]})).status,400);
  const auction=await request('/market/listings',seller,'POST',{...listing,category:'auction',price:100,closeAt:from});
  const auctionOrder='/market/listings/'+auction.body.id+'/orders';
  const bidding={quantity:1,start:'',finish:'',note:'',projectId:0,bid:100};
  const lower=await request(auctionOrder,buyer,'POST',bidding);
  assert.equal(lower.status,201);
  assert.equal((await request(auctionOrder,other,'POST',bidding)).status,409);
  const higher=await request(auctionOrder,other,'POST',{...bidding,bid:200});
  assert.equal(higher.status,201);
  assert.equal((await transition('/market/orders/'+higher.body.id,seller,'accepted')).status,409);
  db.prepare('UPDATE market_listings SET close_at=? WHERE id=?').run(new Date().toISOString().slice(0,10),auction.body.id);
  assert.equal((await transition('/market/orders/'+lower.body.id,seller,'accepted')).status,409);
  assert.equal((await transition('/market/orders/'+higher.body.id,seller,'accepted')).status,200);
  assert.equal((await request('/ultimate/ai/','')).status,401);
 }finally{await new Promise(resolve=>http.close(resolve));db.close()}
});
