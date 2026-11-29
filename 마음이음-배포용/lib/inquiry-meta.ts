// 화면과 서버가 함께 쓰는 문의 상수 (서버 전용 모듈을 불러오지 않는다).
export const CATEGORIES=[
 {id:'friends',label:'교우관계·다툼',hint:'친구와의 갈등, 놀이 중 일'},
 {id:'study',label:'학습·평가',hint:'수업, 과제, 평가 결과'},
 {id:'guidance',label:'생활지도',hint:'규칙, 지도 방식에 대한 질문'},
 {id:'health',label:'건강·급식',hint:'알레르기, 보건실, 급식'},
 {id:'schedule',label:'일정·안내',hint:'행사, 준비물, 공지'},
 {id:'other',label:'기타 문의',hint:'그 밖의 궁금한 점'}
] as const;
export type CategoryId=typeof CATEGORIES[number]['id'];
export const categoryLabel=(id:string)=>CATEGORIES.find(c=>c.id===id)?.label||'기타 문의';
export const REQUESTS=['사실 확인 요청','상담 예약','정보 안내만'] as const;
export const STATUSES=[
 {id:'new',label:'새 문의'},{id:'checking',label:'확인 중'},{id:'scheduled',label:'상담 예정'},{id:'done',label:'완료'}
] as const;
export type StatusId=typeof STATUSES[number]['id'];
export const statusLabel=(id:string)=>STATUSES.find(s=>s.id===id)?.label||id;

// ③ 타임라인 이벤트 이름
export const EVENT_LABELS:Record<string,string>={
 created:'문의 접수',structured:'AI 정리 · 개인정보 가림',viewed:'교사 확인 시작',status:'상태 변경',guide:'대응 가이드 생성',
 reply:'답변 발송',scheduled:'상담 일정 확정',record:'상담 기록 저장',opinion:'학부모 의견',followup:'사후 관리 일정',done:'처리 완료'
};
