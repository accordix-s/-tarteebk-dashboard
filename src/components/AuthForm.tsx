"use client";
import {useState} from 'react';
import {supabase} from '@/lib/supabase/client';
export default function AuthForm({mode}:{mode:'login'|'register'|'forgot'|'reset'}){
 const [email,setEmail]=useState('');const [pass,setPass]=useState('');const [pass2,setPass2]=useState('');
 const [name,setName]=useState('');const [mobile,setMobile]=useState('');const [plan,setPlan]=useState('monthly');
 const [show,setShow]=useState(false);const [msg,setMsg]=useState('');
 const titles:any={login:'تسجيل الدخول',register:'إنشاء حساب جديد',forgot:'نسيت كلمة المرور',reset:'تعيين كلمة مرور جديدة'};
 async function submit(){
  if(mode==='login'){
   try{
    const r=await fetch('/api/admin-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:email,password:pass})});
    const d=await r.json();
    if(d.ok){localStorage.setItem('tarteebk_admin',d.token);setMsg('أهلاً بك يا سوبر أدمن');setTimeout(()=>{location.href='/admin'},600);return}
   }catch(e){}
   const {error}=await supabase.auth.signInWithPassword({email,password:pass});
   if(error){setMsg('بيانات الدخول غير صحيحة أو الحساب غير مفعّل بعد.')}
   else{setMsg('مرحباً بك في ترتيبك!');setTimeout(()=>{location.href='/dashboard'},600)}
  }
  if(mode==='register'){
   if(pass!==pass2){setMsg('كلمتا المرور غير متطابقتين');return}
   const {error}=await supabase.auth.signUp({email,password:pass,options:{data:{name:name,mobile:mobile,plan:plan}}});
   setMsg(error?error.message:'أهلاً بك في ترتيبك! تم إنشاء حسابك، ادفع بإنستاباي وسيتم تفعيلك بعد مراجعة الإيصال.');
  }
  if(mode==='forgot'){
   const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/reset-password'});
   setMsg(error?error.message:'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك');
  }
  if(mode==='reset'){
   if(pass!==pass2){setMsg('كلمتا المرور غير متطابقتين');return}
   const {error}=await supabase.auth.updateUser({password:pass});
   setMsg(error?error.message:'تم تغيير كلمة المرور بنجاح');
   if(!error){setTimeout(()=>{location.href='/login'},800)}
  }
 }
 const input="w-full border-2 rounded-2xl p-4 bg-white";
 return (
  <main dir="rtl" className="min-h-screen bg-gradient-to-b from-[#102F46] to-[#079D9A] flex items-center justify-center p-5" style={{fontFamily:'Cairo,sans-serif'}}>
   <div className="bg-[#F5F7FA] rounded-[32px] shadow-2xl p-8 w-full max-w-md text-center relative overflow-hidden">
    <img src="/branding/logo.png" alt="" className="absolute inset-0 m-auto w-[340px] opacity-[.05] pointer-events-none"/>
    <img src="/branding/logo.png" alt="TARTEEBK" className="h-36 mx-auto object-contain relative"/>
    <h1 className="text-3xl font-black text-[#102F46] relative">{titles[mode]}</h1>
    <p className="text-slate-600 relative">ترتيبك للتحليلات | TARTEEBK</p>
    <div className="space-y-3 mt-6 relative text-right">
     {mode==='register' && (
      <>
       <input className={input} placeholder="الاسم بالكامل" value={name} onChange={e=>setName(e.target.value)}/>
       <input className={input} placeholder="رقم الموبايل" value={mobile} onChange={e=>setMobile(e.target.value)}/>
       <select className={input} value={plan} onChange={e=>setPlan(e.target.value)}>
        <option value="monthly">شهري — 50 جنيه</option>
        <option value="yearly">سنوي — 300 جنيه</option>
       </select>
      </>
     )}
     {mode!=='reset' && <input className={input} placeholder={mode==='login'?'البريد الإلكتروني / يوزر السوبر أدمن':'البريد الإلكتروني'} value={email} onChange={e=>setEmail(e.target.value)}/>}
     {mode!=='forgot' && (
      <div className="relative">
       <input type={show?'text':'password'} className={input} placeholder="كلمة المرور" value={pass} onChange={e=>setPass(e.target.value)}/>
       <button type="button" onClick={()=>setShow(!show)} className="absolute left-4 top-4">{show?'🙈':'👁️'}</button>
      </div>
     )}
     {(mode==='register'||mode==='reset') && <input type="password" className={input} placeholder="تأكيد كلمة المرور" value={pass2} onChange={e=>setPass2(e.target.value)}/>}
     <button onClick={submit} className="w-full bg-[#D6A63E] py-4 rounded-2xl font-black text-lg">{titles[mode]}</button>
     {msg && <div className="bg-white border rounded-2xl p-3 font-bold text-center">{msg}</div>}
     <div className="flex justify-between font-bold text-[#079D9A] pt-2">
      {mode!=='login' && <a href="/login">عندي حساب</a>}
      {mode==='login' && <><a href="/register">إنشاء حساب</a><a href="/forgot-password">نسيت كلمة المرور؟</a></>}
      <a href="/">الرئيسية</a>
     </div>
    </div>
   </div>
  </main>
 );
}
