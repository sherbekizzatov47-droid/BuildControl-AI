import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowRight,Box,ChartNoAxesCombined,Download,Mic,ScanLine} from 'lucide-react';
import {api,fmt,labels,metrics,modules,today,word,type Data,type Entry,type Lang,type Local,type Project} from './model';
import {ultimateRecords,ultimateViews,marketStates} from './ultimateModel';
import {HouseView} from './Titan';
import {titanViews} from "./titanModel";
import {downloadBlob,workbook} from './workbook';

type Base={lang:Lang;project:Project;entries:Entry[];notify:(code:string)=>void};
const text=(lang:Lang)=>(...labels:Local)=>word(lang,labels);
const number=(e:Entry,k:string)=>Number(e.data[k]||0);
type Result=[Local,number,string];
export function engineering(e:Entry):Result[]{
 const n=(key:string)=>number(e,key);
 if(e.kind==='finishPlan'){
  const walls=2*(n('length')+n('width'))*n('height')-n('openings');
  const flooring=n('length')*n('width')*(1+n('waste')/100);
  return [[['Devor yuzasi','Площадь стен','Net wall area'],walls,'m²'],[['Pol materiali','Материал пола','Flooring with waste'],flooring,'m²'],[['Pol qiymati','Стоимость пола','Flooring estimate'],flooring*n('price'),'UZS']];
 }
 if(e.kind==='electric')return [[['Bir fazali tok','Однофазный ток','Single-phase current'],n('load')*1000/(n('voltage')*n('factor')),'A']];
 if(e.kind==='water')return [[['Suv sarfi','Расход воды','Estimated water volume'],n('fixtures')*n('flow')*n('minutes'),'L']];
 if(e.kind==='energy'){
  const energy=n('load')*n('hours')*n('days');
  return [[['Energiya','Энергия','Energy'],energy,'kWh'],[['Xarajat','Расходы','Estimated cost'],energy*n('price'),'UZS']];
 }
 if(e.kind==='bim')return [[['Umumiy hajm','Общий объём','Total geometric volume'],n('length')*n('width')*n('height')*n('quantity'),'m³']];
 return [];
}

export function UltimateHub({lang,go}:{lang:Lang;go:(id:string)=>void}){
 const t=text(lang);
 const groups=[
  {title:t('Arxitektura va muhandislik','Архитектура и инженерия','Architecture & engineering'),icon:Box,ids:['design','studioAI','finishPlan','electric','water','energy','bim']},
  {title:t('Obyekt dalillari','Данные объекта','Site records'),icon:ScanLine,ids:['vision','voice','document','warranty']},
  {title:t('Biznes va xarid','Бизнес и закупки','Business & procurement'),icon:ChartNoAxesCombined,ids:['market','crm','optimizer','enterprise','backup']}
 ];
 return <div className="v3-stack"><section className="ultimate-banner panel"><div><span className="hero-eyebrow">BuildControl AI</span><h2>{t('Loyihalashdan xaridgacha','От проекта до закупок','From concept to procurement')}</h2><p>{t('Chizmalar, loyiha hisobi va yetkazib beruvchilar bir joyda.','Концепции, расчёты и поставщики в одном пространстве.','Work with project concepts, cost records and suppliers in one workspace.')}</p></div></section>{groups.map(({title,icon:Icon,ids})=><section className="panel tool-panel" key={title}><h2 className="v3-section-title"><Icon size={20}/>{title}</h2><div className="titan-module-grid">{ids.map(id=><button className="panel" key={id} onClick={()=>go(id)}><span>{word(lang,ultimateViews[id]||titanViews[id]||modules[id]?.title||[id,id,id])}</span><ArrowRight size={16}/></button>)}</div></section>)}</div>;
}

export function EngineeringSummary({lang,entries,kind,project}:Base&{kind:string}){
 const t=text(lang);
 const rows=entries.filter(e=>e.kind===kind);
 if(!rows.length)return null;
 if(kind==='warranty')return <section className="panel tool-panel"><h2>{t('Kafolat muddati','Срок гарантии','Warranty status')}</h2>{[...rows].sort((a,b)=>String(a.data.finish).localeCompare(String(b.data.finish))).map(e=>{
  const days=Math.round((Date.parse(String(e.data.finish))-Date.parse(today()))/86400000);
  return <div className="project-row" key={e.id}><span>{e.data.name} · {e.data.supplier}</span><strong>{e.data.finish} · {days<0?t('Muddati o‘tgan','Истекла','Expired'):today()<String(e.data.start)?t('Kutilmoqda','Ожидается','Upcoming'):days+' '+t('kun qoldi','дн. осталось','days left')}</strong></div>
 })}</section>;
 if(kind==='crm')return <div className="titan-kpis v3-metrics">{['lead','qualified','proposal','won','lost'].map(stage=><article key={stage}><p>{word(lang,labels[stage])}</p><strong>{rows.filter(e=>e.data.stage===stage).length}</strong></article>)}</div>;
 if(!['finishPlan','electric','water','energy','bim'].includes(kind))return null;
 const guidance:Record<string,Local>={
  finishPlan:['Devor va pol geometriyasidan dastlabki hisob. Narx pol materiali uchun.','Предварительная геометрия стен и пола. Цена относится к материалу пола.','Preliminary wall and floor geometry. Cost covers flooring material.'],
  electric:['Tok = kW × 1000 ÷ (V × quvvat koeffitsiyenti). Kabellar va himoyani mutaxassis tanlaydi.','Ток = кВт × 1000 ÷ (В × коэффициент мощности). Кабель и защиту выбирает специалист.','Current = kW × 1000 ÷ (V × power factor). A qualified electrician must size wiring and protection.'],
  water:['Jihozlar soni × suv sarfi × foydalanish vaqti. Quvur diametri hisoblanmaydi.','Число приборов × расход × время использования. Диаметр труб не рассчитывается.','Fixtures × flow × usage time. Pipe sizing requires a separate design.'],
  energy:['Quvvat × kunlik soat × kunlar. Tarifni loyiha egasi kiritadi.','Мощность × часы в день × дни. Тариф вводит владелец проекта.','Load × daily hours × days. The tariff is user-entered.'],
  bim:['O‘lcham va miqdor asosidagi model reyestri.','Реестр объектов по размерам и количеству.','Object register based on entered dimensions and counts.']
 };
 return <section className="panel tool-panel"><div className="toolbar"><h2>{word(lang,modules[kind].title)}</h2>{kind==='bim'&&<button className="secondary" onClick={()=>downloadBlob(new Blob([JSON.stringify({version:1,units:'m',project:project.name,objects:rows.map(e=>e.data)},null,2)],{type:'application/json'}),'buildcontrol-bim.json')}><Download size={15}/>JSON</button>}</div><p>{word(lang,guidance[kind])}</p>{rows.map(e=><div className="v3-order" key={e.id}><strong>{e.data.name}</strong><div className="v3-results">{engineering(e).map(([label,n,unit])=><span key={label[2]}>{word(lang,label)} <strong>{fmt(n)} {unit}</strong></span>)}</div></div>)}</section>;
}

export function Architecture({lang,entries}:Pick<Base,'lang'|'entries'>){
 const t=text(lang);
 const rows=entries.filter(e=>e.kind==='design');
 const [choice,setChoice]=useState(0);
 const [palette,setPalette]=useState('stone');
 const [view,setView]=useState('plan');
 const active=rows.find(row=>row.id===choice)||rows[0];
 if(!active)return <section className="panel tool-panel"><p>{t('Xonalar va o‘lchamlarni kiritib konsepsiya yarating.','Создайте концепцию с размерами и числом комнат.','Add a concept with dimensions and room count to open the workspace.')}</p></section>;
 const rooms=number(active,'rooms'), length=number(active,'length'),width=number(active,'width');
 return <section className="panel tool-panel"><div className="toolbar"><select aria-label={t('Konsepsiya','Концепция','Concept')} value={active.id} onChange={e=>setChoice(Number(e.target.value))}>{rows.map(row=><option key={row.id} value={row.id}>{row.data.name}</option>)}</select><button className={view==='plan'?'primary':'secondary'} onClick={()=>setView('plan')}>{t('Qavat rejasi','План этажа','Floor layout')}</button><button className={view==='3d'?'primary':'secondary'} onClick={()=>setView('3d')}>3D</button></div>
 {view==='plan'?<><label className="v3-palette">{t('Material palitrasi','Палитра материалов','Material palette')}<select value={palette} onChange={e=>setPalette(e.target.value)}><option value="stone">{t('Tosh','Камень','Stone')}</option><option value="clay">{t('Loy','Глина','Clay')}</option><option value="wood">{t('Yog‘och','Дерево','Timber')}</option></select></label><div className={'v3-floor '+palette} style={{gridTemplateColumns:'repeat('+Math.ceil(Math.sqrt(rooms))+',minmax(0,1fr))',aspectRatio:Math.max(0.8,Math.min(2.7,length/width))}}>{Array.from({length:rooms},(_,i)=><div key={i}>{t('Xona','Комната','Room')} {i+1}</div>)}</div></>:<HouseView key={active.id} lang={lang} entries={[{...active,kind:'house'}]}/>}
 <p>{fmt(length)} m × {fmt(width)} m · {fmt(length*width)} m² / {t('qavat','этаж','floor')}. {t('Bu konseptual zonalash. Qurilish chizmasi va muhandislik tekshiruvi alohida kerak.','Это концептуальное зонирование. Нужны рабочие чертежи и инженерная проверка.','Conceptual zoning. Construction drawings and engineering review are separate.')}</p></section>;
}

export function Vision({lang,entries,go}:Pick<Base,'lang'|'entries'>&{go:(id:string)=>void}){
 const t=text(lang);
 const images=entries.filter(e=>e.kind==='photo'&&e.data.url);
 const [left,setLeft]=useState(0),[right,setRight]=useState(0),[split,setSplit]=useState(50);
 if(images.length<2)return <section className="panel tool-panel"><p>{t('Taqqoslash uchun fotojurnalga ikkita foto qo‘shing.','Для сравнения добавьте в журнал два фото.','Add two project photos to compare them.')}</p><button className="secondary" onClick={()=>go('photo')}>{word(lang,modules.photo.title)} <ArrowRight size={16}/></button></section>;
 const before=images.find(e=>e.id===left)||images[images.length-1],after=images.find(e=>e.id===right)||images[0];
 return <section className="panel tool-panel"><div className="fields">{[[t('Oldin','До','Before'),before,setLeft],[t('Keyin','После','After'),after,setRight]].map(([label,row,set])=><label key={String(label)}>{String(label)}<select value={(row as Entry).id} onChange={e=>(set as (n:number)=>void)(Number(e.target.value))}>{images.map(image=><option key={image.id} value={image.id}>{image.data.name} · {image.data.date}</option>)}</select></label>)}</div><figure className="v3-compare"><img src={String(before.data.url)} alt={String(before.data.name)}/><img src={String(after.data.url)} alt={String(after.data.name)} style={{clipPath:'inset(0 0 0 '+split+'%)'}}/><span style={{left:split+'%'}}/></figure><label>{t('Foto taqqoslash chegarasi','Граница сравнения','Comparison divider')}<input type="range" value={split} onChange={e=>setSplit(Number(e.target.value))}/></label><p>{t('Foto juftligini bir xil rakursdan oling.','Для сравнения используйте одинаковый ракурс.','Use photos taken from the same viewpoint for a meaningful comparison.')}</p></section>;
}

type SpeechInstance={lang:string;processLocally:boolean;start:()=>void;abort:()=>void;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:(()=>void)|null;onend:(()=>void)|null};
type SpeechConstructor={new():SpeechInstance;available?:(d:{langs:string[];processLocally:boolean})=>Promise<string>};
export function Voice({lang,project,notify,refresh}:Base&{refresh:()=>Promise<void>}){
 const t=text(lang), Speech=(window as Window&{SpeechRecognition?:SpeechConstructor}).SpeechRecognition;
 const [draft,setDraft]=useState(''),[name,setName]=useState(''),[amount,setAmount]=useState(''),[busy,setBusy]=useState(false);
 const [reason,setReason]=useState(false);
 const microphone=useRef<SpeechInstance|null>(null);
 useEffect(()=>()=>{const instance=microphone.current;if(instance){instance.onend=null;instance.onresult=null;instance.onerror=null;instance.abort()}},[]);
 const canWrite=project.id>0&&project.role!=='viewer';
 const locale={uz:'uz-UZ',ru:'ru-RU',en:'en-US'}[lang];
 function parse(value:string){
  const matched=value.match(/(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(?:uzs|so.m|сум)?\s*$/iu);
  if(!matched)return false;
  const money=Number(matched[1].replace(/\s/g,'').replace(',','.'));
  if(!Number.isFinite(money)||money<=0)return false;
  setAmount(String(money));setName(value.slice(0,matched.index).trim().slice(0,200));return true;
 }
 async function listen(){
  if(!Speech?.available)return;
  setBusy(true);setReason(false);
  try{
   if(await Speech.available({langs:[locale],processLocally:true})!=='available'){setReason(true);setBusy(false);return}
   const speech=new Speech();microphone.current=speech;speech.lang=locale;speech.processLocally=true;
   speech.onresult=e=>{const next=e.results[0][0].transcript;setDraft(next);parse(next)};
   speech.onerror=()=>{setReason(true);setBusy(false)};speech.onend=()=>{microphone.current=null;setBusy(false)};
   speech.start();
  }catch{setReason(true);setBusy(false)}
 }
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);
  try{await api('/projects/'+project.id+'/entries/expense','POST',{name,amount:Number(amount),type:'expense',category:'SmartVoice',date:today()});await refresh();setDraft('');setName('');setAmount('');notify('SAVED')}
  catch(error){notify((error as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel tool-panel"><h2>SmartVoice</h2><p>{t('Ovoz qurilmada taniydi. Yozishdan oldin nom va narxni tekshiring.','Речь распознаётся на устройстве. Проверьте название и сумму перед записью.','Speech recognition runs on-device. Review the name and amount before posting.')}</p>
 {Speech?.available?<button className="secondary" disabled={busy||!canWrite} onClick={()=>void listen()}><Mic size={16}/>{t('Mikrofon','Микрофон','Use microphone')}</button>:<p>{t('Bu brauzerda mahalliy ovoz tanish mavjud emas.','Локальное распознавание в этом браузере недоступно.','On-device speech recognition is unavailable in this browser.')}</p>}
 {reason&&<p>{t('Til paketi yoki mikrofon mavjud emas. Matnni kiriting.','Языковой пакет или микрофон недоступны. Введите текст.','The language pack or microphone is unavailable. Enter text below.')}</p>}
 {canWrite&&<form className="v3-form" onSubmit={save}><label>{t('Matn','Текст','Transcript')}<textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={4000}/></label><button type="button" className="secondary" onClick={()=>{if(!parse(draft))notify('INVALID')}}>{t('Matndan qiymatlarni olish','Извлечь значения','Extract values')}</button><div className="fields"><label>{word(lang,labels.name)}<input value={name} required onChange={e=>setName(e.target.value)} maxLength={200}/></label><label>{word(lang,labels.amount)}<input type="number" min=".01" max="1000000000000" step="any" value={amount} required onChange={e=>setAmount(e.target.value)}/></label></div><button className="primary" disabled={busy}>{t('Xarajatni yozish','Записать расход','Record expense')}</button></form>}</section>;
}

export function StudioAI({lang,notify,go,authenticated}:Pick<Base,'lang'|'notify'>&{go:(id:string)=>void;authenticated:boolean}){
 const t=text(lang);
 const [configured,setConfigured]=useState(false),[mode,setMode]=useState('architect'),[prompt,setPrompt]=useState(''),[result,setResult]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(!authenticated)return;let live=true;api<{configured:boolean}>('/ultimate/ai').then(r=>{if(live)setConfigured(r.configured)}).catch(()=>{});return()=>{live=false}},[authenticated]);
 async function answer(e:FormEvent){
  e.preventDefault();setBusy(true);setResult('');
  try{setResult((await api<{text:string}>('/ultimate/ai','POST',{mode,prompt,language:lang})).text)}
  catch(error){notify((error as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel tool-panel"><h2>{word(lang,ultimateViews.studioAI)}</h2><p>{configured?t('Faqat kiritgan matningiz OpenAI xizmatiga yuboriladi. Natijalar konseptual.','В OpenAI отправляется только введённый текст. Результаты концептуальные.','Only the text you enter is sent to OpenAI. Results are conceptual.'):t('OpenAI xizmati sozlanmagan. Konsepsiyani qo‘lda yarating.','OpenAI не настроен. Создайте концепцию вручную.','OpenAI integration is unavailable. Use the manual concept workspace.')}</p><button className="secondary" onClick={()=>go('design')}>{word(lang,modules.design.title)} <ArrowRight size={16}/></button>
 {configured&&<form className="v3-form" onSubmit={answer}><label>{t('Yo‘nalish','Режим','Mode')}<select value={mode} onChange={e=>setMode(e.target.value)}><option value="architect">AI Architect</option><option value="interior">AI Interior Designer</option></select></label><label>{t('Konsepsiya topshirig‘i','Задание','Concept brief')}<textarea value={prompt} onChange={e=>setPrompt(e.target.value)} minLength={5} maxLength={1600} required/></label><button className="primary" disabled={busy}>{t('Konsepsiya so‘rash','Запросить концепцию','Request concept')}</button>{busy&&<p role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</p>}</form>}{result&&<p className="v3-long">{result}</p>}</section>;
}

export function Optimizer({lang,project,entries}:Base){
 const t=text(lang);
 const [contractor,setContractor]=useState('');
 const bids=entries.filter(e=>e.kind==='estimate');
 const suppliers=entries.filter(e=>e.kind==='price');
 const bidders=[...new Set(bids.map(b=>String(b.data.contractor)))];
 const chosen=bidders.includes(contractor)?contractor:bidders[0];
 const normalize=(s:unknown)=>String(s??'').trim().normalize('NFKC').toLowerCase();
 const priced=bids.filter(b=>b.data.contractor===chosen).map(b=>{
  const matching=suppliers.filter(p=>normalize(p.data.name)===normalize(b.data.name)&&normalize(p.data.unit)===normalize(b.data.unit)&&number(p,'price')>0);
  const quote=matching.reduce<Entry|undefined>((best,p)=>!best||number(p,'price')<number(best,'price')?p:best,undefined);
  const base=number(b,'quantity')*number(b,'price');
  const alternative=quote?Math.min(number(quote,'price')*number(b,'quantity'),base):base;
  return {b,quote,base,alternative};
 });
 const initial=priced.reduce((sum,x)=>sum+x.base,0), revised=priced.reduce((sum,x)=>sum+x.alternative,0);
 return <section className="panel tool-panel"><h2>SmartOptimizer</h2><p>{t('Smeta va shu loyiha narxlari taqqoslanadi. Yetkazish, soliqlar va taklifning amal qilish muddatini tekshiring.','Сравниваются смета и цены проекта. Проверьте доставку, налоги и срок действия предложения.','Compares an estimate with saved project prices. Check delivery, taxes and quote validity.')}</p>{bidders.length?<><label>{word(lang,labels.contractor)}<select value={chosen} onChange={e=>setContractor(e.target.value)}>{bidders.map(b=><option key={b} value={b}>{b||'—'}</option>)}</select></label><div className="titan-kpis">{[[t('Smeta','Смета','Estimate'),initial],[t('Muqobil','Альтернатива','Alternative'),revised],[t('Taxminiy farq','Оценка разницы','Potential savings'),initial-revised],[t('Byudjet','Бюджет','Budget'),project.budget]].map(([name,n])=><article key={String(name)}><p>{name}</p><strong>{fmt(Number(n))} UZS</strong></article>)}</div>{priced.filter(x=>x.alternative<x.base).map(({b,quote,base,alternative})=><div className="project-row" key={b.id}><span>{b.data.name} · {quote?.data.supplier} · {quote?.data.date||'—'}</span><strong>{fmt(base-alternative)} UZS</strong></div>)}</>:<p>{t('Hisob uchun loyiha smetasi kerak.','Добавьте смету проекта.','Add an estimate to compare prices.')}</p>}</section>;
}

type Activity={id:number;action:string;subject:string;record_id:number|null;created:string;actor:string|null};
type Procurement={id:number;title:string;amount:number;status:string;supplier:string;created:string;settled_at:string|null;expense_id:number|null};
const activityLabels:Record<string,Local>={
 'entry.create':['Yozuv yaratildi','Запись создана','Record created'],'entry.edit':['Yozuv tahrirlandi','Запись изменена','Record edited'],'entry.delete':['Yozuv o‘chirildi','Запись удалена','Record deleted'],'entry.post':['Yozuv o‘tkazildi','Запись проведена','Record posted'],
 'project.create':['Loyiha yaratildi','Проект создан','Project created'],'project.edit':['Loyiha tahrirlandi','Проект изменён','Project edited'],'project.restore':['Loyiha tiklandi','Проект восстановлен','Project restored'],
 'member.set':['A’zo ruxsati yangilandi','Доступ обновлён','Member access updated'],'member.remove':['A’zo olib tashlandi','Доступ отозван','Member removed'],
 'market.request':['Buyurtma so‘rovi','Запрос заказа','Order requested'],'market.settled':['Tashqi to‘lov qayd etildi','Записан внешний платёж','External settlement recorded'],'market.ledger':['Xarid xarajatga yozildi','Закупка проведена в расходы','Purchase posted to ledger']
};
export function Enterprise({lang,project,entries,notify,go}:Base&{go:(id:string)=>void}){
 const t=text(lang);
 const [activity,setActivity]=useState<Activity[]>([]),[orders,setOrders]=useState<Procurement[]>([]);
 const [cycle,setCycle]=useState('');
 const [state,setState]=useState<'loading'|'loaded'|'error'>('loading');
 const [reload,setReload]=useState(0);
 const m=metrics(project,entries);
 const months=[...new Set(m.ledger.map(e=>String(e.data.date).slice(0,7)).filter(Boolean))].sort().reverse();
 const visible=cycle?m.ledger.filter(e=>String(e.data.date).startsWith(cycle)):m.ledger;
 const income=visible.filter(e=>e.data.type==='income').reduce((sum,e)=>sum+number(e,'amount'),0);
 const out=visible.filter(e=>e.data.type==='expense').reduce((sum,e)=>sum+number(e,'amount'),0);
 const unposted=orders.filter(o=>['accepted','completed'].includes(o.status)&&!o.expense_id).reduce((sum,o)=>sum+o.amount,0);
 useEffect(()=>{
  if(!project.id){setState('loaded');return}
  let live=true;setState('loading');
  const base='/projects/'+project.id+'/ultimate/';
  Promise.all([api<Activity[]>(base+'activity'),api<Procurement[]>(base+'procurement')]).then(([a,p])=>{if(live){setActivity(a);setOrders(p);setState('loaded')}}).catch(error=>{if(live){setState('error');notify(error.message)}});
  return()=>{live=false};
 },[project.id,entries,reload,notify]);
 const shortlist=[[t('Kirim','Доход','Income'),income],[t('Chiqim','Расход','Expenses'),out],[t('Sof pul oqimi','Чистый поток','Net cash flow'),income-out],[t('Hisobga yozilmagan xaridlar','Непроведённые закупки','Unposted procurement'),unposted]] as const;
 function excel(){
  const invoiceState=(s:string)=>marketStates[s]?word(lang,marketStates[s]):s;
  downloadBlob(workbook([
   {name:'Summary',rows:[[project.name,'UZS'],...shortlist.map(([label,value])=>[label,value])]},
   {name:'Ledger',rows:[[word(lang,labels.date),word(lang,labels.name),word(lang,labels.type),word(lang,labels.amount)],...visible.map(e=>[String(e.data.date),String(e.data.name),String(e.data.type),number(e,'amount')])]},
   {name:'Procurement',rows:[['ID',word(lang,labels.name),word(lang,labels.supplier),word(lang,labels.status),word(lang,labels.amount)],...orders.map(o=>[o.id,o.title,o.supplier,invoiceState(o.status),o.amount])]}
  ]), 'buildcontrol-finance.xlsx');
 }
 return <div className="v3-stack"><section className="panel tool-panel"><div className="toolbar no-print"><label>{t('Hisobot oyi','Месяц отчёта','Reporting month')}<select value={cycle} onChange={e=>setCycle(e.target.value)}><option value="">{t('Barcha davrlar','Весь период','All periods')}</option>{months.map(month=><option key={month}>{month}</option>)}</select></label><button className="secondary" onClick={excel}><Download size={16}/>Excel</button><button className="secondary" onClick={()=>window.print()}>{t('Chop etish / PDF','Печать / PDF','Print / PDF')}</button></div><h2>{project.name} · {t('Pul oqimi','Денежный поток','Cash flow')}</h2><div className="titan-kpis v3-metrics">{shortlist.map(([label,value])=><article key={label}><p>{label}</p><strong>{fmt(value)} UZS</strong></article>)}</div>
 <div className="v3-cash-bars" aria-label={t('Pul oqimi','Денежный поток','Cash flow')}>{[[word(lang,labels.income),income],[word(lang,labels.expense),out]].map(([label,value],i)=><div key={String(label)}><span>{label}</span><div><i style={{width:100*Number(value)/Math.max(income,out,1)+'%',background:i?'var(--accent)':'#4a8b78'}}/></div></div>)}</div></section>
 <section className="panel tool-panel"><div className="toolbar"><h2>{t('Xaridlar','Закупки','Procurement')}</h2><button className="secondary no-print" onClick={()=>go('purchase')}>SmartPurchase</button><button className="secondary no-print" onClick={()=>go('supplier')}>{word(lang,modules.supplier.title)}</button></div>{orders.map(o=><div className="project-row" key={o.id}><span>{o.title} · {o.supplier} · {word(lang,marketStates[o.status])}</span><strong>{fmt(o.amount)} UZS</strong></div>)}{state==='loaded'&&!orders.length&&<p>{t('Loyihaga bog‘langan buyurtmalar yo‘q.','Нет заказов, привязанных к проекту.','No marketplace orders linked to this project.')}</p>}</section>
 <section className="panel tool-panel"><div className="toolbar"><h2>{t('Faoliyat jurnali','Журнал действий','Activity log')}</h2>{state==='error'&&<button className="secondary" onClick={()=>setReload(n=>n+1)}>{t('Qayta urinish','Повторить','Retry')}</button>}</div>{state==='loading'&&<p role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</p>}{activity.map(row=><div className="project-row" key={row.id}><span>{activityLabels[row.action]?word(lang,activityLabels[row.action]):row.action.startsWith('market.')?word(lang,marketStates[row.action.slice(7)]||['Bozor','Рынок','Marketplace']):row.action} · {modules[row.subject]?word(lang,modules[row.subject].title):row.subject} {row.record_id?'#'+row.record_id:''}</span><small>{row.actor||'—'} · {row.created}</small></div>)}{state==='loaded'&&!activity.length&&<p>{t('Faoliyat hali qayd etilmagan.','Действий пока нет.','No logged activity yet.')}</p>}</section></div>;
}

export function RestoreProject({lang,notify,onRestore}:{lang:Lang;notify:(code:string)=>void;onRestore:(id:number)=>Promise<void>}){
 const t=text(lang);
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false);
 async function restore(e:FormEvent){
  e.preventDefault();if(!file)return;
  if(file.size>16*1024*1024)return notify('TOO_LARGE');
  setBusy(true);
  try{
   let parsed:unknown;
   try{parsed=JSON.parse(await file.text())}catch{throw new Error('INVALID')}
   const result=await api<{id:number}>('/ultimate/restore','POST',parsed);
   await onRestore(result.id);notify('SAVED');
  }catch(error){notify((error as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel tool-panel"><h2>{t('Loyihani tiklash','Восстановить проект','Restore project')}</h2><p>{t('JSON nusxasi yangi loyiha yaratadi. A’zolar va bozor buyurtmalari ko‘chirilmaydi.','JSON создаёт новый проект. Участники и заказы рынка не переносятся.','A project JSON creates a new project. Members and marketplace orders stay with the original project.')}</p>
 <form className="v3-form" onSubmit={restore}><label>JSON<input type="file" accept=".json,application/json" required onChange={e=>setFile(e.target.files?.[0]||null)}/></label><button className="primary" disabled={busy||!file}>{t('Yangi loyiha sifatida tiklash','Восстановить как новый проект','Restore as a new project')}</button></form></section>;
}
