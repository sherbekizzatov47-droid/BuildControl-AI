import Install from './Install';
import {useEffect,useState} from 'react';
import {Activity,ArrowDownToLine,ArrowRight,Building2,Check,Compass,Layers3,Search,ShieldCheck} from 'lucide-react';
import {api,fmt,metrics,today,total,value,word,type Entry,type Lang,type Local,type Project} from './model';
import {titanRecords,titanViews} from './titanModel';
import {Dialog} from './Records';

type Translation=(...v:Local)=>string;
const translate=(lang:Lang):Translation=>(...v)=>word(lang,v);
type Base={lang:Lang;entries:Entry[];project:Project;notify:(status:string)=>void};

export function Landing({lang,enter,register,login,language,tour,pricing}:{lang:Lang;enter:()=>void;register:()=>void;login:()=>void;language:(lang:Lang)=>void;tour:()=>void;pricing:()=>void}){
 const t=translate(lang);
 return <div className="titan-landing"><header><button className="brand" onClick={enter}><span className="brand-mark"><Building2 size={22}/></span><span><strong>BuildControl <span className="brand-ai">AI</span></strong><small>{t('Qurilish boshqaruvi','Управление строительством','Construction management')}</small></span></button><div className="toolbar"><select aria-label={t('Til','Язык','Language')} value={lang} onChange={e=>language(e.target.value as Lang)}><option value="uz">UZ</option><option value="ru">RU</option><option value="en">EN</option></select><button className="secondary" onClick={login}>{t('Kirish','Войти','Sign in')}</button></div></header>
 <main><section className="titan-hero"><div><p className="hero-eyebrow">{t('QURILISH BOSHQARUVI','УПРАВЛЕНИЕ СТРОИТЕЛЬСТВОМ','CONSTRUCTION MANAGEMENT')}</p><h1>{t('Har bir qurilish qarori uchun aniq ma’lumot.','Данные для каждого решения на стройке.','Know where your project stands.')}</h1><p>{t('Byudjet, xaridlar va obyekt nazorati bitta loyihada.','Бюджет, закупки и контроль объекта в одном проекте.','Manage budget, purchasing and site oversight in one project workspace.')}</p><div className="toolbar"><button className="primary" onClick={register}>{t('Loyihani boshlash','Начать проект','Start a project')}<ArrowRight size={18}/></button><button className="secondary" onClick={enter}>{t('Namuna ish maydoni','Демо-пространство','Explore sample workspace')}</button><button className="secondary pro-hero-tour" onClick={tour}>SmartTour <ArrowRight size={16}/></button></div></div></section>
 <section className="titan-pillars">{[{icon:Layers3,title:t('Xarid va ombor','Закупки и склад','Purchasing and inventory'),copy:t('Xaridni bir marta o‘tkazing. Ombor va xarajat avtomatik yangilanadi.','Проведите закупку один раз. Склад и расходы обновятся автоматически.','Post a purchase once to update stock and project expenses.')},{icon:ShieldCheck,title:t('Obyekt nazorati','Контроль объекта','Site oversight'),copy:t('Tekshiruvlarni mas’ullarga biriktiring va sifat natijalarini kuzating.','Назначайте ответственных и отслеживайте результаты контроля качества.','Assign inspections and track quality outcomes.')},{icon:Activity,title:t('Moliyaviy prognoz','Финансовый прогноз','Financial forecasting'),copy:t('Amaldagi xarajatlar, majburiyatlar va ssenariylarni ko‘ring.','Смотрите фактические расходы, обязательства и сценарии.','Review actual spending, commitments and cost scenarios.')}].map(({icon:Icon,title,copy})=><article key={title}><Icon size={23}/><h2>{title}</h2><p>{copy}</p></article>)}</section><footer className="pro-landing-footer"><strong>BuildControl AI</strong><div className="toolbar"><Install lang={lang}/><button className="secondary" onClick={pricing}>{t('Tariflar','Тарифы','Pricing')}</button></div></footer></main></div>;
}

export function CommandMenu({lang,items,close,go}:{lang:Lang;items:{id:string;name:string;detail?:string}[];close:()=>void;go:(id:string)=>void}){
 const t=translate(lang);
 const [query,setQuery]=useState('');
 const [index,setIndex]=useState(0);
 const results=items.filter(i=>(i.name+' '+(i.detail||'')).toLowerCase().includes(query.toLowerCase())).slice(0,12);
 function choose(id:string){go(id);close()}
 return <Dialog title={t('Tez qidiruv','Быстрый поиск','Quick search')} close={close}><div className="command-search"><Search size={18}/><input autoFocus value={query} aria-label={t('Qidiruv','Поиск','Search')} placeholder={t('Modul yoki loyiha','Модуль или проект','Module or project')} onChange={e=>{setQuery(e.target.value);setIndex(0)}} onKeyDown={e=>{
  if(e.key==='ArrowDown'){e.preventDefault();setIndex(Math.min(index+1,Math.max(0,results.length-1)))}
  if(e.key==='ArrowUp'){e.preventDefault();setIndex(Math.max(index-1,0))}
  if(e.key==='Enter'&&results[index])choose(results[index].id)
 }}/></div><ul className="command-results">{results.map((i,j)=><li key={i.id}><button className={j===index?'current':''} onClick={()=>choose(i.id)}>{i.name}{i.detail&&<small>{i.detail}</small>}<ArrowRight size={14}/></button></li>)}</ul>{!results.length&&<p>{t('Natija yo‘q.','Нет результатов.','No matches.')}</p>}</Dialog>;
}

export function TitanHub({lang,go}:{lang:Lang;go:(id:string)=>void}){
 const t=translate(lang);
 return <div className="titan-hub"><section className="panel titan-banner"><div><span className="hero-eyebrow">BuildControl AI</span><h2>{t('Qurilish operatsiyalari','Строительные операции','Construction operations')}</h2><p>{t('Loyiha ma’lumotlari bilan ishlaydigan modullar.','Модули работают с данными выбранного проекта.','Tools use data from the selected project.')}</p></div><Compass size={52}/></section>
 <div className="titan-module-grid">{Object.entries({...Object.fromEntries(Object.entries(titanRecords).map(([id,s])=>[id,s.title])),...titanViews}).filter(([id])=>id!=='titan').map(([id,title])=><button className="panel" key={id} onClick={()=>go(id)}><span>{word(lang,title)}</span><ArrowRight size={17}/></button>)}</div></div>;
}

export function Onboard({lang,project,entries,go}:{lang:Lang;project:Project;entries:Entry[];go:(id:string)=>void}){
 const t=translate(lang);
 const key='bc-titan-onboard-'+project.id;
 const [dismissed,setDismissed]=useState(()=>localStorage.getItem(key)==='done');
 const steps=[
  {key:'material',title:t('Omborga material qo‘shing','Добавьте материал на склад','Add an inventory material')},
  {key:'task',title:t('Ish bosqichini rejalashtiring','Запланируйте этап работ','Schedule a work stage')},
  {key:'expense',title:t('Xarajatni kiriting','Зафиксируйте расход','Record an expense')}
 ];
 if(dismissed||project.role==='viewer'||steps.every(step=>entries.some(e=>e.kind===step.key)))return null;
 return <section className="panel tool-panel onboard"><div><h2>{t('Ishni boshlash','Начало работы','Get started')}</h2><button className="text-button" onClick={()=>{localStorage.setItem(key,'done');setDismissed(true)}}>{t('Yopish','Скрыть','Dismiss')}</button></div><ol>{steps.map(step=><li key={step.key}><button className="secondary" onClick={()=>go(step.key)}>{entries.some(e=>e.kind===step.key)?<Check size={15}/>:<ArrowRight size={15}/>} {step.title}</button></li>)}</ol></section>;
}

export function Investor({lang,entries,project}:Base){
 const t=translate(lang);
 const [contingency,setContingency]=useState(10);
 const [scope,setScope]=useState<'all'|'open'>('all');
 const m=metrics(project,entries);
 const outstandingContracts=entries.filter(e=>e.kind==='contract'&&e.data.status==='active');
 const pendingPurchases=entries.filter(e=>e.kind==='purchase'&&!e.posted);
 const contractValue=outstandingContracts.reduce((sum,e)=>sum+value(e.data,'amount'),0);
 const openPurchaseValue=pendingPurchases.reduce((sum,e)=>sum+value(e.data,'quantity')*value(e.data,'price'),0);
 const committed=Math.max(contractValue,openPurchaseValue);
 const baseline=Math.max(m.forecast??m.spent,m.spent+committed);
 const projected=m.spent+(baseline-m.spent)*(1+contingency/100);
 const funds=project.budget+m.income;
 const rows=m.tasks.filter(e=>scope==='all'||value(e.data,'progress')<100).sort((a,b)=>String(a.data.date||'').localeCompare(String(b.data.date||'')));
 const financials=[
  [t('Haqiqiy xarajat','Фактические расходы','Actual spending'),m.spent],
  [t('Faol shartnomalar qiymati','Стоимость активных договоров','Active contract value'),contractValue],
  [t('O‘tkazilmagan xaridlar','Непроведённые закупки','Unposted purchase value'),openPurchaseValue],
  [t('Ssenariy qiymati','Стоимость сценария','Scenario cost'),projected],
  [t('Ssenariy qoldig‘i','Остаток по сценарию','Scenario balance'),funds-projected]
 ] as const;
 return <><section className="panel tool-panel"><div className="panel-head"><div><h2>Investor Mode</h2><p>{t('Joriy loyiha ma’lumotlari asosidagi taxmin','Оценка на основе данных проекта','Estimate based on current project records')}</p></div><Activity size={22}/></div><div className="titan-kpis">{financials.map(([label,n])=><article key={label}><p>{label}</p><strong>{fmt(n)} UZS</strong></article>)}</div><label>{t('Qolgan ishlarga zaxira','Резерв на оставшиеся работы','Contingency on remaining cost')} · {contingency}%<input type="range" min="0" max="50" value={contingency} onChange={e=>setContingency(Number(e.target.value))}/></label>
 <p>{t('Hisob: xarajat va bajarilish prognozi yoki xarajatga xarid va shartnoma qiymatlaridan kattasini qo‘shish. Katta qiymat olinadi. Faol shartnoma summalari to‘lovlar bilan solishtirilmagan.','Берётся максимум из прогноза по выполнению и суммы расходов с большей из величин закупок и договоров. Платежи по договорам не сверены.','Uses the higher of the completion-based forecast and actual spending plus the larger of active contract value or unposted purchases. Contract values are not reconciled to payments.')}</p></section>
 <section className="panel tool-panel"><div className="toolbar"><h2>{t('Ish bosqichlari','Этапы работ','Work milestones')}</h2><select aria-label={t('Bosqich filtri','Фильтр этапов','Milestone filter')} value={scope} onChange={e=>setScope(e.target.value as 'all'|'open')}><option value="all">{t('Hammasi','Все','All')}</option><option value="open">{t('Ochiq','Открытые','Open')}</option></select></div>{rows.length?rows.map(e=><div className="investor-row" key={e.id}><span>{e.data.name}<small>{e.data.date||'—'}</small></span><progress aria-label={String(e.data.name)} max={100} value={Number(e.data.progress)}/><strong>{e.data.progress}%</strong></div>):<p>{t('Bosqichlar topilmadi.','Этапов нет.','No matching milestones.')}</p>}</section></>;
}

export function Fraud({lang,entries,project,go}:{lang:Lang;entries:Entry[];project:Project;go:(id:string)=>void}){
 const t=translate(lang);
 const [filter,setFilter]=useState('all');
 const m=metrics(project,entries);
 const findings:{id:string;type:string;text:string;route:string}[]=[];
 const seen=new Map<string,Entry>();
 for(const e of m.ledger.filter(e=>e.data.type==='expense')){
  const key=[String(e.data.name).trim().toLowerCase(),e.data.date,e.data.amount].join('|');
  const d=seen.get(key);
  if(d)findings.push({id:'dup-'+e.id,type:'finance',text:t('Bir xil xarajatlarni tekshiring','Проверьте совпадающие расходы','Review matching expenses')+' · '+e.data.name+' · #'+d.id+' / #'+e.id,route:'expense'});
  seen.set(key,e);
 }
 for(const e of entries.filter(e=>e.kind==='purchase')){
  const material=entries.find(x=>x.id===e.data.materialId&&x.kind==='material');
  if(!material)continue;
  const normalize=(v:unknown)=>String(v).trim().toLowerCase();
  const supplierRates=entries.filter(x=>x.kind==='price'&&normalize(x.data.name)===normalize(material.data.name)&&normalize(x.data.unit)===normalize(material.data.unit)&&value(x.data,'price')>0).sort((a,b)=>value(a.data,'price')-value(b.data,'price'));
  const quote=supplierRates[0];
  if(quote&&value(e.data,'price')>value(quote.data,'price')*1.2)findings.push({id:'rate-'+e.id,type:'finance',text:t('Xarid narxi ma’lum taklifdan 20% dan yuqori','Цена закупки более чем на 20% выше сохранённого предложения','Purchase unit price exceeds a saved quote by over 20%')+' · '+e.data.name+' / '+quote.data.supplier,route:'purchase'});
 }
 if(m.remaining<0)findings.push({id:'budget',type:'finance',text:t('Byudjetdan oshish','Превышение бюджета','Budget overrun')+' · '+fmt(-m.remaining)+' UZS',route:'expense'});
 for(const e of entries.filter(x=>x.kind==='quality'&&x.data.status==='fail'||x.kind==='inspection'&&x.data.status==='open'&&String(x.data.date)<today())){
  findings.push({id:'site-'+e.id,type:'site',text:t('Obyekt nazoratini ko‘rib chiqing','Требуется проверка на объекте','Site follow-up required')+' · '+e.data.name,route:e.kind});
 }
 const filtered=findings.filter(f=>filter==='all'||f.type===filter);
 return <section className="panel tool-panel"><div className="toolbar"><h2>SmartFraud</h2><select aria-label={t('Xatar turi','Тип риска','Finding type')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('Hammasi','Все','All')}</option><option value="finance">{t('Moliya','Финансы','Financial')}</option><option value="site">{t('Obyekt','Объект','Site')}</option></select></div><p>{t('Qoidalarga asoslangan belgilar. Har bir holatni tekshiring.','Сигналы по правилам. Проверьте каждое совпадение.','Rule-based review flags. Verify each finding before acting.')}</p>{filtered.length?filtered.map(f=><div className="project-row" key={f.id}><span>{f.text}</span><button className="secondary" onClick={()=>go(f.route)}>{t('Ko‘rib chiqish','Проверить','Review')}<ArrowRight size={15}/></button></div>):<p>{t('Mos belgilar topilmadi.','Подходящих сигналов нет.','No matching findings.')}</p>}</section>;
}

type Weather={time:string[];temperature_2m_max:(number|null)[];precipitation_sum:(number|null)[];wind_speed_10m_max:(number|null)[]};
export function Integrations({lang,entries,project,notify,go}:Base&{go:(id:string)=>void}){
 const t=translate(lang);
 const [config,setConfig]=useState<{weather:boolean;telegram:boolean}|null>(null);
 const [weather,setWeather]=useState<Weather|null>(null);
 const [site,setSite]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 const [confirm,setConfirm]=useState(false);
 const sites=entries.filter(e=>e.kind==='site');
 const path='/projects/'+project.id+'/titan/';
 useEffect(()=>{if(!project.id)return;let current=true;api<typeof config>(path+'integrations').then(value=>{if(current)setConfig(value)}).catch(()=>{if(current)setError(true)});return()=>{current=false}},[path,project.id]);
 async function act(fn:()=>Promise<void>){setBusy(true);try{await fn()}catch(e){notify((e as Error).message)}finally{setBusy(false)}}
 return <div className="insight-grid">
 <section className="panel tool-panel"><h2>SmartWeather</h2><p>Open-Meteo</p>{!project.id||config?.weather===false?<p>{t('Ob-havo xizmati sozlanmagan.','Сервис погоды не настроен.','Weather integration is disabled.')}</p>:config?.weather?<>{sites.length?<div className="toolbar"><select aria-label={t('Obyekt','Объект','Site')} value={site||sites[0].id} onChange={e=>{setSite(e.target.value);setWeather(null)}}>{sites.map(x=><option key={x.id} value={x.id}>{x.data.name}</option>)}</select><button className="primary" disabled={busy} onClick={()=>void act(async()=>setWeather(await api<Weather>(path+'weather?site='+encodeURIComponent(site||sites[0].id))))}>{t('Prognozni olish','Получить прогноз','Get forecast')}</button></div>:<button className="secondary" onClick={()=>go('site')}>SmartMap <ArrowRight size={16}/></button>}
 {weather&&weather.time.map((day,i)=><div className="project-row" key={day}><strong>{day}</strong><span>{weather.temperature_2m_max[i]??'—'} °C · {weather.precipitation_sum[i]??'—'} mm · {weather.wind_speed_10m_max[i]??'—'} km/h</span></div>)}</>:<p>{error?t('Sozlamalar olinmadi.','Настройки недоступны.','Could not load integration settings.'):t('Yuklanmoqda…','Загрузка…','Loading…')}</p>}</section>
 <section className="panel tool-panel"><h2>SmartTelegram</h2>{config?.telegram?<><p>{t('Loyiha nomi va byudjeti sozlangan Telegram chatiga yuboriladi.','Название и бюджет проекта отправляются в настроенный чат Telegram.','Send the project name and budget to the configured Telegram chat.')}</p>{project.role==='owner'&&<button className="primary" disabled={busy} onClick={()=>setConfirm(true)}>{t('Xabarni ko‘rish','Проверить сообщение','Review message')}</button>}</>:<p>{t('Telegram bot sozlanmagan.','Бот Telegram не настроен.','Telegram bot is not configured.')}</p>}</section>
 {confirm&&<Dialog title="SmartTelegram" close={()=>!busy&&setConfirm(false)}><p>{project.name} · {fmt(project.budget)} UZS</p><button className="primary" disabled={busy} onClick={()=>void act(async()=>{await api(path+'telegram','POST');setConfirm(false);notify('SENT')})}>{t('Telegram chatiga yuborish','Отправить в чат Telegram','Send to configured Telegram chat')}</button></Dialog>}</div>;
}

export function BackupView({lang,project}:Base){
 const t=translate(lang);
 return <section className="panel tool-panel"><h2>SmartBackup</h2>{project.role==='owner'?<><p>{t('Loyiha yozuvlari va moliyaviy bog‘lanishlarni JSON fayliga yuklang.','Скачайте записи проекта и связи финансовых операций в JSON.','Download project records and posting links as JSON.')}</p><a className="primary" href={'/api/projects/'+project.id+'/titan/backup'} download><ArrowDownToLine size={17}/>{t('Zaxira nusxasini yuklash','Скачать резервную копию','Download project backup')}</a></>:<p>{t('Zaxira nusxasi loyiha egasiga mavjud.','Резервную копию может загрузить владелец проекта.','Project backups are available to the project owner.')}</p>}</section>;
}

export function HouseView({lang,entries}:Pick<Base,'lang'|'entries'>){
 const t=translate(lang);
 const models=entries.filter(e=>e.kind==='house');
 const [selected,setSelected]=useState(0);
 const [rotation,setRotation]=useState(-30);
 const [pitch,setPitch]=useState(-22);
 const [zoom,setZoom]=useState(95);
 const model=models.find(e=>e.id===selected)??models[0];
 if(!model)return <section className="panel tool-panel"><p>{t('3D ko‘rinishni yaratish uchun model qo‘shing.','Добавьте модель для 3D-просмотра.','Add a model to start the 3D view.')}</p></section>;
 const {length,width,height,floors}=model.data;
 const scale=165/Math.max(Number(length),Number(width),Number(height)*Number(floors));
 const w=Number(length)*scale,d=Number(width)*scale,h=Number(height)*Number(floors)*scale;
 const block={'--house-w':w+'px','--house-d':d+'px','--house-h':h+'px','--house-floor':h/Number(floors)+'px','--house-angle':rotation+'deg','--house-pitch':pitch+'deg','--house-scale':zoom/100} as React.CSSProperties;
 return <section className="panel tool-panel"><div className="toolbar"><h2>SmartHouse 3D</h2><select aria-label={t('Model','Модель','Model')} value={model.id} onChange={e=>setSelected(Number(e.target.value))}>{models.map(row=><option key={row.id} value={row.id}>{row.data.name}</option>)}</select></div>
 <div className="house-stage" style={block}><div className="house-model"><i/><i/><i/><i/><i/></div></div>
 <div className="house-controls">{[[t('Aylantirish','Поворот','Rotate'),rotation,setRotation,-180,180],[t('Qiyalik','Наклон','Tilt'),pitch,setPitch,-75,5],[t('Masshtab','Масштаб','Zoom'),zoom,setZoom,50,145]].map(([label,n,set,min,max])=><label key={String(label)}>{String(label)}<input type="range" value={Number(n)} min={Number(min)} max={Number(max)} onChange={e=>(set as (n:number)=>void)(Number(e.target.value))}/></label>)}</div>
 <p>{t('Konseptual model. Muhandislik hisobi emas.','Концептуальная модель для предварительного планирования.','Conceptual model for preliminary planning only.')} · {fmt(Number(length)*Number(width))} m² · {floors}</p></section>;
}

export function RecordSummary({lang,kind,entries}:Pick<Base,'lang'|'entries'>&{kind:string}){
 const t=translate(lang);
 const rows=entries.filter(e=>e.kind===kind);
 if(kind==='blueprint'&&rows.length)return <section className="panel tool-panel"><h2>{t('Ko‘rib chiqilgan maydonlar','Проверенные площади','Reviewed footprints')}</h2>{rows.map(e=><div className="project-row" key={e.id}><span>{e.data.name}</span><strong>{fmt(value(e.data,'length')*value(e.data,'width'))} m²</strong></div>)}</section>;
 if(kind==='tender'&&rows.length)return <section className="panel tool-panel"><h2>{t('Takliflar narx bo‘yicha','Предложения по цене','Bids by amount')}</h2><p>{t('Taqqoslashdan oldin ish hajmini tekshiring.','Сравнивайте предложения с одинаковым объёмом работ.','Check bid scope before comparing amounts.')}</p>{[...rows].filter(e=>e.data.status!=='rejected').sort((a,b)=>value(a.data,'amount')-value(b.data,'amount')).map(e=><div className="project-row" key={e.id}><span>{e.data.contractor} · {e.data.reference}</span><strong>{fmt(value(e.data,'amount'))} UZS</strong></div>)}</section>;
 if(kind==='payroll')return <section className="panel tool-panel"><h2>{t('To‘lanadigan ish haqi','Задолженность по зарплате','Outstanding salaries')}</h2>{entries.filter(e=>e.kind==='worker').map(e=><div className="project-row" key={e.id}><span>{e.data.name}</span><strong>{fmt(total(e))} UZS</strong></div>)}</section>;
 return null;
}
