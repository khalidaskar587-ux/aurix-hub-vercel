const assert=require('assert');
process.env.AUTH_SECRET='files-test-secret-abcdefghijklmnopqrstuvwxyz';
const blobs=new Map(); let next=1, rows=[];
const fakeBlob={
 async put(path,body,opts){assert.equal(opts.access,'private'); const url='https://blob.test/'+path; blobs.set(url,Buffer.from(body)); return {url};},
 async get(url,opts){assert.equal(opts.access,'private'); const b=blobs.get(url); if(!b)return null; return {statusCode:200,stream:new ReadableStream({start(c){c.enqueue(new Uint8Array(b));c.close()}})};},
 async del(url,opts){assert.equal(opts.access,'private'); blobs.delete(url)}
};
const blobPath=require.resolve('@vercel/blob',{paths:['/home/ubuntu/aurix-source']}); require.cache[blobPath]={id:blobPath,filename:blobPath,loaded:true,exports:fakeBlob};
const L=require('../api/_lib');
L.setDriver(async(sql,p)=>{const q=String(sql).replace(/\s+/g,' ').trim();
 if(q.startsWith('CREATE ')||q.startsWith('ALTER ')||q.startsWith('DELETE FROM attempts')||q.startsWith('DELETE FROM users'))return[];
 if(q==='SELECT 1 FROM plans LIMIT 1')return[{x:1}];
 if(q.startsWith('SELECT id,email,name,role,plan,credits FROM users'))return[{id:7,email:'a@a.test',name:'A',role:'user',plan:'free',credits:20}];
 if(q.startsWith('SELECT id FROM conversations'))return[{id:41}];
 if(q.startsWith('INSERT INTO attachments')){const a={id:next++,conversation_id:p[1],original_name:p[2],content_type:p[5],size_bytes:p[6],status:'ready',created_at:new Date().toISOString(),blob_url:p[4],storage_path:p[3]};rows.push({...a,user_id:p[0]});return[a]}
 if(q.startsWith('SELECT id,conversation_id,original_name,storage_path,blob_url'))return rows.filter(x=>x.id===p[0]&&x.user_id===p[1]);
 if(q.startsWith('SELECT id,conversation_id,original_name,content_type,size_bytes,status,created_at'))return rows.filter(x=>x.user_id===p[0]);
 if(q.startsWith('DELETE FROM attachments')){rows=rows.filter(x=>!(x.id===p[0]&&x.user_id===p[1]));return[]}
 throw new Error('Unhandled SQL '+q);
});
function req(body){const out={};return [{method:'POST',headers:{'content-type':'application/json',cookie:'ax='+L.sign(7)},body:JSON.stringify(body)},{setHeader(){},end(v){out.body=JSON.parse(v)},set statusCode(v){out.code=v}},out]}
(async()=>{const h=require('../api/files');
 const png=Buffer.from('89504e470d0a1a0a','hex').toString('base64');
 let [r,s,o]=req({action:'upload',conversationId:41,name:'x.png',contentType:'image/png',data:png});await h(r,s);assert.equal(o.body.attachment.id,1);
 [r,s,o]=req({action:'list',conversationId:41});await h(r,s);assert.equal(o.body.items.length,1);
 [r,s,o]=req({action:'download',id:1});await h(r,s);assert.equal(o.body.file.data,png);
 [r,s,o]=req({action:'delete',id:1});await h(r,s);assert.equal(o.body.deleted,true);assert.equal(blobs.size,0);
 console.log('files API mock upload/download/delete/ownership path passed');
})().catch(e=>{console.error(e);process.exit(1)});
