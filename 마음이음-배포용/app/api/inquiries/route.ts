// ① 문의 접수(학부모) · ③ 문의함 목록(교사: 상태별 수 포함)
import {z} from 'zod';
import {db} from '@/lib/db';
import {secure,ok,fail,parseBody} from '@/lib/api';
import {protect} from '@/lib/crypto';
import {allowRequest} from '@/lib/rate-limit';
import {STATUSES,cleanHeard,ruleSummary} from '@/lib/inquiry';
import {addEvent,inquiryInputSchema,listView} from '@/lib/inquiry-server';

const createSchema=inquiryInputSchema.extend({
 summaryHeard:z.string().trim().min(5).max(2000).optional(),
 summaryOneLine:z.string().trim().max(120).optional(),
 summaryMode:z.enum(['ai','mock','fallback']).optional()
});

export async function GET(req:Request){
 const a=await secure(req);if('error'in a)return a.error;
 const where=a.user.role==='teacher'?{teacherId:a.user.id}:{parentId:a.user.id};
 const rows=await db.inquiry.findMany({where,orderBy:{createdAt:'desc'},take:200,include:{student:{select:{alias:true}}}});
 const counts=Object.fromEntries(STATUSES.map(s=>[s.id,rows.filter(r=>r.status===s.id).length]));
 return ok({inquiries:rows.map(listView),counts});
}

export async function POST(req:Request){
 const a=await secure(req,['parent']);if('error'in a)return a.error;
 const p=createSchema.safeParse(await parseBody(req));
 if(!p.success)return fail('문의 내용을 확인해 주세요.');
 const b=p.data;
 if(b.heard.includes('�')||b.summaryHeard?.includes('�'))return fail('글자가 깨져서 전송되었습니다. 다시 입력해 주세요.');
 if(!allowRequest(`inq-create:${a.user.id}`,10))return fail('요청이 많습니다. 잠시 후 다시 시도해 주세요.',429);
 const student=await db.student.findFirst({where:{id:b.studentId,parentId:a.user.id},include:{teacher:{select:{id:true,name:true}}}});
 if(!student)return fail('연결된 자녀가 아닙니다.',403);
 const names=[a.user.name,student.alias,student.teacher.name];
 const heard=cleanHeard(b.heard,names,student.alias);
 // 학부모가 미리보기에서 고친 정리본도 다시 가린 뒤 저장한다.
 const base=ruleSummary(b as never,heard);
 const editedHeard=b.summaryHeard?cleanHeard(b.summaryHeard,names,student.alias):base.heard;
 const oneLine=b.summaryOneLine?cleanHeard(b.summaryOneLine,names,student.alias):(editedHeard.length>60?editedHeard.slice(0,58)+'…':editedHeard);
 const summary={...base,heard:editedHeard,oneLine,mode:b.summaryMode||'mock'};
 const row=await db.$transaction(async tx=>{
  const q=await tx.inquiry.create({data:{parentId:a.user.id,teacherId:student.teacher.id,studentId:student.id,category:b.category,whenText:b.whenText,whereText:b.whereText,heard:protect(heard),requestsJson:protect(JSON.stringify(b.requests)),summaryJson:protect(JSON.stringify(summary))}});
  await addEvent(tx,q.id,a.user.id,'created',`${summary.category} · ${b.requests.join(', ')}`);
  await addEvent(tx,q.id,null,'structured',summary.mode==='ai'?'AI가 항목별로 정리, 이름·연락처 가림':'항목별 정리, 이름·연락처 가림');
  await tx.auditLog.create({data:{userId:a.user.id,action:'inquiry.created',detail:q.id}});
  return q;
 });
 return ok({inquiryId:row.id},201);
}
