import {useState} from 'react';
import {Download,Printer,Rotate3D,Save} from 'lucide-react';
import {calculate} from './calculations';
import {api,fmt,labels,metrics,modules,total,value,word,type Entry,type Lang,type Local,type Project} from './model';

const lengths:Local[]=[['Uzunlik (m)','Длина (м)','Length (m)'],['Eni (m)','Ширина (м)','Width (m)'],['Balandlik (m)','Высота (м)','Height (m)']];
const area:Local=['Maydon (m²)','Площадь (м²)','Area (m²)'];
const reserve:Local=['Zaxira (%)','Запас (%)','Allowance (%)'];
const thickness:Local=['Qalinligi (mm)','Толщина (мм)','Thickness (mm)'];
const volume:Local=['Hajm (m³)','Объём (м³)','Volume (m³)'];
const options:Record<keyof typeof calculate,{name:Local;fields:Local[];defaults:number[];unit:string}>={
 area:{name:area,fields:lengths.slice(0,2),defaults:[5,4],unit:'m²'},
 volume:{name:volume,fields:lengths,defaults:[5,4,0.2],unit:'m³'},
 wall:{name:['Devor va teshiklar','Стена и проёмы','Wall and openings'],fields:[lengths[0],lengths[2],['Teshiklar maydoni (m²)','Площадь проёмов (м²)','Opening area (m²)']],defaults:[5,3,2],unit:'m²'},
 brick:{name:['G‘isht','Кирпич','Brick'],fields:[area,['Chok bilan uzunlik (mm)','Длина со швом (мм)','Length including joint (mm)'],['Chok bilan balandlik (mm)','Высота со швом (мм)','Height including joint (mm)'],reserve],defaults:[20,260,75,5],unit:'×'},
 concrete:{name:['Beton','Бетон','Concrete'],fields:[...lengths,reserve],defaults:[5,4,0.2,5],unit:'m³'},
 cement:{name:['Sement','Цемент','Cement'],fields:[volume,['Sement sarfi (kg/m³)','Расход цемента (кг/м³)','Cement dosage (kg/m³)'],['Qop og‘irligi (kg)','Вес мешка (кг)','Bag weight (kg)']],defaults:[3,300,50],unit:'×'},
 sand:{name:['Qum','Песок','Sand'],fields:[area,thickness,reserve],defaults:[20,30,5],unit:'m³'},
 plaster:{name:['Suvoq','Штукатурка','Plaster'],fields:[area,thickness,['Sarflanish (kg/m²/mm)','Расход (кг/м²/мм)','Coverage (kg/m²/mm)'],reserve],defaults:[20,10,1.2,5],unit:'kg'},
 tile:{name:['Plitka','Плитка','Tile'],fields:[area,['Plitka uzunligi (cm)','Длина плитки (см)','Tile length (cm)'],['Plitka eni (cm)','Ширина плитки (см)','Tile width (cm)'],reserve],defaults:[20,60,60,10],unit:'×'},
 paint:{name:['Bo‘yoq','Краска','Paint'],fields:[area,['Qatlamlar','Слои','Coats'],['Qoplash (m²/L)','Покрытие (м²/л)','Coverage (m²/L)'],reserve],defaults:[20,2,10,5],unit:'L'}
};
export function CalculatorView({lang,measure,project,onSaved,notify}:{lang:Lang;measure:boolean;project:Project|null;onSaved:()=>void;notify:(key:string)=>void}){
 const keys=(Object.keys(options) as (keyof typeof calculate)[]).filter((_,i)=>measure?i<3:i>=3);
 const [selected,setSelected]=useState(keys[0]);
 const option=options[selected];
 const [numbers,setNumbers]=useState(option.defaults.map(String));
 const [saving,setSaving]=useState(false);
 const v=numbers.map(Number);
 const result=(calculate[selected] as (...args:number[])=>number)(...v);
 const valid=numbers.every(x=>x!==''&&Number(x)>=0&&Number(x)<=1e8)&&Number.isFinite(result)&&result<=1e15;
 const unit=option.unit==='×'?word(lang,selected==='cement'?['qop','меш.','bags']:['dona','шт.','pcs']):option.unit;
 async function save(){
  if(!project?.id||!valid)return;
  setSaving(true);
  try{
   await api('/projects/'+project.id+'/entries/calculation','POST',{name:word(lang,option.name),quantity:result,unit,description:option.fields.map((field,i)=>word(lang,field)+' '+numbers[i]).join(' · ').slice(0,200)});
   notify('SAVED');onSaved();
  }catch(e){notify((e as Error).message)}finally{setSaving(false)}
 }
 return <section className="panel tool-panel"><div className="tabs">{keys.map(key=><button className={selected===key?'selected':''} key={key} onClick={()=>{setSelected(key);setNumbers(options[key].defaults.map(String))}}>{word(lang,options[key].name)}</button>)}</div><div className="tool-grid"><div className="fields">{option.fields.map((f,i)=><label key={i}>{word(lang,f)}<input type="number" min="0" max="100000000" step="any" value={numbers[i]} onChange={e=>setNumbers(old=>old.map((n,j)=>i===j?e.target.value:n))}/></label>)}</div><div className="result"><span>{word(lang,['Taxminiy natija','Предварительный результат','Estimated result'])}</span><strong>{valid?fmt(result)+' '+unit:'—'}</strong><p>{word(lang,['Bu dastlabki hisob. Konstruktiv yechimlarni muhandis bilan tekshiring.','Это предварительная оценка. Конструктивные решения проверяйте с инженером.','Preliminary estimate. Have an engineer verify structural decisions.'])}</p>{!!project?.id&&project.role!=='viewer'&&<button className="primary" disabled={!valid||saving} onClick={()=>void save()}><Save size={16}/>{word(lang,['Loyihaga saqlash','Сохранить в проекте','Save to project'])}</button>}</div></div></section>;
}
export function Insights({lang,project,entries,assistant=false}:{lang:Lang;project:Project;entries:Entry[];assistant?:boolean}){
 const t=(...v:Local)=>word(lang,v);
 const m=metrics(project,entries);
 const [topic,setTopic]=useState('budget');
 const alerts=[
  ...m.remaining<0?[t('Byudjetdan oshish','Превышение бюджета','Budget overrun')+' · '+fmt(-m.remaining)+' UZS']:[],
  ...m.forecast!==null&&m.forecast>project.budget+m.income?[t('Prognoz limitdan yuqori','Прогноз выше лимита','Forecast exceeds available funds')+' · '+fmt(m.forecast-project.budget-m.income)+' UZS']:[],
  ...m.overdue.map(e=>t('Muddati o‘tgan','Просрочено','Overdue')+' · '+e.data.name),
  ...m.shortages.map(e=>t('Zaxira tugagan','Запас исчерпан','Stock depleted')+' · '+e.data.name)
 ];
 const prices=entries.filter(e=>e.kind==='price'&&e.data.supplier);
 const savings=entries.filter(e=>e.kind==='estimate').flatMap(e=>{
  const best=prices.filter(p=>String(p.data.name).trim().toLowerCase()===String(e.data.name).trim().toLowerCase()&&p.data.unit===e.data.unit&&Number(p.data.price)<Number(e.data.price)).sort((a,b)=>Number(a.data.price)-Number(b.data.price))[0];
  return best?[e.data.name+' · '+best.data.supplier+' · '+fmt((Number(e.data.price)-Number(best.data.price))*Number(e.data.quantity))+' UZS'+(best.data.date?' · '+best.data.date:'')]:[];
 });
 return <div className="insight-grid">
 {assistant&&<section className="panel tool-panel"><h2>{t('Qoidalarga asoslangan yordamchi','Помощник на основе правил','Rule-based assistant')}</h2><p>{t('Javoblar joriy loyiha ma’lumotlari asosida hisoblanadi.','Ответы рассчитываются по данным текущего проекта.','Answers are calculated from the current project data.')}</p><select value={topic} onChange={e=>setTopic(e.target.value)} aria-label={t('Mavzu','Тема','Topic')}><option value="budget">{t('Byudjet holati','Состояние бюджета','Budget status')}</option><option value="risk">{t('Asosiy xatarlar','Основные риски','Main risks')}</option><option value="waste">{t('Material yo‘qotishlari','Потери материалов','Material waste')}</option></select><p>{topic==='budget'?t('Qolgan byudjet','Остаток бюджета','Remaining budget')+' · '+fmt(m.remaining)+' UZS':topic==='risk'?alerts.join(' · ')||t('Faol ogohlantirish yo‘q','Нет предупреждений','No active alerts'):m.waste.map(e=>e.data.name+' · '+e.data.waste+' '+e.data.unit).join(', ')||t('Yo‘qotish qayd etilmagan','Потери не учтены','No waste recorded')}</p></section>}
 <section className="panel tool-panel"><h2>{t('Yakuniy xarajat prognozi','Прогноз итоговой стоимости','Final cost forecast')}</h2><strong className="big-number">{m.forecast!==null&&m.spent>0?fmt(m.forecast)+' UZS':'—'}</strong><p>{t('Chiziqli taxmin: xarajat ÷ bajarilgan ish ulushi. Hisob uchun xarajat va bajarilish ma’lumoti kerak.','Линейная оценка: расходы ÷ доля завершения. Требуются расходы и прогресс.','Linear estimate: expenses ÷ completion fraction. Requires recorded expenses and progress.')}</p></section>
 <section className="panel tool-panel"><h2>RiskRadar / SmartAlert</h2>{alerts.length?<ul>{alerts.map((a,i)=><li key={i}>{a}</li>)}</ul>:<p>{t('Faol ogohlantirish yo‘q.','Нет активных предупреждений.','No active alerts.')}</p>}</section>
 <section className="panel tool-panel"><h2>SmartSave</h2><p>{t('Smetaga nisbatan, loyiha narxlari asosidagi taxminiy farq. Yetkazish va narx amal qilish muddatini tekshiring.','Оценка разницы с ценой из сметы по данным проекта. Проверьте доставку и срок действия цены.','Estimated difference against the estimate using project prices. Verify delivery costs and quote validity.')}</p>{savings.length?<ul>{savings.map((amount,i)=><li key={i}>{amount}</li>)}</ul>:<p>{t('Mos arzonroq narx topilmadi.','Подходящих более низких цен нет.','No matching lower prices found.')}</p>}</section>
 <section className="panel tool-panel"><h2>{t('Material yo‘qotishlari','Потери материалов','Material waste')}</h2>{m.waste.length?<ul>{m.waste.map(e=><li key={e.id}>{e.data.name} · {e.data.waste} {e.data.unit} · {fmt(value(e.data,'waste')/value(e.data,'quantity')*100)}%</li>)}</ul>:<p>{t('Yo‘qotish qayd etilmagan.','Потери не учтены.','No waste recorded.')}</p>}</section>
 </div>;
}

export function Compare({lang,entries}:{lang:Lang;entries:Entry[]}){
 const t=(...v:Local)=>word(lang,v);
 const groups=new Map<string,Entry[]>();
 const byOffer=new Map<string,Entry[]>();
 for(const e of entries.filter(e=>e.kind==='estimate'&&e.data.contractor)){
  const key=String(e.data.name).toLowerCase()+' / '+e.data.unit;
  groups.set(key,[...(groups.get(key)||[]),e]);
  const offer=String(e.data.contractor);
  byOffer.set(offer,[...(byOffer.get(offer)||[]),e]);
 }
 if(!byOffer.size)return <div className="panel empty">{t('Taqqoslash uchun pudratchi nomi bilan smeta qatorlarini kiriting.','Добавьте позиции сметы с именами подрядчиков.','Add estimate rows with contractor names to compare bids.')}</div>;
 return <section className="panel tool-panel"><h2>{t('Pudratchilar bo‘yicha jami','Итого по подрядчикам','Contractor totals')}</h2><p>{t('Jami qiymatlarni taqqoslashdan oldin ish hajmlarini tekshiring.','Перед сравнением итогов проверьте объём работ.','Verify scope and quantities before comparing totals.')}</p>{[...byOffer].map(([name,rows])=><p key={name}><strong>{name}</strong> · {fmt(rows.reduce((s,e)=>s+total(e),0))} UZS</p>)}<h2>{t('Mos smeta qatorlari','Совпадающие позиции','Matching line items')}</h2>{[...groups].filter(([,rows])=>new Set(rows.map(r=>r.data.contractor)).size>1).map(([name,rows])=><div className="compare-row" key={name}><strong>{name}</strong>{[...rows].sort((a,b)=>Number(a.data.price)-Number(b.data.price)).map(e=><span key={e.id}>{e.data.contractor} · {e.data.quantity} × {fmt(Number(e.data.price))} UZS</span>)}</div>)}</section>;
}
const csvCell=(input:unknown)=>{
 const val=String(input??'');
 return '"'+(/^[\s\uFEFF]*[=+\-@]/.test(val)?"'":'')+val.replaceAll('"','""')+'"';
};
export function Report({lang,project,entries}:{lang:Lang;project:Project;entries:Entry[]}){
 const t=(...v:Local)=>word(lang,v);
 const m=metrics(project,entries);
 function download(){
  const header=['module','id',...new Set(Object.values(modules).flatMap(m=>m.fields.filter(f=>f!=='url')))];
  const rows=[header,...entries.map(e=>[e.kind,e.id,...header.slice(2).map(k=>e.data[k])])];
  const url=URL.createObjectURL(new Blob(['\ufeff',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='buildcontrol-'+project.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="panel tool-panel report"><div className="toolbar no-print"><button className="secondary" onClick={download}><Download size={17}/>CSV</button><button className="primary" onClick={()=>window.print()}><Printer size={17}/>{t('Chop etish / PDF','Печать / PDF','Print / PDF')}</button></div><h2>{project.name}</h2><p>{project.location}</p><dl>{Object.entries({budget:project.budget,expense:m.spent,income:m.income,balance:m.remaining,progress:m.progress}).map(([key,n])=><div key={key}><dt>{word(lang,labels[key])}</dt><dd>{fmt(n)} {key==='progress'?'%':'UZS'}</dd></div>)}</dl>{Object.entries(modules).map(([kind,spec])=>{const rows=entries.filter(e=>e.kind===kind);return rows.length>0&&<div key={kind}><h3>{word(lang,spec.title)}</h3><ul>{rows.map(e=><li key={e.id}>{spec.fields.filter(f=>f!=='url').map(f=>e.data[f]).filter(v=>v!==undefined&&v!=='').join(' · ')}</li>)}</ul></div>})}</section>;
}
export function Preview({lang}:{lang:Lang}){
 const t=(...v:Local)=>word(lang,v);
 const [rotation,setRotation]=useState(-28);
 const [floors,setFloors]=useState(3);
 return <section className="panel tool-panel"><div className="model"><div className="building" style={{transform:'rotateX(-18deg) rotateY('+rotation+'deg)',height:floors*32}}>{['front','back','left','right','roof'].map(side=><div key={side} className={'face '+side} style={{'--floors':floors} as React.CSSProperties}/>)}</div></div><div className="fields"><label><Rotate3D size={16}/>{t('Burish','Поворот','Rotation')}<input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label><label>{t('Qavatlar','Этажи','Floors')} · {floors}<input type="range" min="1" max="8" value={floors} onChange={e=>setFloors(Number(e.target.value))}/></label></div><p>{t('Konseptual ko‘rinish, masshtabsiz.','Концептуальная модель без масштаба.','Conceptual view without scale.')}</p></section>;
}
