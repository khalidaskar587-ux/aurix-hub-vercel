const L=require('./_lib');
module.exports=L.wrap(async(req,res,b)=>{
 const u=await L.need(req),K=(process.env.OPENAI_API_KEY||'').trim(),IK=(process.env.AURIX_IMAGE_API_KEY||K).trim(),IB=(process.env.AURIX_IMAGE_BASE_URL||'https://api.openai.com/v1').replace(/\/+$/,''),G=(process.env.GROQ_API_KEY||'').trim()||(/^gsk_/.test((process.env.AURIX_API_KEY||'').trim())?process.env.AURIX_API_KEY.trim():''),a=b.action,cost=a==='image'?5:a==='transcribe'?3:0;
 if(!cost)throw L.E(400,'طلب غير معروف');
 if(a==='image'&&!IK)throw L.E(503,'استوديو الصور غير مفعّل: أضف OPENAI_API_KEY أو AURIX_IMAGE_API_KEY في إعدادات Vercel ثم أعد النشر');
 if(a==='transcribe'&&!(K||G))throw L.E(503,'استوديو الصوت غير مفعّل: أضف OPENAI_API_KEY أو GROQ_API_KEY في إعدادات Vercel ثم أعد النشر');
 const prompt=String(b.prompt||'').trim();
 if(a==='image'&&(!prompt||prompt.length>1000))throw L.E(400,'صف الصورة في 1000 حرف أو أقل');
 if(a==='transcribe'&&(typeof b.audio!=='string'||b.audio.length<100||b.audio.length>4.2e6))throw L.E(400,'الملف مطلوب وحجمه حتى 3 ميجا');
 await L.limit('md|'+u.id,10,1);await L.hit('md|'+u.id);
 const d=(await L.q('UPDATE users SET credits=credits-$1 WHERE id=$2 AND credits>=$1 RETURNING credits',[cost,u.id]))[0];
 if(!d)throw L.E(402,'رصيدك لا يكفي، رقّ خطتك من صفحة الخطط');
 try{const sig=AbortSignal.timeout(55000);let out,res2;
  if(a==='image'){const r=await fetch(IB+'/images/generations',{method:'POST',signal:sig,headers:{Authorization:'Bearer '+IK,'content-type':'application/json'},body:JSON.stringify({model:process.env.AURIX_IMAGE_MODEL||'gpt-image-1',prompt,size:'1024x1024',n:1})});
   if(!r.ok)throw new Error('image '+r.status);const j=await r.json();out=j.data&&j.data[0]&&j.data[0].b64_json;if(!out)throw new Error('no image');res2={b64:out};
   await L.q('INSERT INTO generations(user_id,studio,prompt,output,cost) VALUES($1,$2,$3,$4,$5)',[u.id,'image',prompt,'[صورة]',cost])}
  else{const ext=/^(mp3|wav|m4a|mp4|webm|ogg|mpeg|mpga|flac)$/.test(String(b.ext))?b.ext:'mp3',fd=new FormData();
   fd.append('model',process.env.AURIX_STT_MODEL||(K?'whisper-1':'whisper-large-v3-turbo'));fd.append('file',new Blob([Buffer.from(b.audio,'base64')]),'audio.'+ext);
   const r=await fetch((K?'https://api.openai.com/v1':'https://api.groq.com/openai/v1')+'/audio/transcriptions',{method:'POST',signal:sig,headers:{Authorization:'Bearer '+(K||G)},body:fd});
   if(!r.ok)throw new Error('stt '+r.status);const j=await r.json();out=j.text||'';res2={text:out};
   await L.q('INSERT INTO generations(user_id,studio,prompt,output,cost) VALUES($1,$2,$3,$4,$5)',[u.id,'audio','تفريغ نصي',out,cost])}
  res2.credits=d.credits;return res2}
 catch(e){console.error(e);await L.q('UPDATE users SET credits=credits+$1 WHERE id=$2',[cost,u.id]);const m=String(e&&e.message||'');if(/401|403/.test(m))throw L.E(502,'مفتاح مزود الخدمة غير صحيح أو لا يملك صلاحية الاستخدام، لم يُخصم رصيدك');if(/429|402/.test(m))throw L.E(502,'انتهى رصيد مزود الخدمة أو تم تجاوز الحد، لم يُخصم رصيدك');throw L.E(502,'تعذّر تنفيذ الطلب، لم يُخصم رصيدك')}
});
