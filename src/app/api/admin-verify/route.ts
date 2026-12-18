import {NextResponse} from 'next/server';
import crypto from 'crypto';
export async function POST(req:Request){
 const {token}=await req.json();const secret=process.env.JWT_SECRET||'tarteebk';
 try{const [payload,sig]=String(token).split('.');
  const good=crypto.createHmac('sha256',secret).update(payload).digest('base64url');
  const data=JSON.parse(Buffer.from(payload,'base64url').toString());
  return NextResponse.json({ok:sig===good&&data.exp>Date.now()&&data.role==='super_admin'});
 }catch{return NextResponse.json({ok:false})}
}
