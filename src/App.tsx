import {lazy,Suspense,useCallback,useEffect,useState,type FormEvent} from 'react';
import {Activity,ArrowDownUp,Bell,Boxes,Building2,Calculator,CalendarDays,Camera,ChevronDown,ChevronRight,ClipboardList,Cuboid,FileBarChart,FolderKanban,HardHat,LayoutDashboard,LogIn,LogOut,Menu,Moon,PanelTop,Plus,Ruler,Search,Settings,Shield,Store,Sun,Truck,TrendingUp,Users,Wallet,X,Zap} from 'lucide-react';
import Dashboard from './Dashboard';
import {Dialog,Fields,Records} from './Records';
import {CalculatorView,Compare,Insights,Preview,Report} from './Tools';
import {api,demo,demoEntries,fmt,modules,today,word,type Data,type Lang,type Local,type Project,type User} from './model';

import {titanRecords,titanViews} from './titanModel';
const Landing=lazy(()=>import('./Titan').then(m=>({default:m.Landing})));
const CommandMenu=lazy(()=>import('./Titan').then(m=>({default:m.CommandMenu})));
const TitanHub=lazy(()=>import('./Titan').then(m=>({default:m.TitanHub})));
const Onboard=lazy(()=>import('./Titan').then(m=>({default:m.Onboard})));
const Investor=lazy(()=>import('./Titan').then(m=>({default:m.Investor})));
const Fraud=lazy(()=>import('./Titan').then(m=>({default:m.Fraud})));
const Integrations=lazy(()=>import('./Titan').then(m=>({default:m.Integrations})));
const BackupView=lazy(()=>import('./Titan').then(m=>({default:m.BackupView})));
const HouseView=lazy(()=>import('./Titan').then(m=>({default:m.HouseView})));
const RecordSummary=lazy(()=>import('./Titan').then(m=>({default:m.RecordSummary})));
import {ultimateRecords,ultimateViews} from './ultimateModel';
const Market=lazy(()=>import('./Market'));
const UltimateHub=lazy(()=>import('./Ultimate').then(m=>({default:m.UltimateHub})));
const EngineeringSummary=lazy(()=>import('./Ultimate').then(m=>({default:m.EngineeringSummary})));
const Architecture=lazy(()=>import('./Ultimate').then(m=>({default:m.Architecture})));
const Vision=lazy(()=>import('./Ultimate').then(m=>({default:m.Vision})));
const Voice=lazy(()=>import('./Ultimate').then(m=>({default:m.Voice})));
const StudioAI=lazy(()=>import('./Ultimate').then(m=>({default:m.StudioAI})));
const Optimizer=lazy(()=>import('./Ultimate').then(m=>({default:m.Optimizer})));
const Enterprise=lazy(()=>import('./Ultimate').then(m=>({default:m.Enterprise})));
const RestoreProject=lazy(()=>import('./Ultimate').then(m=>({default:m.RestoreProject})));
import {proViews} from './proModel';
import {useProjectNotices} from './notices';
const Calendar=lazy(()=>import('./Pro').then(m=>({default:m.Calendar})));
const Notifications=lazy(()=>import('./Pro').then(m=>({default:m.Notifications})));
const Walkthrough=lazy(()=>import('./Pro').then(m=>({default:m.Walkthrough})));
const Pricing=lazy(()=>import('./Pro').then(m=>({default:m.Pricing})));
const InventoryQR=lazy(()=>import('./InventoryQR'));
const navigation=[
 {title:['ISH MAYDONI','РАБОЧАЯ ОБЛАСТЬ','WORKSPACE'] as Local,items:[
  {id:'home',label:['Boshqaruv paneli','Панель управления','Dashboard'] as Local,icon:LayoutDashboard},
  {id:'projects',label:['Loyihalar','Проекты','Projects'] as Local,icon:FolderKanban},
  {id:'calendar',label:proViews.calendar,icon:CalendarDays},{id:'notifications',label:proViews.notifications,icon:Bell},{id:'tour',label:proViews.tour,icon:ClipboardList},
  {id:'estimate',icon:ClipboardList},{id:'expense',icon:Wallet},{id:'task',icon:CalendarDays},{id:'material',icon:Boxes}]},
 {title:['OBYEKT VA OMBOR','ОБЪЕКТ И СКЛАД','SITE AND INVENTORY'] as Local,items:[
  {id:'titan',label:titanViews.titan,icon:Building2},{id:'qr-inventory',label:proViews['qr-inventory'],icon:Camera},{id:'milestone',icon:CalendarDays},{id:'photo',icon:Camera},{id:'delivery',icon:Truck}]},
 {title:['QURILISH VOSITALARI','ИНСТРУМЕНТЫ','CONSTRUCTION TOOLS'] as Local,items:[
  {id:'ultimate',label:ultimateViews.ultimate,icon:Building2},
  {id:'calc',label:['Kalkulyator','Калькулятор','Calculator'] as Local,icon:Calculator},
  {id:'measure',label:['O‘lchovlar','Измерения','Measurements'] as Local,icon:Ruler},
  {id:'calculation',icon:ClipboardList},
  {id:'compare',label:['Smetalarni solishtirish','Сравнение смет','Compare estimates'] as Local,icon:ArrowDownUp},
  {id:'price',icon:Store},{id:'worker',icon:HardHat},{id:'debt',icon:Wallet},{id:'supplier',icon:Store}]},
 {title:['TAHLIL VA HISOBOT','АНАЛИЗ И ОТЧЁТЫ','ANALYSIS & REPORTING'] as Local,items:[
  {id:'forecast',label:titanViews.forecast,icon:Activity},{id:'investor-tour',label:proViews['investor-tour'],icon:TrendingUp},
  {id:'insights',label:['Xatarlar va tejash','Риски и экономия','Risks and savings'] as Local,icon:Activity},
  {id:'ai',label:['Build AI','Build AI','Build AI'] as Local,icon:Zap},
  {id:'preview',label:['3D ko‘rinish','3D-просмотр','3D preview'] as Local,icon:Cuboid},
  {id:'report',label:['Hisobotlar','Отчёты','Reports'] as Local,icon:FileBarChart},
  {id:'family',label:['Loyihani ulashish','Доступ к проекту','Share project'] as Local,icon:Users}]},
 {title:['BIZNES','БИЗНЕС','BUSINESS'] as Local,items:[{id:'market',label:ultimateViews.market,icon:Store},{id:'enterprise',label:ultimateViews.enterprise,icon:Activity},{id:'pricing',label:proViews.pricing,icon:Wallet}]}
];
const navItems=navigation.flatMap(g=>g.items);
const errors:Record<string,Local>={
 MARKET_CONFLICT:['Amal buyurtma yoki e’lon holatiga mos kelmaydi.','Действие недоступно для текущего состояния.','Action unavailable in the current listing or order state.'],
 RENTAL_CONFLICT:['Ijara sanasi band yoki o‘tgan.','Даты аренды заняты или прошли.','Rental dates are already booked or have passed.'],
 SENT:['Yuborildi','Отправлено','Sent'],POSTED_LOCK:['O‘tkazilgan yozuv bloklangan.','Проведённая запись заблокирована.','Posted records are locked.'],
 DUPLICATE_REFERENCE:['Hujjat raqami band.','Номер документа уже использован.','This document reference has already been posted.'],
 INVALID_LINK:['Bog‘langan yozuv mavjud emas.','Связанная запись отсутствует.','The linked record is unavailable.'],
 OVERPAYMENT:['Summa ish haqi qoldig‘idan katta.','Сумма превышает остаток зарплаты.','Amount exceeds outstanding wages.'],
 INVALID_IMAGE:['PNG, JPEG yoki WebP rasmini tanlang.','Выберите PNG, JPEG или WebP.','Choose a PNG, JPEG or WebP image.'],
 INTEGRATION_DISABLED:['Xizmat sozlanmagan.','Интеграция не настроена.','Integration is not configured.'],
 INTEGRATION_FAILED:['Tashqi xizmat javob bermadi.','Ошибка внешнего сервиса.','External service request failed.'],
 SAVED:['Saqlandi','Сохранено','Saved'],INVALID:['Kiritilgan ma’lumotlarni tekshiring.','Проверьте введённые данные.','Check the entered values.'],
 LOGIN_FAILED:['Email yoki parol noto‘g‘ri.','Неверный email или пароль.','Incorrect email or password.'],EMAIL_EXISTS:['Bu email ro‘yxatdan o‘tgan.','Этот email уже зарегистрирован.','This email is already registered.'],
 NOT_FOUND:['Yozuv yoki foydalanuvchi topilmadi.','Запись или пользователь не найдены.','Record or user not found.'],FORBIDDEN:['Ruxsat yo‘q.','Доступ запрещён.','Permission denied.'],
 RATE_LIMIT:['Keyinroq qayta urinib ko‘ring.','Повторите попытку позже.','Try again later.'],TOO_LARGE:['Fayl juda katta.','Файл слишком большой.','File is too large.'],
 PHOTO_SIZE:['JPG, PNG yoki WebP, 1.49 MB gacha.','JPG, PNG или WebP до 1,49 МБ.','Choose JPG, PNG or WebP up to 1.49 MB.'],
 OCR:['Rasmni o‘qib bo‘lmadi. CSV orqali import qiling.','Не удалось распознать изображение. Используйте CSV.','Image recognition failed. Use CSV import.'],
 OCR_EMPTY:['Rasmda matn topilmadi.','На изображении не найден текст.','No text was found in the image.'],
 SERVER_ERROR:['Amal bajarilmadi. Qayta urinib ko‘ring.','Действие не выполнено. Повторите попытку.','The action failed. Try again.']
};
const fromHash=()=>location.hash.slice(1)||(location.pathname==='/pricing'?'pricing':'');
const blankProject:Data={name:'',location:'',budget:0,start:today(),finish:''};

export default function App(){
 const [lang,setLang]=useState<Lang>(()=>{const v=localStorage.getItem('bc-lang');return v==='en'||v==='ru'?v:'uz'});
 const [dark,setDark]=useState(()=>localStorage.getItem('bc-theme')==='dark');
 const [page,setPage]=useState(fromHash()||'landing');
 const [command,setCommand]=useState(false);
 const [collapsed,setCollapsed]=useState<Record<string,boolean>>(()=>{try{return JSON.parse(localStorage.getItem('bc-nav-collapsed')||'{}')||{}}catch{return {}}});
 const [sidebar,setSidebar]=useState(false);
 const [user,setUser]=useState<User|null>(null);
 const [projects,setProjects]=useState<Project[]>([]);
 const [project,setProject]=useState<Project|null>(null);
 const [projectId,setProjectId]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [toast,setToast]=useState('');
 const [auth,setAuth]=useState<'login'|'register'|null>(null);
 const [projectDraft,setProjectDraft]=useState<Data|null>(null);
 const [deleting,setDeleting]=useState(false);
 const [busy,setBusy]=useState(false);
 const [projectMenu,setProjectMenu]=useState(false);
 const t=(...v:Local)=>word(lang,v);
 const label=(id:string)=>word(lang,navItems.find(x=>x.id===id)?.label||modules[id]?.title||titanViews[id]||ultimateViews[id]||proViews[id]||(id==='admin'?['Administrator','Администратор','Admin']:['Boshqaruv paneli','Панель управления','Dashboard']));
 const notify=useCallback((key:string)=>setToast(key),[]);
 const go=(id:string)=>{if(id==='pricing')history.pushState(null,'','/pricing');else if(location.pathname==='/pricing')history.pushState(null,'','/#'+id);else location.hash=id;setPage(id);setSidebar(false);setProjectMenu(false);window.scrollTo(0,0)};
 useEffect(()=>{const onHash=()=>setPage(fromHash()||'landing');window.addEventListener('hashchange',onHash);window.addEventListener('popstate',onHash);return()=>{window.removeEventListener('hashchange',onHash);window.removeEventListener('popstate',onHash)}},[]);
 useEffect(()=>{const shortcut=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setCommand(open=>!open)}};window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut)},[]);
 useEffect(()=>{document.documentElement.lang=lang;localStorage.setItem('bc-lang',lang)},[lang]);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('bc-theme',dark?'dark':'light')},[dark]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),4500);return()=>clearTimeout(timer)},[toast]);

 const loadProjects=useCallback(async(preferred?:number)=>{
  const list=await api<Project[]>('/projects');
  setProjects(list);
  const selected=preferred??Number(localStorage.getItem('bc-project'));
  const next=list.find(p=>p.id===selected)?.id||list[0]?.id||0;
  setProjectId(next);
  return next;
 },[]);
 const selectProject=(id:number)=>{setProjectId(id);setProjectMenu(false);localStorage.setItem('bc-project',String(id));go('home')};
 const refresh=async()=>{if(projectId)setProject(await api<Project>('/projects/'+projectId))};
 const initialize=useCallback(async()=>{
  setLoading(true);setError('');
  try{const account=await api<User|null>('/me');if(account)await loadProjects();setUser(account)}
  catch(e){setError((e as Error).message)}finally{setLoading(false)}
 },[loadProjects]);
 useEffect(()=>{void initialize()},[initialize]);
 useEffect(()=>{
  if(!projectId){setProject(null);return}
  let current=true;setProject(null);
  api<Project>('/projects/'+projectId).then(p=>{if(current)setProject(p)}).catch(e=>{if(current){setProject(projects.find(p=>p.id===projectId)||null);notify(e.message)}});
  return()=>{current=false};
 },[projectId,projects,notify]);

 const run=async(fn:()=>Promise<void>)=>{
  setBusy(true);try{await fn()}catch(e){notify((e as Error).message)}finally{setBusy(false)}
 };
 const showNew=()=>user?setProjectDraft({...blankProject,start:today()}):setAuth('register');
 const saveProject=(e:FormEvent)=>{
  e.preventDefault();if(!projectDraft)return;
  void run(async()=>{
   const editing=Number(projectDraft.id||0);
   const result=await api<{id:number}>('/projects'+(editing?'/'+editing:''),editing?'PATCH':'POST',projectDraft);
   const id=editing||result.id;
   localStorage.setItem('bc-project',String(id));
   await loadProjects(id);setProjectDraft(null);go('home');notify('SAVED');
  });
 };
 const guest=!user;
 const active=guest?demo:project?.id===projectId?project:null;
 const entries=guest?demoEntries:active?.entries||[];
 const safePage=navItems.some(x=>x.id===page)||Object.hasOwn(modules,page)||Object.hasOwn(titanViews,page)||Object.hasOwn(ultimateViews,page)||Object.hasOwn(proViews,page)||(page==='admin'&&user?.admin)||(page==='landing'&&guest)?page:'home';
 const landing=safePage==='landing'&&!loading&&!error;
 const searchItems=[...new Set([...navItems.map(x=>x.id),...Object.keys(titanViews),...Object.keys(titanRecords),...Object.keys(ultimateRecords),...Object.keys(ultimateViews),...Object.keys(proViews)])].map(id=>({id,name:label(id)})).concat(projects.map(p=>({id:'project:'+p.id,name:p.name})));
 const notices=useProjectNotices(active?.id||0,user?.id||0,active?.entries);
 const unread=notices.items.filter(item=>!item.read).length;
 useEffect(()=>{const group=navigation.find(g=>g.items.some(item=>item.id===safePage));if(group)setCollapsed(prev=>prev[group.title[2]]?{...prev,[group.title[2]]:false}:prev)},[safePage]);
 useEffect(()=>{localStorage.setItem('bc-nav-collapsed',JSON.stringify(collapsed))},[collapsed]);
 const headerTitle=safePage==='home'?t('Bosh sahifa','Главная','Home'):label(safePage);
 function content(){
  if(loading)return <div className="panel empty" role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</div>;
  if(error)return <div className="panel empty"><p>{word(lang,errors[error]||errors.SERVER_ERROR)}</p><button className="secondary" onClick={initialize}>{t('Qayta urinish','Повторить','Retry')}</button></div>;
  const restore=async(id:number)=>{await loadProjects(id);selectProject(id)};
  if(safePage==='pricing')return <Pricing lang={lang} start={()=>user?go('projects'):setAuth('register')} sample={()=>go('home')} signedIn={Boolean(user)}/>;
  if(safePage==='ultimate')return <UltimateHub lang={lang} go={go}/>;
  if(safePage==='market')return <Market key={user?.id||0} lang={lang} user={user} projects={projects} projectId={projectId} notify={notify} refreshProject={refresh} login={()=>setAuth('login')}/>;
  if(safePage==='studioAI')return <StudioAI key={user?.id||0} authenticated={Boolean(user)} lang={lang} notify={notify} go={go}/>;
  if(safePage==='backup'&&!active&&user)return <RestoreProject lang={lang} notify={notify} onRestore={restore}/>;
  if(safePage==='titan')return <TitanHub lang={lang} go={go}/>;
  if(safePage==='projects')return <section className="panel tool-panel"><div className="toolbar"><button className="primary" onClick={showNew}><Plus size={17}/>{t('Yangi loyiha','Новый проект','New project')}</button></div>
   {(guest?[demo]:projects).map(p=><div className="project-row" key={p.id}><button className="text-button" onClick={()=>p.id?selectProject(p.id):go('home')}><Building2 size={18}/><span>{p.name}<small>{p.location}</small></span><ChevronRight size={16}/></button>{p.role==='owner'&&<button className="icon-button" aria-label={t('Sozlamalar','Настройки','Settings')} onClick={()=>setProjectDraft({id:p.id,name:p.name,location:p.location,budget:p.budget,start:p.start,finish:p.finish})}><Settings size={18}/></button>}</div>)}
   {projects.length===0&&!guest&&<p>{t('Hali loyiha yo‘q.','Проектов пока нет.','No projects yet.')}</p>}</section>;
  if(safePage==='admin'&&user?.admin)return <Admin lang={lang} notify={notify}/>;
  if(safePage==='calc'||safePage==='measure')return <CalculatorView key={safePage} lang={lang} measure={safePage==='measure'} project={active} onSaved={()=>{void refresh().then(()=>go('calculation')).catch(e=>notify(e.message))}} notify={notify}/>;
  if(safePage==='preview')return <Preview lang={lang}/>;
  if(!active)return <div className="panel empty">{projectId?<p>{t('Loyiha yuklanmoqda…','Загрузка проекта…','Loading project…')}</p>:<><h2>{t('Birinchi loyihangizni yarating','Создайте первый проект','Create your first project')}</h2><button className="primary" onClick={showNew}><Plus size={17}/>{t('Yangi loyiha','Новый проект','New project')}</button></>}</div>;
  const titanProps={lang,entries,project:active,notify};
  if(safePage==='calendar')return <Calendar key={active.id} {...titanProps} go={go}/>;
  if(safePage==='notifications')return <Notifications key={active.id} lang={lang} project={active} go={go} notices={notices} notify={notify}/>;
  if(safePage==='qr-inventory')return <InventoryQR key={active.id} {...titanProps} go={go}/>;
  if(safePage==='tour'||safePage==='investor-tour')return <Walkthrough key={active.id+':'+safePage} {...titanProps} go={go} investor={safePage==='investor-tour'}/>;
  if(safePage==='forecast')return <Investor key={active.id} {...titanProps}/>;
  if(safePage==='fraud')return <Fraud {...titanProps} go={go}/>;
  if(safePage==='integrations')return <Integrations key={active.id} {...titanProps} go={go}/>;
  if(safePage==='backup')return <div className="v3-stack"><BackupView {...titanProps}/>{user&&<RestoreProject lang={lang} notify={notify} onRestore={restore}/>}</div>;
  if(safePage==='vision')return <Vision key={active.id} lang={lang} entries={entries} go={go}/>;
  if(safePage==='voice')return <Voice key={active.id} {...titanProps} refresh={refresh}/>;
  if(safePage==='optimizer')return <Optimizer key={active.id} {...titanProps}/>;
  if(safePage==='enterprise')return <Enterprise key={active.id} {...titanProps} go={go}/>;
  if(safePage==='home')return <>{!!active.id&&<Onboard key={active.id} lang={lang} project={active} entries={entries} go={go}/>}<Dashboard key={active.id} lang={lang} project={active} entries={entries} go={go} add={showNew} demo={guest}/></>;
  if(modules[safePage])return <div className="titan-record-stack">{safePage==='material'&&<div className="toolbar"><button className="secondary" onClick={()=>go('qr-inventory')}><Camera size={16}/>{word(lang,proViews['qr-inventory'])}</button></div>}{safePage==='house'&&<HouseView key={active.id} lang={lang} entries={entries}/>}
   {['blueprint','tender','payroll'].includes(safePage)&&<RecordSummary lang={lang} kind={safePage} entries={entries}/>}
   {safePage==='design'&&<Architecture key={active.id} lang={lang} entries={entries}/>}
   {Object.hasOwn(ultimateRecords,safePage)&&safePage!=='design'&&<EngineeringSummary {...titanProps} kind={safePage}/>}
   <Records key={active.id+'-'+safePage} lang={lang} kind={safePage} project={active} entries={entries} refresh={refresh} notify={notify} requireAccount={()=>setAuth('register')}/></div>;
  if(safePage==='insights'||safePage==='ai')return <Insights lang={lang} project={active} entries={entries} assistant={safePage==='ai'}/>;
  if(safePage==='compare')return <Compare lang={lang} entries={entries}/>;
  if(safePage==='report')return <Report lang={lang} project={active} entries={entries}/>;
  if(safePage==='family')return <Family key={active.id} lang={lang} project={active} notify={notify}/>;
 }
 return <div className={landing?"app landing-app":"app"}><Suspense fallback={null}>{landing&&<Landing lang={lang} register={()=>setAuth('register')} login={()=>setAuth('login')} enter={()=>go('home')} language={setLang} tour={()=>go('tour')} pricing={()=>go('pricing')}/>}</Suspense>
  {sidebar&&<button className="mobile-overlay" onClick={()=>setSidebar(false)} aria-label="Close menu"/>}
  <aside className={'sidebar '+(sidebar?'sidebar-open':'')}>
   <button className="brand" onClick={()=>go('home')}><span className="brand-mark"><Building2 size={23} strokeWidth={2.2}/></span><span><strong>BuildControl<span className="brand-ai"> AI</span></strong><small>{t('QURILISH BOSHQARUVI','УПРАВЛЕНИЕ СТРОЙКОЙ','CONSTRUCTION MANAGEMENT')}</small></span></button>
   <div className="project-switch"><button className="project-picker" type="button" aria-expanded={projectMenu} onClick={()=>setProjectMenu(!projectMenu)}><span className="project-icon"><PanelTop size={17}/></span><span><small>{t('JORIY LOYIHA','ТЕКУЩИЙ ПРОЕКТ','CURRENT PROJECT')}</small><strong>{active?.name||projects.find(p=>p.id===projectId)?.name||t('Loyiha tanlash','Выбрать проект','Select a project')}</strong></span><ChevronDown size={15}/></button>
    {projectMenu&&<div className="project-options">{(guest?[demo]:projects).map(p=><button key={p.id} onClick={()=>selectProject(p.id)}>{p.name}</button>)}<button onClick={()=>{setProjectMenu(false);showNew()}}><Plus size={15}/>{t('Yangi loyiha','Новый проект','New project')}</button></div>}
   </div>
   <nav className="nav">{navigation.map(group=><div className="nav-group" key={group.title[2]}><h2><button className="nav-section-toggle" aria-expanded={!collapsed[group.title[2]]} onClick={()=>setCollapsed(previous=>({...previous,[group.title[2]]:!previous[group.title[2]]}))}><span>{word(lang,group.title)}</span><ChevronDown size={14}/></button></h2>{!collapsed[group.title[2]]&&group.items.map(item=><button className={safePage===item.id?'nav-active':''} aria-current={safePage===item.id?'page':undefined} key={item.id} onClick={()=>go(item.id)}><item.icon size={17}/><span>{label(item.id)}</span>{safePage===item.id&&<span className="nav-indicator"/>}</button>)}</div>)}
    {!!user?.admin&&<div className="nav-group"><button onClick={()=>go('admin')} className={safePage==='admin'?'nav-active':''}><Shield size={17}/>{label('admin')}</button></div>}
   </nav>
   <div className="sidebar-footer"><span className="account-icon">{user?user.name[0].toUpperCase():<Users size={16}/>}</span><span><strong>{user?.name||t('Mehmon','Гость','Guest')}</strong><small>{user?.email||t('Namuna rejimi','Демо-режим','Sample workspace')}</small></span>{user&&<button className="icon-button" aria-label={t('Chiqish','Выйти','Log out')} onClick={()=>void run(async()=>{await api('/logout','POST');setUser(null);setProjectId(0);setProjects([]);go('home')})}><LogOut size={17}/></button>}</div>
  </aside>
  <main className="main">
   <header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-toggle" onClick={()=>setSidebar(true)} aria-label="Menu"><Menu size={22}/></button><button onClick={()=>go('home')}>{t('Ish maydoni','Рабочая область','Workspace')}</button><ChevronRight size={14}/><strong>{headerTitle}</strong></div><div className="header-actions"><button className="secondary quick-open" onClick={()=>setCommand(true)} aria-label={t('Tez qidiruv','Быстрый поиск','Quick search')}><Search size={16}/><kbd>Ctrl K</kbd></button><select aria-label={t('Til','Язык','Language')} value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="uz">UZ</option><option value="ru">RU</option><option value="en">EN</option></select><button className="icon-button" onClick={()=>setDark(!dark)} aria-label={t('Rang rejimi','Цветовая тема','Color theme')}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button><button className="icon-button pro-bell" onClick={()=>go('notifications')} aria-label={word(lang,proViews.notifications)}><Bell size={18}/>{unread>0&&<span aria-hidden="true">{unread>99?'99+':unread}</span>}</button>{guest&&<button className="secondary login-button" onClick={()=>setAuth('login')}><LogIn size={16}/>{t('Kirish','Войти','Sign in')}</button>}</div></header>
   <div className="workspace"><Suspense fallback={<div className="panel empty" role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</div>}>{safePage!=='home'&&<div className="page-head"><div><h1>{label(safePage)}</h1>{active&&safePage!=='projects'&&<p>{active.name}{guest?' · '+t('Namuna','Демо','Sample'):''}</p>}</div></div>}{content()}</Suspense></div>
  </main>
  {command&&<Suspense fallback={null}><CommandMenu lang={lang} items={searchItems} close={()=>setCommand(false)} go={id=>id.startsWith('project:')?selectProject(Number(id.slice(8))):go(id)}/></Suspense>}
  {toast&&<div className="toast" role="status">{word(lang,errors[toast]||errors.SERVER_ERROR)}<button className="icon-button" onClick={()=>setToast('')} aria-label="Close"><X size={16}/></button></div>}
  {auth&&<Dialog title={auth==='login'?t('Hisobga kirish','Вход в аккаунт','Sign in'):t('Hisob yaratish','Создать аккаунт','Create an account')} close={()=>!busy&&setAuth(null)}><form onSubmit={e=>{
   e.preventDefault();
   const data=Object.fromEntries(new FormData(e.currentTarget));
   void run(async()=>{const account=await api<User>('/'+auth,'POST',data);setUser(account);setAuth(null);await loadProjects();go('home')});
  }}>
   {auth==='register'&&<label>{t('Ismingiz','Ваше имя','Your name')}<input name="name" autoComplete="name" required maxLength={200}/></label>}
   <label>Email<input type="email" autoComplete="email" name="email" required maxLength={254}/></label>
   <label>{t('Parol','Пароль','Password')}<input name="password" type="password" autoComplete={auth==='login'?'current-password':'new-password'} minLength={12} maxLength={128} required/></label>
   {auth==='register'&&<p>{t('Kamida 12 ta belgi.','Не менее 12 символов.','At least 12 characters.')}</p>}
   <button className="primary" disabled={busy}>{auth==='login'?t('Kirish','Войти','Sign in'):t('Ro‘yxatdan o‘tish','Регистрация','Register')}</button>
   <button className="text-button" disabled={busy} type="button" onClick={()=>setAuth(auth==='login'?'register':'login')}>{auth==='login'?t('Hisob yaratish','Создать аккаунт','Create an account'):t('Hisobga kirish','Вход в аккаунт','Sign in')}</button>
  </form></Dialog>}
  {projectDraft&&<Dialog title={projectDraft.id?t('Loyihani tahrirlash','Редактировать проект','Edit project'):t('Yangi loyiha','Новый проект','New project')} close={()=>{if(!busy){setProjectDraft(null);setDeleting(false)}}}>
   {deleting?<><p>{t('Loyiha va uning barcha yozuvlari o‘chiriladi.','Проект и все его записи будут удалены.','This deletes the project and all its records.')}</p><div className="toolbar"><button className="primary" disabled={busy} onClick={()=>void run(async()=>{await api('/projects/'+projectDraft.id,'DELETE');await loadProjects();setDeleting(false);setProjectDraft(null);notify('SAVED')})}>{t('O‘chirish','Удалить','Delete')}</button><button className="secondary" onClick={()=>setDeleting(false)}>{t('Bekor qilish','Отмена','Cancel')}</button></div></>:<form onSubmit={saveProject}><Fields fields={['name','location','budget','start','finish']} lang={lang} draft={projectDraft} update={(key,value)=>setProjectDraft({...projectDraft,[key]:value})}/><div className="toolbar"><button className="primary" disabled={busy}>{t('Saqlash','Сохранить','Save')}</button>{!!projectDraft.id&&<button className="secondary" type="button" onClick={()=>setDeleting(true)}>{t('O‘chirish','Удалить','Delete')}</button>}</div></form>}
  </Dialog>}
 </div>;
}

type Member={id:number;name:string;email:string;role:string};
function Family({lang,project,notify}:{lang:Lang;project:Project;notify:(key:string)=>void}){
 const t=(...v:Local)=>word(lang,v);
 const [people,setPeople]=useState<Member[]>([]);
 const [busy,setBusy]=useState(false);
 const path='/projects/'+project.id+'/members';
 useEffect(()=>{if(project.role==='owner')api<Member[]>(path).then(setPeople).catch(e=>notify(e.message))},[path,project.role,notify]);
 const write=async(method:string,data?:unknown,id?:number)=>{
  setBusy(true);try{await api(path+(id?'/'+id:''),method,data);setPeople(await api<Member[]>(path));notify('SAVED')}catch(e){notify((e as Error).message)}finally{setBusy(false)}
 };
 const roles:Record<string,string>={viewer:t('Ko‘ruvchi','Наблюдатель','Viewer'),editor:t('Muharrir','Редактор','Editor')};
 return <section className="panel tool-panel">{project.role==='owner'?<><h2>{t('Loyiha ishtirokchilari','Участники проекта','Project members')}</h2><p>{t('Ro‘yxatdan o‘tgan foydalanuvchining email manzilini kiriting.','Укажите email зарегистрированного пользователя.','Enter the email of a registered account.')}</p><form className="member-form" onSubmit={e=>{e.preventDefault();void write('PUT',Object.fromEntries(new FormData(e.currentTarget)))}}><label>Email<input name="email" type="email" required/></label><label>{t('Rol','Роль','Role')}<select name="role"><option value="viewer">{roles.viewer}</option><option value="editor">{roles.editor}</option></select></label><button className="primary" disabled={busy}>{t('Saqlash','Сохранить','Save access')}</button></form>{people.map(p=><div className="project-row" key={p.id}><span>{p.name} · {p.email} · {roles[p.role]}</span><button className="secondary" disabled={busy} onClick={()=>void write('DELETE',undefined,p.id)}>{t('Ruxsatni bekor qilish','Отозвать доступ','Revoke access')}</button></div>)}</>:<p>{t('Kirish huquqini loyiha egasi boshqaradi.','Доступом управляет владелец проекта.','The project owner manages access.')}</p>}</section>;
}
type AdminData={
 users:(User&{suspended:number})[];
 projects:{id:number;name:string;owner:number;location:string;budget:number}[];
 prices:{id:number;project_id:number;data:Data}[];
};
function Admin({lang,notify}:{lang:Lang;notify:(key:string)=>void}){
 const t=(...v:Local)=>word(lang,v);
 const [data,setData]=useState<AdminData|null>(null);
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const [price,setPrice]=useState<AdminData['prices'][number]|null>(null);
 useEffect(()=>{api<AdminData>('/admin').then(setData).catch(()=>setError(true))},[]);
 async function write(path:string,payload:unknown){
  setBusy(true);
  try{await api('/admin/'+path,'PATCH',payload);setData(await api<AdminData>('/admin'));setPrice(null);notify('SAVED')}
  catch(err){notify((err as Error).message)}finally{setBusy(false)}
 }
 if(!data)return <section className="panel empty">{error?word(lang,errors.SERVER_ERROR):t('Yuklanmoqda…','Загрузка…','Loading…')}</section>;
 return <div className="insight-grid">
  <section className="panel tool-panel"><h2>{t('Foydalanuvchilar','Пользователи','Users')}</h2>{data.users.map(u=><div className="project-row" key={u.id}><span>{u.name}<small>{u.email}</small></span>{!u.admin&&<button className="secondary" disabled={busy} onClick={()=>void write('users/'+u.id,{suspended:!u.suspended})}>{u.suspended?t('Qayta faollashtirish','Восстановить','Restore'):t('To‘xtatish','Приостановить','Suspend')}</button>}</div>)}</section>
  <section className="panel tool-panel"><h2>{t('Loyihalar','Проекты','Projects')}</h2>{data.projects.map(p=><div className="project-row" key={p.id}><span>{p.name}<small>{p.location}</small></span><strong>{fmt(p.budget)} UZS</strong></div>)}</section>
  <section className="panel tool-panel"><h2>{t('Loyiha narxlari','Цены проектов','Project prices')}</h2>{data.prices.map(r=><div className="project-row" key={r.id}><span>{r.data.name}<small>{data.projects.find(p=>p.id===r.project_id)?.name} · {r.data.supplier}</small></span><button className="secondary" onClick={()=>setPrice(r)}>{fmt(Number(r.data.price))} UZS</button></div>)}</section>
  {price&&<Dialog title={t('Narxni tahrirlash','Изменить цену','Edit price')} close={()=>!busy&&setPrice(null)}><form onSubmit={e=>{e.preventDefault();void write('prices/'+price.id,price.data)}}><Fields lang={lang} fields={modules.price.fields} draft={price.data} update={(key,value)=>setPrice({...price,data:{...price.data,[key]:value}})}/><button className="primary" disabled={busy}>{t('Saqlash','Сохранить','Save')}</button></form></Dialog>}
 </div>;
}
