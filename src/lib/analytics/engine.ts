
export const num=(v:any)=>{const n=Number(String(v??'').replace(/,/g,''));return isNaN(n)?0:n};
const isNum=(v:any)=>v!==''&&v!==null&&v!==undefined&&!isNaN(Number(String(v).replace(/,/g,'')));
export function profile(rows:any[]){if(!rows.length)return[];
 return Object.keys(rows[0]).map(c=>{const vals=rows.map(r=>r[c]);
  const nums=vals.filter(isNum).map(num);
  return {column:c,type:nums.length>vals.length/2?'number':'text',count:vals.filter(v=>v!=='').length,
   missing:vals.filter(v=>v===''||v===null||v===undefined).length,unique:new Set(vals.map(String)).size,
   sum:nums.reduce((a,b)=>a+b,0),avg:nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:0,
   min:nums.length?Math.min(...nums):0,max:nums.length?Math.max(...nums):0}})}
function aggVal(vals:number[],agg:string){if(!vals.length)return 0;
 if(agg==='count')return vals.length;if(agg==='avg')return vals.reduce((a,b)=>a+b,0)/vals.length;
 if(agg==='min')return Math.min(...vals);if(agg==='max')return Math.max(...vals);
 return vals.reduce((a,b)=>a+b,0)}
export function groupBy(rows:any[],g:string,v:string,agg:string){const m=new Map<string,number[]>();
 rows.forEach(r=>{const k=String(r[g]??'غير محدد');if(!m.has(k))m.set(k,[]);m.get(k)!.push(num(r[v]))});
 return [...m.entries()].map(([name,vals])=>({name,value:aggVal(vals,agg)})).sort((a,b)=>b.value-a.value)}
export function pivot(rows:any[],g:string,c:string,v:string,agg:string){
 const cols=[...new Set(rows.map(r=>String(r[c]??'غير محدد')))].slice(0,30);
 const keys=[...new Set(rows.map(r=>String(r[g]??'غير محدد')))];
 const out=keys.map(k=>{const o:any={[g]:k};let total=0;
  cols.forEach(col=>{const vals=rows.filter(r=>String(r[g]??'غير محدد')===k&&String(r[c]??'غير محدد')===col).map(r=>num(r[v]));
   o[col]=aggVal(vals,agg);total+=o[col]});
  o['الإجمالي']=total;return o}).sort((a,b)=>b['الإجمالي']-a['الإجمالي']);
 return {cols,rows:out}}
export function duplicates(rows:any[]){const seen=new Set<string>();let d=0;
 rows.forEach(r=>{const k=JSON.stringify(r);if(seen.has(k))d++;else seen.add(k)});return d}
export function quality(rows:any[]){if(!rows.length)return 0;
 const cells=rows.flatMap(r=>Object.values(r));
 const filled=cells.filter(v=>v!==''&&v!==null&&v!==undefined).length;
 return Math.round(filled/cells.length*100)}
