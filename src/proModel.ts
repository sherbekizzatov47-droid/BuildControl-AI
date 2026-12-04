import type {Entry,Local} from './model';
export const proViews:Record<string,Local>={
 calendar:['Qurilish kalendari','Календарь строительства','Construction calendar'],
 notifications:['Bildirishnomalar','Уведомления','Notifications'],
 'qr-inventory':['QR ombor','QR-инвентарь','QR inventory'],
 tour:['SmartTour','SmartTour','SmartTour'],
 'investor-tour':['Investor uchun ko‘rik','Обзор для инвестора','Investor walkthrough'],
 pricing:['Tariflar','Тарифы','Pricing']
};
export const milestoneTitle:Local=['Muhim sanalar','Вехи проекта','Milestones'];
export function inventoryToken(project:number,entry:number){return 'BCI:'+project+':'+entry}
export function parseInventoryToken(value:string){
 const match=value.trim().match(/^BCI:([1-9]\d{0,15}):([1-9]\d{0,15})$/i);
 if(!match)return null;
 const project=Number(match[1]),entry=Number(match[2]);
 return Number.isSafeInteger(project)&&Number.isSafeInteger(entry)?{project,entry}:null;
}
export function calendarDays(month:string){
 const date=new Date(month+'-01T00:00:00Z');
 const offset=(date.getUTCDay()+6)%7;
 return Array.from({length:42},(_,i)=>new Date(date.getTime()+(i-offset)*86400000).toISOString().slice(0,10));
}
export function calendarEvents(entries:Entry[]){
 const calendarKinds=new Set(['task','inspection','milestone','quality','tender']);
 return entries.filter(entry=>calendarKinds.has(entry.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(String(entry.data.date)));
}
export type Notice={key:string;kind:'late'|'due'|'stock'|'budget';name:string;route:string;date?:string;amount?:number;read:boolean};
