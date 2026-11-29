// 스마트 문의 접수(①) · AI 상담·대응 가이드(②) · 상담 관리·이력(③)의 공통 규칙.
// AI가 없거나 막히면 규칙 기반으로 같은 모양의 결과를 돌려준다. AI는 제안만 하고, 보내는 것은 사람이 한다.
import {askModel} from './model';
import {redactText} from './privacy';
import {maskProfanity} from './profanity';
import {searchSimilar,type CaseInput} from './cbr';
import {findLawSources,koreaDate} from './laws';

import {CATEGORIES,categoryLabel,type CategoryId} from './inquiry-meta';
export * from './inquiry-meta';

export type InquiryInput={category:CategoryId;whenText:string;whereText:string;heard:string;requests:string[]};
export type InquirySummary={oneLine:string;category:string;whenWhere:string;heard:string;requests:string;mode:'ai'|'mock'|'fallback'};

// 입력을 AI에 보내기 전·저장하기 전에 항상 거치는 정리: 욕설 가림 + 이름·연락처 가림.
// child: 문의 대상 자녀의 별칭. 교사는 누구 이야기인지 이미 알기 때문에 '아이'로 바꿔 읽기 쉽게 한다.
export function cleanHeard(text:string,knownNames:string[]=[],child?:string){
 let t=maskProfanity(text.trim()).text;
 if(child&&child.trim().length>=2){const c=child.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');t=t.replace(new RegExp(`${c}(이)?`,'g'),'아이');}
 return redactText(t,knownNames);
}

// ① 규칙 기반 정리: AI가 없어도 같은 항목으로 보여준다.
export function ruleSummary(input:InquiryInput,heard:string):Omit<InquirySummary,'mode'>{
 const first=heard.split(/(?<=[.!?。])\s+|\n/)[0]?.trim()||heard;
 const short=first.length>60?first.slice(0,58)+'…':first;
 return {oneLine:short,category:categoryLabel(input.category),whenWhere:[input.whenText,input.whereText].filter(Boolean).join(', '),heard,requests:input.requests.join(', ')||'정보 안내'};
}
export async function structureInquiry(input:InquiryInput,heard:string,useAi:boolean):Promise<InquirySummary>{
 const base=ruleSummary(input,heard);
 if(!useAi)return {...base,mode:'mock'};
 const r=await askModel('학부모가 아이에게 전해 들은 내용을 교사에게 전달하기 위해 중립적으로 정리합니다. 감정 표현과 추측을 빼고, 전해 들은 사실만 1~2문장으로 쓰세요. 상대 학생의 잘못을 단정하지 말고, 없는 내용을 더하지 마세요. 문장은 "~했다고 함"처럼 전해 들은 말투로 끝내세요.',`[유형] ${base.category}\n[언제·어디] ${base.whenWhere}\n[전해 들은 내용] ${heard}`);
 if(!r.text)return {...base,mode:r.mode};
 const neutral=r.text.replace(/\s+/g,' ').trim();
 return {...base,heard:neutral,oneLine:neutral.length>60?neutral.slice(0,58)+'…':neutral,mode:'ai'};
}

// ② 확인할 사실: 유형별 기본 질문 + 공통 질문. 교사가 답을 적고 확인 표시한 것만 답변 초안에 들어간다.
const CHECKS:Record<string,string[]>={
 friends:['교사가 직접 본 장면이 있는가?','관련 학생들의 설명을 각각 들었는가?','함께 본 친구(목격 학생)가 있는가?','다친 곳이나 보건실 방문이 있었는가?'],
 study:['해당 평가·과제의 기준을 다시 확인했는가?','학생의 결과물이나 기록을 확인했는가?','다른 학생과 같은 기준이 적용되었는가?'],
 guidance:['지도 당시 상황과 사용한 말을 기록해 두었는가?','학급 규칙이 미리 안내되었는가?','학생 본인의 설명을 들었는가?'],
 health:['보건교사·영양교사 등 담당자와 확인했는가?','가정에서 알려 준 건강 정보가 기록되어 있는가?','당일 학생의 상태를 확인했는가?'],
 schedule:['공지가 나간 날짜와 경로를 확인했는가?','공지 내용이 정확했는가?','다른 가정도 같은 문의를 했는가?'],
 other:['문의 내용 중 학교가 확인할 수 있는 부분은 무엇인가?','담당 부서나 담당자가 따로 있는가?']
};
export type CheckItem={id:string;question:string;answer:string;confirmed:boolean};
export function checklistFor(category:string):CheckItem[]{
 const qs=[...(CHECKS[category]||CHECKS.other),'학부모와 연락한 시간·방법을 기록했는가?'];
 return qs.map((question,i)=>({id:`k${i+1}`,question,answer:'',confirmed:false}));
}

// ② 답변 초안: 확인 표시한 사실만 쓴다. 확인되지 않은 것은 "확인 중"으로만 언급한다.
export function ruleDraft(confirmed:CheckItem[],pending:CheckItem[],requests:string[]){
 const facts=confirmed.map(c=>c.answer.trim()).filter(Boolean);
 const lines=['말씀 주셔서 감사합니다.'];
 if(facts.length)lines.push(`지금까지 확인한 내용은 다음과 같습니다. ${facts.join(' / ')}.`);
 else lines.push('현재 관련 내용을 확인하고 있습니다.');
 if(pending.length&&facts.length)lines.push('나머지 부분은 확인 중이며, 확인되는 대로 다시 안내드리겠습니다.');
 if(requests.includes('상담 예약'))lines.push('상담을 원하시면 편하신 날짜와 시간대를 알려 주세요.');
 return lines.join(' ');
}
export async function draftReply(category:string,summary:InquirySummary,checklist:CheckItem[],requests:string[],useAi:boolean){
 const confirmed=checklist.filter(c=>c.confirmed&&c.answer.trim());
 const pending=checklist.filter(c=>!c.confirmed||!c.answer.trim());
 const fallback=ruleDraft(confirmed,pending,requests);
 if(!useAi)return {draft:fallback,mode:'mock' as const};
 const r=await askModel('교사가 학부모에게 보낼 답장 초안을 씁니다. 교사 입장에서, 존중하는 말투로 3~5문장. 아래 [확인된 사실]만 사실로 쓰세요. 아직 확인 중인 내용이 있으면 "나머지 부분은 확인 중이며, 확인되는 대로 다시 안내드리겠다"는 한 문장으로만 말하고, 교사 내부 점검 항목은 나열하지 마세요. 상대 학생이나 학부모의 의도를 단정하지 말고, 사과나 약속을 지어내지 마세요.',
  `[문의 유형] ${categoryLabel(category)}\n[학부모 문의 요약] ${summary.heard}\n[요청] ${requests.join(', ')}\n[확인된 사실] ${confirmed.map(c=>c.answer.trim()).join(' / ')||'없음'}\n[확인 중인 항목 수] ${pending.length}`);
 return r.text?{draft:r.text,mode:'ai' as const}:{draft:fallback,mode:r.mode};
}

// ② 근거: 공식 자료(기준일 포함) + 유사도 20 이상인 가상 사례만.
export async function evidenceFor(category:string,heard:string,cases:CaseInput[]){
 const query=`${categoryLabel(category)} ${heard}`;
 // 공식 자료는 학부모 민원·의견 응대 기준을 함께 찾는다 (사안 자체의 판단 근거가 아님).
 const lawQuery=`${query} 민원 의견`;
 const asOf=koreaDate();
 const laws=(await findLawSources(lawQuery,asOf)).slice(0,1).map(s=>({id:s.id,title:s.title,publisher:s.publisher,url:s.url,snippet:s.snippet,reviewDue:s.reviewDue,reviewOverdue:s.reviewOverdue}));
 const similar=searchSimilar(query,cases,2).filter(c=>c.similarity>=20).map(c=>({id:c.id,title:c.title,resolution:c.resolution,lesson:c.lesson,similarity:c.similarity}));
 return {asOf,laws,cases:similar,notice:'공식 자료는 개별 사안에 대한 판단이 아니며, 사례는 실제 판례가 아닌 가상 사례입니다.'};
}


