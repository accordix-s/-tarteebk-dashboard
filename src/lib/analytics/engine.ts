export type Row=Record<string,any>;
export const num=(v:any)=>{const n=Number(String(v??'').replace(/,/g,''));return isNaN(n)?0:n};
export function profile(rows:Row[]){const cols=rows.length?Object.keys(rows[0]):[];
 return cols.map(c=>{const vals=rows.map(r=>r[c]);const nums=vals.map(num).filter((_,i)=>vals[i]!==''&&vals[i]!=null&&!isNaN(Number(String(vals[i]).replace(/,/g,''))));
 const missing=vals.filter(v=>v===''||v==null).length;const uniq=new Set(vals.map(String)).size;
 return {column:c,type:nums.length>rows.length*.6?'number':'text',count:vals.length-missing,missing,unique:uniq,sum:nums.reduce((a,b)=>a+b,0),avg:nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:0,min:nums.length?Math.min(...nums):0,max:nums.length?Math.max(...nums):0}})}
export function duplicates(rows:Row[]){const seen=new Map();let d=0;rows.forEach(r=>{const k=JSON.stringify(r);seen.has(k)?d++:seen.set(k,1)});return d}
export function groupBy(rows:Row[],g:string,v:string,agg='sum'){const m=new Map<string,number[]>();
 rows.forEach(r=>{const k=String(r[g]??'غير محدد');if(!m.has(k))m.set(k,[]);m.get(k)!.push(num(r[v]))});
 return [...m.entries()].map(([name,a])=>({name,value:agg==='count'?a.length:agg==='avg'?a.reduce((x,y)=>x+y,0)/(a.length||1):agg==='min'?Math.min(...a):agg==='max'?Math.max(...a):a.reduce((x,y)=>x+y,0),count:a.length})).sort((a,b)=>b.value-a.value)}
export function pivot(rows:Row[],rowF:string,colF:string,valF:string,agg='sum'){
 const cols=[...new Set(rows.map(r=>String(r[colF]??'غير محدد')))];
 const rowKeys=[...new Set(rows.map(r=>String(r[rowF]??'غير محدد')))];
 const calc=(a:number[])=>agg==='count'?a.length:agg==='avg'?a.reduce((x,y)=>x+y,0)/(a.length||1):agg==='min'?(a.length?Math.min(...a):0):agg==='max'?(a.length?Math.max(...a):0):a.reduce((x,y)=>x+y,0);
 return {cols,rows:rowKeys.map(rk=>{const o:any={[rowF]:rk};let total:number[]=[];
  cols.forEach(ck=>{const a=rows.filter(r=>String(r[rowF]??'غير محدد')===rk&&String(r[colF]??'غير محدد')===ck).map(r=>num(r[valF]));o[ck]=calc(a);total=total.concat(a)});
  o['الإجمالي']=calc(total);return o})}}
export function quality(rows:Row[]){if(!rows.length)return 0;const p=profile(rows);const cells=rows.length*p.length;const miss=p.reduce((a,x)=>a+x.missing,0);return Math.max(0,Math.round(100-(miss/cells*100)-(duplicates(rows)/rows.length*20)))}
