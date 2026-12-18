
require('dotenv').config();
const express=require('express'),{Pool}=require('pg'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),cookieParser=require('cookie-parser'),path=require('path');
const app=express();app.use(express.json({limit:'2mb'}));app.use(cookieParser());
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
const q=(s,p)=>pool.query(s,p);
async function init(){
 await q(`create table if not exists users(id bigserial primary key,name text not null,username text not null unique,mobile text,password_hash text not null,role text not null default 'subscriber',status text not null default 'under_settlement',plan text default '50',plan_start timestamptz,plan_end timestamptz,receipt_ref text,created_at timestamptz default now())`);
 await q(`create table if not exists activity_log(id bigserial primary key,actor text,action text,target text,created_at timestamptz default now())`);
 const u=process.env.SUPER_ADMIN_USERNAME,p=process.env.SUPER_ADMIN_PASSWORD;
 if(u&&p){await q('insert into users(name,username,password_hash,role,status) values($1,$2,$3,$4,$5) on conflict (username) do update set password_hash=excluded.password_hash,role=$4,status=$5',['Super Admin',u.trim().toLowerCase(),await bcrypt.hash(p,12),'super_admin','active']);}
}
const pub=u=>({...u,password_hash:undefined,remaining_days:u.plan_end?Math.max(0,Math.ceil((new Date(u.plan_end)-Date.now())/86400000)):null});
function auth(req,res,next){try{req.user=jwt.verify(req.cookies.token,process.env.JWT_SECRET);next()}catch(e){res.status(401).json({error:'لازم تسجل دخول باليوزر نيم والباسورد'})}}
function admin(req,res,next){if(req.user.role!=='super_admin')return res.status(403).json({error:'للسوبر أدمن فقط'});next()}
app.post('/api/register',async(req,res)=>{const{name,username,mobile,password,confirm,plan}=req.body;
 if(!name||!username||!password||password!==confirm)return res.status(400).json({error:'اكتب كل البيانات والباسورد وتأكيده متطابقين'});
 try{await q('insert into users(name,username,mobile,password_hash,plan) values($1,$2,$3,$4,$5)',[name,username.trim().toLowerCase(),mobile,await bcrypt.hash(password,12),plan||'50']);
 res.json({ok:true,message:'تم التسجيل، حسابك تحت التسوية لحد موافقة الإدارة'});}catch(e){res.status(400).json({error:'اليوزر نيم مسجل قبل كده'})}});
app.post('/api/login',async(req,res)=>{const{username,password}=req.body;
 if(!username||!password)return res.status(400).json({error:'اكتب اليوزر نيم والباسورد'});
 const r=await q('select * from users where username=$1',[username.trim().toLowerCase()]);const u=r.rows[0];
 if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({error:'اليوزر نيم أو الباسورد غلط'});
 if(u.role!=='super_admin'){
  if(u.status==='suspended')return res.status(403).json({error:'حسابك معلق، تواصل مع الإدارة'});
  if(u.status==='stopped')return res.status(403).json({error:'حسابك موقوف، تواصل مع الإدارة'});
  if(u.status==='rejected')return res.status(403).json({error:'حسابك مرفوض'});
  if(u.plan_end&&new Date(u.plan_end)<new Date()){await q("update users set status='expired' where id=$1",[u.id]);return res.status(403).json({error:'اشتراكك انتهى، جدد عشان تدخل'});}
 }
 const token=jwt.sign({id:u.id,username:u.username,role:u.role},process.env.JWT_SECRET,{expiresIn:'12h'});
 res.cookie('token',token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:12*3600*1000});
 res.json({ok:true,user:pub(u)});});
app.post('/api/logout',(req,res)=>{res.clearCookie('token');res.json({ok:true})});
app.get('/api/me',auth,async(req,res)=>{const r=await q('select * from users where id=$1',[req.user.id]);if(!r.rows.length)return res.status(401).json({error:'سجل دخول'});res.json({user:pub(r.rows[0])})});
app.post('/api/change-password',auth,async(req,res)=>{const{oldPassword,newPassword,confirm}=req.body;
 if(!newPassword||newPassword!==confirm)return res.status(400).json({error:'الباسورد الجديد وتأكيده مش متطابقين'});
 const r=await q('select * from users where id=$1',[req.user.id]);const u=r.rows[0];
 if(!u||!(await bcrypt.compare(oldPassword||'',u.password_hash)))return res.status(401).json({error:'الباسورد الحالي غلط'});
 await q('update users set password_hash=$1 where id=$2',[await bcrypt.hash(newPassword,12),u.id]);res.json({ok:true,message:'اتغيرت كلمة السر بنجاح'})});
app.post('/api/receipt',auth,async(req,res)=>{await q("update users set receipt_ref=$1,status='under_settlement' where id=$2",[req.body.receipt_ref,req.user.id]);res.json({ok:true})});
app.get('/api/admin/users',auth,admin,async(req,res)=>{const r=await q("select * from users where role='subscriber' order by created_at desc");res.json({users:r.rows.map(pub)})});
app.get('/api/admin/logs',auth,admin,async(req,res)=>{const r=await q('select * from activity_log order by id desc limit 100');res.json({logs:r.rows})});
app.post('/api/admin/users/:id/:action',auth,admin,async(req,res)=>{const{id,action}=req.params,days=parseInt(req.body.days||30);
 if(action==='approve'||action==='activate')await q("update users set status='active',plan_start=now(),plan_end=now()+($1||' days')::interval where id=$2",[days,id]);
 else if(action==='extend')await q("update users set status='active',plan_end=greatest(coalesce(plan_end,now()),now())+($1||' days')::interval where id=$2",[days,id]);
 else if(['suspend','stop','reject'].includes(action))await q('update users set status=$1 where id=$2',[{suspend:'suspended',stop:'stopped',reject:'rejected'}[action],id]);
 else if(action==='reset-password'){if(!req.body.password)return res.status(400).json({error:'اكتب باسورد جديد'});await q('update users set password_hash=$1 where id=$2',[await bcrypt.hash(req.body.password,12),id]);}
 else if(action==='delete')await q('delete from users where id=$1',[id]);
 else return res.status(400).json({error:'إجراء غير معروف'});
 await q('insert into activity_log(actor,action,target) values($1,$2,$3)',[req.user.username,action,String(id)]);res.json({ok:true});});

let ready;module.exports=async(req,res)=>{try{if(!ready)ready=init();await ready;}catch(e){ready=null;console.error(e);return res.status(500).json({error:'مش قادر أوصل لقاعدة البيانات، راجع DATABASE_URL وباسورد Supabase'})}return app(req,res)};
