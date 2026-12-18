import {NextResponse} from 'next/server';
import crypto from 'crypto';
export async function POST(req:Request){
 const {username,password}=await req.json();
 const u=process.env.SUPER_ADMIN_USERNAME||process.env.SUPER_ADMIN_EMAIL||'';
 const p=process.env.SUPER_ADMIN_PASSWORD||'';
 if(!u||!p) return NextResponse.json({ok:false,error:'SUPER_ADMIN env vars missing in Vercel'},{status:500});
 if(String(username).trim().toLowerCase()!==u.trim().toLowerCase()||password!==p)
  return NextResponse.json({ok:false,error:'بيانات السوبر أدمن غير صحيحة'},{status:401});
 const secret=process.env.JWT_SECRET||'tarteebk';
 const payload=Buffer.from(JSON.stringify({role:'super_admin',u,exp:Date.now()+86400000})).toString('base64url');
 const sig=crypto.createHmac('sha256',secret).update(payload).digest('base64url');
 return NextResponse.json({ok:true,token:payload+'.'+sig,role:'super_admin'});
}
