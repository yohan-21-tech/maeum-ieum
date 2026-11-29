import {describe,expect,it} from 'vitest';
import {checklistFor,cleanHeard,draftReply,ruleSummary,structureInquiry,CATEGORIES,STATUSES} from '../lib/inquiry';

const input={category:'friends' as const,whenText:'어제',whereText:'점심시간',heard:'민준이가 밀어서 넘어졌다고 했어요',requests:['사실 확인 요청']};

describe('스마트 문의 접수',()=>{
 it('6가지 유형과 4단계 상태를 가진다',()=>{expect(CATEGORIES).toHaveLength(6);expect(STATUSES.map(s=>s.id)).toEqual(['new','checking','scheduled','done']);});
 it('알려진 이름과 연락처를 가린다',()=>{const t=cleanHeard('민준이가 그랬대요. 010-1234-5678로 연락 주세요',['민준']);expect(t).not.toContain('민준');expect(t).not.toContain('1234-5678');});
 it('욕설을 * 로 가린다',()=>{expect(cleanHeard('그 애가 씨발이라고 했대요')).toContain('*');});
 it('AI 없이도 같은 모양의 요약을 만든다',async()=>{const heard=cleanHeard(input.heard,['민준']);const s=await structureInquiry(input,heard,false);expect(s.category).toBe('교우관계·다툼');expect(s.whenWhere).toContain('점심시간');expect(s.oneLine.length).toBeGreaterThan(0);expect(s.heard).not.toContain('민준');expect(ruleSummary(input,heard).requests).toContain('사실 확인');});
});

describe('대응 가이드',()=>{
 it('유형별 체크리스트에 연락 기록 항목이 항상 들어간다',()=>{for(const c of CATEGORIES){const l=checklistFor(c.id);expect(l.length).toBeGreaterThanOrEqual(2);expect(l.some(x=>x.question.includes('연락한 시간')));expect(l.every(x=>!x.confirmed));}});
 it('초안은 확인한 사실만 쓰고, 확인 안 된 답은 쓰지 않는다',async()=>{
  const list=checklistFor('friends').map((c,i)=>({...c,answer:i===0?'두 학생 면담 완료':'아직비밀메모',confirmed:i===0}));
  const s=await structureInquiry(input,cleanHeard(input.heard),false);
  const r=await draftReply('friends',s,list,input.requests,false);
  expect(r.draft).toContain('두 학생 면담 완료');expect(r.draft).not.toContain('아직비밀메모');
 });
});
