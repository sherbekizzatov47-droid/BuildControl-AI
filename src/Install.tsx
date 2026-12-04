import {useEffect,useState} from 'react';
import {Download} from 'lucide-react';
import {word,type Lang} from './model';

type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let request:InstallEvent|null=null;
const watchers=new Set<()=>void>();
const emit=()=>watchers.forEach(notify=>notify());
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();request=event as InstallEvent;emit()});
window.addEventListener('appinstalled',()=>{request=null;emit()});
export default function Install({lang}:{lang:Lang}){
 const [,refresh]=useState(0);
 const [instructions,setInstructions]=useState(false);
 const standalone=window.matchMedia('(display-mode: standalone)').matches;
 const label=word(lang,['Ilovani o‘rnatish','Установить приложение','Install app']);
 useEffect(()=>{const notify=()=>refresh(x=>x+1);watchers.add(notify);return()=>{watchers.delete(notify)}},[]);
 async function prompt(){
  if(!request){setInstructions(!instructions);return}
  const current=request;request=null;emit();
  try{await current.prompt();await current.userChoice}
  catch{setInstructions(true)}
 }
 if(standalone)return null;
 return <div className="pro-install"><button className="secondary" onClick={()=>void prompt()}><Download size={15}/>{label}</button>{instructions&&<p role="status">{word(lang,['Brauzer menyusida «Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish»ni tanlang.','В меню браузера выберите «Установить приложение» или «На экран Домой».','Use your browser menu to install the app or add it to your home screen.'])}</p>}</div>;
}
