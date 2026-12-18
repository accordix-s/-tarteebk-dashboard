"use client";
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase/client';
const TABLES:any={users:'profiles',subscriptions:'subscriptions',payments:'payments',plans:'plans',coupons:'coupons',audit:'audit_logs'};
export default function AdminPanel({section='dashboard'}:{section?:string}){
 const [ok,setOk]=useState(false);const [rows,setRows]=useState<any[]>([]);const [msg,setMsg]=useState('');
 const [logo,setLogo]=useState('/branding/logo.png');const [wm,setWm]=useState(true);const [opacity,setOpacity]=useState(6);
 const [monthly,setMonthly]=useState(50);const [yearly,setYearly]=useState(300);
 useEffect(()=>{const t=localStorage.getItem('tarteebk_admin');
  setLogo(localStorage.getItem('tarteebk_logo')||'/branding/logo.png');
  if(t)fetch('/api/admin-verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:t})})
   .then(r=>r.json()).then(d=>setOk(!!d.ok));
  const table=TABLES[section];
  if(table)fetch('/api/admin-data',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({token:localStorage.getItem('tarteebk_admin'),table})}).then(r=>r.json())
   .then(d=>{if(!d.ok)setMsg('Supabase: '+(d.error||'خطأ'));else setRows(d.rows||[])});
 },[section]);
 async function setStatus(row:any,status:string){const table=TABLES[section];if(!table)return;
  const r=await fetch('/api/admin-data',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({token:localStorage.getItem('tarteebk_admin'),table,id:row.id,status})});
  const d=await r.json();const data={...(row.data||{}),status};
  if(!d.ok)setMsg(d.error||'خطأ');else{setRows(rows.map(x=>x.id===row.id?{...x,data}:x));setMsg('تم التحديث بنجاح ✅')}}
 function saveBranding(){localStorage.setItem('tarteebk_logo',logo);localStorage.setItem('tarteebk_watermark',wm?'1':'0');
  localStorage.setItem('tarteebk_wm_opacity',String(opacity));setMsg('تم حفظ الهوية، اللوجو هيتحدث في كل الصفحات ✅')}
 function savePlans(){localStorage.setItem('tarteebk_monthly',String(monthly));localStorage.setItem('tarteebk_yearly',String(yearly));setMsg('تم حفظ الأسعار ✅')}
 if(!ok)return <main dir="rtl" className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6" style={{fontFamily:'Cairo,sans-serif'}}>
  <div className="bg-white rounded-[28px] shadow p-10 text-center max-w-md">
   <img src="/branding/logo.png" className="h-36 mx-auto object-contain"/>
   <h1 className="text-2xl font-black text-[#102F46]">لوحة السوبر أدمن</h1>
   <p className="text-slate-600 mt-3">سجّل دخولك من الصفحة الرئيسية بيوزر وباسورد السوبر أدمن، وبعدين ارجع هنا.</p>
   <a href="/" className="inline-block mt-6 bg-[#D6A63E] px-8 py-4 rounded-2xl font-black">تسجيل الدخول</a></div></main>;
 const links=[['dashboard','الرئيسية'],['users','المستخدمون'],['subscriptions','الاشتراكات'],['payments','المدفوعات'],['plans','الباقات'],['coupons','الكوبونات'],['branding','الهوية واللوجو'],['settings','الإعدادات'],['audit','سجل العمليات']];
 return <div dir="rtl" className="min-h-screen bg-[#F5F7FA] text-[#102F46]" style={{fontFamily:'Cairo,sans-serif'}}>
  {wm&&<img src={logo} style={{opacity:opacity/100}} className="fixed inset-0 m-auto w-[520px] pointer-events-none"/>}
  <header className="bg-white shadow sticky top-0"><div className="max-w-7xl mx-auto flex items-center gap-4 p-3">
   <img src={logo} className="h-20 object-contain"/><b className="text-xl">سوبر أدمن TARTEEBK</b>
   <nav className="flex gap-3 flex-wrap font-bold">{links.map(([k,v])=>
    <a key={k} href={k==='dashboard'?'/admin':'/admin/'+k} className={section===k?'text-[#079D9A]':''}>{v}</a>)}</nav>
   <button className="mr-auto bg-red-50 text-red-600 px-4 py-2 rounded-xl font-black"
    onClick={()=>{localStorage.removeItem('tarteebk_admin');location.href='/'}}>خروج</button></div></header>
  <main className="max-w-7xl mx-auto p-6 relative">
   {msg&&<div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-4 font-bold">{msg}</div>}
   {section==='dashboard'&&<div className="grid md:grid-cols-4 gap-4">
    {[['إدارة المستخدمين','/admin/users'],['الاشتراكات','/admin/subscriptions'],['مراجعة المدفوعات','/admin/payments'],['الهوية واللوجو','/admin/branding']].map(([t,h])=>
     <a key={h} href={h} className="bg-white rounded-3xl p-8 shadow font-black text-xl">{t}</a>)}</div>}
   {section==='branding'&&<div className="bg-white rounded-[28px] p-8 shadow space-y-4">
    <h2 className="text-2xl font-black">الشعار والعلامة المائية</h2><img src={logo} className="h-32 object-contain"/>
    <input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(!f)return;
     const r=new FileReader();r.onload=()=>setLogo(String(r.result));r.readAsDataURL(f)}}/>
    <label className="flex gap-2 font-bold"><input type="checkbox" checked={wm} onChange={e=>setWm(e.target.checked)}/>تشغيل العلامة المائية</label>
    <label className="block font-bold">شفافية العلامة المائية {opacity}%
     <input type="range" min="0" max="30" value={opacity} onChange={e=>setOpacity(+e.target.value)} className="w-full"/></label>
    <button onClick={saveBranding} className="bg-[#079D9A] text-white px-8 py-4 rounded-2xl font-black">حفظ وتطبيق على كل الصفحات</button></div>}
   {section==='plans'&&<div className="bg-white rounded-[28px] p-8 shadow space-y-4">
    <h2 className="text-2xl font-black">أسعار الباقات</h2>
    <label className="block font-bold">الشهري (جنيه)<input type="number" value={monthly} onChange={e=>setMonthly(+e.target.value)} className="w-full border-2 rounded-2xl p-3"/></label>
    <label className="block font-bold">السنوي (جنيه)<input type="number" value={yearly} onChange={e=>setYearly(+e.target.value)} className="w-full border-2 rounded-2xl p-3"/></label>
    <button onClick={savePlans} className="bg-[#D6A63E] px-8 py-4 rounded-2xl font-black">حفظ الأسعار</button></div>}
   {TABLES[section]&&section!=='plans'&&<div className="bg-white rounded-[28px] p-6 shadow overflow-auto">
    <h2 className="text-2xl font-black mb-4">{links.find(l=>l[0]===section)?.[1]} ({rows.length})</h2>
    {!rows.length&&<p className="text-slate-500">لا توجد بيانات بعد في جدول {TABLES[section]}. أول ما مستخدم يسجل أو يدفع هيظهر هنا.</p>}
    <table className="w-full text-center"><thead><tr className="bg-[#102F46] text-[#D6A63E]">
     <th className="p-3">التاريخ</th><th>البيانات</th><th>الحالة</th><th>إجراءات</th></tr></thead>
     <tbody>{rows.map(r=><tr key={r.id} className="border-b">
      <td className="p-3">{new Date(r.created_at).toLocaleString('ar-EG')}</td>
      <td className="text-right text-sm max-w-md break-words">{JSON.stringify(r.data||{})}</td>
      <td className="font-black">{r.data?.status||'—'}</td>
      <td><div className="flex gap-2 justify-center flex-wrap">
       {['active','approved','suspended','rejected','stopped'].map(s=>
        <button key={s} onClick={()=>setStatus(r,s)} className="bg-[#F5F7FA] px-3 py-2 rounded-xl font-bold">{s}</button>)}
      </div></td></tr>)}</tbody></table></div>}
   {section==='settings'&&<div className="bg-white rounded-[28px] p-8 shadow">
    <h2 className="text-2xl font-black">الإعدادات العامة</h2>
    <p className="mt-3">الدفع: إنستاباي michealmofeed@instapay — التفعيل بعد مراجعة الإيصال من صفحة المدفوعات.</p>
    <p>حدود الرفع والتحليل والفترة التجريبية تُضبط من جدول platform_settings في Supabase.</p></div>}
  </main></div>}
