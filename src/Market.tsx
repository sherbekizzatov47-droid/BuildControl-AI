import {useEffect,useState,type FormEvent} from 'react';
import {ArrowRight,Building2,Search,Star} from 'lucide-react';
import {Dialog} from './Records';
import {api,fmt,today,word,type Lang,type Local,type Project,type User} from './model';
import {marketCategories,marketStates} from './ultimateModel';

type Listing={id:number;seller:number;category:string;title:string;city:string;description:string;price:number;close_at:string;active:number;seller_name:string;rating?:number|null;review_count?:number;top_bid?:number|null};
type Order={id:number;listing_id:number;buyer:number;seller:number;title:string;category:string;quantity:number;start:string;finish:string;note:string;amount:number;status:string;settled_at:string|null;settlement_ref:string|null;expense_id:number|null;close_at:string;buyer_name:string;seller_name:string;stars:number|null;project_id:number|null};
type Own={listings:Listing[];orders:Order[]};
type Feedback={stars:number;comment:string;created:string};
type Action={order:Order;status:string;label:string};
const empty:Own={listings:[],orders:[]};
export default function Market({lang,user,projects,projectId,notify,login,refreshProject}:{lang:Lang;user:User|null;projects:Project[];projectId:number;notify:(code:string)=>void;login:()=>void;refreshProject:()=>Promise<void>}){
 const t=(...key:Local)=>word(lang,key);
 const [tab,setTab]=useState('browse');
 const [category,setCategory]=useState('');
 const [q,setQ]=useState('');
 const [city,setCity]=useState('');
 const [query,setQuery]=useState('');
 const [rows,setRows]=useState<Listing[]>([]);
 const [own,setOwn]=useState<Own>(empty);
 const [draft,setDraft]=useState<Listing|false|null>(null);
 const [listCategory,setListCategory]=useState('usta');
 const [selected,setSelected]=useState<Listing|null>(null);
 const [feedback,setFeedback]=useState<Feedback[]>([]);
 const [action,setAction]=useState<Action|null>(null);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(Boolean(user));
 const [error,setError]=useState(false);
 const [rev,setRev]=useState(0);
 useEffect(()=>{
  if(!user)return;
  let live=true;
  setLoading(true);setError(false);
  const pending=tab==='browse'?api<Listing[]>('/market/listings'+query).then(data=>{if(live)setRows(data)}):api<Own>('/market/mine').then(data=>{if(live)setOwn(data)});
  pending.catch(()=>{if(live)setError(true)}).finally(()=>{if(live)setLoading(false)});
  return()=>{live=false};
 },[tab,query,rev,user?.id]);
 useEffect(()=>{
  if(!selected)return;
  let live=true;setFeedback([]);
  api<Feedback[]>('/market/listings/'+selected.id+'/reviews').then(data=>{if(live)setFeedback(data)}).catch(e=>{if(live)notify(e.message)});
  return()=>{live=false};
 },[selected?.id,notify]);
 const form=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();return new FormData(e.currentTarget)};
 async function write(path:string,method:string,data?:unknown){
  setBusy(true);
  try{await api(path,method,data);const posted=action?.status==='ledger';setDraft(null);setSelected(null);setAction(null);setRev(n=>n+1);if(posted)await refreshProject();notify('SAVED')}
  catch(e){notify((e as Error).message)}finally{setBusy(false)}
 }
 const categoryName=(key:string)=>word(lang,marketCategories[key]);
 const stateName=(key:string)=>word(lang,marketStates[key]||['—','—','—']);
 const begin=(item:Listing|false)=>{setDraft(item);setListCategory(item?item.category:'usta')};
 const eligible=projects.filter(p=>p.role==='owner'||p.role==='editor');
 if(!user)return <section className="panel tool-panel"><h2>{t('Qurilish bozori','Строительный рынок','Construction marketplace')}</h2><p>{t('E’lonlar va buyurtmalar uchun hisobingizga kiring.','Войдите для доступа к объявлениям и заказам.','Sign in to browse listings and manage orders.')}</p><button className="primary" onClick={login}>{t('Kirish','Войти','Sign in')}</button></section>;
 return <div className="v3-stack">
 <section className="panel tool-panel"><div className="toolbar v3-tabs">{[['browse',t('Bozor','Рынок','Browse')],['listings',t('Mening e’lonlarim','Мои объявления','My listings')],['buy',t('Mening buyurtmalarim','Мои покупки','My purchases')],['sell',t('Sotuvchi paneli','Продажи','Seller dashboard')]].map(([key,label])=><button key={key} className={tab===key?'primary':'secondary'} onClick={()=>setTab(key)}>{label}</button>)}<button className="secondary" onClick={()=>begin(false)}><span aria-hidden="true">+</span> {t('E’lon joylash','Разместить объявление','New listing')}</button></div>
 {tab==='browse'&&<form className="toolbar v3-filter" onSubmit={e=>{e.preventDefault();setQuery('?'+new URLSearchParams({q,city,category}));setRev(n=>n+1)}}><input aria-label={t('Qidiruv','Поиск','Search')} placeholder={t('E’lon qidirish','Найти объявление','Search listings')} maxLength={100} value={q} onChange={e=>setQ(e.target.value)}/><input aria-label={t('Shahar','Город','City')} placeholder={t('Shahar','Город','City')} maxLength={100} value={city} onChange={e=>setCity(e.target.value)}/><select aria-label={t('Toifa','Категория','Category')} value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t('Barcha toifalar','Все категории','All categories')}</option>{Object.keys(marketCategories).map(key=><option key={key} value={key}>{categoryName(key)}</option>)}</select><button className="secondary"><Search size={16}/>{t('Qidirish','Найти','Find')}</button></form>}
 </section>
 {loading?<p role="status">{t('Yuklanmoqda…','Загрузка…','Loading…')}</p>:error?<section className="panel tool-panel"><button className="secondary" onClick={()=>setRev(n=>n+1)}>{t('Qayta urinish','Повторить','Retry')}</button></section>:tab==='browse'||tab==='listings'?<div className="v3-grid">{(tab==='browse'?rows:own.listings).map(item=><article className="panel v3-market-card" key={item.id}><div className="v3-meta"><Building2 size={16}/>{categoryName(item.category)} · {item.city}</div><h2>{item.title}</h2><p>{item.description}</p><div className="v3-price">{fmt(item.top_bid??item.price)} UZS {item.category==='equipment'&&t('/ kun','/ день','/ day')}</div><small>{item.seller_name} {item.rating!=null&&<span className="v3-rating"><Star size={13}/> {item.rating.toFixed(1)} ({item.review_count})</span>}</small><div className="toolbar">{tab==='browse'?<button className="secondary" onClick={()=>setSelected(item)}>{t('Batafsil','Подробнее','Details')} <ArrowRight size={16}/></button>:item.active?<><button className="secondary" onClick={()=>begin(item)}>{t('Tahrirlash','Изменить','Edit')}</button><button className="secondary" onClick={()=>{setAction({order:{id:item.id,title:item.title} as Order,status:'archive',label:t('E’lonni arxivlash','Архивировать объявление','Archive listing')})}}>{t('Arxivlash','Архивировать','Archive')}</button></>:<span>{t('Arxivlangan','В архиве','Archived')}</span>}</div></article>)}{!(tab==='browse'?rows:own.listings).length&&<p>{t('E’lon topilmadi.','Объявлений нет.','No matching listings.')}</p>}</div>:
 <section className="panel tool-panel">{own.orders.filter(o=>tab==='sell'?o.seller===user.id:o.buyer===user.id).map(o=>{
  const seller=o.seller===user.id;
  const options:[string,string][]=[];
  if(seller&&o.status==='requested')options.push(['quoted',t('Taklif berish','Дать предложение','Quote')]);
  if(seller&&['requested','quoted'].includes(o.status))options.push(['declined',t('Rad etish','Отклонить','Decline')]);
  if(!seller&&['requested','quoted'].includes(o.status))options.push(['cancelled',t('Bekor qilish','Отменить','Cancel')]);
  if((!seller&&o.status==='quoted')||(seller&&o.status==='bid'&&o.close_at<=new Date().toISOString().slice(0,10)))options.push(['accepted',seller?t('G‘olibni tasdiqlash','Подтвердить победителя','Award winning bid'):t('Qabul qilish','Принять','Accept')]);
  if(seller&&o.status==='accepted')options.push(['completed',t('Yakunlash','Завершить','Complete')]);
  if(seller&&o.status==='completed'&&!o.settled_at)options.push(['settled',t('Tashqi to‘lovni qayd etish','Записать внешний платёж','Record external settlement')]);
  if(!seller&&o.status==='completed'&&!o.stars)options.push(['review',t('Baholash','Оценить','Review order')]);
  if(!seller&&o.settled_at&&o.project_id&&!o.expense_id&&eligible.some(p=>p.id===o.project_id))options.push(['ledger',t('Xarajatga qo‘shish','Добавить в расходы','Post to project ledger')]);
  return <div className="v3-order" key={o.id}><div><strong>{o.title}</strong><p>{seller?o.buyer_name:o.seller_name} · {stateName(o.status)} · {o.quantity} · {o.status==='requested'&&t('Taxmin: ','Оценка: ','Estimate: ')}{o.status==='requested'&&!o.amount?t('Taklif kerak','Требуется предложение','Quote required'):fmt(o.amount)+' UZS'}</p>{o.category==='auction'&&o.status==='bid'&&<small>{t('Yopilish','Закрытие','Closes')} {o.close_at} UTC</small>}{o.start&&<small>{o.start} → {o.finish}</small>}{o.note&&<p>{o.note}</p>}{o.settled_at&&<p>SmartPayment · {o.settlement_ref}{o.expense_id?' · #'+o.expense_id:''}</p>}{o.stars&&<small>★ {o.stars}</small>}</div><div className="toolbar">{options.map(([status,label])=><button key={status} className="secondary" onClick={()=>setAction({order:o,status,label})}>{label}</button>)}</div></div>;
 })}{!own.orders.some(o=>tab==='sell'?o.seller===user.id:o.buyer===user.id)&&<p>{t('Buyurtma yo‘q.','Заказов нет.','No orders yet.')}</p>}</section>}
 {draft!==null&&<Dialog title={draft?t('E’lonni tahrirlash','Изменить объявление','Edit listing'):t('Yangi e’lon','Новое объявление','New listing')} close={()=>!busy&&setDraft(null)}><form className="v3-form" onSubmit={e=>{const fd=form(e);void write('/market/listings'+(draft?'/'+draft.id:''),draft?'PATCH':'POST',{...Object.fromEntries(fd),price:Number(fd.get('price')),closeAt:listCategory==='auction'?fd.get('closeAt'):''})}}><label>{t('Toifa','Категория','Category')}<select name="category" value={listCategory} onChange={e=>setListCategory(e.target.value)}>{Object.keys(marketCategories).map(key=><option key={key} value={key}>{categoryName(key)}</option>)}</select></label><label>{t('Nomi','Название','Title')}<input name="title" required maxLength={160} defaultValue={draft?draft.title:''}/></label><label>{t('Shahar','Город','City')}<input name="city" required maxLength={160} defaultValue={draft?draft.city:''}/></label><label>{t('Tavsif','Описание','Description')}<textarea name="description" required maxLength={2000} defaultValue={draft?draft.description:''}/></label><label>{t('Narx (UZS)','Цена (UZS)','Price (UZS)')}<input type="number" name="price" min="0" max="1000000000000" step="1" defaultValue={draft?draft.price:0} required/></label>{listCategory==='auction'&&<label>{t('Yopilish sanasi (UTC)','Дата закрытия (UTC)','Closing date (UTC)')}<input name="closeAt" type="date" required defaultValue={draft?draft.close_at:''}/></label>}<button className="primary" disabled={busy}>{t('Saqlash','Сохранить','Save')}</button></form></Dialog>}
 {selected&&<Dialog title={selected.title} close={()=>!busy&&setSelected(null)}><p className="v3-long">{selected.description}</p>{feedback.map((r,i)=><p className="v3-long" key={i}>★ {r.stars} · {r.comment}</p>)}
 {selected.seller!==user.id&&<form className="v3-form" onSubmit={e=>{const fd=form(e);void write('/market/listings/'+selected.id+'/orders','POST',{quantity:Number(fd.get('quantity')||1),start:fd.get('start')||'',finish:fd.get('finish')||'',note:fd.get('note')||'',projectId:Number(fd.get('projectId')||0),bid:Number(fd.get('bid')||0)})}}>
 {selected.category==='auction'?<label>{t('Stavka (UZS)','Ставка (UZS)','Bid (UZS)')}<input type="number" name="bid" required min={Math.max(1,selected.price,(selected.top_bid??0)+1)}/></label>:selected.category==='equipment'?<><label>{t('Ijara boshlanishi','Начало аренды','Rental start')}<input type="date" name="start" min={today()} required/></label><label>{t('Ijara tugashi','Конец аренды','Rental end')}<input type="date" name="finish" min={today()} required/></label></>:<label>{t('Miqdor','Количество','Quantity')}<input name="quantity" type="number" min="1" max="10000" defaultValue="1" required/></label>}
 <label>{t('Loyiha','Проект','Project')}<select name="projectId" defaultValue={eligible.some(p=>p.id===projectId)?projectId:0}><option value={0}>—</option>{eligible.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>{t('Izoh','Комментарий','Note')}<textarea name="note" maxLength={1200}/></label><button className="primary" disabled={busy}>{selected.category==='auction'?t('Stavka yuborish','Сделать ставку','Place bid'):selected.category==='equipment'?t('Ijara so‘rovi','Запросить аренду','Request booking'):t('Taklif so‘rash','Запросить предложение','Request quote')}</button></form>}</Dialog>}
 {action&&<Dialog title={action.label} close={()=>!busy&&setAction(null)}><p>{action.order.title}</p><form className="v3-form" onSubmit={e=>{const fd=form(e);const {status,order}=action;void(status==='archive'?write('/market/listings/'+order.id,'DELETE'):status==='review'?write('/market/orders/'+order.id+'/review','POST',{stars:Number(fd.get('stars')),comment:fd.get('comment')}):write('/market/orders/'+order.id,'PATCH',{status,...(status==='quoted'?{amount:Number(fd.get('amount'))}:{}),...(status==='settled'?{reference:fd.get('reference')}: {})}))}}>
 {action.status==='quoted'&&<label>{t('Jami taklif (UZS)','Итого (UZS)','Quote total (UZS)')}<input type="number" name="amount" min="1" max="1000000000000" defaultValue={action.order.amount||undefined} required/></label>}
 {action.status==='settled'&&<><p>{t('Bu avval tashqarida amalga oshirilgan to‘lov qaydi.','Это запись уже проведённого внешнего платежа.','This records a settlement already made outside the app.')}</p><label>{t('To‘lov raqami','Номер платежа','Settlement reference')}<input name="reference" required maxLength={160}/></label></>}
 {action.status==='review'&&<><label>{t('Baho','Оценка','Rating')}<select name="stars" defaultValue="5">{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><label>{t('Sharh','Отзыв','Review')}<textarea name="comment" required maxLength={800}/></label></>}
 <button className="primary" disabled={busy}>{t('Tasdiqlash','Подтвердить','Confirm')}</button></form></Dialog>}
 </div>;
}
