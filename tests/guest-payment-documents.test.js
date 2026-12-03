'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http');
const {createStore}=require('../lib/store');
test('anonymous statement/receipt Alimtalk: opt-in, approved template, encrypted PDF, no member changes',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'onebiz-guest-doc-'));
 const file=path.join(folder,'db.sqlite'),key='cd'.repeat(32),store=createStore(file,key),secret=crypto.randomBytes(32).toString('base64url');
 const origin='http://127.0.0.1:19878',sent=[];
 const template=kind=>({templateId:kind.toUpperCase(),channelId:'approved_channel',
  content:kind==='receipt'?'#{고객명} #{업체명} #{결제금액}':'#{고객명} #{업체명} #{거래금액}',
  buttons:[{linkMo:'https://onebiz-pc-web.onrender.com/'+kind+'/#{문서토큰}'}]});
 const mock=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url==='/kakao/v2/templates/sendable')return res.end(JSON.stringify([template('statement'),template('receipt')]));
  if(req.url==='/messages/v4/send-many/detail'){
   let raw='';for await(const ch of req)raw+=ch;sent.push(JSON.parse(raw));
   return res.end(JSON.stringify({groupInfo:{groupId:'mock',count:{registeredSuccess:1,registeredFailed:0}},failedMessageList:[]}));
  }
  res.statusCode=404;res.end('{}');
 });
 await new Promise(done=>mock.listen(0,'127.0.0.1',done));
 const port=mock.address().port,preload=path.join(folder,'mock.cjs');
 fs.writeFileSync(preload,"const old=global.fetch;global.fetch=(u,init)=>{const target=new URL(u);if(target.hostname==='api.solapi.com')return old('http://127.0.0.1:"+port+"'+target.pathname,init);if(target.hostname==='127.0.0.1')return old(u,init);throw Error('unapproved external network')};");
 const env={...process.env,APP_MODE:'test',PORT:'19878',PUBLIC_ORIGIN:origin,DATA_FILE:file,DATA_KEY_HEX:key,
  ONEBIZ_GUEST_ALIMTALK_ENABLED:'true',SOLAPI_GUEST_SEND_ENABLED:'true',ONEBIZ_GUEST_ALIMTALK_PUBLIC_ENABLED:'true',
  SOLAPI_API_KEY:'test',SOLAPI_API_SECRET:'test',SOLAPI_PFID:'approved_channel',SOLAPI_TEMPLATE_STATEMENT:'STATEMENT',
  SOLAPI_TEMPLATE_RECEIPT:'RECEIPT',DOCUMENT_TRACKING_POLL_ENABLED:'false'};
 const child=cp.spawn(process.execPath,['--require',preload,'server.js'],{cwd:path.join(__dirname,'..'),env,stdio:'pipe'});
 let output='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);
 t.after(()=>{child.kill('SIGTERM');mock.close();store.db.close();fs.rmSync(folder,{recursive:true,force:true});});
 let up=false;for(let i=0;i<80;i++){await new Promise(done=>setTimeout(done,70));try{if((await fetch(origin+'/health')).ok){up=true;break;}}catch{}}
 assert.ok(up,'server startup: '+output);
 async function call(route,body,key=secret){
  const response=await fetch(origin+route,{method:'POST',headers:{'Content-Type':'application/json','X-Onebiz-Client':'android','X-Onebiz-Guest-Sign-Key':key},body:JSON.stringify(body)});
  return {code:response.status,value:await response.json()};
 }
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Type /Pages >>\nendobj\ntrailer\n%%EOF').toString('base64');
 const data={kind:'statement',quoteId:'Q-2026-005',phone:'01012345678',customer:'고객',supplier:'하이원시스템',total:5200000,receivedAmount:0};
 const preview=await call('/api/guest-alimtalk/document/preview',data);
 assert.equal(preview.code,200,JSON.stringify(preview.value));assert.equal(preview.value.sendEnabled,true);
 assert.equal(preview.value.maskedTo,'010-****-5678');assert.equal(sent.length,0);
 assert.equal((await call('/api/guest-alimtalk/document/send',{...data,confirm:false,pdfBase64:pdf})).code,400);
 assert.equal((await call('/api/guest-alimtalk/document/send',{...data,confirm:true,pdfBase64:'AAAA'})).code,400);
 const response=await call('/api/guest-alimtalk/document/send',{...data,confirm:true,pdfBase64:pdf});
 assert.equal(response.code,200,JSON.stringify(response.value));assert.equal(response.value.accepted,true);
 assert.equal(sent.length,1);
 assert.equal(sent[0].messages[0].to,'01012345678');
 const token=sent[0].messages[0].kakaoOptions.variables['#{문서토큰}'];assert.match(token,/^[A-Za-z0-9_-]{43}$/);
 const read=await fetch(origin+'/statement/'+token);
 assert.equal(read.status,200);assert.match(read.headers.get('content-type'),/application\/pdf/);
 assert.equal(Buffer.compare(Buffer.from(await read.arrayBuffer()),Buffer.from(pdf,'base64')),0,'PDF exact bytes preserved');
 const archived=store.one('SELECT * FROM guest_payment_documents WHERE token_hash=?',store.hash(token));
 assert.ok(archived&&!archived.pdf_sealed.includes('%PDF'),'PDF stored encrypted');
 assert.equal((await fetch(origin+'/receipt/'+token)).status,404,'wrong kind should be denied');
 assert.equal(store.one('SELECT COUNT(*) n FROM users').n,0,'no phantom member account created');
 const receipt={...data,kind:'receipt',receivedAmount:100000};
 assert.equal((await call('/api/guest-alimtalk/document/preview',{...receipt,receivedAmount:0})).code,400);
 const rec=await call('/api/guest-alimtalk/document/send',{...receipt,confirm:true,pdfBase64:pdf});
 assert.equal(rec.code,200,JSON.stringify(rec.value));assert.equal(sent.length,2);
 const rt=sent[1].messages[0].kakaoOptions.variables['#{문서토큰}'];
 assert.equal((await fetch(origin+'/receipt/'+rt)).status,200);
 assert.equal((await call('/api/guest-alimtalk/document/send',{...data,confirm:true,pdfBase64:pdf})).code,429,'repeat is blocked by existing device/day limit');
 assert.equal((await call('/api/guest-alimtalk/document/send',{...data,quoteId:'Q-2026-006',confirm:true,pdfBase64:pdf})).code,429,'device/day quota preserved');
});
