'use strict';

// Default-deny policy for paid messages from the no-login Android app.
// The public-customer switch must be explicitly enabled by the operator.
function guestAlimtalkPermission(env, to) {
 const testNumbers=new Set(String(env.ONEBIZ_GUEST_ALIMTALK_ALLOWED_TO||'')
  .split(/[,;\s]+/).map(value=>value.replace(/\D/g,'')).filter(value=>/^010\d{8}$/.test(value)));
 const testRecipient=testNumbers.has(to);
 const publicRecipient=!testRecipient && env.ONEBIZ_GUEST_ALIMTALK_PUBLIC_ENABLED==='true';
 const providerEnabled=env.ONEBIZ_GUEST_ALIMTALK_ENABLED==='true'&&env.SOLAPI_GUEST_SEND_ENABLED==='true';
 const enabled=providerEnabled&&(testRecipient||publicRecipient);
 const reason=!providerEnabled?'비로그인 알림톡 발송이 비활성화되어 있습니다. 일반 카카오톡 공유를 사용해 주세요.':
  !testRecipient&&!publicRecipient?'등록된 시험 수신번호만 알림톡 발송이 가능합니다. 일반 카카오톡 공유를 사용해 주세요.':'';
 return {enabled,testRecipient,publicRecipient,reason};
}
module.exports={guestAlimtalkPermission};
