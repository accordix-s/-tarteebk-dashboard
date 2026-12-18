const FEATURES=[
 ['/images/feat-excel.jpg','تحليل Excel وCSV','قراءة كل الشيتات والأعمدة تلقائياً'],
 ['/images/feat-report.jpg','تقارير وبايفوت','Pivot وشارت وتصدير Excel وPDF'],
 ['/images/feat-bank.jpg','اكتشاف الأخطاء','تكرارات وقيم ناقصة وجودة بيانات'],
 ['/images/feat-admin.jpg','إدارة كاملة','اشتراكات ومدفوعات وصلاحيات']
];
export default function Landing(){
 return (
  <main dir="rtl" className="min-h-screen bg-[#F5F7FA] text-[#102F46]">
   <header className="bg-white shadow sticky top-0 z-30">
    <div className="max-w-7xl mx-auto flex items-center justify-between p-3">
     <img src="/branding/logo.png" alt="TARTEEBK" className="h-20 object-contain"/>
     <nav className="hidden md:flex gap-6 font-black">
      <a href="#features">المميزات</a><a href="/pricing">الأسعار</a><a href="/faq">الأسئلة الشائعة</a><a href="/contact">اتصل بنا</a>
     </nav>
     <div className="flex gap-2">
      <a href="/login" className="bg-[#102F46] text-white px-6 py-3 rounded-2xl font-black">دخول</a>
      <a href="/register" className="bg-[#D6A63E] px-6 py-3 rounded-2xl font-black">حساب جديد</a>
     </div>
    </div>
   </header>
   <section className="max-w-7xl mx-auto text-center p-10 relative">
    <img src="/branding/logo.png" alt="" className="absolute inset-0 m-auto w-[520px] opacity-[.05] pointer-events-none"/>
    <img src="/branding/logo.png" alt="TARTEEBK" className="h-52 mx-auto object-contain relative"/>
    <h1 className="text-5xl font-black relative">حوّل ملف Excel إلى تقارير احترافية بضغطة زر</h1>
    <p className="text-xl text-slate-600 mt-4 relative">جداول وبايفوت وشارت واستنتاجات ذكية، من غير ما تكون خبير Excel.</p>
    <div className="flex gap-3 justify-center mt-8 relative">
     <a href="/register" className="bg-[#079D9A] text-white px-10 py-4 rounded-2xl font-black text-lg">ابدأ الآن</a>
     <a href="/pricing" className="bg-white px-10 py-4 rounded-2xl font-black text-lg shadow">شوف الأسعار</a>
    </div>
    <img src="/images/hero.jpg" alt="" className="rounded-[32px] shadow-2xl mt-10 w-full max-h-[460px] object-cover relative"/>
   </section>
   <section id="features" className="max-w-7xl mx-auto grid md:grid-cols-4 gap-5 p-6">
    {FEATURES.map(([img,t,d])=>(
     <div key={t} className="bg-white rounded-[28px] shadow overflow-hidden">
      <img src={img} alt={t} className="h-44 w-full object-cover"/>
      <div className="p-5"><b className="text-xl">{t}</b><p className="text-slate-600 mt-2">{d}</p></div>
     </div>))}
   </section>
   <footer className="bg-[#102F46] text-white p-8 text-center">
    <img src="/branding/logo.png" alt="TARTEEBK" className="h-24 mx-auto object-contain"/>
    <div className="flex gap-4 justify-center font-bold flex-wrap">
     <a href="https://ipn.eg/S/michealmofeed/instapay/73dX8i" target="_blank">إنستاباي</a>
     <a href="https://whatsapp.com/channel/0029VbD6IaIBPzjSW4LDoZ3h" target="_blank">قناة واتساب</a>
     <a href="https://www.facebook.com/share/19DLVVNZwt/?mibextid=wwXIfr" target="_blank">فيسبوك</a>
     <a href="/terms">الشروط</a><a href="/privacy">الخصوصية</a>
    </div>
   </footer>
  </main>
 );
}
