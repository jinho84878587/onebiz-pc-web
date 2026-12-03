'use strict';
const {check,text,phone}=require('./security');

// This path is intentionally isolated from member snapshots and signed contracts.
// The Android app uploads the existing, unchanged PDF as a sealed immutable copy.
const KINDS=new Set(['statement','receipt']);
function meta(input){
 const kind=text(input.kind,20),quoteId=text(input.quoteId,90);
 check(KINDS.has(kind),400,'지원하지 않는 문서입니다.');
 check(/^Q-\d{4}-\d{3,}$/.test(quoteId),400,'견적서 번호를 확인해 주세요.');
 const recipient=phone(input.phone),customer=text(input.customer,100),supplier=text(input.supplier,120);
 check(customer&&supplier,400,'고객명과 업체명을 확인해 주세요.');
 const total=Number(input.total),received=Number(input.receivedAmount??0);
 check(Number.isSafeInteger(total)&&total>0&&total<=1000000000000,400,'견적금액을 확인해 주세요.');
 if(kind==='receipt')check(Number.isSafeInteger(received)&&received>0&&received<=total,400,'실제로 받은 금액을 확인해 주세요.');
 return {kind,quoteId,recipient,customer,supplier,total,receivedAmount:kind==='receipt'?received:0,
  amount:kind==='receipt'?received:total};
}
function pdfBytes(value){
 check(typeof value==='string'&&value.length>=100&&value.length<=1200000&&/^[A-Za-z0-9+/]+={0,2}$/.test(value),400,'PDF 파일 크기나 형식을 확인해 주세요.');
 const bytes=Buffer.from(value,'base64');
 check(bytes.length>=80&&bytes.length<=900000&&bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-1024).toString().includes('%%EOF'),400,'정상적인 PDF 문서가 아닙니다.');
 return bytes;
}
function save(store,guestHash,document,encoded,token,now=Date.now()){
 const bytes=pdfBytes(encoded),expires=now+365*86400000;
 const tokenHash=store.hash(token);
 store.run('INSERT INTO guest_payment_documents(token_hash,guest_hash,quote_id,kind,pdf_sealed,created,expires) VALUES(?,?,?,?,?,?,?)',
  tokenHash,guestHash,document.quoteId,document.kind,store.seal(bytes.toString('base64')),now,expires);
 return tokenHash;
}
function fetch(store,token,kind,now=Date.now()){
 const row=store.one('SELECT pdf_sealed,kind,expires FROM guest_payment_documents WHERE token_hash=?',store.hash(token));
 if(!row)return null;
 check(row.kind===kind,404,'문서를 찾을 수 없습니다.');
 check(row.expires>now,410,'문서 열람기간이 만료되었습니다.');
 return Buffer.from(store.open(row.pdf_sealed),'base64');
}
module.exports={meta,pdfBytes,save,fetch};
