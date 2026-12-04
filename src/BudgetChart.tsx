import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {fmt} from './model';

export default function BudgetChart({timeline}:{timeline:{date:string;amount:number}[]}){
 return <ResponsiveContainer width="100%" height="100%"><AreaChart data={timeline} margin={{left:0,right:12,top:12,bottom:0}}><CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="4 4"/><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{fill:'var(--muted)',fontSize:11}}/><YAxis width={55} tickFormatter={n=>fmt(n/1e6)+'M'} tickLine={false} axisLine={false} tick={{fill:'var(--muted)',fontSize:11}}/><Tooltip formatter={n=>[fmt(Number(n))+' UZS','UZS']}/><Area isAnimationActive={false} type="monotone" dataKey="amount" stroke="#e8662b" fill="#e8662b" fillOpacity={.10} strokeWidth={2.5} dot={{r:3}}/></AreaChart></ResponsiveContainer>;
}
