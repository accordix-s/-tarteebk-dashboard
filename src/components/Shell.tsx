"use client";
import {useState} from 'react';
const LINKS=[['/dashboard','🏠','لوحة التحكم'],['/upload','📤','رفع ملف'],['/analysis','📊','التحليل'],['/tables','🗂️','الجداول'],['/charts','📈','الرسوم البيانية'],['/pivot','🧮','Pivot Table'],['/reports','📄','التقارير'],['/insights','💡','الاستنتاجات'],['/files','📁','ملفاتي'],['/saved-reports','⭐','تقاريري'],['/subscriptions','👑','الاشتراك'],['/notifications','🔔','الإشعارات'],['/support','🛟','الدعم'],['/settings','⚙️','الإعدادات'],['/admin','🛡️','السوبر أدمن']];
export default function Shell({title,children}:{title:string,children:any}){
 const [open,setOpen]=useState(false);
 const logo=typeof window!=='undefined'?(localStorage.getItem('tarteebk_logo')||'/branding/logo.png'):'/branding/logo.png';
 return <div dir="rtl" className="min-h-screen bg-[#F5F7FA] text-[#102F46]" style={{fontFamily:'Cairo,sans-serif'}}>
  <aside onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)}
   className={`fixed top-0 right-0 h-full bg-white shadow-2xl z-40 transition-all duration-300 overflow-hidden ${open?'w-72':'w-[76px]'}`}>
   <div className="p-3 text-center"><img src={logo} className={`mx-auto object-contain transition-all ${open?'h-28':'h-14'}`}/>
   {open&&<b className="text-lg">TARTEEBK | ترتيبك</b>}</div>
   <nav className="px-2 space-y-1 overflow-y-auto h-[calc(100%-180px)]">
    {LINKS.map(([h,icon,label])=><a key={h} href={h}
     className="flex items-center gap-3 px-3 py-3 rounded-2xl font-bold hover:bg-[#079D9A] hover:text-white whitespace-nowrap">
     <span className="text-xl">{icon}</span>{open&&<span>{label}</span>}</a>)}
   </nav>
   <a href="/login" className="absolute bottom-4 right-3 left-3 text-center bg-red-50 text-red-600 py-3 rounded-2xl font-black">{open?'تسجيل الخروج':'🚪'}</a>
  </aside>
  <div className="mr-[76px]">
   <header className="bg-white shadow sticky top-0 z-30"><div className="flex items-center justify-between px-6 py-3">
    <h1 className="text-2xl font-black">{title}</h1>
    <div className="flex gap-2"><a href="/pricing" className="bg-[#F5F7FA] px-4 py-2 rounded-xl font-black">الأسعار</a>
    <a href="/upload" className="bg-[#D6A63E] px-4 py-2 rounded-xl font-black">+ تحليل جديد</a></div></div></header>
   <main className="p-5 max-w-[1400px] mx-auto">{children}</main>
  </div></div>}
