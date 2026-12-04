import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createApp} from '../server/app.js';
import {calculate} from '../src/calculations.ts';
import {metrics,total} from '../src/model.ts';

test('metric measurement and material calculations',()=>{
 assert.equal(calculate.area(5,4),20);
 assert.equal(calculate.volume(5,4,.2),4);
 assert.equal(calculate.wall(5,3,2),13);
 assert.equal(calculate.wall(5,3,20),0);
 assert.equal(calculate.brick(20,260,75,5),1077);
 assert.equal(calculate.concrete(5,4,.2,5),4.2);
 assert.equal(calculate.cement(3,300,50),18);
 assert.equal(calculate.sand(20,30,0),.6);
 assert.equal(calculate.plaster(20,10,1.2,0),240);
 assert.equal(calculate.tile(20,60,60,10),62);
 assert.equal(calculate.paint(20,2,10,5),4.2);
});

test('project metrics react to ledger, task and inventory data',()=>{
 const m=metrics({budget:1000},[
  {kind:'expense',data:{type:'expense',amount:250}},
  {kind:'expense',data:{type:'income',amount:100}},
  {kind:'task',data:{progress:50,date:'2020-01-01'}},
  {kind:'material',data:{quantity:10,used:8,waste:2}}
 ]);
 assert.equal(m.remaining,850);
 assert.equal(m.forecast,500);
 assert.equal(m.overdue.length,1);
 assert.equal(m.shortages.length,1);
 assert.equal(total({kind:'delivery',data:{distance:50,rate:100,amount:200}}),5200);
});

test('HTTP authentication, project CRUD, scoped records, sharing and restart persistence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'buildcontrol-'));
 const filename=join(dir,'db.sqlite');
 let instance,server,base;
 async function open(){
  instance=createApp(filename);server=instance.app.listen(0,'127.0.0.1');
  await once(server,'listening');base='http://127.0.0.1:'+server.address().port+'/api';
 }
 async function close(){await new Promise(resolve=>server.close(resolve));instance.db.close();}
 async function request(path,method='GET',body={},cookie='',headers={}){
  const res=await fetch(base+path,{method,headers:{cookie,...(method==='GET'?{}:{'Content-Type':'application/json'}),...headers},body:method==='GET'?undefined:JSON.stringify(body)});
  return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')};
 }
 const password='a-long-example-password';
 const owner={name:'Owner',email:'owner@example.com',password};
 const peer={name:'Peer',email:'peer@example.com',password};
 const project={name:'Renovation',location:'Toshkent',budget:12000000,start:'2026-12-01',finish:'2027-02-01'};
 const line={name:'Beton',contractor:'A',quantity:4,unit:'m³',price:120000};
 try{
  await open();
  assert.equal((await request('/health')).data.ok,true);
  assert.equal((await request('/projects')).status,401);
  assert.equal((await request('/register','POST',{...owner,password:'short'})).status,400);
  const registration=await request('/register','POST',owner);
  assert.equal(registration.status,200);
  assert.match(registration.cookie,/HttpOnly.*SameSite=Strict/);
  const session=registration.cookie.split(';')[0];
  assert.equal((await request('/register','POST',owner)).status,409);
  assert.equal((await request('/login','POST',{...owner,password:'totally-wrong-password'})).status,401);
  assert.equal((await request('/me','GET',{},session)).data.email,owner.email);
  assert.notEqual(instance.db.prepare('SELECT password FROM users').get().password,password);
  assert.notEqual(instance.db.prepare('SELECT token FROM sessions').get().token,session.split('=')[1]);
  assert.equal((await request('/projects','POST',project,session,{'Sec-Fetch-Site':'cross-site'})).status,415);
  assert.equal((await request('/projects','POST',{...project,budget:-1},session)).status,400);
  const created=await request('/projects','POST',project,session);
  assert.equal(created.status,201);
  const path='/projects/'+created.data.id;
  assert.equal((await request(path,'PATCH',{...project,name:'Toshkent Residence'},session)).status,200);
  assert.equal((await request(path+'/entries/estimate','POST',[line,{...line,price:-1}],session)).status,400);
  assert.equal((await request(path,'GET',{},session)).data.entries.length,0);
  assert.equal((await request(path+'/entries/estimate','POST',[line,{...line,contractor:'B'}],session)).status,201);
  assert.equal((await request(path+'/entries/material','POST',{name:'Sand',unit:'m³',quantity:1,used:1,waste:1},session)).status,400);
  const record=(await request(path,'GET',{},session)).data.entries[0];
  assert.equal((await request(path+'/entries/'+record.id,'PATCH',{...line,quantity:6},session)).status,200);
  const second=(await request('/projects','POST',{...project,name:'Other'},session)).data.id;
  assert.equal((await request('/projects/'+second+'/entries/'+record.id,'DELETE',{},session)).status,404);
  const other=(await request('/register','POST',peer)).cookie.split(';')[0];
  assert.equal((await request(path,'GET',{},other)).status,404);
  assert.equal((await request('/admin','GET',{},session)).status,403);
  assert.equal((await request(path+'/members','PUT',{email:peer.email,role:'viewer'},session)).status,200);
  assert.equal((await request(path,'GET',{},other)).data.role,'viewer');
  assert.equal((await request(path+'/entries/estimate','POST',line,other)).status,403);
  assert.equal((await request(path+'/members','PUT',{email:peer.email,role:'editor'},session)).status,200);
  assert.equal((await request(path+'/entries/estimate','POST',line,other)).status,201);
  assert.equal((await request(path,'DELETE',{},other)).status,403);
  const members=(await request(path+'/members','GET',{},session)).data;
  assert.equal((await request(path+'/members/'+members[0].id,'DELETE',{},session)).status,200);
  assert.equal((await request(path,'GET',{},other)).status,404);
  await close();await open();
  assert.equal((await request(path,'GET',{},session)).data.entries.length,3);
  assert.equal((await request(path+'/entries/'+record.id,'DELETE',{},session)).status,200);
  assert.equal((await request(path,'DELETE',{},session)).status,200);
  assert.equal((await request(path,'GET',{},session)).status,404);
  assert.equal(instance.db.prepare('SELECT count(*) n FROM entries').get().n,0);
  assert.equal((await request('/logout','POST',{},session)).status,200);
  assert.equal((await request('/projects','GET',{},session)).status,401);
  const loggedIn=await request('/login','POST',owner);
  assert.equal(loggedIn.status,200);
  const admin=loggedIn.cookie.split(';')[0];
  instance.db.prepare('UPDATE users SET admin=1 WHERE email=?').run(owner.email);
  const adminData=(await request('/admin','GET',{},admin)).data;
  const member=adminData.users.find(u=>u.email===peer.email);
  assert.equal((await request('/admin/users/'+member.id,'PATCH',{suspended:true},admin)).status,200);
  assert.equal((await request('/me','GET',{},other)).data,null);
  assert.equal((await request('/login','POST',peer)).status,401);
  assert.equal((await request('/admin/users/'+member.id,'PATCH',{suspended:false},admin)).status,200);
  assert.equal((await request('/login','POST',peer)).status,200);

 }finally{if(server?.listening)await close();rmSync(dir,{recursive:true,force:true});}
});
