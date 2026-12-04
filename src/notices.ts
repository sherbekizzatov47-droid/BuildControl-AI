import {useEffect,useState} from 'react';
import {api} from './model';
import type {Notice} from './proModel';

export function useProjectNotices(projectId:number,userId:number,revision:unknown){
 const [state,setState]=useState<{key:string;items:Notice[];loading:boolean;failed:boolean}>({key:'',items:[],loading:Boolean(projectId),failed:false});
 const [reload,retry]=useState(0);
 const key=projectId+':'+userId;
 const path='/projects/'+projectId+'/pro/notifications';
 useEffect(()=>{
  if(!projectId||!userId)return;
  let current=true;
  async function load(){
   try{const items=await api<Notice[]>(path);if(current)setState({key,items,loading:false,failed:false})}
   catch{if(current)setState(previous=>({key,items:previous.key===key?previous.items:[],loading:false,failed:true}))}
  }
  void load();
  const interval=setInterval(()=>{if(!document.hidden)void load()},60000);
  return()=>{current=false;clearInterval(interval)};
 },[projectId,userId,revision,reload,path,key]);
 async function mark(keys:string[]){
  if(!keys.length)return;
  await api(path+'/read','PUT',{keys});
  const marked=new Set(keys);
  setState(prev=>prev.key===key?{...prev,items:prev.items.map(item=>marked.has(item.key)?{...item,read:true}:item)}:prev);
  retry(n=>n+1);
 }
 return {...(state.key===key?state:{key,items:[],loading:Boolean(projectId&&userId),failed:false}),mark,retry:()=>retry(n=>n+1)};
}
