"use client";
import {useMemo,useState} from 'react';
import * as XLSX from 'xlsx';
import {BarChart,Bar,LineChart,Line,PieChart,Pie,Cell,AreaChart,Area,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts';
import {profile,groupBy,pivot,duplicates,quality} from '@/lib/analytics/engine';
import {supabase} from '@/lib/supabase/client';
const COLORS=['#102F46','#079D9A','#D6A63E','#2f80ed','#9b51e0'];
export default function AnalyticsStudio(){
 const [rows,setRows]=useState<any[]>([]);const [fileName,setFileName]=useState('');const [sheets,setSheets]=useState<string[]>([]);const [wb,setWb]=useState<any>(null);
 const [group,setGroup]=useState('');const [value,setValue]=useState('');const [colF,setColF]=useState('');const [agg,setAgg]=useState('sum');const [chart,setChart]=useState('bar');
 const [msg,setMsg]=useState('أهلاً بك في ترتيبك! ارفع ملف Excel أو CSV ودع ترتيبك يحلله.');
 const [email,setEmail]=useState('');const [pass,setPass]=useState('');const [showPass,setShowPass]=useState(false);const [name,setName]=useState('');const [mobile,setMobile]=useState('');const [plan,setPlan]=useState('monthly');const [user,setUser]=useState<any>(null);
 const cols=rows.length?Object.keys(rows[0]):[];const prof=useMemo(()=>profile(rows),[rows]);
 const grouped=useMemo(()=>group&&value?groupBy(rows,group,value,agg):[],[rows,group,value,agg]);
 const piv=useMemo(()=>group&&colF&&value?pivot(rows,group,colF,value,agg):null,[rows,group,colF,value,agg]);
 function loadSheet(book:any,name:string){const data=XLSX.utils.sheet_to_json(book.Sheets[name],{defval:''});setRows(data as any[]);
  const cs=data.length?Object.keys(data[0] as any):[];setGroup(cs[0]||'');setColF(cs[1]||cs[0]||'');
  const numeric=cs.find(c=>data.some((r:any)=>!isNaN(Number(String(r[c]).replace(/,/g,'')))&&r[c]!==''));setValue(numeric||cs[cs.length-1]||'');
  setMsg('أصبح تقريرك جاهزاً! يمكنك استعراض الجداول والرسوم والبايفوت.')}
 async function onFile(e:any){const f=e.target.files?.[0];if(!f)return;setFileName(f.name);setMsg('تم رفع الملف بنجاح، وجارٍ تجهيزه للتحليل.');
  try{const buf=await f.arrayBuffer();const book=XLSX.read(buf);setWb(book);setSheets(book.SheetNames);loadSheet(book,book.SheetNames[0]);
   const {data:{user:u}}=await supabase.auth.getUser();if(u)await supabase.from('user_files').insert({user_id:u.id,file_name:f.name,file_size:f.size,status:'analyzed',rows_count:rows.length});
  }catch{setMsg('تعذر إكمال تحليل الملف. يرجى مراجعة تنسيق البيانات والمحاولة مرة أخرى.')}}
 function exportExcel(){const ws=XLSX.utils.json_to_sheet(piv?piv.rows:rows);const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,ws,'TARTEEBK');XLSX.writeFile(book,'tarteebk-report.xlsx')}
 async function auth(mode:string){
  if(mode==='in'){try{const r=await fetch('/api/admin-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:email,password:pass})});
   const d=await r.json();if(d.ok){localStorage.setItem('tarteebk_admin',d.token);setMsg('أهلاً بك يا سوبر أدمن 👑 جارٍ تحويلك للوحة الإدارة');setTimeout(()=>location.href='/admin',700);return}}catch{}}
  const fn=mode==='up'?supabase.auth.signUp({email,password:pass,options:{data:{name,mobile,plan}}}):supabase.auth.signInWithPassword({email,password:pass});
  const {data,error}=await fn;if(error)setMsg(error.message);else{setUser(data.user);setMsg(mode==='up'?'أهلاً بك في ترتيبك! تم إنشاء حسابك، ادفع بإنستاباي وارفع الإيصال للتفعيل.':'مرحباً بك في ترتيبك!')}}
 async function forgot(){if(!email){setMsg('اكتب بريدك الإلكتروني الأول');return}
  const {error}=await supabase.auth.resetPasswordForEmail(email);setMsg(error?error.message:'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك ✅')}
 const total=grouped.reduce((a,x)=>a+x.value,0);
 return <div dir="rtl" className="min-h-screen bg-[#F5F7FA] text-[#102F46]" style={{fontFamily:'Cairo,sans-serif'}}>
  <header className="bg-white shadow sticky top-0 z-10"><div className="max-w-7xl mx-auto flex items-center justify-between p-3">
   <img src="/branding/logo.png" className="h-20 object-contain" alt="TARTEEBK"/>
   <nav className="hidden md:flex gap-5 font-bold"><a href="#dash">لوحة التحكم</a><a href="#upload">رفع ملف</a><a href="#reports">التقارير</a><a href="#pivot">Pivot</a><a href="#pricing">الأسعار</a><a href="#admin">السوبر أدمن</a></nav>
   <a className="bg-[#D6A63E] px-5 py-3 rounded-2xl font-black" href="https://ipn.eg/S/michealmofeed/instapay/73dX8i" target="_blank">اشترك بإنستاباي</a></div></header>
  <main className="max-w-7xl mx-auto p-5 space-y-6">
   <section className="bg-white rounded-[28px] p-8 shadow text-center relative overflow-hidden">
    <img src="/branding/logo.png" className="absolute inset-0 m-auto w-[420px] opacity-[.06] pointer-events-none"/>
    <img src="/branding/logo.png" className="h-44 mx-auto object-contain relative"/>
    <h1 className="text-4xl font-black relative">ترتيبك للتحليلات | TARTEEBK ANALYTICS</h1>
    <p className="text-lg text-slate-600 relative">{msg}</p>
    <div className="grid md:grid-cols-3 gap-3 max-w-3xl mx-auto mt-5 relative">
     <input className="border-2 rounded-2xl p-3" placeholder="الاسم (للحساب الجديد)" value={name} onChange={e=>setName(e.target.value)}/>
     <input className="border-2 rounded-2xl p-3" placeholder="رقم الموبايل" value={mobile} onChange={e=>setMobile(e.target.value)}/>
     <select className="border-2 rounded-2xl p-3" value={plan} onChange={e=>setPlan(e.target.value)}><option value="monthly">شهري 50 جنيه</option><option value="yearly">سنوي 300 جنيه</option></select>
     <input className="border-2 rounded-2xl p-3" placeholder="البريد الإلكتروني / يوزر السوبر أدمن" value={email} onChange={e=>setEmail(e.target.value)}/>
     <div className="relative"><input type={showPass?'text':'password'} className="w-full border-2 rounded-2xl p-3" placeholder="كلمة المرور" value={pass} onChange={e=>setPass(e.target.value)}/>
     <button type="button" onClick={()=>setShowPass(!showPass)} className="absolute left-3 top-3">{showPass?'🙈':'👁️'}</button></div>
     <div className="flex gap-2"><button onClick={()=>auth('in')} className="flex-1 bg-[#102F46] text-white rounded-2xl font-black">دخول</button>
     <button onClick={()=>auth('up')} className="flex-1 bg-[#079D9A] text-white rounded-2xl font-black">حساب جديد</button></div>
     <button onClick={forgot} className="text-[#079D9A] font-black">نسيت كلمة المرور؟</button></div>
   </section>
   <section id="upload" className="bg-white rounded-[28px] p-8 shadow border-4 border-dashed border-[#079D9A] text-center">
    <h2 className="text-3xl font-black">ارفع ملف Excel أو CSV</h2><p>{fileName||'XLSX / XLS / CSV'}</p>
    <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} className="mt-4"/>
    {sheets.length>1&&<select className="border rounded-xl p-2 mr-3" onChange={e=>loadSheet(wb,e.target.value)}>{sheets.map(s=><option key={s}>{s}</option>)}</select>}
   </section>
   <section id="dash" className="grid md:grid-cols-4 gap-4">
    {[['الصفوف',rows.length],['الأعمدة',cols.length],['المكررات',duplicates(rows)],['جودة البيانات %',quality(rows)]].map(([k,v])=>
     <div key={k as string} className="bg-white rounded-3xl p-6 shadow"><p className="text-slate-500">{k}</p><b className="text-4xl">{v as any}</b></div>)}
   </section>
   {!!rows.length&&<>
   <section className="bg-white rounded-[28px] p-6 shadow"><h2 className="text-2xl font-black mb-4">إعدادات التحليل والبايفوت</h2>
    <div className="grid md:grid-cols-5 gap-3">
     {[['Rows / التجميع',group,setGroup],['Columns',colF,setColF],['Values',value,setValue]].map(([label,val,set]:any)=>
      <label key={label}>{label}<select className="w-full border-2 rounded-2xl p-3" value={val} onChange={e=>set(e.target.value)}>{cols.map(c=><option key={c}>{c}</option>)}</select></label>)}
     <label>Aggregation<select className="w-full border-2 rounded-2xl p-3" value={agg} onChange={e=>setAgg(e.target.value)}>
      <option value="sum">Sum</option><option value="count">Count</option><option value="avg">Average</option><option value="min">Min</option><option value="max">Max</option></select></label>
     <label>نوع الشارت<select className="w-full border-2 rounded-2xl p-3" value={chart} onChange={e=>setChart(e.target.value)}>
      <option value="bar">Bar</option><option value="line">Line</option><option value="area">Area</option><option value="pie">Pie / Donut</option></select></label>
    </div></section>
   <section className="bg-white rounded-[28px] p-6 shadow"><h2 className="text-2xl font-black">الملخص الإحصائي</h2>
    <div className="overflow-auto"><table className="w-full text-center"><thead><tr className="bg-[#102F46] text-[#D6A63E]">{['العمود','النوع','العدد','الناقص','الفريد','الإجمالي','المتوسط','الأقل','الأعلى'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
    <tbody>{prof.map(p=><tr key={p.column} className="border-b"><td className="p-3 font-bold">{p.column}</td><td>{p.type}</td><td>{p.count}</td><td>{p.missing}</td><td>{p.unique}</td><td>{p.sum.toLocaleString()}</td><td>{p.avg.toFixed(2)}</td><td>{p.min}</td><td>{p.max}</td></tr>)}</tbody></table></div></section>
   <section id="reports" className="grid lg:grid-cols-2 gap-5">
    <div className="bg-white rounded-[28px] p-6 shadow"><h2 className="text-2xl font-black">أعلى 10 / الترتيب والنسب</h2>
     {grouped.slice(0,10).map((g,i)=><div key={g.name} className="my-3"><div className="flex justify-between"><b>{i+1}. {g.name}</b><span>{g.value.toLocaleString()} ({total?Math.round(g.value/total*100):0}%)</span></div>
      <div className="h-3 bg-slate-100 rounded-full"><div className="h-3 rounded-full bg-gradient-to-l from-[#079D9A] to-[#D6A63E]" style={{width:`${grouped[0]?g.value/grouped[0].value*100:0}%`}}/></div></div>)}
    </div>
    <div className="bg-white rounded-[28px] p-6 shadow"><h2 className="text-2xl font-black">الرسم البياني</h2><div className="h-80"><ResponsiveContainer>
     {chart==='line'?<LineChart data={grouped}><XAxis dataKey="name"/><YAxis/><Tooltip/><Line dataKey="value" stroke="#079D9A" strokeWidth={4}/></LineChart>:
      chart==='area'?<AreaChart data={grouped}><XAxis dataKey="name"/><YAxis/><Tooltip/><Area dataKey="value" fill="#079D9A"/></AreaChart>:
      chart==='pie'?<PieChart><Pie data={grouped} dataKey="value" nameKey="name" innerRadius={60} outerRadius={110} label>{grouped.map((_,i)=><Cell key={i} fill={COLORS[i%5]}/>)}</Pie><Tooltip/></PieChart>:
      <BarChart data={grouped}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#079D9A" radius={[10,10,0,0]}/></BarChart>}
    </ResponsiveContainer></div></div></section>
   <section id="pivot" className="bg-white rounded-[28px] p-6 shadow relative overflow-hidden">
    <img src="/branding/logo.png" className="absolute inset-0 m-auto w-[500px] opacity-[.05] pointer-events-none"/>
    <div className="flex justify-between relative"><h2 className="text-2xl font-black">Pivot Table</h2>
    <div className="flex gap-2"><button onClick={exportExcel} className="bg-[#D6A63E] px-5 py-3 rounded-2xl font-black">تصدير Excel</button>
    <button onClick={()=>window.print()} className="bg-[#102F46] text-white px-5 py-3 rounded-2xl font-black">PDF / طباعة</button></div></div>
    <div className="overflow-auto relative"><table className="w-full text-center"><thead><tr className="bg-[#102F46] text-[#D6A63E]"><th className="p-3">{group}</th>{piv?.cols.map(c=><th key={c} className="p-3">{c}</th>)}<th>الإجمالي</th></tr></thead>
    <tbody>{piv?.rows.map((r,i)=><tr key={i} className="border-b"><td className="p-3 font-bold">{r[group]}</td>{piv.cols.map(c=><td key={c}>{Number(r[c]).toLocaleString()}</td>)}<td className="font-black">{Number(r['الإجمالي']).toLocaleString()}</td></tr>)}</tbody></table></div>
   </section>
   <section className="bg-white rounded-[28px] p-6 shadow"><h2 className="text-2xl font-black">معاينة البيانات</h2><div className="overflow-auto max-h-96">
    <table className="w-full text-center"><thead><tr className="bg-[#102F46] text-white">{cols.map(c=><th key={c} className="p-3">{c}</th>)}</tr></thead>
    <tbody>{rows.slice(0,100).map((r,i)=><tr key={i} className="border-b">{cols.map(c=><td key={c} className="p-2">{String(r[c]??'')}</td>)}</tr>)}</tbody></table></div></section></>}
   <section id="pricing" className="grid md:grid-cols-2 gap-5">
    {[['شهري','50 جنيه'],['سنوي 👑','300 جنيه']].map(([k,v])=><div key={k} className="bg-white rounded-[28px] p-8 shadow text-center"><h3 className="font-black text-xl">{k}</h3><p className="text-5xl font-black my-4">{v}</p>
     <p>كل التحليلات والتقارير والبايفوت والتصدير</p><a href="https://ipn.eg/S/michealmofeed/instapay/73dX8i" target="_blank" className="inline-block mt-5 bg-[#D6A63E] px-8 py-4 rounded-2xl font-black">ادفع بإنستاباي michealmofeed@instapay</a></div>)}
   </section>
   <section id="admin" className="bg-[#102F46] text-white rounded-[28px] p-8 shadow"><h2 className="text-3xl font-black">لوحة السوبر أدمن</h2>
    <p className="mt-3">إدارة المستخدمين والاشتراكات والمدفوعات والباقات والكوبونات والشعار والهوية والإشعارات والدعم وسجل العمليات، وكلها محمية بـ RLS وصلاحيات الخادم في Supabase.</p>
    <div className="flex gap-3 mt-5 flex-wrap"><a className="bg-[#079D9A] px-5 py-3 rounded-2xl font-black" href="https://whatsapp.com/channel/0029VbD6IaIBPzjSW4LDoZ3h" target="_blank">قناة واتساب</a>
    <a className="bg-white text-[#102F46] px-5 py-3 rounded-2xl font-black" href="https://www.facebook.com/share/19DLVVNZwt/?mibextid=wwXIfr" target="_blank">فيسبوك</a></div></section>
  </main></div>}
