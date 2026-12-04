import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import express from 'express';

const xml=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function siteOrigin(value){
 try{
  const url=new URL(value);
  return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.origin:null;
 }catch{return null}
}

export function serveWeb(app,env=process.env){
 const root=resolve('dist');
 const html=readFileSync(resolve(root,'index.html'),'utf8');
 const origin=siteOrigin(env.PUBLIC_SITE_URL||env.RENDER_EXTERNAL_URL);
 const pages=['/','/pricing'];
 const filename='BuildControl-AI-FINAL-PRO.zip';
 if(env.FINAL_PRO_ARCHIVE)app.get('/download/'+filename,(_req,res)=>res.type('application/zip').download(resolve(env.FINAL_PRO_ARCHIVE),filename));
 app.get('/robots.txt',(_req,res)=>res.type('text/plain').send('User-agent: *\nDisallow: /api/\nDisallow: /download/\n'+(origin?'Sitemap: '+origin+'/sitemap.xml\n':'')));
 app.get('/sitemap.xml',(_req,res)=>{
  if(!origin)return res.sendStatus(404);
  res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.map(page=>'<url><loc>'+xml(origin+page)+'</loc></url>').join('')+'</urlset>');
 });
 app.use(express.static(root,{index:false}));
 app.use("/assets",(_req,res)=>res.sendStatus(404));
 app.get(/.*/,(req,res)=>{
  const path=req.path==='/pricing'?'/pricing':'/';
  let page=html;
  if(path==='/pricing'){
   page=page.replace('<title>BuildControl AI — Qurilish boshqaruvi</title>','<title>Tariflar — BuildControl AI</title>').replace('name="description" content="BuildControl AI — qurilish loyihalarini rejalashtirish, byudjet, xaridlar va obyekt boshqaruvi."','name="description" content="BuildControl AI uchun mustaqil o‘rnatish va jamoaviy foydalanish tariflarini taqqoslang."').replace('property="og:title" content="BuildControl AI — Qurilish boshqaruvi"','property="og:title" content="Tariflar — BuildControl AI"');
  }
  if(origin)page=page.replace('content="/construction.webp"','content="'+xml(origin+'/construction.webp')+'"').replace('</head>','<link rel="canonical" href="'+xml(origin+path)+'"><meta property="og:url" content="'+xml(origin+path)+'"></head>');
  res.type('html').set('Cache-Control','no-cache').send(page);
 });
}
