"use client";
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase/client';
export default function AdminPanel(){
 const [users,setUsers]=useState<any[]>([]);
 const [msg,setMsg]=useState('جارٍ تحميل المشتركين...');
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  if(!localStorage.getItem('tarteebk_admin')){setMsg('سجل دخولك كسوبر أدمن من صفحة الدخول الأول.');return}
  setAllowed(true);
  supabase.from('users').select('*').then(({data,error}:any)=>{
   if(error){setMsg('تعذر قراءة جدول users: '+error.message)}
   else{setUsers(data||[]);setMsg('عدد المشتركين: '+((data||[]).length))}
  });
 },[]);
 async function setStatus(u:any,status:string){
  const {error}=await supabase.from('users').update({status:status}).eq('id',u.id);
  if(error){setMsg('تعذر التحديث: '+error.message);return}
  setUsers(users.map(x=>x.id===u.id?{...x,status:status}:x));
  setMsg('تم تحديث حالة '+(u.email||u.id)+' إلى '+status);
 }
 if(!allowed){
  return <div className="bg-white rounded-[28px] shadow p-8 text-center">
   <div className="text-6xl">🛡️</div>
   <h2 className="text-2xl font-black mt-3">{msg}</h2>
   <a href="/login" className="inline-block mt-4 bg-[#D6A63E] px-8 py-4 rounded-2xl font-black">تسجيل الدخول</a>
  </div>;
 }
 return (
  <div className="space-y-5">
   <div className="bg-white rounded-[28px] shadow p-6 font-bold text-lg border-r-8 border-[#D6A63E]">{msg}</div>
   <div className="bg-white rounded-[28px] shadow p-6 overflow-auto">
    <h2 className="text-2xl font-black mb-4">المشتركون</h2>
    <table className="w-full text-center">
     <thead><tr className="bg-[#102F46] text-[#D6A63E]">
      <th className="p-3">البريد</th><th className="p-3">الباقة</th><th className="p-3">الحالة</th><th className="p-3">الانتهاء</th><th className="p-3">إجراءات</th>
     </tr></thead>
     <tbody>
      {users.map(u=>(
       <tr key={u.id} className="border-b">
        <td className="p-3 font-bold">{u.email||'-'}</td>
        <td>{u.plan||'-'}</td>
        <td>{u.status||'-'}</td>
        <td>{u.expires_at||u.subscription_end||'-'}</td>
        <td className="p-2">
         <div className="flex gap-1 justify-center flex-wrap">
          <button onClick={()=>setStatus(u,'active')} className="bg-[#079D9A] text-white px-3 py-1 rounded-lg font-bold">تفعيل</button>
          <button onClick={()=>setStatus(u,'suspended')} className="bg-[#D6A63E] px-3 py-1 rounded-lg font-bold">إيقاف</button>
          <button onClick={()=>setStatus(u,'rejected')} className="bg-red-500 text-white px-3 py-1 rounded-lg font-bold">رفض</button>
         </div>
        </td>
       </tr>))}
     </tbody>
    </table>
    {users.length===0 && <p className="text-slate-500 mt-4">لسه مفيش مشتركين مسجلين في جدول users.</p>}
   </div>
  </div>
 );
}
