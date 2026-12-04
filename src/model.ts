import {milestoneTitle} from './proModel.ts';
import {ultimateLabels,ultimateRecords} from './ultimateModel.ts';
import {titanLabels,titanRecords} from './titanModel.ts';
export type Lang='uz'|'ru'|'en';
export type Local=[string,string,string];
export const word=(lang:Lang,values:Local)=>values[['uz','ru','en'].indexOf(lang)];
export type Data=Record<string,string|number>;
export type Entry={id:number;kind:string;data:Data;created?:string;posted?:boolean};
export type Project={id:number;name:string;location:string;budget:number;start:string;finish:string;role:string;entries?:Entry[]};
export type User={id:number;name:string;email:string;admin:number};
export const labels:Record<string,Local>={
 ...titanLabels, ...ultimateLabels,
 name:['Nomi','Название','Name'], contractor:['Pudratchi','Подрядчик','Contractor'],quantity:['Miqdor','Количество','Quantity'],unit:['Birlik','Единица','Unit'],price:['Narx (UZS)','Цена (UZS)','Price (UZS)'],supplier:['Yetkazib beruvchi','Поставщик','Supplier'],date:['Sana','Дата','Date'],type:['Turi','Тип','Type'],amount:['Summa (UZS)','Сумма (UZS)','Amount (UZS)'],category:['Toifa','Категория','Category'],used:['Sarflangan','Расход','Consumed'],waste:['Yo‘qotish','Потери','Waste'],stage:['Bosqich','Этап','Stage'],progress:['Bajarildi (%)','Готовность (%)','Completion (%)'],work:['Bajarilgan ish','Работа','Work completed'],paid:['To‘langan (UZS)','Оплачено (UZS)','Paid (UZS)'],advance:['Avans (UZS)','Аванс (UZS)','Advance (UZS)'],url:['Foto','Фото','Photo'],distance:['Masofa (km)','Расстояние (км)','Distance (km)'],rate:['Tarif (UZS/km)','Тариф (UZS/км)','Rate (UZS/km)'],phone:['Telefon','Телефон','Phone'],location:['Manzil','Адрес','Location'],description:['Tavsif','Описание','Description'],budget:['Byudjet (UZS)','Бюджет (UZS)','Budget (UZS)'],start:['Boshlanish','Начало','Start'],finish:['Yakun','Окончание','Finish'],
 expense:['Xarajat','Расход','Expense'],income:['Kirim','Доход','Income'],payable:['To‘lanadigan','К оплате','Payable'],receivable:['Olinadigan','К получению','Receivable'],total:['Jami','Итого','Total'],balance:['Qoldiq','Остаток','Balance']
};
export const modules:Record<string,{title:Local;fields:string[];total?:'total'|'balance'}>={
 ...titanRecords, ...ultimateRecords,
 milestone:{title:milestoneTitle,fields:['name','date','description']},
 estimate:{title:['Smeta','Сметы','Estimates'],fields:['name','contractor','quantity','unit','price'],total:'total'},
 expense:{title:['Byudjet','Бюджет','Budget'],fields:['name','type','amount','category','date']},
 task:{title:['Ish rejasi','План работ','Work plan'],fields:['name','stage','date','progress']},
 material:{title:['Materiallar ombori','Склад материалов','Inventory'],fields:['name','unit','quantity','used','waste'],total:'balance'},
 price:{title:['Material narxlari','Цены материалов','Material prices'],fields:['name','supplier','unit','price','date']},
 worker:{title:['Ustalar','Рабочие','Workers'],fields:['name','work','amount','advance','paid'],total:'balance'},
 debt:{title:['Qarzlar','Долги','Debts'],fields:['name','type','amount','paid','date'],total:'balance'},
 photo:{title:['Fotojurnal','Фотожурнал','Photo journal'],fields:['name','url','date']},
 delivery:{title:['Yetkazib berish','Доставка','Deliveries'],fields:['name','distance','rate','amount'],total:'total'},
 supplier:{title:['Ta’minotchilar','Поставщики','Suppliers'],fields:['name','phone','location','description']},
 calculation:{title:['Saqlangan hisoblar','Сохранённые расчёты','Saved calculations'],fields:['name','quantity','unit','description']}
};
export const numeric=new Set(['budget','quantity','price','amount','used','waste','progress','advance','paid','distance','rate','length','width','height','floors','latitude','longitude','materialId','workerId','rooms','openings','load','voltage','factor','fixtures','flow','minutes','hours','days']);
export const value=(data:Data,key:string)=>Number(data[key]||0);
export const total=(e:Entry)=>{
 const n=(key:string)=>value(e.data,key);
 switch(e.kind){
  case 'estimate':return n('quantity')*n('price');
  case 'material':return n('quantity')-n('used')-n('waste');
  case 'delivery':return n('distance')*n('rate')+n('amount');
  default:return n('amount')-n('paid')-n('advance');
 }
};
export const fmt=(n:number)=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tashkent'}).format(new Date());
export function metrics(project:Project,entries:Entry[]){
 const tasks=entries.filter(e=>e.kind==='task');
 const ledger=entries.filter(e=>e.kind==='expense');
 const sum=(type:string)=>ledger.filter(e=>e.data.type===type).reduce((a,e)=>a+value(e.data,'amount'),0);
 const spent=sum('expense'), income=sum('income');
 const progress=tasks.length?tasks.reduce((a,e)=>a+value(e.data,'progress'),0)/tasks.length:0;
 return {tasks,ledger,spent,income,progress,remaining:project.budget+income-spent,forecast:progress>0?spent/(progress/100):null,
  overdue:tasks.filter(e=>e.data.date && String(e.data.date)<today() && value(e.data,'progress')<100),
  shortages:entries.filter(e=>e.kind==='material' && total(e)<=0),
  waste:entries.filter(e=>e.kind==='material' && value(e.data,'waste')>0)};
}
export const demo:Project={id:0,name:'Toshkent Residence',location:'Toshkent, O‘zbekiston',budget:485000000,start:'2026-09-01',finish:'2027-04-30',role:'viewer'};
const examples:[string,Data][]=[
 ['expense',{name:'G‘isht va ohak',type:'expense',amount:42000000,category:'Materiallar',date:'2026-09-16'}],
 ['expense',{name:'Poydevor ishlari',type:'expense',amount:38500000,category:'Ish haqi',date:'2026-10-02'}],
 ['expense',{name:'Beton va armatura',type:'expense',amount:67000000,category:'Materiallar',date:'2026-11-18'}],
 ['expense',{name:'Material tashish',type:'expense',amount:11000000,category:'Transport',date:'2026-12-02'}],
 ['expense',{name:'Usta brigadasi',type:'expense',amount:50000000,category:'Ish haqi',date:'2026-12-03'}],
 ['task',{name:'Poydevor quyish',stage:'Poydevor',date:'2026-10-20',progress:100}],
 ['task',{name:'Devorlarni ko‘tarish',stage:'Karkas',date:'2027-01-18',progress:68}],
 ['task',{name:'Tom yopish',stage:'Tom',date:'2027-02-10',progress:0}],
 ['task',{name:'Ichki pardozlash',stage:'Pardoz',date:'2027-04-10',progress:0}],
 ['estimate',{name:'M400 sement',contractor:'A',quantity:50,unit:'qop',price:61000}],
 ['estimate',{name:'M400 sement',contractor:'B',quantity:50,unit:'qop',price:57000}],
 ['price',{name:'M400 sement',supplier:'A',unit:'qop',price:61000,date:'2026-11-18'}],
 ['price',{name:'M400 sement',supplier:'B',unit:'qop',price:57000,date:'2026-11-18'}],
 ['material',{name:'Pishiq g‘isht',unit:'dona',quantity:15000,used:7800,waste:350}],
 ['material',{name:'M400 sement',unit:'qop',quantity:50,used:50,waste:0}]
];
export const demoEntries=examples.map(([kind,data],id)=>({kind,data,id:id+1}));
export async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch('/api'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(body??{})});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error);
 return result;
}
