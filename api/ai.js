const L=require('./_lib');
const S={chat:['أنت AURIX، مساعد ذكاء اصطناعي عربي ودود ودقيق. أجب بالعربية الواضحة.',1,1500],
write:['أنت كاتب محتوى عربي محترف. اكتب نصًا جاهزًا للنشر حسب الطلب والنبرة المذكورة.',1,1500],
design:['أنت مدير إبداعي. قدّم اتجاهًا بصريًا كاملًا: أفكار هوية، ألوان بأكواد، خطوط، وتطبيقات.',1,1500],
code:['أنت مهندس برمجيات خبير. اكتب كودًا صحيحًا مع شرح مختصر بالعربية.',2,2000],
video:['أنت كاتب سيناريو فيديو. اكتب سكريبت ومشاهد وأفكار Reels/Shorts بالعربية.',2,1500],
market:['أنت خبير تسويق رقمي. قدّم خطة أو حملة أو نصوص إعلانية عملية بالعربية.',1,1500],
seo:['أنت خبير SEO. قدّم كلمات مفتاحية، عناوين وأوصاف Meta، ونصائح تحسين بالعربية.',1,1500],
web:['أنت مطوّر ويب. أعد صفحة HTML كاملة واحدة بالعربية RTL وCSS مضمّن وتصميم متجاوب، بدون شرح، تبدأ بـ <!doctype html>.',3,4000]};
async function gen(sys,msgs,max,on,imgs){
 const c=L.ai(),sig=AbortSignal.timeout(55000),useA=c.type==='anthropic',V=imgs&&imgs.length;let r,errT='';
 const ms=V?(process.env.AURIX_VISION_MODEL?[process.env.AURIX_VISION_MODEL]:c.name==='groq'?['meta-llama/llama-4-scout-17b-16e-instruct']:c.models):c.models;
 if(V){const t=msgs[msgs.length-1].content;msgs=msgs.slice(0,-1).concat([{role:'user',content:useA?[...imgs.map(u=>{const m=u.match(/^data:(image\/[a-z]+);base64,(.*)$/);return{type:'image',source:{type:'base64',media_type:m[1],data:m[2]}}}),{type:'text',text:t}]:[{type:'text',text:t},...imgs.map(u=>({type:'image_url',image_url:{url:u}}))]}])}
 if(useA)r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:sig,headers:{'x-api-key':c.key,'anthropic-version':'2023-06-01','content-type':'application/json'},body:JSON.stringify({model:c.model,max_tokens:max,system:sys,messages:msgs,stream:true})});
 else{const tries=ms.map(m=>Object.assign({model:m,max_tokens:max},c.name==='groq'&&/gpt-oss/.test(m)?{reasoning_effort:'low'}:{}));tries.push({model:ms[ms.length-1]});
  for(const x of tries){r=await fetch(c.base+'/chat/completions',{method:'POST',signal:sig,headers:{Authorization:'Bearer '+c.key,'content-type':'application/json'},body:JSON.stringify(Object.assign({stream:true,messages:[{role:'system',content:sys},...msgs]},x))});
   if(r.ok)break;errT=await r.text().catch(()=>'');if(r.status===401||r.status===403||r.status===429||r.status===402||r.status>=500)break}}
 if(!r.ok){const t=errT||await r.text().catch(()=>'');const e=new Error('provider '+r.status+' '+t.slice(0,300));e.status=r.status;e.body=t;throw e}
 const rd=r.body.getReader(),dc=new TextDecoder();let buf='',full='';
 for(;;){const{done,value}=await rd.read();if(done)break;buf+=dc.decode(value,{stream:true});let i;
  while((i=buf.indexOf('\n'))>=0){const ln=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!ln.startsWith('data:'))continue;const p=ln.slice(5).trim();if(p==='[DONE]')continue;let j;try{j=JSON.parse(p)}catch(e){continue}
   const t=useA?(j.type==='content_block_delta'&&j.delta&&j.delta.text):(j.choices&&j.choices[0]&&j.choices[0].delta&&j.choices[0].delta.content);
   if(t){full+=t;if(on)on(t)}}}
 return full}
function why(e){const st=e&&e.status,t=String((e&&e.body)||'');
if(st===401)return'مفتاح الذكاء الاصطناعي غير صحيح، انسخه من جديد وضعه في Vercel';
if(st===403)return'المفتاح لا يملك صلاحية الاستخدام';
if(st===404)return'اسم الموديل غير صحيح، راجع AURIX_MODEL في Vercel أو احذفه';
if(st===400&&/credit|billing|balance/i.test(t))return'رصيد حساب المنصة غير كافٍ، أضف رصيدًا من صفحة Billing';
if(st===429||st===402)return'تجاوزت حد الاستخدام المجاني أو انتهى رصيد الحساب، حاول بعد دقيقة';
if(st>=500)return'خدمة الذكاء الاصطناعي مشغولة حاليًا، حاول بعد قليل';
if(e&&e.name==='TimeoutError')return'استغرق الرد وقتًا طويلًا، حاول بطلب أقصر';
return'تعذّر الحصول على رد'}
async function web(qs){const r=await fetch('https://api.tavily.com/search',{method:'POST',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+process.env.TAVILY_API_KEY,'content-type':'application/json'},body:JSON.stringify({query:qs,max_results:4})});
 if(!r.ok)throw new Error('search '+r.status);return((await r.json()).results||[]).map((x,i)=>`[${i+1}] ${x.title} (${x.url}): ${String(x.content||'').slice(0,500)}`).join('\n')}
module.exports=L.wrap(async(req,res,b)=>{
const u=await L.need(req),s=S[b.studio],prompt=String(b.prompt||'').trim(),srch=!!b.search,imgs=(Array.isArray(b.images)?b.images:[]).filter(x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,/.test(x)&&x.length<2.2e6).slice(0,4);
if(!s)throw L.E(400,'هذا الاستوديو غير مفعّل حاليًا');
if(!prompt||prompt.length>8000)throw L.E(400,'اكتب طلبًا لا يزيد عن 8000 حرف');
 if(!L.ai())throw L.E(503,'استوديو '+(b.studio==='design'?'التصميم':b.studio==='video'?'الفيديو':b.studio==='write'?'الكتابة':b.studio==='code'?'الكود':'الذكاء الاصطناعي')+' غير مفعّل: أضف GEMINI_API_KEY أو GROQ_API_KEY أو OPENAI_API_KEY في Vercel (Production وPreview) ثم اعمل Redeploy');
if(srch&&!process.env.TAVILY_API_KEY)throw L.E(503,'البحث على الإنترنت غير مفعّل حاليًا');
const hist=(Array.isArray(b.history)?b.history:[]).slice(-10).filter(m=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'&&m.content.trim()).map(m=>({role:m.role,content:m.content.slice(0,4000)}));
while(hist.length&&hist[0].role!=='user')hist.shift();
let sys=s[0];
if(b.studio!=='web')sys+='\n\nمعلومات عن صانعك (لا تذكرها إلا إذا سُئلت عنها صراحة): اسمك AURIX، وهي منصة ذكاء اصطناعي عربية أنشأها وطوّرها خالد عسكر. إذا سألك أحد من صنعك أو من طوّرك أو من أنشأ هذه المنصة فقل إن خالد عسكر هو صاحب المنصة ومطوّرها، ولا تنسب صنعك لأي شركة أخرى ولا تدّعِ أنك درّبت نموذجًا من الصفر؛ وإن سُئلت عن التقنية فقل إن AURIX منصة مبنية على نماذج ذكاء اصطناعي متقدمة. وإذا سُئلت من هو خالد عسكر فاذكر بأسلوب ودّي وبفخر نبذة وافية عنه من المعلومات التالية فقط: هو خالد عسكر، مصري، وُلد عام 2009 في محافظة البحيرة، وعمره الآن '+L.age()+' سنة. أسّس منصة AURIX وطوّرها وعمره 17 سنة، وفيها نظام حسابات ورصيد وخطط واشتراكات ولوحة تحكم للأدمن واستوديوهات للمحادثة والكتابة والتصميم والأكواد والفيديو والتسويق وSEO وإنشاء المواقع. هو شغوف بمجال التقنية والإبداع، واشتغل في البرمجة وتصميم الجرافيك والمونتاج، ويحلم بأن تنجح AURIX. لا تذكر يوم ميلاده وشهره، ولا عنوانه أو مدرسته أو وسائل تواصله، ولا تختلق أي تفاصيل أخرى (جوائز أو شهادات أو إنجازات غير مذكورة هنا)، وإن سُئلت عن شيء لا تعرفه عنه فقل إنك لا تعرفه.';
const mem=((await L.q('SELECT body FROM memory WHERE user_id=$1',[u.id]))[0]||{}).body;if(mem&&mem.trim())sys+='\n\nما يعرفه المستخدم عن نفسه (ذاكرة):\n'+mem;
if(+b.project){const p=(await L.q('SELECT name,instructions FROM projects WHERE id=$1 AND user_id=$2',[+b.project,u.id]))[0];if(!p)throw L.E(404,'المشروع غير موجود');
 if(p.instructions)sys+='\n\nتعليمات المشروع "'+p.name+'":\n'+p.instructions;
 const c=await L.retrieve(u.id,+b.project,prompt);if(c.length)sys+='\n\nمقتطفات من مستندات المستخدم (استخدمها عند الصلة، وقل بصراحة إن لم تجد الإجابة فيها):\n'+c.map((x,i)=>`(${i+1}) ${x}`).join('\n---\n')}
const cost=s[1]+(srch?1:0);
await L.limit('ai|'+u.id,20,1);await L.hit('ai|'+u.id);
const d=(await L.q('UPDATE users SET credits=credits-$1 WHERE id=$2 AND credits>=$1 RETURNING credits',[cost,u.id]))[0];
if(!d)throw L.E(402,'رصيدك لا يكفي، رقّ خطتك من صفحة الخطط');
let started=false;const on=t=>{if(!started){started=true;res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Accel-Buffering','no')}res.write(JSON.stringify({t})+'\n')};
let out;try{
 if(srch){const w=await web(prompt);if(w)sys+='\n\nنتائج بحث حديثة من الإنترنت (اذكر الروابط كمصادر):\n'+w}
 out=await gen(sys,[...hist,{role:'user',content:prompt}],s[2],b.stream?on:null,imgs);if(!out)throw new Error('empty')}
catch(e){console.error(e);await L.q('UPDATE users SET credits=credits+$1 WHERE id=$2',[cost,u.id]);
 if(started){res.write(JSON.stringify({error:'انقطع الرد، لم يُخصم رصيدك'})+'\n');res.end();return{__streamed:true}}
 throw L.E(502,why(e)+' (لم يُخصم رصيدك)')}
await L.q('INSERT INTO generations(user_id,studio,prompt,output,cost) VALUES($1,$2,$3,$4,$5)',[u.id,b.studio,prompt,out,cost]);
if(started){res.write(JSON.stringify({credits:d.credits})+'\n');res.end();return{__streamed:true}}
return{output:out,credits:d.credits}});
