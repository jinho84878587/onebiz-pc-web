'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {guestAlimtalkPermission}=require('../lib/guest-alimtalk-policy');
const base={
 ONEBIZ_GUEST_ALIMTALK_ENABLED:'true',
 SOLAPI_GUEST_SEND_ENABLED:'true',
 ONEBIZ_GUEST_ALIMTALK_ALLOWED_TO:'010-1234-5678',
};
test('test recipient is permitted without public rollout',()=>{
 const r=guestAlimtalkPermission(base,'01012345678');
 assert.equal(r.enabled,true);assert.equal(r.testRecipient,true);assert.equal(r.publicRecipient,false);
});
test('actual customers are denied by default, even with test sending enabled',()=>{
 const r=guestAlimtalkPermission(base,'01099990000');
 assert.equal(r.enabled,false);assert.match(r.reason,/시험 수신번호/);
});
test('public rollout allows different verified contract recipient when both sender switches are on',()=>{
 const r=guestAlimtalkPermission({...base,ONEBIZ_GUEST_ALIMTALK_PUBLIC_ENABLED:'true'},'01099990000');
 assert.equal(r.enabled,true);assert.equal(r.publicRecipient,true);assert.equal(r.testRecipient,false);
});
test('public rollout cannot override either master sender switch',()=>{
 for(const key of ['ONEBIZ_GUEST_ALIMTALK_ENABLED','SOLAPI_GUEST_SEND_ENABLED']){
  const r=guestAlimtalkPermission({...base,ONEBIZ_GUEST_ALIMTALK_PUBLIC_ENABLED:'true',[key]:'false'},'01099990000');
  assert.equal(r.enabled,false);
 }
});
test('public rollout is opt-in and requires exact true',()=>{
 for(const v of ['TRUE','1','false','']){
  const r=guestAlimtalkPermission({...base,ONEBIZ_GUEST_ALIMTALK_PUBLIC_ENABLED:v},'01099990000');
  assert.equal(r.enabled,false);
 }
});
test('allowlist parsing excludes invalid phone numbers',()=>{
 const r=guestAlimtalkPermission({...base,ONEBIZ_GUEST_ALIMTALK_ALLOWED_TO:'abc,01011112222;010-9999-8888'},'01099998888');
 assert.equal(r.testRecipient,true);assert.equal(r.enabled,true);
});
