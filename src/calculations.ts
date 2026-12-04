export const calculate={
 area:(a:number,b:number)=>a*b,
 volume:(a:number,b:number,c:number)=>a*b*c,
 wall:(a:number,b:number,c:number)=>Math.max(0,a*b-c),
 brick:(a:number,b:number,c:number,d:number)=>Math.ceil(a/(b/1000*(c/1000))*(1+d/100)),
 concrete:(a:number,b:number,c:number,d:number)=>a*b*c*(1+d/100),
 cement:(a:number,b:number,c:number)=>Math.ceil(a*b/c),
 sand:(a:number,b:number,c:number)=>a*b/1000*(1+c/100),
 plaster:(a:number,b:number,c:number,d:number)=>a*b*c*(1+d/100),
 tile:(a:number,b:number,c:number,d:number)=>Math.ceil(a/(b*c/10000)*(1+d/100)),
 paint:(a:number,b:number,c:number,d:number)=>a*b/c*(1+d/100)
};
