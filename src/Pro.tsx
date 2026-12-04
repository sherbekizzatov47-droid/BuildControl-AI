import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,ArrowRight,Bell,CalendarDays,Check,Clock3,Layers3,Package,TrendingUp} from 'lucide-react';
import {api,fmt,metrics,modules,today,value,word,type Entry,type Lang,type Local,type Project} from './model';
import {calendarDays,calendarEvents,proViews,type Notice} from './proModel';
import Install from './Install';
import type {useProjectNotices} from './notices';

const translate=(lang:Lang)=>(...v:Local)=>word(lang,v);
const locale:Record<Lang,string>={uz:'uz-Latn-UZ',ru:'ru-RU',en:'en-GB'};
const dateLabel=(lang:Lang,day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(locale[lang],{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
type Base={lang:Lang;project:Project;entries:Entry[];go:(id:string)=>void};

export function Calendar({lang,project,entries,go}:Base){
 const t=translate(lang);
 const [day,setDay]=useState(today());
 const [month,setMonth]=useState(today().slice(0,7));
 const [filter,setFilter]=useState('all');
 const scheduled=useMemo(()=>calendarEvents(entries),[entries]);
 const events=filter==='all'?scheduled:scheduled.filter(e=>e.kind===filter);
 const buckets=new Map<string,Entry[]>();
 for(const e of events){const d=String(e.data.date);const previous=buckets.get(d);if(previous)previous.push(e);else buckets.set(d,[e])}
 const days=calendarDays(month);
 const weekdays=Array.from({length:7},(_,i)=>dateLabel(lang,'2024-01-0'+(i+1),{weekday:'short'}));
 function jump(n:number){
  const next=new Date(month+'-01T12:00:00Z');
  next.setUTCMonth(next.getUTCMonth()+n);
  const formatted=next.toISOString().slice(0,10);
  setMonth(formatted.slice(0,7));setDay(formatted);
 }
 function select(next:string){setDay(next);setMonth(next.slice(0,7))}
 return <div className="pro-calendar-layout">
 <section className="panel tool-panel">
  <div className="pro-calendar-head"><div className="toolbar">
   <button className="icon-button" aria-label={t('Oldingi oy','Предыдущий месяц','Previous month')} onClick={()=>jump(-1)}><ArrowLeft size={18}/></button>
   <h2>{dateLabel(lang,month+'-01',{month:'long',year:'numeric'})}</h2>
   <button className="icon-button" aria-label={t('Keyingi oy','Следующий месяц','Next month')} onClick={()=>jump(1)}><ArrowRight size={18}/></button>
  </div><div className="toolbar">
   <button className="secondary" onClick={()=>select(today())}>{t('Bugun','Сегодня','Today')}</button>
   <select aria-label={t('Tadbir turi','Тип события','Event type')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('Barchasi','Все','All events')}</option>{['task','inspection','milestone','quality','tender'].map(kind=><option key={kind} value={kind}>{word(lang,modules[kind].title)}</option>)}</select>
  </div></div>
  <div className="pro-calendar-weekdays" aria-hidden="true">{weekdays.map((name,i)=><span key={i}>{name}</span>)}</div>
  <div className="pro-calendar-grid">{days.map(date=>{
   const events=buckets.get(date)||[];
   return <button key={date} className={(date===day?'selected ':'')+(date.startsWith(month)?'':'outside')} aria-label={date+' · '+events.length} aria-pressed={date===day} aria-current={date===today()?'date':undefined} onClick={()=>select(date)}><strong>{Number(date.slice(8))}</strong>{events.length>0&&<span className="pro-day-count">{events.length}</span>}{events[0]&&<small>{events[0].data.name}</small>}</button>;
  })}</div>
 </section>
 <section className="panel tool-panel pro-agenda"><CalendarDays size={20}/><h2>{dateLabel(lang,day,{weekday:'long',day:'numeric',month:'long'})}</h2>
  {(buckets.get(day)||[]).map(e=><div className="pro-agenda-item" key={e.id}><small>{word(lang,modules[e.kind].title)}</small><strong>{e.data.name}</strong>{e.data.description&&<p>{e.data.description}</p>}<button className="text-button" onClick={()=>go(e.kind)}>{t('Yozuvlarni ochish','Открыть записи','Open records')}<ArrowRight size={16}/></button></div>)}
  {!buckets.get(day)?.length&&<p>{t('Bu kunga tadbir belgilanmagan.','На этот день событий нет.','No events scheduled for this day.')}</p>}
  <button className="secondary" onClick={()=>go(project.role==='viewer'?'task':'milestone')}>{project.role==='viewer'?word(lang,modules.task.title):t('Muhim sanalarni boshqarish','Управлять вехами','Manage milestones')}</button>
 </section>
 </div>;
}

export function Notifications({lang,project,go,notices,notify}:{lang:Lang;project:Project;go:(page:string)=>void;notices:ReturnType<typeof useProjectNotices>;notify:(code:string)=>void}){
 const t=translate(lang);
 const [filter,setFilter]=useState<'all'|'unread'>('all'),[busy,setBusy]=useState(false);
 const {items,loading,failed,mark,retry}=notices;
 const unread=items.filter(item=>!item.read);
 const list=filter==='all'?items:unread;
 const labels:Record<Notice['kind'],Local>={late:['Muddati o‘tgan','Просрочено','Overdue'],due:['Yaqin sana','Скоро','Upcoming'],stock:['Omborda qolmagan','Нет в наличии','Out of stock'],budget:['Byudjetdan oshgan','Превышение бюджета','Over budget']};
 async function acknowledge(keys:string[]){
  setBusy(true);try{await mark(keys)}catch(e){notify((e as Error).message)}finally{setBusy(false)}
 }
 if(!project.id)return <section className="panel tool-panel"><h2>{word(lang,proViews.notifications)}</h2><p>{t('Bildirishnomalar haqiqiy loyihalarda ko‘rsatiladi.','Уведомления доступны в реальных проектах.','Notifications are available for your own and shared projects.')}</p></section>;
 return <section className="panel tool-panel">
  <div className="toolbar"><select aria-label={t('Bildirishnoma filtri','Фильтр уведомлений','Notification filter')} value={filter} onChange={e=>setFilter(e.target.value as 'all'|'unread')}><option value="all">{t('Hammasi','Все','All')}</option><option value="unread">{t('O‘qilmagan','Непрочитанные','Unread')}</option></select><button className="secondary" disabled={busy||!unread.length} onClick={()=>void acknowledge(unread.map(item=>item.key))}><Check size={16}/>{t('Hammasini o‘qilgan deb belgilash','Отметить все прочитанными','Mark all as read')}</button></div>
  {loading?<p role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</p>:failed?<button className="secondary" onClick={retry}>{t('Qayta urinish','Повторить','Retry')}</button>:!list.length?<div className="empty"><Bell size={22}/><p>{t('Yangi bildirishnoma yo‘q.','Новых уведомлений нет.','No matching notifications.')}</p></div>:list.map(item=><article className={'pro-notice '+(item.read?'is-read':'')} key={item.key}><div><small>{word(lang,labels[item.kind])}{item.date?' · '+item.date:''}</small><strong>{item.name}</strong>{item.amount!=null&&<span>{fmt(item.amount)} UZS</span>}</div><div className="toolbar"><button className="secondary" onClick={()=>go(item.route)}>{t('Ochish','Открыть','Open')} <ArrowRight size={15}/></button>{!item.read&&<button className="icon-button" disabled={busy} aria-label={t('O‘qilgan deb belgilash','Отметить прочитанным','Mark as read')} onClick={()=>void acknowledge([item.key])}><Check size={17}/></button>}</div></article>)}
 </section>;
}

export function Walkthrough({lang,project,entries,go,investor=false}:Base&{investor?:boolean}){
 const t=translate(lang), m=metrics(project,entries);
 const key='bc-guide-'+(investor?'investor':'tour')+'-'+project.id;
 const [step,setStep]=useState(()=>Math.max(0,Math.min(3,Number(localStorage.getItem(key))||0)));
 const general=[
  {title:t('Loyiha ko‘rinishi','Обзор проекта','Project overview'),detail:t('Byudjet, harajatlar va qurilish jarayonini joriy loyiha bo‘yicha ko‘ring.','Смотрите бюджет, расходы и ход работ по текущему проекту.','Review budget, spending and progress for the selected project.'),route:'home',icon:Layers3},
  {title:t('Qurilish jadvali','График строительства','Construction schedule'),detail:t('Vazifalar, tekshiruvlar va muhim sanalarni kalendarda ko‘ring.','Откройте задачи, проверки и вехи в календаре.','See tasks, inspections and milestones together on the calendar.'),route:'calendar',icon:CalendarDays},
  {title:t('Material va yorliqlar','Материалы и этикетки','Materials and labels'),detail:t('Material yozuvini QR bilan belgilab, ombordagi qoldiqni tekshiring.','Маркируйте материалы QR и проверяйте остаток.','Label a material with QR and scan it to retrieve current stock.'),route:'qr-inventory',icon:Package},
  {title:t('Hisobotni baham ko‘rish','Поделиться отчётом','Review and export'),detail:t('Loyiha ma’lumotlarini hisobotda oching.','Откройте данные проекта в отчёте.','Open the project report for a printable copy or CSV export.'),route:'report',icon:Check},
 ];
 const funding=[
  {title:t('Byudjet va qoldiq','Бюджет и остаток','Budget and balance'),detail:t('Umumiy byudjet','Общий бюджет','Total budget')+' · '+fmt(project.budget)+' UZS',metric:fmt(m.remaining)+' UZS',route:'enterprise',icon:Layers3},
  {title:t('Bosqichlar va muddat','Этапы и сроки','Milestones and schedule'),detail:t('Vazifalar bo‘yicha o‘rtacha bajarilish','Средняя готовность задач','Average task completion'),metric:m.tasks.length?fmt(m.progress)+'%':'—',route:'calendar',icon:Clock3},
  {title:t('Prognoz va tavakkal','Прогноз и риски','Forecast and risk'),detail:t('Joriy xarajat va bajarilish asosida dastlabki prognoz','Предварительный прогноз по расходам и готовности','Preliminary forecast based on spending and progress'),metric:m.forecast==null?'—':fmt(m.forecast)+' UZS',route:'forecast',icon:TrendingUp},
  {title:t('Loyiha hisobotlari','Документы проекта','Project reports'),detail:t('Hisobot imkoniyatlari loyiha ruxsatlariga asoslanadi.','Отчёты доступны согласно правам проекта.','Reports follow the selected project’s access permissions.'),metric:project.name,route:'report',icon:Check},
 ];
 const selected=(investor?funding:general)[step];
 const Icon=selected.icon;
 function change(next:number){setStep(next);localStorage.setItem(key,String(next))}
 return <section className="panel pro-walkthrough">
  <div className="pro-steps">{general.map((_,i)=><button key={i} className={i===step?'current':''} aria-current={i===step?'step':undefined} aria-label={t('Qadam','Шаг','Step')+' '+(i+1)} onClick={()=>change(i)}>{String(i+1).padStart(2,'0')}</button>)}</div>
  <div className="pro-step-body" key={step}><Icon size={30}/><p className="pro-eyebrow">{investor?project.name:word(lang,proViews.tour)}{!project.id&&' · '+t('Namuna','Демо','Sample')}</p><h2>{selected.title}</h2><p>{selected.detail}</p>{'metric' in selected&&<strong className="pro-step-metric">{String(selected.metric)}</strong>}
   <button className="secondary" onClick={()=>go(selected.route)}>{t('Bo‘limni ochish','Открыть раздел','Open section')}<ArrowRight size={17}/></button></div>
  <div className="pro-step-controls"><button className="secondary" disabled={step===0} onClick={()=>change(step-1)}><ArrowLeft size={17}/>{t('Orqaga','Назад','Back')}</button><span>{step+1} / 4</span><button className="primary" onClick={()=>step===3?go('home'):change(step+1)}>{step===3?t('Yakunlash','Завершить','Finish'):t('Keyingi','Далее','Next')}<ArrowRight size={17}/></button></div>
 </section>;
}

type Pricing={teamMonthly:number|null;salesEmail:string|null};
export function Pricing({lang,start,sample,signedIn}:{lang:Lang;start:()=>void;sample:()=>void;signedIn:boolean}){
 const t=translate(lang);
 const [pricing,setPricing]=useState<Pricing|null>(null);
 useEffect(()=>{let mounted=true;api<Pricing>('/pro/pricing').then(data=>{if(mounted)setPricing(data)}).catch(()=>{});return()=>{mounted=false}},[]);
 const tiers=[
  {name:t('Mustaqil o‘rnatish','Самостоятельный хостинг','Self-hosted'),caption:t('O‘z serveringizda','На вашем сервере','Run on your infrastructure'),price:t('Hosting xarajatlari sizga bog‘liq','Вы оплачиваете свой хостинг','Infrastructure costs apply'),detail:t('Loyihalar, kalendar, ombor va hisobotlar.','Проекты, календарь, склад и отчёты.','Projects, calendar, inventory and reports.')},
  {name:t('Jamoa','Команда','Team'),caption:t('Umumiy ish maydoni','Общее рабочее пространство','Shared workspace'),price:pricing?.teamMonthly?fmt(pricing.teamMonthly)+' UZS / '+t('oy','мес.','month'):t('Narx e’lon qilinmagan','Цена не опубликована','Price not published'),detail:t('Rollar, loyiha ko‘rigi va xarid jarayonlari.','Роли, обзоры проекта и закупки.','Permissions, project walkthroughs and procurement.')}
 ];
 return <div className="pro-pricing"><section className="panel pro-pricing-intro"><p className="pro-eyebrow">BuildControl AI</p><h2>{t('Ish uslubingizga mos variant','Варианты для вашей команды','Choose how you run your projects')}</h2><p>{t('Takliflar hosting va ish maydonidan foydalanish usulini ko‘rsatadi. Ilovada tarif sotib olish mavjud emas.','Варианты описывают размещение и использование. Покупка тарифа в приложении недоступна.','These plans describe hosting and workspace options. In-app subscription checkout is unavailable.')}</p></section>
 <div className="insight-grid">{tiers.map((tier,i)=><section className="panel pro-plan" key={tier.name}><small>{tier.caption}</small><h3>{tier.name}</h3><strong>{tier.price}</strong><p>{tier.detail}</p>{i===0?<button className="secondary" onClick={sample}>{t('Ish maydonini ochish','Открыть пространство','Open workspace')}</button>:pricing?.salesEmail?<a className="primary" href={'mailto:'+pricing.salesEmail}>{t('Bog‘lanish','Связаться','Contact sales')}</a>:<button className="primary" onClick={start}>{signedIn?t('Loyihalarni ochish','Открыть проекты','Open projects'):t('Hisob yaratish','Создать аккаунт','Create account')}</button>}</section>)}</div><Install lang={lang}/></div>;
}
