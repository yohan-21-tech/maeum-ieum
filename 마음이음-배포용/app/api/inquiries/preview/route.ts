// ① 스마트 문의 접수: 보내기 전에 AI 정리 결과를 미리 보여준다 (저장하지 않음).
import {db} from '@/lib/db';
import {secure,ok,fail,parseBody} from '@/lib/api';
import {hasAiConsent} from '@/lib/auth';
import {allowRequest} from '@/lib/rate-limit';
import {cleanHeard,structureInquiry} from '@/lib/inquiry';
import {inquiryInputSchema} from '@/lib/inquiry-server';

export const maxDuration=60;
export async function POST(req:Request){
 const a=await secure(req,['parent']);if('error'in a)return a.error;
 const p=inquiryInputSchema.safeParse(await parseBody(req));
 if(!p.success)return fail('유형, 언제·어디서, 들은 내용(5자 이상), 원하는 도움을 확인해 주세요.');
 if(p.data.heard.includes('�'))return fail('글자가 깨져서 전송되었습니다. 다시 입력해 주세요.');
 const student=await db.student.findFirst({where:{id:p.data.studentId,parentId:a.user.id},include:{teacher:{select:{name:true,availableStart:true,availableEnd:true}}}});
 if(!student)return fail('연결된 자녀가 아닙니다. 내 정보에서 선생님께 받은 연결 코드를 먼저 입력해 주세요.',403);
 if(!allowRequest(`inq:${a.user.id}`,20))return fail('요청이 많습니다. 잠시 후 다시 시도해 주세요.',429);
 const heard=cleanHeard(p.data.heard,[a.user.name,student.alias,student.teacher.name],student.alias);
 const summary=await structureInquiry(p.data as never,heard,hasAiConsent(a.user));
 return ok({summary,teacher:student.teacher,student:{alias:student.alias},privacyNotice:'아이 이름과 연락처는 자동으로 가렸어요. 아이에게 들은 내용은 ‘전해 들은 내용’으로 표시되어 전달됩니다.'});
}
