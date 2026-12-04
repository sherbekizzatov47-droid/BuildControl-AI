import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Camera,Download,ScanLine} from 'lucide-react';
import {api,fmt,word,type Entry,type Lang,type Local,type Project} from './model';
import {inventoryToken,parseInventoryToken} from './proModel';

type Stock={projectId:number;projectName:string;id:number;result:{name:string;unit:string;quantity:number;used:number;waste:number;available:number}};

export default function InventoryQR({lang,project,entries,notify,go}:{lang:Lang;project:Project;entries:Entry[];notify:(code:string)=>void;go:(page:string)=>void}){
 const t=(...labels:Local)=>word(lang,labels);
 const items=entries.filter(entry=>entry.kind==='material');
 const [selected,setSelected]=useState(0);
 const item=items.find(entry=>entry.id===selected)||items[0];
 const token=project.id&&item?inventoryToken(project.id,item.id):'';
 const [generated,setGenerated]=useState('');
 const [code,setCode]=useState('');
 const [result,setResult]=useState<Stock|null>(null);
 const [busy,setBusy]=useState(false);
 const [camera,setCamera]=useState(false);
 const [scanError,setScanError]=useState('');
 const video=useRef<HTMLVideoElement>(null);
 const stream=useRef<MediaStream|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null);
 const generation=useRef(0);

 useEffect(()=>{
  let active=true;
  setGenerated('');
  if(token)void import('qrcode-generator').then(({default:create})=>{
   if(!active)return;
   const qr=create(0,'M');qr.addData(token);qr.make();
   setGenerated(qr.createDataURL(7,28));
  }).catch(()=>{if(active)notify('SERVER_ERROR')});
  return()=>{active=false};
 },[token,notify]);

 function stopCamera(){
  generation.current++;
  stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;
  setCamera(false);
 }
 useEffect(()=>()=>{generation.current++;stream.current?.getTracks().forEach(track=>track.stop())},[]);

 async function lookup(value:string){
  const parsed=parseInventoryToken(value);
  setResult(null);setScanError('');
  if(!parsed){setScanError('invalid');return}
  setCode(value.trim());setBusy(true);
  try{setResult(await api<Stock>('/projects/'+parsed.project+'/pro/inventory/'+parsed.entry))}
  catch(e){notify((e as Error).message)}finally{setBusy(false)}
 }

 async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){setScanError('camera');return}
  setScanError('');setCamera(true);
  const current=++generation.current;
  try{
   const decoder=await import('jsqr');
   if(current!==generation.current)return;
   const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(current!==generation.current){media.getTracks().forEach(track=>track.stop());return}
   stream.current=media;
   if(!video.current){stopCamera();setScanError('camera');return}
   const player=video.current;player.srcObject=media;await player.play();
   const frame=document.createElement('canvas');
   const drawing=frame.getContext('2d',{willReadFrequently:true});
   if(!drawing){stopCamera();setScanError('camera');return}
   function scan(){
    if(current!==generation.current||!drawing)return;
    if(player.videoWidth){
     const ratio=Math.min(1,720/player.videoWidth,720/player.videoHeight);
     frame.width=Math.max(1,Math.round(player.videoWidth*ratio));frame.height=Math.max(1,Math.round(player.videoHeight*ratio));
     drawing.drawImage(player,0,0,frame.width,frame.height);
     const pixels=drawing.getImageData(0,0,frame.width,frame.height);
     const result=decoder.default(pixels.data,frame.width,frame.height,{inversionAttempts:'dontInvert'});
     if(result){stopCamera();void lookup(result.data);return}
    }
    window.setTimeout(scan,170);
   }
   scan();
  }catch{if(current===generation.current){stopCamera();setScanError('camera')}}
 }
 async function readImage(file:File){
  setScanError('');
  if(file.size>8_000_000||!['image/png','image/jpeg','image/webp'].includes(file.type)){setScanError('image');return}
  setBusy(true);
  try{
   const image=await createImageBitmap(file);
   try{
    const ratio=Math.min(1,1440/image.width,1440/image.height);
    const frame=document.createElement('canvas');frame.width=Math.max(1,Math.round(image.width*ratio));frame.height=Math.max(1,Math.round(image.height*ratio));
    const drawing=frame.getContext('2d');if(!drawing){setScanError('image');return}
    drawing.drawImage(image,0,0,frame.width,frame.height);
    const pixels=drawing.getImageData(0,0,frame.width,frame.height);
    const {default:decode}=await import('jsqr');
    const match=decode(pixels.data,frame.width,frame.height);
    if(match)await lookup(match.data);else setScanError('image');
   }finally{image.close()}
  }catch{setScanError('image')}finally{setBusy(false)}
 }
 async function download(){
  if(!generated||!item||!canvas.current)return;
  const image=new Image();image.src=generated;await image.decode().catch(()=>{});
  const sheet=canvas.current;sheet.width=430;sheet.height=430;
  const context=sheet.getContext('2d');if(!context||!image.naturalWidth)return;
  context.fillStyle='#fff';context.fillRect(0,0,430,430);
  context.drawImage(image,65,18,300,300);
  context.fillStyle='#15191b';context.font='bold 19px sans-serif';context.textAlign='center';
  context.fillText(String(item.data.name).slice(0,85),215,354,374);
  context.font='15px monospace';context.fillText(token,215,383);
  const link=document.createElement('a');link.href=sheet.toDataURL('image/png');link.download='buildcontrol-inventory-'+item.id+'.png';link.click();
 }
 const errors:Record<string,Local>={invalid:['BuildControl ombor kodini kiriting.','Введите код склада BuildControl.','Enter a BuildControl inventory code.'],camera:['Kamera ochilmadi. Rasm yuklang yoki kodni kiriting.','Камера недоступна. Загрузите фото или введите код.','Camera unavailable. Upload a photo or enter the code.'],image:['Rasmda QR kod topilmadi. PNG, JPG yoki WebP faylni tekshiring.','QR-код не найден. Проверьте изображение PNG, JPG или WebP.','No QR code found. Check the PNG, JPG, or WebP image.']};
 return <div className="insight-grid pro-qr">
 <section className="panel tool-panel"><h2>{t('Ombor yorlig‘i','Этикетка склада','Inventory label')}</h2>
  {!token?<><p>{t('QR yaratish uchun loyihaga material kiriting.','Добавьте материал проекта, чтобы создать QR-код.','Add a project inventory item to generate its QR label.')}</p><button className="secondary" onClick={()=>go('material')}>{t('Omborni ochish','Открыть склад','Open inventory')}</button></>:<>
   <label>{t('Material','Материал','Material')}<select aria-label={t('Material','Материал','Material')} value={item?.id} onChange={e=>setSelected(Number(e.target.value))}>{items.map(entry=><option key={entry.id} value={entry.id}>{entry.data.name}</option>)}</select></label>
   {generated&&<div className="pro-qr-label"><img width="210" height="210" src={generated} alt={String(item?.data.name)}/><code>{token}</code></div>}
   <button className="secondary" disabled={!generated} onClick={()=>void download()}><Download size={16}/>{t('PNG yorliqni yuklash','Скачать этикетку PNG','Download PNG label')}</button>
  </>}
  <canvas hidden ref={canvas}/>
 </section>
 <section className="panel tool-panel"><h2>{t('QR kodni o‘qish','Сканировать QR','Scan QR code')}</h2>
  <div className="toolbar">{camera?<button className="secondary" onClick={stopCamera}>{t('Kamerani to‘xtatish','Выключить камеру','Stop camera')}</button>:<button className="secondary" disabled={busy||!project.id} onClick={()=>void startCamera()}><Camera size={16}/>{t('Kamerani ochish','Включить камеру','Open camera')}</button>}</div>
  {camera&&<video className="pro-camera" ref={video} muted playsInline autoPlay/>}
  <label className="pro-file">{t('QR kod rasmini yuklash','Загрузить фото QR','Upload QR photo')}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||camera||!project.id} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void readImage(file)}}/></label>
  <form className="v3-form" onSubmit={(event:FormEvent)=>{event.preventDefault();void lookup(code)}}><label>{t('Yorliq kodi','Код этикетки','Label code')}<input value={code} onChange={event=>setCode(event.target.value)} placeholder="BCI:…:…" maxLength={45} required/></label><button className="primary" disabled={busy||!project.id}><ScanLine size={16}/>{t('Qoldiqni ko‘rish','Проверить остаток','Check stock')}</button></form>
  {scanError&&<p role="alert">{word(lang,errors[scanError])}</p>}
  {result&&<div className="pro-stock" role="status"><strong>{result.result.name}</strong><span>{result.projectName}</span><span>{t('Ombordagi qoldiq','Остаток на складе','Available stock')} · {fmt(result.result.available)} {result.result.unit}</span></div>}
 </section>
 </div>;
}
