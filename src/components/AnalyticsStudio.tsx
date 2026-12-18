"use client";
import {useEffect,useMemo,useState} from 'react';
import * as XLSX from 'xlsx';
import {BarChart,Bar,LineChart,Line,PieChart,Pie,Cell,AreaChart,Area,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts';
import {profile,groupBy,pivot,duplicates,quality} from '@/lib/analytics/engine';
const COLORS=['#102F46','#079D9A','#D6A63E','#2f80ed','#9b51e0','#eb5757'];
export default function AnalyticsStudio({section='dashboard'}:{section?:string}){
 const [rows,setRows]=useState<any[]>([]);
 const [fileName,setFileName]=useState('');
 const [sheets,setSheets]=useState<string[]>([]);
 const [wb,setWb]=useState<any>(null);
 const [sheet,setSheet]=useState('');
 const [group,setGroup]=useState('');
 const [value,setValue]=useState('');
 const [colF,setColF]=useState('');
 const [agg,setAgg]=useState('sum');
 const [chart,setChart]=useState('bar');
 const [filterCol,setFilterCol]=useState('');
 const [filterVal,setFilterVal]=useState('الكل');
 const [msg,setMsg]=useState('ارفع ملف Excel أو CSV، وترتيبك هيقرأ كل الشيتات والأعمدة ويحللها.');
 function setupCols(data:any[]){
  const cs=data.length?Object.keys(data[0]):[];
  setGroup(cs[0]||'');setColF(cs[1]||cs[0]||'');setFilterCol(cs[0]||'');
  const numeric=cs.find(c=>data.filter((r:any)=>r[c]!==''&&!isNaN(Number(String(r[c]).replace(/,/g,'')))).length>data.length/2);
  setValue(numeric||cs[cs.length-1]||'');
 }
 useEffect(()=>{
  try{
   const saved=JSON.parse(localStorage.getItem('tarteebk_last')||'null');
   if(saved&&saved.rows&&saved.rows.length){setRows(saved.rows);setFileName(saved.fileName||'');setupCols(saved.rows)}
  }catch(e){}
 },[]);
 const cols=rows.length?Object.keys(rows[0]):[];
 const filtered=useMemo(()=>(filterVal==='الكل'||!filterCol)?rows:rows.filter(r=>String(r[filterCol])===filterVal),[rows,filterCol,filterVal]);
 const filterOptions=useMemo(()=>filterCol?['الكل',...Array.from(new Set(rows.map(r=>String(r[filterCol]??''))))].slice(0,60):['الكل'],[rows,filterCol]);
 const prof=useMemo(()=>profile(filtered),[filtered]);
 const grouped=useMemo(()=>(group&&value)?groupBy(filtered,group,value,agg):[],[filtered,group,value,agg]);
 const piv=useMemo(()=>(group&&colF&&value)?pivot(filtered,group,colF,value,agg):null,[filtered,group,colF,value,agg]);
 const errors=useMemo(()=>filtered.reduce((a,r)=>a+Object.values(r).filter(v=>typeof v==='string'&&v.startsWith('#')).length,0),[filtered]);
 const total=grouped.reduce((a,x)=>a+x.value,0);
 function loadSheet(book:any,name:string,fn:string){
  setSheet(name);
  const data=XLSX.utils.sheet_to_json(book.Sheets[name],{defval:'',raw:false}) as any[];
  setRows(data);setupCols(data);setFilterVal('الكل');
  try{localStorage.setItem('tarteebk_last',JSON.stringify({rows:data.slice(0,5000),fileName:fn}))}catch(e){}
  setMsg('تمت قراءة شيت "'+name+'": '+data.length+' صف و'+(data.length?Object.keys(data[0]).length:0)+' عمود. تقريرك جاهز');
 }
 async function onFile(e:any){
  const f=e.target.files&&e.target.files[0];
  if(!f)return;
  setFileName(f.name);
  setMsg('تم رفع الملف بنجاح، وجارٍ قراءة كل الشيتات...');
  try{
   const book=XLSX.read(await f.arrayBuffer(),{cellFormula:true});
   setWb(book);setSheets(book.SheetNames);
   loadSheet(book,book.SheetNames[0],f.name);
  }catch(err){setMsg('تعذر قراءة الملف. تأكد إنه XLSX أو XLS أو CSV سليم وحاول تاني.')}
 }
 function exportExcel(){
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(filtered),'البيانات');
  if(piv)XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(piv.rows),'Pivot');
  XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(prof),'الملخص الإحصائي');
  XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(grouped),'الترتيب');
  XLSX.writeFile(book,'tarteebk-report.xlsx');
 }
 const card="bg-white rounded-[28px] shadow p-6";
 const show=(...s:string[])=>section==='dashboard'||s.indexOf(section)>=0;
 const kpis:[string,any][]=[['الصفوف',filtered.length],['الأعمدة',cols.length],['الشيتات',sheets.length||1],['المكررات',duplicates(filtered)],['أخطاء الصيغ',errors],['جودة البيانات %',quality(filtered)]];
 return (
  <div className="space-y-5 relative">
   <img src="/branding/logo.png" alt="" className="fixed inset-0 m-auto w-[520px] opacity-[.04] pointer-events-none"/>
   <div className={card+" border-r-8 border-[#079D9A] font-bold text-lg relative"}>{msg}</div>
   {show('upload') && (
    <section className={card+" border-4 border-dashed border-[#079D9A] text-center"}>
     <div className="text-6xl">📤</div>
     <h2 className="text-3xl font-black mt-2">ارفع ملف Excel أو CSV</h2>
     <p className="text-slate-500">{fileName||'XLSX / XLS / CSV — كل الشيتات هتتقرأ'}</p>
     <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} className="mt-4"/>
     {sheets.length>0 && (
      <div className="mt-4 flex gap-2 justify-center flex-wrap">
       {sheets.map(s=>(
        <button key={s} onClick={()=>loadSheet(wb,s,fileName)} className={"px-4 py-2 rounded-xl font-black "+(s===sheet?'bg-[#102F46] text-[#D6A63E]':'bg-[#F5F7FA]')}>{s}</button>))}
      </div>)}
    </section>)}
   {rows.length>0 && (
    <>
     <section className="grid md:grid-cols-3 lg:grid-cols-6 gap-4">
      {kpis.map(([k,v])=>(
       <div key={k} className={card}><p className="text-slate-500 font-bold">{k}</p><b className="text-4xl">{v}</b></div>))}
     </section>
     <section className={card}>
      <h2 className="text-2xl font-black mb-4">🎛️ إعدادات التحليل والفلاتر (Slicers)</h2>
      <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-3">
       <label className="font-bold">Rows / التجميع
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={group} onChange={e=>setGroup(e.target.value)}>{cols.map(c=><option key={c}>{c}</option>)}</select></label>
       <label className="font-bold">Columns
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={colF} onChange={e=>setColF(e.target.value)}>{cols.map(c=><option key={c}>{c}</option>)}</select></label>
       <label className="font-bold">Values
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={value} onChange={e=>setValue(e.target.value)}>{cols.map(c=><option key={c}>{c}</option>)}</select></label>
       <label className="font-bold">عمود الفلتر
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={filterCol} onChange={e=>{setFilterCol(e.target.value);setFilterVal('الكل')}}>{cols.map(c=><option key={c}>{c}</option>)}</select></label>
       <label className="font-bold">قيمة الفلتر
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={filterVal} onChange={e=>setFilterVal(e.target.value)}>{filterOptions.map(o=><option key={o}>{o}</option>)}</select></label>
       <label className="font-bold">Aggregation
        <select className="w-full border-2 rounded-2xl p-3 mt-1" value={agg} onChange={e=>setAgg(e.target.value)}>
         <option value="sum">Sum</option><option value="count">Count</option><option value="avg">Average</option><option value="min">Min</option><option value="max">Max</option>
        </select></label>
      </div>
     </section>
     {show('analysis','tables') && (
      <section className={card}>
       <h2 className="text-2xl font-black mb-3">الملخص الإحصائي لكل عمود</h2>
       <div className="overflow-auto">
        <table className="w-full text-center">
         <thead><tr className="bg-[#102F46] text-[#D6A63E]">
          {['العمود','النوع','العدد','الناقص','الفريد','الإجمالي','المتوسط','الأقل','الأعلى'].map(h=><th key={h} className="p-3">{h}</th>)}
         </tr></thead>
         <tbody>
          {prof.map(p=>(
           <tr key={p.column} className="border-b">
            <td className="p-3 font-black">{p.column}</td><td>{p.type==='number'?'رقم':'نص'}</td>
            <td>{p.count}</td><td className={p.missing?'text-red-600 font-black':''}>{p.missing}</td><td>{p.unique}</td>
            <td>{p.sum.toLocaleString()}</td><td>{p.avg.toFixed(2)}</td><td>{p.min.toLocaleString()}</td><td>{p.max.toLocaleString()}</td>
           </tr>))}
         </tbody>
        </table>
       </div>
      </section>)}
     {show('insights','reports') && grouped.length>0 && (
      <section className={card}>
       <h2 className="text-2xl font-black mb-3">💡 الاستنتاجات الذكية</h2>
       <ul className="space-y-2 text-lg leading-9 list-disc pr-6">
        <li>أعلى قيمة في <b>{group}</b> هي <b>{grouped[0].name}</b> بإجمالي <b>{grouped[0].value.toLocaleString()}</b> ({total?Math.round(grouped[0].value/total*100):0}% من الإجمالي).</li>
        <li>أقل قيمة هي <b>{grouped[grouped.length-1].name}</b> بإجمالي <b>{grouped[grouped.length-1].value.toLocaleString()}</b>.</li>
        <li>إجمالي <b>{value}</b> بعد الفلاتر: <b>{total.toLocaleString()}</b> على {filtered.length} صف.</li>
        <li>جودة البيانات <b>{quality(filtered)}%</b>، وفيه <b>{duplicates(filtered)}</b> صف مكرر و<b>{errors}</b> خطأ صيغة محتاج مراجعة.</li>
       </ul>
      </section>)}
     {show('charts','reports') && (
      <section className="grid lg:grid-cols-2 gap-5">
       <div className={card}>
        <h2 className="text-2xl font-black mb-3">🏆 أعلى 10 والنسب</h2>
        {grouped.slice(0,10).map((g,i)=>(
         <div key={g.name} className="my-3">
          <div className="flex justify-between font-bold"><span>{i+1}. {g.name}</span><span>{g.value.toLocaleString()} ({total?Math.round(g.value/total*100):0}%)</span></div>
          <div className="h-3 bg-slate-100 rounded-full mt-1">
           <div className="h-3 rounded-full bg-gradient-to-l from-[#079D9A] to-[#D6A63E]" style={{width:(grouped[0]?Math.max(2,g.value/grouped[0].value*100):0)+'%'}}/>
          </div>
         </div>))}
        <h3 className="font-black mt-5 mb-2">أقل 5</h3>
        {grouped.slice(-5).reverse().map(g=>(
         <div key={g.name} className="flex justify-between border-b py-2"><span>{g.name}</span><b>{g.value.toLocaleString()}</b></div>))}
       </div>
       <div className={card}>
        <div className="flex justify-between items-center mb-3">
         <h2 className="text-2xl font-black">الرسم البياني</h2>
         <select className="border-2 rounded-xl p-2 font-bold" value={chart} onChange={e=>setChart(e.target.value)}>
          <option value="bar">Bar</option><option value="line">Line</option><option value="area">Area</option><option value="pie">Pie / Donut</option>
         </select>
        </div>
        <div className="h-80">
         <ResponsiveContainer>
          {chart==='line' ? (
           <LineChart data={grouped.slice(0,20)}><XAxis dataKey="name"/><YAxis/><Tooltip/><Line dataKey="value" stroke="#079D9A" strokeWidth={4}/></LineChart>
          ) : chart==='area' ? (
           <AreaChart data={grouped.slice(0,20)}><XAxis dataKey="name"/><YAxis/><Tooltip/><Area dataKey="value" fill="#079D9A"/></AreaChart>
          ) : chart==='pie' ? (
           <PieChart><Pie data={grouped.slice(0,10)} dataKey="value" nameKey="name" innerRadius={60} outerRadius={110} label>
            {grouped.slice(0,10).map((_,i)=><Cell key={i} fill={COLORS[i%6]}/>)}
           </Pie><Tooltip/></PieChart>
          ) : (
           <BarChart data={grouped.slice(0,20)}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#079D9A" radius={[10,10,0,0]}/></BarChart>
          )}
         </ResponsiveContainer>
        </div>
       </div>
      </section>)}
     {show('pivot','reports') && piv && (
      <section className={card+" relative overflow-hidden"}>
       <div className="flex justify-between flex-wrap gap-3 relative">
        <h2 className="text-2xl font-black">🧮 Pivot Table — {group} × {colF}</h2>
        <div className="flex gap-2">
         <button onClick={exportExcel} className="bg-[#D6A63E] px-5 py-3 rounded-2xl font-black">تصدير Excel كامل</button>
         <button onClick={()=>window.print()} className="bg-[#102F46] text-white px-5 py-3 rounded-2xl font-black">PDF / طباعة</button>
        </div>
       </div>
       <div className="overflow-auto mt-4 relative">
        <table className="w-full text-center">
         <thead><tr className="bg-[#102F46] text-[#D6A63E]">
          <th className="p-3">{group}</th>
          {piv.cols.map(c=><th key={c} className="p-3">{c}</th>)}
          <th className="p-3">الإجمالي</th>
         </tr></thead>
         <tbody>
          {piv.rows.map((r,i)=>(
           <tr key={i} className="border-b hover:bg-[#F5F7FA]">
            <td className="p-3 font-black">{r[group]}</td>
            {piv.cols.map(c=><td key={c}>{Number(r[c]).toLocaleString()}</td>)}
            <td className="font-black text-[#079D9A]">{Number(r['الإجمالي']).toLocaleString()}</td>
           </tr>))}
         </tbody>
        </table>
       </div>
      </section>)}
     {show('tables','analysis') && (
      <section className={card}>
       <h2 className="text-2xl font-black mb-3">معاينة البيانات ({filtered.length} صف)</h2>
       <div className="overflow-auto max-h-[520px]">
        <table className="w-full text-center">
         <thead className="sticky top-0"><tr className="bg-[#102F46] text-white">{cols.map(c=><th key={c} className="p-3">{c}</th>)}</tr></thead>
         <tbody>
          {filtered.slice(0,200).map((r,i)=>(
           <tr key={i} className="border-b hover:bg-[#F5F7FA]">
            {cols.map(c=><td key={c} className={"p-2 "+(String(r[c]).startsWith('#')?'text-red-600 font-black':'')}>{String(r[c]??'')}</td>)}
           </tr>))}
         </tbody>
        </table>
       </div>
       {filtered.length>200 && <p className="text-slate-500 mt-2">بيعرض أول 200 صف للمعاينة، والتحليل والتصدير على كل الصفوف.</p>}
      </section>)}
    </>)}
   {rows.length===0 && section!=='upload' && section!=='dashboard' && (
    <div className={card+" text-center"}>
     <div className="text-6xl">📂</div>
     <h2 className="text-2xl font-black mt-3">لسه مفيش ملف متحلل</h2>
     <a href="/upload" className="inline-block mt-4 bg-[#D6A63E] px-8 py-4 rounded-2xl font-black">ارفع أول ملف</a>
    </div>)}
  </div>
 );
}
