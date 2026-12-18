
import {NextResponse} from 'next/server';
export async function POST(req:Request){
 const {username,password}=await req.json();
 const ok=username===process.env.SUPER_ADMIN_USERNAME&&password===process.env.SUPER_ADMIN_PASSWORD&&!!password;
 if(!ok)return NextResponse.json({ok:false},{status:401});
 return NextResponse.json({ok:true,token:Buffer.from(username+':'+Date.now()).toString('base64')});
}
