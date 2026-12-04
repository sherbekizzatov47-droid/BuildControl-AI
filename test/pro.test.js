import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from '../server/app.js';
import {projectNotices,pricingConfig} from '../server/pro.js';
import {calendarDays,inventoryToken,parseInventoryToken} from '../src/proModel.ts';

test('Calendar starts Monday, includes leap day and rejects malformed inventory identifiers',()=>{
 const days=calendarDays('2024-02');
 assert.equal(days.length,42);
 assert.equal(days[0],'2024-01-29');
 assert.ok(days.includes('2024-02-29'));
 assert.equal(days.at(-1),'2024-03-10');
 assert.deepEqual(parseInventoryToken(inventoryToken(12,987)),{project:12,entry:987});
 for(const invalid of ['https://example.com/BCI:1:2','BCI:0:1','BCI:1:9007199254740992','BCI:1:2:3'])assert.equal(parseInventoryToken(invalid),null);
 assert.deepEqual(pricingConfig({}),{teamMonthly:null,salesEmail:null});
 assert.deepEqual(pricingConfig({PUBLIC_TEAM_MONTHLY_UZS:'120000',PUBLIC_SALES_EMAIL:'sales@example.com'}),{teamMonthly:120000,salesEmail:'sales@example.com'});
});

test('Project notifications are data-derived, personal and permission-scoped; QR requires membership',async()=>{
 const {app,db}=createApp(':memory:');
 const http=app.listen(0,'127.0.0.1');await once(http,'listening');
 const root='http://127.0.0.1:'+http.address().port+'/api';
 async function request(path,cookie,method='GET',data={}){
  const response=await fetch(root+path,{method,headers:{cookie:cookie||'',...(method==='GET'?{}:{'Content-Type':'application/json'})},body:method==='GET'?undefined:JSON.stringify(data)});
  return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 const account=async name=>(await request('/register','','POST',{name,email:name+'@pro.test',password:'final-pro-test-password'})).cookie;
 try{
  const owner=await account('owner'),viewer=await account('viewer'),stranger=await account('stranger');
  const id=(await request('/projects',owner,'POST',{name:'Site',location:'UZ',budget:200,start:'',finish:''})).body.id;
  const path='/projects/'+id;
  assert.equal((await request(path+'/members',owner,'PUT',{email:'viewer@pro.test',role:'viewer'})).status,200);
  for(const [kind,record] of [
   ['material',{name:'Brick',unit:'pcs',quantity:5,used:4,waste:1}],
   ['task',{name:'Foundation',stage:'Site',date:'2020-01-01',progress:42}],
   ['task',{name:'Finished',stage:'Site',date:'2020-01-01',progress:100}],
   ['expense',{name:'Order',category:'Material',type:'expense',amount:300,date:'2024-02-01'}]
  ])assert.equal((await request(path+'/entries/'+kind,owner,'POST',record)).status,201);
  const material=(await request(path,owner)).body.entries.find(entry=>entry.kind==='material');
  const inventory=path+'/pro/inventory/'+material.id;
  assert.equal((await request(inventory,viewer)).body.result.available,0);
  assert.equal((await request(inventory,stranger)).status,404);
  assert.equal((await request(path+'/pro/inventory/-1',owner)).status,400);
  const notices=path+'/pro/notifications';
  const first=(await request(notices,viewer)).body;
  assert.deepEqual(new Set(first.map(x=>x.kind)),new Set(['budget','late','stock']));
  assert.equal(first.find(item=>item.kind==='budget').amount,100);
  const key=first.find(item=>item.kind==='stock').key;
  assert.equal((await request(notices+'/read',viewer,'PUT',{keys:[key,key]})).status,200);
  assert.equal((await request(notices+'/read',stranger,'PUT',{keys:[key]})).status,404);
  assert.equal((await request(notices+'/read',viewer,'PUT',{keys:['unrelated']})).status,400);
  assert.equal((await request(notices,viewer)).body.find(item=>item.key===key).read,true);
  assert.equal((await request(notices,owner)).body.find(item=>item.key===key).read,false);
  assert.equal((await request(path+'/entries/milestone',viewer,'POST',{name:'Hand-off',date:'2030-01-06',description:''})).status,403);
  assert.equal((await request(path+'/entries/milestone',owner,'POST',{name:'Hand-off',date:'2030-01-06',description:''})).status,201);
  assert.equal((await request(path+'/entries/milestone',owner,'POST',{name:'Invalid',date:'2030-02-30',description:''})).status,400);
  assert.ok(projectNotices(db,{id,budget:200},'2030-01-01').some(item=>item.date==='2030-01-06'&&item.kind==='due'));
 }finally{await new Promise(resolve=>http.close(resolve));db.close()}
});
