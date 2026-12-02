// POWDERLINE HOKKAIDO — Global Application Configuration
// 이 파일은 PC 및 모바일 공통으로 적용되는 설정 파일입니다.
// Secret Key나 'sk.'(비밀 토큰)은 절대 이 파일에 포함하지 마세요.

window.POWDERLINE_CONFIG = {
  // Supabase 클라우드 설정 (Publishable Key는 공개용 클라이언트 키입니다)
  supabaseUrl: 'https://lxfsvhwibiaspnaduhri.supabase.co',
  supabasePublishableKey: 'sb_publishable_1ephBEp88K0I6OK0HoPMXw_QOvHklEY'
};

// Mobile PWA Web Push (powder alerts). Fill in from the EXISTING Firebase project (Project settings > General > Web app,
// and Cloud Messaging > Web Push certificates > public key). Left null = web push off; the Android app is unaffected.
// window.POWDERLINE_WEB_PUSH = { firebase: { apiKey: '', projectId: '', messagingSenderId: '', appId: '' }, vapidKey: '' };
// Existing Firebase project powderline-54563 (same project as the Android app). apiKey / appId = the WEB app's values
// (Project settings > General > Your apps > Web app). Public client identifiers, not secrets.
window.POWDERLINE_WEB_PUSH = window.POWDERLINE_WEB_PUSH || {
  firebase: {
    apiKey: 'AIzaSyBz07qQ40p3DAv1VQRCI5WhwB3sBPRV-Eg',
    projectId: 'powderline-54563',
    messagingSenderId: '604073250614',
    appId: '1:604073250614:web:664e0f88ad0b5f8da5ed97'
  },
  vapidKey: 'BAxPqGYodhZ5MH9a1jAGsafUj0g8XiCTYPLJ93RAIgfVaJpMGEjZf-ERLvSTr46-gQ2wjio6kZCetWvLPdTsiPY'
};
