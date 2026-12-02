'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=$('#root'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=v=>v?new Date(v).toLocaleString('ko-KR'):'-';
const money=v=>new Intl.NumberFormat('ko-KR').format(Math.round(Number(v)||0))+'원';
const phoneFmt=v=>{const d=String(v||'').replace(/\D/g,'');if(d.length===11)return d.slice(0,3)+'-'+d.slice(3,7)+'-'+d.slice(7);if(d.length===10)return d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6);return String(v||'-');};
const inputDate=v=>{const d=new Date(v),pad=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
let csrf='',session=null,route='dashboard',cfg,userPage=0,userQuery='',userBusinessType='';
const brand='<a class="brand" href="/admin"><span class="mark">1B</span><span>ONEBIZ<small>원비즈 통합관리센터</small></span></a>';
function toast(s){$('#toast').textContent=s;$('#toast').className='show';setTimeout(()=>$('#toast').className='',4000);}
async function api(p,m='GET',b){const r=await fetch('/api/admin/'+p,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json','X-Onebiz-Client':'web','X-CSRF-Token':csrf},...(b?{body:JSON.stringify(b)}:{})});const d=await r.json();if(!r.ok){const e=new Error(d.error);e.status=r.status;throw e;}return d;}
function safe(fn){return async e=>{e?.preventDefault();try{await fn(e);}catch(err){toast(err.message);const target=$('#formError');if(target)target.textContent=err.message;}};}
async function start(){cfg=await(await fetch('/api/config')).json();if(cfg.mode!=='production'){$('#modeBanner').textContent='통합관리센터 개발·테스트 모드 · 예시 계정과 가상 데이터만 사용하세요.';$('#modeBanner').classList.remove('hidden');}try{session=await api('me');csrf=session.csrf;await render();}catch(e){if(e.status===401)login();else root.textContent=e.message;}}
function login(){root.innerHTML=`<section class="login-layout"><div class="hero">${brand}<span class="eyebrow">ONEBIZ CONTROL CENTER</span><h1>회원과 운영을<br>한 화면에서.</h1><p>원비즈 사용자 관리부터 배차·공지까지.<br>필요한 업무만, 허용된 권한으로 확인합니다.</p><div class="feature-chips"><span>관리자 권한 분리</span><span>민감정보 제한</span><span>조회기록</span></div></div><div class="login-card"><span class="step-label">운영자 전용</span><h2>통합관리센터 로그인</h2><p class="muted">일반 원비즈 사용자 계정으로는 접속할 수 없습니다.</p><form id="adminForm"><label>관리자 아이디<input id="username" autocomplete="username" required></label><label>비밀번호<input id="password" type="password" autocomplete="current-password" required></label><label class="remember-login"><input id="keepSignedIn" type="checkbox" checked><span>자동 로그인 유지 (30일)</span></label><p class="notice">개인 PC에서만 자동 로그인을 사용하세요. 공용 PC에서는 체크를 해제하고, 이용 후 로그아웃하세요.</p><button class="full" type="submit">관리센터 접속</button><p id="formError" class="error" role="alert"></p></form><div class="login-footer"><a href="/">사용자 원비즈로 이동</a></div></div></section>`;$('#adminForm').onsubmit=safe(async()=>{await api('login','POST',{username:$('#username').value,password:$('#password').value,keepSignedIn:$('#keepSignedIn').checked});session=await api('me');csrf=session.csrf;await render();});}
const menu=[['dashboard','통합 대시보드','01'],['users','회원·이용현황','02'],['dispatch','장비배차 관리','03'],['alimtalk','알림톡 검증(관리자)','07'],['notices','공지 관리','04'],['audit','관리자 접근기록','05'],['settings','연동·설정','06']];
async function render(){root.innerHTML=`<div class="shell"><aside class="sidebar">${brand}<nav class="nav">${menu.filter(x=>x[0]!=='audit'||session.role==='owner').map(([id,n,no])=>`<button data-route="${id}" class="${route===id?'active':''}"><span>${no}</span>${n}</button>`).join('')}</nav><div class="sidebar-foot"><small>${esc(session.username)}<br>권한: ${esc({owner:'최고관리자',operator:'운영담당자',viewer:'조회전용'}[session.role])}</small><button class="ghost" id="logout">로그아웃</button></div></aside><main class="main"><header class="topbar"><div><h2>${menu.find(x=>x[0]===route)[1]}</h2><small>원비즈 회원과 회원의 고객을 구분하여 관리합니다.</small></div><div class="inline"><span class="tag good">관리자 전용</span><button class="ghost" id="refresh">새로고침</button><button class="ghost" id="mobileLogout">나가기</button></div></header><section class="page" id="page"><p>불러오는 중…</p></section></main></div>`;$$('[data-route]').forEach(b=>b.onclick=safe(async()=>{route=b.dataset.route;await render();}));const logout=safe(async()=>{await api('logout','POST');location.assign('/admin');});$('#logout').onclick=logout;$('#mobileLogout').onclick=logout;$('#refresh').onclick=safe(render);await ({dashboard,users,dispatch,alimtalk,notices,audit,settings}[route])();}
const guestUsageMetrics=g=>{const counts=g?.counts||{};return [['비로그인 기기',g?.devices||0,'대'],['견적서',counts.quotes||0,'건'],['계약서',counts.contracts||0,'건'],['서명 완료',counts.signed||0,'건'],['고객 등록',counts.customers||0,'건'],['직원 등록',counts.employees||0,'건']].map(([label,value,unit])=>`<div class="list-item split"><span>${label}</span><strong>${value}${unit}</strong></div>`).join('');};
const combinedUsageMetrics=d=>[['견적서','quotes'],['계약서','contracts'],['고객 등록','customers'],['직원 등록','employees']].map(([name,k])=>{const member=Number(d.counts?.[k]||0),guest=Number(d.guestUsage?.counts?.[k]||0);return `<div class="list-item split"><span>${name}<small style="display:block">회원 ${member}건 + 비로그인 ${guest}건</small></span><strong>${member+guest}건</strong></div>`;}).join('');
const metric=(label,n,sub,id='')=>`<div class="metric"${id?` id="${id}"`:''}><span>${label}</span><strong>${n}</strong><small>${sub}</small></div>`;
const totalUsersMetric=d=>{const members=Number(d.users)||0,guests=Number(d.guestUsage?.devices)||0;return metric('전체 이용 계정·기기',(members+guests)+'개',`기존 회원 ${members}명 + 최근 30일 비로그인 ${guests}대 (중복 가능)`,'totalUsersMetric');};
async function alimtalk(){
 const config=await api('alimtalk/templates');const labels={contractSign:'계약서 서명 요청',receivable:'미수금 지급 요청',dispatchRequest:'장비배차 접수',dispatchChange:'장비배차 변경',dispatchDone:'장비배차 완료',dispatchCancel:'장비배차 취소'};
 const templateChoices=[
  ...Object.entries(config.kinds).map(([kind,v])=>({key:kind,name:labels[kind]||kind,reviewStatus:v.reviewStatus||'검수완료',configured:v.configured,variables:v.variables||[],previewSupported:true})),
  ...(config.additionalTemplates||[]).map((v,i)=>({key:'additional:'+i,name:v.name,reviewStatus:v.reviewStatus,paused:v.paused===true,configured:v.configured,variables:[],previewSupported:false}))
 ];
 let providerInspection=null;
 const optionHtml=(status)=>templateChoices.filter(x=>x.reviewStatus===status).map(x=>`<option value="${esc(x.key)}">${esc(x.name)} · ${esc(x.reviewStatus)}${x.paused?' · 발송중단':''}${x.configured?'':' (서버 미등록)'}${x.previewSupported?'':' · 변수 확인 전'}</option>`).join('');

 $('#page').innerHTML=`<div class="section-head"><div><h3>관리자용 알림톡 템플릿 검증</h3><p class="muted">총 ${config.templateSummary?.total||25}개 · 검수완료 ${config.templateSummary?.approved??23}개 · 검수진행중 ${config.templateSummary?.underReview??2}개</p></div><span class="tag">${config.sendEnabled?'SOLAPI 조회 정상 · 테스트 발송 준비':config.sendConfigured?'발송 설정 적용 · SOLAPI 접근 제한 ('+(config.gateway?.httpStatus||'미확인')+')':'미리보기 전용 · 실제 발송 잠금'}</span></div>
 <div class="card"><p class="notice">회원의 거래 고객 알림톡은 회원이 직접 견적·계약·대금 화면에서 발송합니다. 이 화면은 템플릿 변수 검증과 등록된 테스트번호 발송만을 위한 관리자 도구입니다. SOLAPI 접근 상태가 정상이 아니면 발송이 실행되지 않습니다.</p><label>템플릿 선택 (전체 ${templateChoices.length}개)<select id="alimKind"><optgroup label="검수완료 · ${templateChoices.filter(x=>x.reviewStatus==='검수완료').length}개">${optionHtml('검수완료')}</optgroup><optgroup label="검수진행중 · ${templateChoices.filter(x=>x.reviewStatus==='검수진행중').length}개">${optionHtml('검수진행중')}</optgroup></select></label><p id="alimSelectionStatus" class="notice"></p><label id="alimRecipientWrap">수신 휴대폰 번호<input id="alimTo" type="tel" placeholder="010-0000-0000"></label><div id="alimVars" class="form-grid"></div><div class="inline mt"><button id="alimPreview">발송 내용 검증</button>${config.sendEnabled&&session.role==='owner'?'<button id="alimSend" class="ghost">테스트 발송</button>':''}</div><pre id="alimResult" class="notice" style="white-space:pre-wrap"></pre>
 <div id="alimConfirmBox" class="notice" hidden>
  <p id="alimConfirmText">실제 발송을 진행하려면 수신번호를 다시 확인해 주세요.</p>
  <div class="inline mt"><button id="alimConfirmSend">확인 후 실제 발송</button><button id="alimCancelSend" class="ghost">취소</button></div>
 </div>
 <pre id="alimSendResult" class="notice" style="white-space:pre-wrap" role="status" aria-live="polite">발송 기록이 없습니다. 내용을 검증한 뒤 테스트 발송을 선택해 주세요.</pre></div><div class="card"><div class="section-head"><div><h3>SOLAPI 승인 문구 및 변수 확인</h3><p class="muted">SOLAPI 발송 가능 템플릿을 읽기 전용으로 조회합니다. 실제 메시지는 발송하지 않습니다.</p></div><button class="light" id="providerInspect">SOLAPI 승인정보 조회</button></div><p id="providerSummary" class="notice">선택한 템플릿의 실제 문구와 변수를 확인하려면 조회 버튼을 누르세요.</p><div id="providerDetails"></div></div><div class="card"><h3>추가 등록된 알림톡 템플릿</h3><p class="muted">템플릿 ID는 서버에 등록되어 있습니다. SOLAPI 승인 문구와 변수 검증 전까지 발송되지 않습니다.</p><div class="list">${(config.additionalTemplates||[]).map(x=>`<div class="list-item split"><span>${esc(x.name)}</span><span class="tag ${x.configured&&x.reviewStatus==='검수완료'&&!x.paused?'good':'warn'}">${x.configured?'서버 등록 · '+(x.reviewStatus||'검수상태 미확인')+(x.paused?' · 발송중단':' · 변수 확인 전'):'미등록'}</span></div>`).join('')||'<p class="muted">추가 등록된 템플릿이 없습니다.</p>'}</div></div><div class="card"><h3>최근 발송 기록</h3><div id="alimLogs">불러오는 중…</div></div>`;
 function showProviderDetails(){
  const selected=templateChoices.find(x=>x.key===$('#alimKind').value);
  const record=providerInspection?.items?.find(x=>x.kind===selected?.key||x.name===selected?.name);
  const target=$('#providerDetails');if(!target)return;
  if(!providerInspection){target.innerHTML='';return;}
  if(!record){target.innerHTML='<p class="notice">이 템플릿의 SOLAPI 조회 데이터가 없습니다.</p>';return;}
  const varText=record.variables.length?record.variables.map(x=>'#{'+x+'}').join(' · '):'변수 없음';
  const review=record.providerSendable?'SOLAPI 발송 가능':'SOLAPI 발송 가능 목록에 없음';
  const compare=record.variableMatch==='match'?'원비즈 변수와 일치':record.variableMatch==='mismatch'?'원비즈 변수와 다름 · 수정 필요':record.variableMatch==='unavailable'?'SOLAPI 변수 확인 불가':'원비즈 변수 연결 전';
  target.innerHTML=`<div class="list"><div class="list-item split"><strong>${esc(record.name)}</strong><span class="tag ${record.providerSendable?'good':'warn'}">${esc(review)}</span></div><div class="list-item"><b>승인 템플릿 변수</b><p>${esc(varText)}</p></div><div class="list-item"><b>원비즈 연결 상태</b><p>${esc(compare)}</p></div><div class="list-item"><b>승인된 메시지 본문</b><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(record.content||'SOLAPI 발송 가능 목록에서 확인되지 않았습니다.')}</pre></div>${(record.buttons||[]).map(b=>`<div class="list-item"><b>버튼: ${esc(b.name)} (${esc(b.type)})</b><p style="overflow-wrap:anywhere">${esc(b.linkMo||b.linkPc||'링크 없음')}</p></div>`).join('')}</div>`;
 }
 async function fetchProviderTemplates(){
  $('#providerInspect').disabled=true;$('#providerSummary').textContent='SOLAPI 발송 가능 템플릿을 조회하고 있습니다.';
  try{
   providerInspection=await api('alimtalk/provider-check');
   const found=providerInspection.sendableCount;
   const good=providerInspection.items.filter(x=>x.variableMatch==='match').length;
   const bad=providerInspection.items.filter(x=>x.variableMatch==='mismatch').length;
   $('#providerSummary').textContent='SOLAPI 발송 가능: '+found+' / 25개 · 기존 변수 일치: '+good+'개 · 불일치: '+bad+'개. 승인된 문구를 선택하여 확인하세요.';
   showProviderDetails();
  }catch(e){$('#providerSummary').textContent='SOLAPI 조회 실패: '+e.message;showToast(e.message);}
  finally{$('#providerInspect').disabled=false;}
 }
 function updateFields(){
  const selected=templateChoices.find(x=>x.key===$('#alimKind').value);
  const ready=!!(selected?.previewSupported&&selected.configured&&selected.reviewStatus==='검수완료');
  $('#alimRecipientWrap').hidden=!ready;
  $('#alimTo').disabled=!ready;
  $('#alimPreview').disabled=!ready;
  const sendButton=$('#alimSend');if(sendButton)sendButton.disabled=!ready;
  $('#alimSelectionStatus').textContent=!selected?'템플릿을 선택해 주세요.':selected.paused?'이 템플릿은 운영 요청에 따라 발송 중단 상태입니다. 자동·수동 발송이 모두 차단됩니다.':selected.reviewStatus==='검수진행중'?
   '검수진행중인 템플릿입니다. 승인 및 변수 확인 전까지 미리보기·발송을 사용할 수 없습니다.':
   !selected.configured?'서버 템플릿 ID 등록이 필요합니다.':
   ready?'템플릿 ID 등록 완료 · 입력값 형식 검증 가능 (SOLAPI 승인 본문과 변수 일치 여부는 별도 확인 필요)':
   '검수완료 · 서버 ID 등록 완료. SOLAPI 승인 본문의 변수명이 확인되지 않아 발송 내용 검증과 실제 발송은 비활성화되어 있습니다.';
  $('#alimVars').innerHTML=ready?(selected.variables||[]).map(x=>`<label>${esc(x)}<input data-alim-field="${esc(x)}" type="${['사용일','변경사용일','지급예정일'].includes(x)?'date':'text'}" placeholder="${esc(x)}"></label>`).join(''):'';
  $('#alimResult').textContent='';
  $('#alimConfirmBox').hidden=true;
  showProviderDetails();
 }
 const payload=()=>({kind:$('#alimKind').value,to:$('#alimTo').value,variables:Object.fromEntries([...document.querySelectorAll('[data-alim-field]')].map(x=>[x.dataset.alimField,x.value.trim()]))});
 async function preview(){const selected=templateChoices.find(x=>x.key===$('#alimKind').value);if(!selected?.previewSupported||!selected.configured||selected.reviewStatus!=='검수완료')throw Error('변수 확인 후 검증할 수 있는 템플릿입니다.');const p=payload(),r=await api('alimtalk/preview','POST',p);$('#alimResult').textContent='미리보기 검증 성공\n수신번호: '+r.maskedTo+'\n변수: '+JSON.stringify(r.variables,null,2);return p;}
 $('#alimKind').onchange=updateFields;updateFields();
 $('#alimPreview').onclick=safe(preview);
 $('#providerInspect').onclick=()=>fetchProviderTemplates();
 let pendingTest=null;
 const sendStatus=$('#alimSendResult'),confirmBox=$('#alimConfirmBox'),finalSend=$('#alimConfirmSend');
 const sendBtn=$('#alimSend');
 if(sendBtn)sendBtn.onclick=async()=>{
  confirmBox.hidden=true;pendingTest=null;
  try{
   const p=await preview();
   pendingTest=p;
   const recipient=String(p.to||'').replace(/\D/g,'');
   $('#alimConfirmText').textContent='발송 대상: '+recipient.slice(0,3)+'-****-'+recipient.slice(-4)+'. 실제 카카오 알림톡 발송으로 요금이 발생할 수 있습니다. 내용과 번호가 맞으면 아래 확인 버튼을 누르세요.';
   sendStatus.textContent='발송 준비가 완료됐습니다. 아래 최종 발송 버튼을 누르기 전에는 메시지가 전송되지 않습니다.';
   confirmBox.hidden=false;
  }catch(e){sendStatus.textContent='검증 실패: '+e.message;}
 };
 $('#alimCancelSend').onclick=()=>{confirmBox.hidden=true;pendingTest=null;sendStatus.textContent='테스트 발송을 취소했습니다. 알림톡이 전송되지 않았습니다.';};
 finalSend.onclick=async()=>{
  if(!pendingTest){sendStatus.textContent='미리보기 검증부터 진행해 주세요.';return;}
  const data=pendingTest;pendingTest=null;
  finalSend.disabled=true;sendBtn.disabled=true;$('#alimCancelSend').disabled=true;
  sendStatus.textContent='SOLAPI로 테스트 발송을 요청하고 있습니다…';
  try{
   const r=await api('alimtalk/send','POST',{...data,confirm:true,purpose:'test'});
   sendStatus.textContent=r.accepted?'SOLAPI 접수 성공 · 요청 ID: '+r.requestId+'. 실제 카카오톡 수신 여부는 휴대폰과 SOLAPI 발송내역에서 확인해 주세요.':'SOLAPI 접수 실패 · HTTP '+(r.providerStatus||'미확인');
   await loadLogs();
  }catch(e){
   sendStatus.textContent='테스트 발송 실패 · 원인: '+e.message+(e.status?' (HTTP '+e.status+')':'')+'. 실제 수신 및 발송내역을 확인한 후 다시 시도해 주세요.';
   try{await loadLogs();}catch{}
  }finally{
   confirmBox.hidden=true;finalSend.disabled=false;$('#alimCancelSend').disabled=false;
   const selected=templateChoices.find(x=>x.key===$('#alimKind').value);
   sendBtn.disabled=!(selected?.previewSupported&&selected.configured&&selected.reviewStatus==='검수완료');
  }
 };

 async function loadLogs(){const r=await api('alimtalk/logs');$('#alimLogs').innerHTML=`<div class="table-container"><table><thead><tr><th>시간</th><th>유형</th><th>수신번호</th><th>상태</th></tr></thead><tbody>${r.items.map(x=>`<tr><td>${when(x.created)}</td><td>${esc(labels[x.kind]||x.kind)}</td><td>${esc(x.phone_mask)}</td><td>${esc(x.status)}</td></tr>`).join('')||'<tr><td colspan="4">발송 기록이 없습니다.</td></tr>'}</tbody></table></div>`;}
 await loadLogs();
}
async function dashboard(){const d=await api('dashboard'),r=await api('dispatch');$('#page').innerHTML=`<div class="section-head"><div><span class="eyebrow">TODAY'S OPERATIONS</span><h2>오늘의 운영 현황</h2></div><span class="tag">${new Date().toLocaleDateString('ko-KR')}</span></div><div class="metrics">${totalUsersMetric(d)}${metric('기본정보 미등록',d.incomplete+'명','간편가입 후 정보 대기')}${metric('새 장비배차',d.pending+'건','접수대기 요청')}${metric('게시 중 공지',d.activeNotices+'개','현재 게시기간 기준')}</div><div class="card mb"><h3>정식 앱 비로그인 이용 현황</h3><p class="muted">최근 30일 내 통계를 보낸 기기의 누적 보유 건수입니다. 고객명·전화번호·문서 원문은 전송하지 않습니다.</p><div id="guestUsageMetrics" class="list">${guestUsageMetrics(d.guestUsage)}</div></div><div class="card mb"><h3>테스트 앱 실적 (전체 합계에서 제외)</h3><p class="muted">기존 테스트 앱 기록과 시험 데이터로, 실제 사용 건수에 합산하지 않습니다.</p><div class="list" id="testUsageMetrics">${guestUsageMetrics(d.testUsage)}</div></div><div class="two-cols"><div class="card"><div class="section-head"><h3>최근 배차 요청</h3><button class="light" id="toDispatch">배차 관리</button></div><div class="list">${r.items.slice(0,4).map(x=>`<div class="list-item split"><div><strong>${esc(x.equipment)}</strong><p>${esc(x.area)} · ${esc(x.date)}</p></div><span class="tag ${x.status==='접수대기'?'warn':'good'}">${esc(x.status)}</span></div>`).join('')||'<div class="empty">새 요청이 없습니다.</div>'}</div></div><div class="card"><h3>전체 서비스 이용건수</h3><p class="muted">회원 기록 + 정식 앱 비로그인 집계 (시험 기록 제외, 중복 가능)</p><div class="list" id="combinedUsageMetrics">${combinedUsageMetrics(d)}</div><p class="status-note">전자서명 발송, 푸시 알림, 구독 결제는 이 개발본에서 외부 서비스에 연결되지 않았습니다.</p></div></div>`;$('#toDispatch').onclick=safe(async()=>{route='dispatch';await render();});}
async function users(){
 const qs=new URLSearchParams({page:String(userPage)});if(userQuery)qs.set('q',userQuery);if(userBusinessType)qs.set('businessType',userBusinessType);
 const r=await api('users?'+qs.toString()),canClassify=session.role!=='viewer';
 $('#page').innerHTML=`<div class="section-head"><div><h3>회원·이용현황</h3><p class="muted">업체명·대표자·주소·연락처·사업자번호 검색과 사업자유형 분류, 중복의심 회원을 함께 확인합니다.</p></div><span class="tag">검색결과 ${r.total}명 · 중복의심 ${r.duplicateCount||0}명</span></div>
 <div class="card mb"><div class="form-grid"><label class="wide">업체 검색<input id="userSearch" value="${esc(userQuery)}" placeholder="업체명, 대표자, 주소, 연락처, 사업자번호"></label><label>사업자유형<select id="businessTypeFilter"><option value="">전체</option>${['개인회원','프리랜서','개인/프리랜서','개인사업자','법인사업자'].map(v=>`<option ${userBusinessType===v?'selected':''}>${v}</option>`).join('')}</select></label><div class="field"><label>&nbsp;<div class="inline"><button id="userSearchBtn">검색</button><button class="ghost" id="userSearchReset">초기화</button></div></label></div></div></div>
 <p class="notice">${r.fullProfile?'운영권한 계정은 회원 운영에 필요한 연락처·주소를 확인할 수 있습니다.':'조회전용 권한에서는 개인정보가 마스킹됩니다.'} 중복의심은 동일 사업자번호 또는 동일 연락처 기준이며 자동 병합하지 않습니다.</p>
 <div class="table-container"><table><thead><tr><th>회원</th><th>사업자유형</th><th>기본정보</th><th>가입방법</th><th>업종</th><th>구독</th><th>고객 / 견적 / 계약</th><th>중복</th><th>최근 동기화</th><th>상태</th><th>관리</th></tr></thead><tbody>${r.items.map(x=>`<tr>
 <td><strong>${esc(x.businessName||x.name||'이름 미등록')}</strong><small>대표/이름: ${esc(x.name||'-')}<br>${esc(x.registrationNo||'사업자번호 미등록')}</small></td>
 <td>${canClassify?`<select data-business-type="${esc(x.id)}">${['개인회원','프리랜서','개인/프리랜서','개인사업자','법인사업자'].map(v=>`<option ${x.businessType===v?'selected':''}>${v}</option>`).join('')}</select>`:`<span class="tag">${esc(x.businessType||'-')}</span>`}</td>
 <td><strong>${esc(phoneFmt(x.phone))}</strong><small>${esc(x.address||'주소 미등록')}</small></td>
 <td>${(x.identities||[]).map(v=>({kakao:'카카오',naver:'네이버',google:'Google',phone:'휴대폰'}[v]||v)).join(' · ')||'미확인'}</td>
 <td>${esc(x.industry||'업종 미등록')}</td>
 <td><span class="tag ${x.subscription?.plan==='pro'?'good':''}">${x.subscription?.plan==='pro'?'PRO':'FREE'}</span><small>${x.subscription?.adFree?'광고제거':'광고제거 안함'}</small></td>
 <td>${x.counts.customers} / ${x.counts.quotes} / ${x.counts.contracts}</td>
 <td><span class="tag ${x.duplicateStatus==='중복의심'?'warn':'good'}">${esc(x.duplicateStatus||'정상')}</span><small>${esc(x.duplicateReason||'')}</small></td>
 <td>${x.lastSync?when(x.lastSync):'아직 없음'}<br><small>최근 로그인 ${x.lastLogin?when(x.lastLogin):'-'}</small></td>
 <td><span class="tag ${x.status==='active'?'good':'bad'}">${x.status==='active'?'이용중':'제한'}</span></td>
 <td>${session.role==='owner'?`<button class="ghost" data-status="${esc(x.id)}" data-new="${x.status==='active'?'suspended':'active'}">${x.status==='active'?'이용 제한':'제한 해제'}</button>`:'조회'}</td></tr>`).join('')||'<tr><td colspan="11">조건에 맞는 회원이 없습니다.</td></tr>'}</tbody></table></div>
 <div class="pagination"><button class="ghost" id="prev" ${userPage===0?'disabled':''}>이전</button><span>${userPage+1}페이지</span><button class="ghost" id="next" ${(userPage+1)*100>=r.total?'disabled':''}>다음</button></div>`;
 $('#userSearchBtn').onclick=safe(async()=>{userQuery=$('#userSearch').value.trim();userBusinessType=$('#businessTypeFilter').value;userPage=0;await users();});
 $('#userSearch').onkeydown=e=>{if(e.key==='Enter')$('#userSearchBtn').click();};
 $('#businessTypeFilter').onchange=()=>$('#userSearchBtn').click();
 $('#userSearchReset').onclick=safe(async()=>{userQuery='';userBusinessType='';userPage=0;await users();});
 $('#prev').onclick=safe(async()=>{userPage--;await users();});$('#next').onclick=safe(async()=>{userPage++;await users();});
 $$('[data-business-type]').forEach(sel=>sel.onchange=safe(async()=>{await api('users/'+sel.dataset.businessType+'/business-type','PUT',{businessType:sel.value});toast('사업자유형을 변경했습니다.');await users();}));
 $$('[data-status]').forEach(b=>b.onclick=safe(async()=>{const reason=prompt('상태 변경 사유를 5자 이상 입력하세요. 이용 제한 시 현재 로그인 세션도 해제됩니다.');if(!reason)return;await api('users/'+b.dataset.status+'/status','PUT',{status:b.dataset.new,reason});toast('상태를 변경했습니다.');await users();}));
}
async function dispatch(){
 const r=await api('dispatch'),canEdit=session.role!=='viewer';
 $('#page').innerHTML=`<div class="section-head"><div><h3>장비배차 관리</h3><p class="muted">앱 접수건과 관리자 등록건을 한 화면에서 수정·삭제·상태처리합니다.</p></div><div class="inline"><span class="tag">전체 ${r.items.length}건</span>${canEdit?'<button id="addDispatch">+ 배차 등록</button>':''}</div></div>
 <p class="notice">현장 연락처는 신청 회원의 알림톡 수신번호와 다릅니다. 배차 알림은 원비즈 신청 회원의 회원정보 전화번호로 준비됩니다. 현재 실제 발송은 비활성화 상태입니다.</p>
 <div class="table-container"><table><thead><tr><th>상태</th><th>신청 회원</th><th>현장 담당 / 장비</th><th>사용일·도착</th><th>주소</th><th>현장 연락처</th><th>물건 / 층수</th><th>사용시간 / 예상요금</th><th>관리</th></tr></thead><tbody>${r.items.map(x=>`<tr>
 <td><span class="tag ${x.status==='접수대기'?'warn':'good'}">${esc(x.status)}</span><small>${esc(x.id.slice(0,8))}</small></td>
 <td><strong>${esc(x.applicantName||'미등록')}</strong><small>${esc(phoneFmt(x.applicantPhone))}</small></td>
  <td><strong>${esc(x.customerName||'담당자 미등록')}</strong><small>${esc(x.equipment)}</small></td>
 <td>${esc(x.date)}<br><small>${esc(x.arrivalTime||'시간 미입력')}</small></td>
 <td>${esc(x.address||x.area||'-')}</td>
 <td><strong>${esc(phoneFmt(x.phone))}</strong></td>
 <td>${esc(x.goods||'-')}<br><small>${esc(x.floor||'-')}</small></td>
 <td>${Number(x.minutes)||0}분<br><small>${Number(x.estimatedAmount)>0?money(Number(x.estimatedAmount)):'별도 안내'}</small></td>
 <td>${canEdit?`<div class="inline"><button class="light" data-detail="${x.id}">수정</button>${!['작업완료','취소'].includes(x.status)?`<button class="ghost" data-fast="${x.id}" data-rev="${x.revision}" data-state="${x.status==='배차완료'?'작업완료':'배차완료'}">${x.status==='배차완료'?'작업완료':'배차완료'}</button>`:''}<button class="ghost" data-delete="${x.id}">삭제</button></div>`:'조회전용'}</td></tr>`).join('')||'<tr><td colspan="9">접수된 배차 요청이 없습니다.</td></tr>'}</tbody></table></div>`;
 function bindPhone(input){if(!input)return;input.addEventListener('input',()=>{const d=input.value.replace(/\D/g,'').slice(0,11);input.value=d.length<=3?d:d.length<=7?d.slice(0,3)+'-'+d.slice(3):d.slice(0,3)+'-'+d.slice(3,7)+'-'+d.slice(7);});}
 async function memberOptions(){const u=await api('users?page=0');return u.items.map(x=>`<option value="${esc(x.id)}">${esc(x.businessName||x.name||x.id)} · ${esc(phoneFmt(x.phone))}</option>`).join('');}
 if(canEdit)$('#addDispatch').onclick=safe(async()=>{const opts=await memberOptions(),box=document.createElement('dialog');box.className='dialog';box.innerHTML=`<h3>배차 등록</h3><div class="form-grid"><label class="wide">원비즈 회원<select id="userId"><option value="">회원 선택</option>${opts}</select></label><label>현장 고객/담당자<input id="customerName"></label><label>장비<select id="equipment"><option>사다리차</option><option>스카이차</option><option>크레인</option></select></label><label>사용일<input id="date" type="date"></label><label>도착시간<input id="arrivalTime" type="time"></label><label>현장 연락처<input id="phone" inputmode="tel" placeholder="010-0000-0000"></label><label class="wide">작업주소<input id="address"></label><label>층수<input id="floor"></label><label>물건종류<input id="goods"></label><label>사용시간(분)<input id="minutes" type="number" min="30" step="30" value="30"></label><label>예상요금<input id="estimatedAmount" type="number" min="0" step="1000" value="0"></label><label class="wide">메모<textarea id="note" rows="3"></textarea></label></div><div class="inline right mt"><button class="ghost" id="close">취소</button><button id="save">등록</button></div><p id="detailError" class="error"></p>`;document.body.append(box);box.showModal();box.addEventListener('close',()=>box.remove());$('#close',box).onclick=()=>box.close();bindPhone($('#phone',box));$('#save',box).onclick=async()=>{try{await api('dispatch','POST',{userId:$('#userId',box).value,record:{customerName:$('#customerName',box).value,equipment:$('#equipment',box).value,date:$('#date',box).value,arrivalTime:$('#arrivalTime',box).value,address:$('#address',box).value,phone:$('#phone',box).value,floor:$('#floor',box).value,goods:$('#goods',box).value,minutes:Number($('#minutes',box).value),estimatedAmount:Number($('#estimatedAmount',box).value),note:$('#note',box).value}});box.close();toast('배차를 등록했습니다.');await dispatch();}catch(e){$('#detailError',box).textContent=e.message;}};});
 $('[data-fast]').forEach(b=>b.onclick=safe(async()=>{const result=await api('dispatch/'+b.dataset.fast,'PUT',{revision:Number(b.dataset.rev),status:b.dataset.state});toast('배차 상태 변경 완료 · 알림톡: '+({preview_only:'미발송(검증 대기)',accepted:'접수됨',failed:'발송 실패',needs_information:'수신정보 확인 필요',not_required:'안내 대상 아님'}[result.notification?.state]||'확인 필요'));await dispatch();}));
 $$('[data-delete]').forEach(b=>b.onclick=safe(async()=>{if(!confirm('이 배차 요청을 삭제할까요? 삭제 후 복구할 수 없습니다.'))return;await api('dispatch/'+b.dataset.delete,'DELETE');toast('배차 요청을 삭제했습니다.');await dispatch();}));
 $$('[data-detail]').forEach(b=>b.onclick=safe(async()=>{const d=await api('dispatch/'+b.dataset.detail,'POST',{reason:'배차 확인 및 수정'}),box=document.createElement('dialog');box.className='dialog';box.innerHTML=`<h3>${esc(d.equipment)} · 배차 상세/수정</h3><div class="form-grid"><label>현장 고객/담당자<input id="customerName" value="${esc(d.customerName||'')}"></label><label>장비<select id="equipment"><option ${d.equipment==='사다리차'?'selected':''}>사다리차</option><option ${d.equipment==='스카이차'?'selected':''}>스카이차</option><option ${d.equipment==='크레인'?'selected':''}>크레인</option></select></label><label>사용일<input id="date" type="date" value="${esc(d.date)}"></label><label>도착시간<input id="arrivalTime" type="time" value="${esc(d.arrivalTime||'')}"></label><label>현장 연락처<input id="phone" inputmode="tel" value="${esc(phoneFmt(d.phone))}"></label><label class="wide">작업주소<input id="address" value="${esc(d.address||'')}"></label><label>층수<input id="floor" value="${esc(d.floor||'')}"></label><label>물건종류<input id="goods" value="${esc(d.goods||'')}"></label><label>사용시간(분)<input id="minutes" type="number" min="30" step="30" value="${Number(d.minutes)||30}"></label><label>예상요금<input id="estimatedAmount" type="number" min="0" step="1000" value="${Number(d.estimatedAmount)||0}"></label><label class="wide">메모<textarea id="note" rows="3">${esc(d.note||'')}</textarea></label><label>상태<select id="state">${[d.status,...({'접수대기':['확인중','배차완료','취소'],'확인중':['배차완료','취소'],'배차완료':['작업완료','취소'],'작업완료':[],'취소':[]}[d.status]||[])].filter((v,i,a)=>a.indexOf(v)===i).map(v=>`<option>${v}</option>`).join('')}</select></label></div><div class="inline right mt"><button class="ghost" id="close">닫기</button><button id="apply">수정 저장</button></div><p id="detailError" class="error"></p>`;document.body.append(box);box.showModal();box.addEventListener('close',()=>box.remove());$('#close',box).onclick=()=>box.close();bindPhone($('#phone',box));$('#apply',box).onclick=async()=>{try{const record={customerName:$('#customerName',box).value,equipment:$('#equipment',box).value,date:$('#date',box).value,arrivalTime:$('#arrivalTime',box).value,address:$('#address',box).value,phone:$('#phone',box).value,floor:$('#floor',box).value,goods:$('#goods',box).value,minutes:Number($('#minutes',box).value),estimatedAmount:Number($('#estimatedAmount',box).value),note:$('#note',box).value};const result=await api('dispatch/'+d.id,'PUT',{status:$('#state',box).value,revision:d.revision,record});box.close();toast('배차 정보 저장 완료 · 알림톡: '+({preview_only:'미발송(검증 대기)',accepted:'접수됨',failed:'발송 실패',needs_information:'수신정보 확인 필요',not_required:'안내 대상 아님'}[result.notification?.state]||'확인 필요'));await dispatch();}catch(e){$('#detailError',box).textContent=e.message;}};}));
}
async function notices(){const r=await api('notices'),can=session.role!=='viewer';$('#page').innerHTML=`<div class="two-cols"><div class="card"><h3>공지 등록</h3><p class="muted">원비즈 웹 안에 게시하는 공지입니다. 휴대폰 PUSH·카카오 알림톡 발송이 아닙니다.</p><form id="noticeForm"><label>제목<input name="title" required maxlength="120" ${can?'':'disabled'}></label><label>내용<textarea name="body" rows="5" required maxlength="4000" ${can?'':'disabled'}></textarea></label><label>대상<select id="targetMode"><option value="all">전체 사용자</option><option value="one">특정 사용자</option></select></label><label id="targetWrap" class="hidden">대상 회원 ID<input id="targetId" placeholder="회원 목록의 고유 ID"></label><div class="form-grid"><label>게시 시작<input name="starts" type="datetime-local" value="${inputDate(Date.now()-60000)}" required></label><label>게시 종료<input name="ends" type="datetime-local" value="${inputDate(Date.now()+7*86400000)}" required></label></div><label class="check"><input name="important" type="checkbox">중요 공지</label><button type="submit" ${can?'':'disabled'}>공지 저장</button><p id="formError" class="error"></p></form></div><div class="card"><h3>등록된 공지</h3><div class="list">${r.items.map(n=>`<div class="list-item"><div class="split"><strong>${esc(n.title)}</strong><span class="tag">${n.active?'사용':'중지'}</span></div><p>${esc(n.body)}</p><small>${when(n.starts)} ~ ${when(n.ends)}<br>대상: ${n.target==='all'?'전체':esc(n.target)}</small>${can&&n.active?`<div class="mt"><button class="ghost" data-stop="${n.id}">게시 중지</button></div>`:''}</div>`).join('')||'<p class="muted">등록된 공지가 없습니다.</p>'}</div></div></div>`;$('#targetMode').onchange=()=>$('#targetWrap').classList.toggle('hidden',$('#targetMode').value==='all');$('#noticeForm').onsubmit=safe(async()=>{const f=$('#noticeForm');await api('notices','POST',{title:$('[name=title]',f).value,body:$('[name=body]',f).value,target:$('#targetMode').value==='all'?'all':$('#targetId').value.trim(),starts:new Date($('[name=starts]',f).value).getTime(),ends:new Date($('[name=ends]',f).value).getTime(),important:$('[name=important]',f).checked});toast('공지를 저장했습니다.');await notices();});$$('[data-stop]').forEach(b=>b.onclick=safe(async()=>{if(confirm('공지 게시를 중지할까요?')){await api('notices/'+b.dataset.stop,'DELETE');await notices();}}));}
async function audit(){const r=await api('audit');$('#page').innerHTML=`<h3>관리자·보안 처리기록</h3><p class="muted mb">조회·수정 이력을 기록합니다. 인증번호·비밀번호·문서 원문은 로그에 넣지 않습니다.</p><div class="table-container"><table><thead><tr><th>시간</th><th>작업</th><th>주체</th><th>대상</th><th>기록</th></tr></thead><tbody>${r.items.map(x=>`<tr><td>${when(x.at)}</td><td>${esc(x.action)}</td><td>${esc(x.actor)}</td><td>${esc(x.target)}</td><td>${esc(x.detail)}</td></tr>`).join('')}</tbody></table></div>`;}
async function settings(){const d=await api('settings');$('#page').innerHTML=`<div class="two-cols"><div class="card"><h3>회원가입 연결 상태</h3><div class="list">${[['휴대폰 인증',d.phone==='demo'?'개발용 · 문자 미발송':d.phone==='configured'?'환경설정 있음 · 실서비스 검증 필요':'설정 전'],...Object.entries(d.oauth).map(([k,v])=>[({kakao:'카카오',naver:'네이버',google:'Google'}[k]||k),v?'환경설정 있음 · 실서비스 검증 필요':'설정 전'])].map(([a,b])=>`<div class="list-item split"><span>${esc(a)}</span><strong>${esc(b)}</strong></div>`).join('')}</div><p class="notice">소셜 로그인 성공 시 원비즈 회원을 자동 생성합니다. 사업자 정보는 로그인 후 추가 등록하며 관리자 승인 절차는 사용하지 않습니다.</p></div><div class="card"><h3>운영 범위</h3><div class="list"><div class="list-item">PC·모바일 웹: 같은 원비즈 계정 데이터</div><div class="list-item">Android: 소셜 로그인 후 자동 계정 연결</div><div class="list-item">동기화: 앱 실행·업무 저장 시 자동</div><div class="list-item">저장소: 암호화 SQLite · 단일 서버용</div><div class="list-item">푸시/알림톡: 외부 발송 미연동</div><div class="list-item">구독 DB·권한 구조: 준비 완료</div><div class="list-item">Google Play Billing: 미연동</div><div class="list-item">광고 SDK: 미연동</div><div class="list-item">약관·개인정보: ${d.legal==='draft'?'검토 전 초안':'운영자 승인 설정'}</div></div><p class="status-note">구독 플랜은 FREE/PRO, 광고제거 여부, 만료일, 기능권한(entitlements)을 저장할 수 있도록 준비했습니다. 현재는 결제·광고를 실제로 연결하지 않으며 기존 기능 제한도 적용하지 않습니다. 기존 Android 6자리 연결코드·관리자 승인 메뉴는 호환용 API만 유지하고, 신규 가입 흐름에서는 사용하지 않습니다.</p></div></div>`;}
start().catch(e=>root.textContent=e.message);

// 관리자 화면이 열려 있을 때만 15초 간격으로 새 접수 건수를 확인합니다. PUSH 발송이 아닙니다.
let lastPending=null,pollBusy=false;
setInterval(async()=>{if(!session||document.hidden||pollBusy)return;pollBusy=true;try{const d=await api('dashboard');if(lastPending!==null&&d.pending>lastPending)toast('새 장비배차 요청이 '+(d.pending-lastPending)+'건 접수되었습니다.');lastPending=d.pending;if(route==='dashboard'&&$('#totalUsersMetric'))$('#totalUsersMetric').outerHTML=totalUsersMetric(d);if(route==='dashboard'&&$('#guestUsageMetrics'))$('#guestUsageMetrics').innerHTML=guestUsageMetrics(d.guestUsage);if(route==='dashboard'&&$('#testUsageMetrics'))$('#testUsageMetrics').innerHTML=guestUsageMetrics(d.testUsage);if(route==='dashboard'&&$('#combinedUsageMetrics'))$('#combinedUsageMetrics').innerHTML=combinedUsageMetrics(d);}catch(e){if(e.status===401)session=null;}finally{pollBusy=false;}},15000);
