import {recognizeImage,extractReviewFields} from './ocr';
import {financialKinds,statuses} from './titanModel';
import {useState,type FormEvent} from 'react';
import {Check,FileUp,ImagePlus,Pencil,Plus,Search,Trash2,X} from 'lucide-react';
import {api,fmt,labels,modules,numeric,today,total,word,type Data,type Entry,type Lang,type Local,type Project} from './model';

export function Dialog({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
 return <dialog open className="dialog" onKeyDown={e=>{if(e.key==='Escape')close()}}><div className="dialog-head"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close"><X size={21}/></button></div>{children}</dialog>;
}
export function Fields({lang,fields,draft,update,kind='',entries=[]}:{lang:Lang;fields:string[];draft:Data;update:(field:string,value:string|number)=>void;kind?:string;entries?:Entry[]}){
 return <div className="fields">{fields.map(field=><label key={field}>{word(lang,labels[field])}
  {field==='stage'&&kind==='crm'?<select aria-label={word(lang,labels.stage)} value={String(draft[field])} onChange={e=>update(field,e.target.value)}>{['lead','qualified','proposal','won','lost'].map(v=><option key={v} value={v}>{word(lang,labels[v])}</option>)}</select>:
   field==='status'?<select aria-label={word(lang,labels[field])} value={String(draft[field])} onChange={e=>update(field,e.target.value)}>{statuses[kind]?.map(v=><option key={v} value={v}>{word(lang,labels[v])}</option>)}</select>:
   field==='materialId'||field==='workerId'?<select aria-label={word(lang,labels[field])} required value={draft[field]||''} onChange={e=>update(field,Number(e.target.value))}><option value="">—</option>{entries.filter(e=>e.kind===(field==='materialId'?'material':'worker')).map(e=><option key={e.id} value={e.id}>{e.data.name}{e.data.unit?' · '+e.data.unit:''}</option>)}</select>:
   field==='description'&&kind&&kind!=='calculation'&&kind!=='supplier'?<textarea maxLength={4000} rows={4} value={String(draft[field]??'')} onChange={e=>update(field,e.target.value)}/>:
   field==='type'?<select value={String(draft[field]??'')} onChange={e=>update(field,e.target.value)}>{('category' in draft?['expense','income']:['payable','receivable']).map(v=><option key={v} value={v}>{word(lang,labels[v])}</option>)}</select>:
   <input autoComplete="off" required={field==='name'||numeric.has(field)||(field==='date'&&'category' in draft)} type={numeric.has(field)?'number':['date','start','finish'].includes(field)?'date':'text'} min={field==='latitude'?-90:field==='longitude'?-180:numeric.has(field)?0:undefined} max={field==='latitude'?90:field==='longitude'?180:field==='progress'?100:numeric.has(field)?1e15:undefined} step="any" maxLength={200} value={String(draft[field]??'')} onChange={e=>update(field,numeric.has(field)&&e.target.value!==''?Number(e.target.value):e.target.value)}/>}
 </label>)}</div>;
}
function csv(input:string){
 const rows:string[][]=[];
 let row:string[]=[],cell='',quoted=false,closed=false;
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(quoted){if(c==='"'){if(input[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(c==='"'&&!cell&&!closed){quoted=true;continue}
  if(c===','||c==='\n'||c==='\r'){
   row.push(cell);cell='';closed=false;
   if(c!==','){if(row.some(Boolean))rows.push(row);row=[];if(c==='\r'&&input[i+1]==='\n')i++}
   continue;
  }
  if(closed||c==='"')throw new Error('INVALID');
  cell+=c;
 }
 if(quoted)throw new Error('INVALID');
 row.push(cell);if(row.some(Boolean))rows.push(row);
 return rows;
}

export function Records({lang,kind,project,entries,refresh,notify,requireAccount}:{lang:Lang;kind:string;project:Project;entries:Entry[];refresh:()=>Promise<void>;notify:(key:string)=>void;requireAccount:()=>void}){
 const t=(...v:Local)=>word(lang,v);
 const spec=modules[kind];
 const [search,setSearch]=useState('');
 const [group,setGroup]=useState('');
 const [edit,setEdit]=useState<Entry|null>(null);
 const [posting,setPosting]=useState<Entry|null>(null);
 const [document,setDocument]=useState<Entry|null>(null);
 const [review,setReview]=useState('');
 const [deleting,setDeleting]=useState<Entry|null>(null);
 const [importing,setImporting]=useState(false);
 const [csvText,setCsvText]=useState('name,contractor,quantity,unit,price\n');
 const [ocrText,setOcrText]=useState('');
 const [busy,setBusy]=useState(false);
 const path='/projects/'+project.id+'/entries/';
 const canEdit=project.role!=='viewer';
 const rows=entries.filter(e=>e.kind===kind);
 const groupKey=({inspection:'status',quality:'status',tender:'status',contract:'status',estimate:'contractor',expense:'type',task:'stage',crm:'stage',price:'supplier',debt:'type'} as Record<string,string>)[kind];
 const filtered=rows.filter(e=>Object.entries(e.data).some(([k,v])=>k!=='url'&&String(v).toLowerCase().includes(search.toLowerCase()))&&(!group||e.data[groupKey]===group));
 const categories=[...new Set(rows.map(e=>String(e.data[groupKey]||'')).filter(Boolean))];
 const data:Data=Object.fromEntries(spec.fields.map(f=>[f,f==='status'?statuses[kind][0]:f==='stage'&&kind==='crm'?'lead':numeric.has(f)?({floors:2,height:3,length:0,width:0,rooms:4,voltage:220,factor:1,fixtures:1,quantity:kind==='bim'?1:0,days:30}[f]??0):f==='date'||(kind==='warranty'&&(f==='start'||f==='finish'))?today():f==='type'?kind==='expense'?'expense':'payable':'']));
 const status=(v:string)=>labels[v]?word(lang,labels[v]):v;
 const action=async(fn:()=>Promise<void>)=>{
  setBusy(true);try{await fn();await refresh();notify('SAVED')}catch(e){notify((e as Error).message)}finally{setBusy(false)}
 };
 async function scanDraft(file:File){
  setBusy(true);
  try{
   const text=await recognizeImage(file,lang);
   setReview(text);
   if(!text.trim()){notify('OCR_EMPTY');return}
   setEdit(row=>row&&({...row,data:{...row.data,...(kind==='document'?{}:extractReviewFields(kind,text)),description:text.slice(0,4000)}}));
  }catch(e){notify(['TOO_LARGE','INVALID_IMAGE'].includes((e as Error).message)?(e as Error).message:'OCR')}
  finally{setBusy(false)}
 }
 const newEntry=()=>{setReview('');if(!project.id)return requireAccount();setEdit({kind,id:0,data})};
 const save=(event:FormEvent)=>{
  event.preventDefault();
  if(!edit||busy)return;
  void action(async()=>{await api(path+(edit.id||kind),edit.id?'PATCH':'POST',edit.data);setEdit(null)});
 };
 const importRows=(event:FormEvent)=>{
  event.preventDefault();
  void action(async()=>{
   const [header,...values]=csv(csvText.replace(/^\ufeff/,''));
   if(header?.join(',')!==spec.fields.join(',')||values.length===0||values.some(row=>row.length!==header.length||!row[2].trim()||!row[4].trim()))throw new Error('INVALID');
   await api(path+kind,'POST',values.map(row=>Object.fromEntries(header.map((field,i)=>[field,numeric.has(field)?Number(row[i]):row[i]]))));
   setImporting(false);
  });
 };
 async function scan(file:File){
  if(file.size>8_000_000)return notify('TOO_LARGE');
  setBusy(true);
  try{
   const text=await recognizeImage(file,lang);
    setOcrText(text);
    const detected=text.split(/\r?\n/).flatMap(line=>{
     const match=line.trim().match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+(\d+(?:[.,]\d+)?)$/u);
     if(!match)return [];
     return [[match[1],'',match[2].replace(',','.'),match[3],match[4].replace(',','.')].map(val=>'"'+val.replaceAll('"','""')+'"').join(',')];
    });
    if(detected.length)setCsvText(current=>current.trimEnd()+'\n'+detected.join('\n')+'\n');
    if(!text.trim())notify('OCR_EMPTY');
  }catch(e){notify(['TOO_LARGE','INVALID_IMAGE'].includes((e as Error).message)?(e as Error).message:'OCR')}finally{setBusy(false)}
 }
 return <>
  <section className="panel record-panel">
   <div className="records-toolbar">
    <div className="search"><Search size={17}/><input placeholder={t('Qidirish...','Поиск...','Search...')} aria-label={t('Qidirish','Поиск','Search')} value={search} onChange={e=>setSearch(e.target.value)}/></div>
    {categories.length>0&&<select value={group} onChange={e=>setGroup(e.target.value)} aria-label={t('Filtr','Фильтр','Filter')}><option value="">{t('Barchasi','Все','All')}</option>{categories.map(v=><option key={v} value={v}>{status(v)}</option>)}</select>}
    {(canEdit||!project.id)&&<div className="toolbar"><button className="primary" onClick={newEntry}><Plus size={17}/>{t('Qo‘shish','Добавить','Add entry')}</button>{kind==='estimate'&&<button className="secondary" onClick={()=>project.id?setImporting(true):requireAccount()}><FileUp size={17}/>CSV / OCR</button>}</div>}
   </div>
   {kind==='price'&&<p className="record-note">{t('Loyihaga kiritilgan taxminiy narxlar. Bir xil material va birlikni qidirib, ta’minotchilarni solishtiring.','Ориентировочные цены проекта. Найдите один материал и единицу измерения для сравнения поставщиков.','Project-entered estimates. Search for the same material and unit to compare suppliers.')}</p>}
   {kind==='expense'&&rows.length>0&&<div className="category-summary">{[...new Set(rows.filter(e=>e.data.type==='expense').map(e=>String(e.data.category||'—')))].map(category=><span key={category}>{category} · <strong>{fmt(rows.filter(e=>e.data.type==='expense'&&String(e.data.category||'—')===category).reduce((a,e)=>a+Number(e.data.amount),0))} UZS</strong></span>)}</div>}
   {kind==='task'&&filtered.some(e=>e.data.date)&&<section className="timeline" aria-label={t('Ish jadvali','График работ','Work timeline')}>{filtered.filter(e=>e.data.date).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date))).map(e=><div key={e.id}><time dateTime={String(e.data.date)}>{e.data.date}</time><span><strong>{e.data.name}</strong><small>{e.data.stage}</small></span><progress aria-label={String(e.data.name)} value={Number(e.data.progress)} max={100}/><small>{e.data.progress}%</small></div>)}</section>}
   {filtered.length===0?<div className="empty">{t('Yozuv topilmadi.','Записи не найдены.','No entries found.')}</div>:
    <div className="table-wrap"><table><thead><tr>{spec.fields.map(f=><th key={f}>{word(lang,labels[f])}</th>)}{spec.total&&<th>{word(lang,labels[spec.total])}{kind!=='material'?' (UZS)':''}</th>}{(canEdit||kind==='contract'||kind==='passport'||kind==='site')&&<th/>}</tr></thead><tbody>
     {filtered.map(e=><tr key={e.id}>{spec.fields.map(f=><td key={f} className={f==='description'?'record-description':undefined}>{f==='materialId'||f==='workerId'?(entries.find(link=>link.id===e.data[f])?.data.name||'—'):f==='url'?<a href={String(e.data.url)} download={'buildcontrol-photo-'+e.id+'.'+String(e.data.url).slice(11).split(';')[0]}><img className="journal-photo" src={String(e.data.url)} alt={String(e.data.name)}/></a>:typeof e.data[f]==='number'?fmt(Number(e.data[f])):status(String(e.data[f]||'—'))}</td>)}{spec.total&&<td><strong>{fmt(total(e))}</strong></td>}{(canEdit||kind==='contract'||kind==='passport'||kind==='site')&&<td><div className="row-actions">
      {e.posted&&<span className="titan-tag"><Check size={14}/>{t('O‘tkazilgan','Проведено','Posted')}</span>}
      {canEdit&&!e.posted&&financialKinds.includes(kind)&&<button className="secondary" onClick={()=>setPosting(e)}>{t('O‘tkazish','Провести','Post')}</button>}
      {(kind==='contract'||kind==='passport')&&<button className="secondary" onClick={()=>setDocument(e)}>PDF</button>}
      {kind==='site'&&<a className="secondary" href={'https://www.openstreetmap.org/?mlat='+e.data.latitude+'&mlon='+e.data.longitude+'#map=16/'+e.data.latitude+'/'+e.data.longitude} target="_blank" rel="noreferrer">{t('Xarita','Карта','Map')}</a>}
      {canEdit&&!e.posted&&<><button className="icon-button" aria-label={t('Tahrirlash','Изменить','Edit')} onClick={()=>{setReview('');setEdit({...e,data:{...data,...e.data}})}}><Pencil size={16}/></button><button className="icon-button" aria-label={t('O‘chirish','Удалить','Delete')} onClick={()=>setDeleting(e)}><Trash2 size={16}/></button></>}</div></td>}</tr>)}
    </tbody></table></div>}
  </section>
  {edit&&<Dialog title={word(lang,spec.title)} close={()=>!busy&&setEdit(null)}><form onSubmit={save}>
   {(['receipt','blueprint','document'].includes(kind))&&<div className="ocr-review"><label>{t('Rasmni matnga aylantirish','Распознать изображение','Extract text from image')}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void scanDraft(file)}}/></label><p>{t('Matn va qiymatlarni tekshiring. Chizma o‘lchovlari dastlabki.','Проверьте текст и значения. Размеры чертежа предварительные.','Verify extracted text and values. Blueprint dimensions are preliminary.')}</p>{busy&&<p role="status">OCR…</p>}{review&&<details><summary>OCR</summary><pre>{review}</pre></details>}</div>}
   <Fields kind={kind} entries={entries} lang={lang} fields={spec.fields.filter(f=>f!=='url')} draft={edit.data} update={(field,value)=>setEdit({...edit,data:{...edit.data,[field]:value}})}/>
   {kind==='photo'&&<label className="upload"><ImagePlus size={18}/>{t('Rasm yuklash','Загрузить фото','Upload photo')}<input required={!edit.data.url} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1490000){e.target.value='';notify('PHOTO_SIZE');return}
    setBusy(true);
    const reader=new FileReader();
    reader.onload=()=>setEdit(current=>current&&({...current,data:{...current.data,url:String(reader.result)}}));
    reader.onerror=()=>notify('INVALID');
    reader.onloadend=()=>setBusy(false);
    reader.readAsDataURL(file);
   }}/></label>}
   <button className="primary" disabled={busy}>{t('Saqlash','Сохранить','Save')}</button></form></Dialog>}
  {posting&&<Dialog title={t('Yozuvni o‘tkazish','Провести запись','Post record')} close={()=>!busy&&setPosting(null)}><p>{posting.data.name} · {fmt(kind==='purchase'?Number(posting.data.quantity)*Number(posting.data.price):Number(posting.data.amount))} UZS</p><p>{t('Xarajat yoziladi va ushbu yozuv bloklanadi.','Расход будет записан, а запись заблокирована.','This records an expense and locks the source record.')}</p><button className="primary" disabled={busy} onClick={()=>void action(async()=>{await api('/projects/'+project.id+'/titan/post/'+posting.id,'POST');setPosting(null)})}>{t('Tasdiqlash','Подтвердить','Confirm')}</button></Dialog>}
  {document&&<Dialog title={String(document.data.name)} close={()=>setDocument(null)}><article className="titan-print"><h1>{document.data.name}</h1><p>{project.name} · {project.location}</p><dl>{spec.fields.filter(f=>f!=='name').map(f=><div key={f}><dt>{word(lang,labels[f])}</dt><dd>{status(String(document.data[f]??'—'))}</dd></div>)}</dl></article><button className="primary no-print" onClick={()=>window.print()}>{t('Chop etish / PDF','Печать / PDF','Print / PDF')}</button></Dialog>}
  {deleting&&<Dialog title={t('Yozuvni o‘chirish','Удалить запись','Delete entry')} close={()=>!busy&&setDeleting(null)}><p>{deleting.data.name}</p><button className="primary" disabled={busy} onClick={()=>void action(async()=>{await api(path+deleting.id,'DELETE');setDeleting(null)})}>{t('O‘chirish','Удалить','Delete')}</button></Dialog>}
  {importing&&<Dialog title="CSV / OCR" close={()=>!busy&&setImporting(false)}><form onSubmit={importRows}><p>{t('CSV sarlavhasi: name,contractor,quantity,unit,price','Заголовок CSV: name,contractor,quantity,unit,price','CSV header: name,contractor,quantity,unit,price')}</p><input type="file" accept=".csv,text/csv" aria-label="CSV" onChange={async e=>{const file=e.target.files?.[0];if(file){if(file.size>1000000)return notify('TOO_LARGE');setCsvText(await file.text())}}}/><textarea aria-label="CSV" value={csvText} onChange={e=>setCsvText(e.target.value)} rows={5}/>
   <label>OCR<input type="file" accept="image/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void scan(file)}}/></label>
   {busy&&<p role="status">{t('Ishlanmoqda…','Обработка…','Processing…')}</p>}
   {ocrText&&<textarea aria-label="OCR" value={ocrText} onChange={e=>setOcrText(e.target.value)} rows={4}/>}
   <p>{t('Tanilgan matnni va CSV qatorlarini importdan oldin tekshiring.','Проверьте распознанный текст и строки CSV перед импортом.','Review the detected text and CSV rows before importing.')}</p>
   <button className="primary" disabled={busy}>{t('Import qilish','Импортировать','Import')}</button></form></Dialog>}
 </>;
}
