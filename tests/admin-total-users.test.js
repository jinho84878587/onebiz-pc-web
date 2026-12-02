'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const js=fs.readFileSync(path.join(__dirname,'..','public','admin.js'),'utf8');
const metricLine=js.split('\n').find(x=>x.startsWith('const metric='));
const totalLine=js.split('\n').find(x=>x.startsWith('const totalUsersMetric='));
function html(d){
 assert.ok(metricLine&&totalLine,'dashboard metric helpers must exist');
 return vm.runInNewContext(metricLine+'\n'+totalLine+'\ntotalUsersMetric(input)',{input:d});
}
test('dashboard total combines enrolled members and production guest devices',()=>{
 const result=html({users:70,guestUsage:{devices:4}});
 assert.match(result,/전체 이용 계정·기기/);
 assert.match(result,/74개/);
 assert.doesNotMatch(result,/기존 회원 70명/);
 assert.match(result,/비로그인 기기 4대 포함/);
 assert.match(result,/중복 가능/);
});
test('dashboard excludes test devices and handles absent usage without NaN',()=>{
 assert.match(html({users:70,testUsage:{devices:15},guestUsage:{devices:2}}),/>72개</);
 assert.match(html({users:70}),/>70개</);
 assert.doesNotMatch(html({users:70}),/NaN/);
});
test('dashboard keeps the total refreshed with its existing polling path',()=>{
 assert.ok(js.includes("if(route==='dashboard'&&$('#totalUsersMetric'))"));
 assert.ok(js.includes(".outerHTML=totalUsersMetric(d)"));
 assert.ok(js.includes('totalUsersMetric(d)}'));
});
