
import {NextResponse} from 'next/server';
import crypto from 'crypto';
import {createClient} from '@supabase/supabase-js';
const TABLES=['profiles','subscriptions','payments','plans','coupons','audit_logs'];
function isAdmin(token:string){try{const [p,s]=token.split('.');const secret=process.env.JWT_SECRET||'tarteebk';
 const good=crypto.createHmac('sha256',secret).update(p).digest('base64url');
 const d=JSON.parse(Buffer.from(p,'base64url').toString());
 return s===good&&d.exp>Date.now()&&d.role==='super_admin'}catch{return false}}
function db(){return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'')}
export async function POST(req:Request){
 const {token,table,id,status}=await req.json();
 if(!isAdmin(token||''))return NextResponse.json({ok:false,error:'unauthorized'},{status:401});
 if(!TABLES.includes(table))return NextResponse.json({ok:false,error:'bad table'},{status:400});
 if(id&&status){const {data:row}=await db().from(table).select('*').eq('id',id).single();
  const {error}=await db().from(table).update({data:{...(row?.data||{}),status}}).eq('id',id);
  return NextResponse.json({ok:!error,error:error?.message})}
 const {data,error}=await db().from(table).select('*').order('created_at',{ascending:false}).limit(200);
 return NextResponse.json({ok:!error,rows:data||[],error:error?.message});
}
