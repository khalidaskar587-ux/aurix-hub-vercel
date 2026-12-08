const L=require('./_lib');
const ip=r=>(r.headers['x-forwarded-for']||'').split(',')[0].trim()||'x';
module.exports=L.wrap(async(req,res,b)=>{
const a=b.action;
if(a==='me')return{user:await L.user(req)};
if(a==='logout'){L.cookie(req,res,'',0);return{}}
const email=String(b.email||'').trim().toLowerCase(),pw=String(b.password||'');
if(!/^\S+@\S+\.\S+$/.test(email)||email.length>120)throw L.E(400,'بريد غير صحيح');
if(pw.length<8||pw.length>100)throw L.E(400,'كلمة السر 8 أحرف على الأقل');
if(a==='signup'){
 const name=String(b.name||'').trim().slice(0,60);if(!name)throw L.E(400,'اكتب اسمك');
 await L.limit('su|'+ip(req),10,60);await L.hit('su|'+ip(req));
 if((await L.q('SELECT 1 FROM users WHERE email=$1',[email])).length)throw L.E(409,'هذا البريد مسجّل بالفعل');
 const fr=(await L.q("SELECT credits FROM plans WHERE id='free'"))[0];
 const u=(await L.q("INSERT INTO users(email,name,pw,role,plan,credits) VALUES($1,$2,$3,'user','free',$4) RETURNING id,email,name,role,plan,credits",[email,name,L.hash(pw),fr?fr.credits:0]))[0];
 L.cookie(req,res,L.sign(u.id),604800);return{user:u}}
if(a==='login'){
 const k='li|'+email+'|'+ip(req);await L.limit(k,8,15);
 const r=(await L.q('SELECT id,email,name,role,plan,credits,pw FROM users WHERE email=$1',[email]))[0];
 if(!r||!L.verify(pw,r.pw)){await L.hit(k);throw L.E(401,'البريد أو كلمة السر غير صحيحة')}
 delete r.pw;L.cookie(req,res,L.sign(r.id),604800);return{user:r}}
throw L.E(400,'طلب غير معروف')});
