const crypto=require('crypto');
const DEF=[{id:'free',name:'المجانية',price:0,credits:20},{id:'pro',name:'Pro',price:149,credits:500},{id:'biz',name:'Business',price:399,credits:2500}];
const OLD_DEFAULT_HASH='s$da8c8b2cbb6883e7684440fa30aed471$e621d43bac91b022fe249bd0eab40ec91e28ea2fcfa6161f3b1d47e480b169b1f43c1cea22096ee7c3e33833d502d65d5a3b2bb793ef690d652639e70b2a3508';
let drv=null,ready=null;
const E=(c,m)=>Object.assign(new Error(m),{code:c,app:true});
function setDriver(f){drv=f;ready=null}
function driver(){if(drv)return drv;const url=(process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim();if(!url)throw E(500,'DATABASE_URL غير مضبوط');const{neon}=require('@neondatabase/serverless');const s=neon(url);drv=(t,p)=>s.query(t,p||[]);return drv}
const q=(t,p)=>driver()(t,p||[]);
const hash=p=>{const s=crypto.randomBytes(16).toString('hex');return's$'+s+'$'+crypto.scryptSync(p,s,64).toString('hex')};
const verify=(p,h)=>{const[,s,x]=String(h).split('$');if(!s||!x)return false;const a=Buffer.from(crypto.scryptSync(p,s,64).toString('hex')),b=Buffer.from(x);return a.length===b.length&&crypto.timingSafeEqual(a,b)};
const SCHEMA=[
`CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,pw TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',plan TEXT NOT NULL DEFAULT 'free',credits INT NOT NULL DEFAULT 0,created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY,name TEXT NOT NULL,price INT NOT NULL,credits INT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS payments(id SERIAL PRIMARY KEY,user_id INT NOT NULL,plan_id TEXT NOT NULL,ref TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS generations(id SERIAL PRIMARY KEY,user_id INT NOT NULL,studio TEXT NOT NULL,prompt TEXT NOT NULL,output TEXT NOT NULL,cost INT NOT NULL,created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS attempts(k TEXT NOT NULL,at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS memory(user_id INT PRIMARY KEY,body TEXT NOT NULL DEFAULT '')`,
`CREATE TABLE IF NOT EXISTS projects(id SERIAL PRIMARY KEY,user_id INT NOT NULL,name TEXT NOT NULL,instructions TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS docs(id SERIAL PRIMARY KEY,user_id INT NOT NULL,project_id INT NOT NULL,title TEXT NOT NULL,size INT NOT NULL,created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS chunks(id SERIAL PRIMARY KEY,doc_id INT NOT NULL,user_id INT NOT NULL,project_id INT NOT NULL,body TEXT NOT NULL,tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple',body)) STORED)`,
`CREATE INDEX IF NOT EXISTS chunks_tsv ON chunks USING GIN(tsv)`,
`CREATE TABLE IF NOT EXISTS conversations(id SERIAL PRIMARY KEY,user_id INT NOT NULL,title TEXT NOT NULL DEFAULT 'محادثة جديدة',created_at TIMESTAMPTZ DEFAULT now(),updated_at TIMESTAMPTZ DEFAULT now())`,
`CREATE INDEX IF NOT EXISTS conversations_user_updated ON conversations(user_id,updated_at DESC)`,
`CREATE TABLE IF NOT EXISTS conversation_messages(id SERIAL PRIMARY KEY,conversation_id INT NOT NULL,user_id INT NOT NULL,role TEXT NOT NULL,body TEXT NOT NULL,created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE INDEX IF NOT EXISTS conversation_messages_lookup ON conversation_messages(conversation_id,user_id,id)`,
`CREATE TABLE IF NOT EXISTS contact_messages(id SERIAL PRIMARY KEY,user_id INT NULL,name TEXT NOT NULL,email TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',created_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS support_tickets(id SERIAL PRIMARY KEY,user_id INT NOT NULL,subject TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',created_at TIMESTAMPTZ DEFAULT now(),updated_at TIMESTAMPTZ DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS support_messages(id SERIAL PRIMARY KEY,ticket_id INT NOT NULL,user_id INT NOT NULL,is_admin BOOLEAN NOT NULL DEFAULT false,body TEXT NOT NULL,created_at TIMESTAMPTZ DEFAULT now())`];
function init(){return ready||(ready=(async()=>{
for(const s of SCHEMA)await q(s);
await q("DELETE FROM attempts WHERE at<now()-interval '1 day'");
if(!(await q('SELECT 1 FROM plans LIMIT 1')).length)for(const p of DEF)await q('INSERT INTO plans(id,name,price,credits) VALUES($1,$2,$3,$4)',[p.id,p.name,p.price,p.credits]);
await q('DELETE FROM users WHERE pw=$1 AND role=$2',[OLD_DEFAULT_HASH,'admin']);
const em=(process.env.ADMIN_EMAIL||'').trim().toLowerCase(),ep=process.env.ADMIN_PASSWORD;
if(em&&ep){
 await q('INSERT INTO users(email,name,pw,role,plan,credits) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (email) DO NOTHING',[em,'المدير',hash(ep),'admin','biz',100000]);
 const a=(await q('SELECT id,pw,role FROM users WHERE email=$1',[em]))[0];
 if(a&&a.role!=='admin')await q("UPDATE users SET role='admin',plan='biz' WHERE id=$1",[a.id]);
 if(a&&!verify(ep,a.pw))await q('UPDATE users SET pw=$1 WHERE id=$2',[hash(ep),a.id])}
})().catch(e=>{ready=null;if(e&&e.app)throw e;console.error('DB init failed',e);throw E(500,'تعذّر الاتصال بقاعدة البيانات، راجع DATABASE_URL في Vercel')}))}
const secret=()=>{const s=(process.env.AUTH_SECRET||'').trim();if(s.length>=32)return s;const db=(process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim();return crypto.createHash('sha256').update('aurix|'+db).digest('hex')};
const mac=b=>crypto.createHmac('sha256',secret()).update(b).digest('hex');
const sign=id=>{const b=id+'.'+(Date.now()+7*864e5);return b+'.'+mac(b)};
function uid(req){const c=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith('ax='));if(!c)return null;const[t,e,s]=c.slice(3).split('.');if(!s)return null;const g=mac(t+'.'+e);if(g.length!==s.length||!crypto.timingSafeEqual(Buffer.from(g),Buffer.from(s)))return null;return+e<Date.now()?null:+t}
function cookie(req,res,tok,age){const https=(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https';res.setHeader('Set-Cookie',`ax=${tok}; HttpOnly; SameSite=${https?'None':'Lax'}; Path=/; Max-Age=${age}${https?'; Secure':''}`)}
async function user(req){const i=uid(req);if(!i)return null;return(await q('SELECT id,email,name,role,plan,credits FROM users WHERE id=$1',[i]))[0]||null}
async function need(req,admin){const u=await user(req);if(!u)throw E(401,'سجّل الدخول أولًا');if(admin&&u.role!=='admin')throw E(403,'غير مصرّح');return u}
async function limit(k,max,mins){const r=await q('SELECT count(*)::int AS c FROM attempts WHERE k=$1 AND at>now()-($2::int*interval \'1 minute\')',[k,mins]);if(r[0].c>=max)throw E(429,'محاولات كثيرة، حاول لاحقًا')}
const hit=k=>q('INSERT INTO attempts(k) VALUES($1)',[k]);
const wrap=h=>async(req,res)=>{res.setHeader('Cache-Control','no-store');
const send=(c,o)=>{res.statusCode=c;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(o))};
try{if(req.method!=='POST')return send(405,{error:'الطريقة غير مسموحة'});
if(!/application\/json/i.test(req.headers['content-type']||''))return send(415,{error:'نوع الطلب غير مدعوم'});
await init();const b=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
const o=await h(req,res,b);if(o&&o.__streamed)return;send(200,o||{})}catch(e){if(e.app)return send(e.code,{error:e.message});console.error(e);send(500,{error:'حدث خطأ في الخادم'})}};
async function retrieve(uid,pid,query){const w=[...new Set(String(query).replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(x=>x.length>2))].slice(0,12);if(!w.length)return[];
const r=await q("SELECT body FROM chunks WHERE user_id=$1 AND project_id=$2 AND tsv @@ to_tsquery('simple',$3) ORDER BY ts_rank(tsv,to_tsquery('simple',$3)) DESC LIMIT 4",[uid,pid,w.join(' | ')]);return r.map(x=>x.body)}

function ai(){const E=process.env,t=v=>String(v||'').trim();
const GEM='https://generativelanguage.googleapis.com/v1beta/openai',GRQ='https://api.groq.com/openai/v1',OAI='https://api.openai.com/v1';
const compat=(key,base)=>{base=base.replace(/\/+$/,'');const name=/googleapis/.test(base)?'gemini':/groq/.test(base)?'groq':/openai\.com/.test(base)?'openai':'custom';
 const m=t(E.AURIX_MODEL);const models=m?[m]:name==='gemini'?['gemini-flash-latest','gemini-2.5-flash']:name==='groq'?['openai/gpt-oss-120b','openai/gpt-oss-20b','qwen/qwen3.6-27b']:['gpt-4o-mini'];
 return{type:'compat',key,base,name,models}};
let key=t(E.AURIX_API_KEY),base=t(E.AURIX_BASE_URL);
if(key)return compat(key,base||(key.startsWith('AIza')?GEM:key.startsWith('gsk_')?GRQ:OAI));
const g=t(E.GEMINI_API_KEY)||t(E.GOOGLE_API_KEY);if(g)return compat(g,GEM);
const q=t(E.GROQ_API_KEY);if(q)return compat(q,GRQ);
const A=t(E.ANTHROPIC_API_KEY),O=t(E.OPENAI_API_KEY);
if(A&&(E.AURIX_PROVIDER!=='openai'||!O)){const m=t(E.AURIX_MODEL);return{type:'anthropic',key:A,name:'anthropic',model:/^claude/.test(m)?m:'claude-sonnet-5-5'}}
if(O)return compat(O,OAI);return null}
function age(d){d=d||new Date();let a=d.getUTCFullYear()-2009;if(d.getUTCMonth()<3||(d.getUTCMonth()===3&&d.getUTCDate()<4))a--;return a}
module.exports={age,ai,retrieve,setDriver,q,hash,verify,sign,cookie,user,need,limit,hit,wrap,E};
