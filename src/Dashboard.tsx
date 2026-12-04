import {ArrowRight,ArrowUpRight,CalendarDays,Calculator,ClipboardList,Coins,HardHat,Layers3,MapPin,Plus,ScanLine,TrendingUp,Wallet} from 'lucide-react';
import {lazy,Suspense,useState} from 'react';
import {fmt,metrics,word,value,type Entry,type Lang,type Project} from './model';

const BudgetChart=lazy(()=>import('./BudgetChart'));

export default function Dashboard({lang,project,entries,go,add,demo}:{lang:Lang;project:Project;entries:Entry[];go:(id:string)=>void;add:()=>void;demo:boolean}){
 const t=(...x:[string,string,string])=>word(lang,x);
 const m=metrics(project,entries);
 const [mode,setMode]=useState('expense');
 const [period,setPeriod]=useState('all');
 const [display,setDisplay]=useState('cumulative');
 const [stageFilter,setStageFilter]=useState('all');
 const monthsAvailable=[...new Set(m.ledger.map(e=>String(e.data.date).slice(0,7)).filter(d=>/^\d{4}-\d{2}$/.test(d)))].sort().reverse();
 const relevant=period==='all'?m.ledger:m.ledger.filter(e=>String(e.data.date).startsWith(period));
 const selected=relevant.filter(e=>e.data.type===mode).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date)));
 const amounts=new Map<string,number>();
 for(const entry of selected){const key=String(entry.data.date).slice(0,period==='all'?7:10)||'—';amounts.set(key,(amounts.get(key)||0)+value(entry.data,'amount'))}
 let cumulative=0;
 const timeline=Array.from(amounts,([date,amount])=>({date,amount:display==='cumulative'?(cumulative+=amount):amount}));
 const flow=(type:string)=>relevant.filter(e=>e.data.type===type).reduce((sum,e)=>sum+value(e.data,'amount'),0);
 const visibleTasks=m.tasks.filter(e=>stageFilter==='all'||(stageFilter==='open'?value(e.data,'progress')<100:value(e.data,'progress')>=100));
 const stats=[
 {icon:Wallet,title:t('Umumiy byudjet','Общий бюджет','Total budget'),value:fmt(project.budget),note:t('Tasdiqlangan loyiha byudjeti','Утверждённый бюджет','Approved project budget'),id:'expense'},
 {icon:Coins,title:t('Jami xarajat','Общие расходы','Total expenses'),value:fmt(m.spent),note:t('Ro‘yxatga olingan xarajatlar','Учтённые расходы','Recorded expenses'),id:'expense'},
 {icon:TrendingUp,title:t('Qolgan byudjet','Остаток бюджета','Budget remaining'),value:fmt(m.remaining),note:t('Byudjet + kirim − xarajat','Бюджет + доход − расходы','Budget + income − expenses'),id:'insights'},
 {icon:Layers3,title:t('Ishlar bajarilishi','Готовность работ','Work completed'),value:fmt(m.progress)+'%',note:t('Vazifalar bo‘yicha o‘rtacha','В среднем по задачам','Average across tasks'),id:'task'}
 ];
 return <>
  <section className="hero">
   <div className="hero-content">
    <div className="hero-eyebrow"><span/>{demo?t('NAMUNAVIY LOYIHA','ДЕМОПРОЕКТ','SAMPLE PROJECT'):t('LOYIHA ISH MAYDONI','ПРОСТРАНСТВО ПРОЕКТА','PROJECT WORKSPACE')}</div>
    <h1>{t('Qurilishni nazorat','Управляйте','Take control of')}<br/>{t('ostiga oling.','строительством.','your construction.')}</h1>
    <p>{t('Byudjet, smeta va qurilish jarayoni bir joyda.','Бюджет, сметы и ход строительства в одном месте.','Budget, estimates and construction progress in one place.')}</p>
    <button className="primary" onClick={add}><Plus size={17}/>{t('Yangi loyiha','Новый проект','New project')}</button>
   </div>
   <div className="hero-location"><MapPin size={15}/>{project.location||project.name}</div>
  </section>
  <div className="section-head"><div><h2>{t('Loyiha ko‘rsatkichlari','Показатели проекта','Project overview')}</h2><p>{project.name}</p></div><button className="secondary" onClick={()=>go('report')}><ArrowUpRight size={16}/>{t('Hisobot','Отчёт','Report')}</button></div>
  <div className="stats">{stats.map((s,i)=><button className="stat" key={s.title} onClick={()=>go(s.id)}><div className="stat-top"><span className={'stat-icon stat-'+i}><s.icon size={19}/></span><ArrowUpRight size={15}/></div><div className="stat-label">{s.title}</div><strong>{s.value}{i<3&&<small> UZS</small>}</strong><div className="stat-note">{s.note}</div></button>)}</div>
  <div className="dashboard-grid">
   <section className="panel chart-panel"><div className="panel-head"><div><h2>{t('Byudjet dinamikasi','Динамика бюджета','Budget activity')}</h2><p>{t('Saqlangan moliyaviy yozuvlar','Учтённые финансовые операции','Recorded financial activity')}</p></div></div>
    <div className="pro-chart-filters">
     <select aria-label={t('Davr','Период','Period')} value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">{t('Barcha davrlar','Весь период','All periods')}</option>{monthsAvailable.map(month=><option key={month}>{month}</option>)}</select>
     <select aria-label={t('Ko‘rsatkich','Показатель','Metric')} value={mode} onChange={e=>setMode(e.target.value)}><option value="expense">{t('Xarajatlar','Расходы','Expenses')}</option><option value="income">{t('Kirimlar','Доходы','Income')}</option></select>
     <select aria-label={t('Ko‘rinish','Вид','View')} value={display} onChange={e=>setDisplay(e.target.value)}><option value="cumulative">{t('Yig‘indi','Накопительно','Cumulative')}</option><option value="trend">{t('Davr kesimi','По периодам','By period')}</option></select>
    </div><div className="pro-period-totals"><span>{t('Kirim','Доход','Income')} <strong>{fmt(flow('income'))} UZS</strong></span><span>{t('Xarajat','Расход','Expenses')} <strong>{fmt(flow('expense'))} UZS</strong></span><span>{t('Sof oqim','Чистый поток','Net cash flow')} <strong>{fmt(flow('income')-flow('expense'))} UZS</strong></span></div>
    {timeline.length?<div className="chart"><Suspense fallback={null}><BudgetChart timeline={timeline}/></Suspense></div>:<div className="empty">{t('Bu ko‘rsatkich bo‘yicha yozuvlar yo‘q.','Записей по показателю пока нет.','No entries for this metric yet.')}</div>}
   </section>
   <section className="panel stages"><div className="panel-head"><div><h2>{t('Qurilish bosqichlari','Этапы строительства','Construction stages')}</h2><p>{t('Vazifalar bajarilishi','Ход выполнения задач','Task completion')}</p></div><HardHat size={19}/></div>
    <div className="pro-chart-filters"><select aria-label={t('Bosqich filtri','Фильтр этапов','Stage filter')} value={stageFilter} onChange={e=>setStageFilter(e.target.value)}><option value="all">{t('Barchasi','Все','All stages')}</option><option value="open">{t('Ochiq','Открытые','Open stages')}</option><option value="closed">{t('Tugallangan','Завершённые','Completed stages')}</option></select></div>
    {visibleTasks.length?<div className="stage-list">{visibleTasks.slice(0,4).map(e=><div key={e.id}><div className="stage-label"><span>{e.data.stage||e.data.name}</span><strong>{e.data.progress}%</strong></div><progress max={100} value={value(e.data,'progress')}/></div>)}</div>:<div className="empty">{t('Mos vazifalar yo‘q.','Подходящих задач нет.','No matching tasks.')}</div>}
    <button className="text-button" onClick={()=>go('task')}>{t('Ish rejasini ochish','Открыть план работ','Open work plan')}<ArrowRight size={16}/></button>
   </section>
  </div>
  <div className="quick">{[{id:'calendar',icon:CalendarDays,title:t('Kalendar','Календарь','Calendar')},{id:'qr-inventory',icon:ScanLine,title:t('QR ombor','QR-инвентарь','QR inventory')},{id:'calc',icon:Calculator,title:'SmartCalc'},{id:'estimate',icon:ClipboardList,title:'SmartSmeta'},{id:'insights',icon:TrendingUp,title:'RiskRadar'}].map(x=><button className="secondary" key={x.id} onClick={()=>go(x.id)}><x.icon size={17}/>{x.title}<ArrowUpRight size={14}/></button>)}</div>
 </>;
}
