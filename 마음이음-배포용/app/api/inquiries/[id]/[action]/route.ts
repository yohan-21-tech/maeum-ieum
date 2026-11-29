// ② 대응 가이드 생성(교사) · 검토 후 답변 보내기(교사) · 학부모 의견(학부모)
import {z} from 'zod';
import {db} from '@/lib/db';
import {secure,ok,fail,parseBody} from '@/lib/api';
import {hasAiConsent} from '@/lib/auth';
import {protect,safeJson} from '@/lib/crypto';
import {allowRequest} from '@/lib/rate-limit';
import {analyzeEmotion} from '@/lib/emotion';
import {checklistFor,cleanHeard,draftReply,evidenceFor,type CheckItem,type InquirySummary} from '@/lib/inquiry';
import {addEvent,detailView,inquiryFor} from '@/lib/inquiry-server';

export const maxDuration=60;
const guideSchema=z.object({checklist:z.array(z.object({id:z.string().max(20),question:z.string().max(300),answer:z.string().max(1000),confirmed:z.boolean()}).strict()).max(20).optional()}).strict();
const replySchema=z.object({text:z.string().trim().min(2).max(4000),humanApproved:z.literal(true),confirmedWarning:z.boolean().optional()}).strict();
const opinionSchema=z.object({type:z.enum(['agree','more']),text:z.string().trim().max(1000).optional()}).strict();

export async function POST(req:Request,{params}:{params:Promise<{id:string;action:string}>}){
 const {id,action}=await params;
 const a=await secure(req);if('error'in a)return a.error;
 const q=await inquiryFor(a.user,id);if(!q)return fail('문의를 찾을 수 없습니다.',404);
 const body=await parseBody(req);
 const names=[q.parent.name,q.student.alias,q.teacher.name];

 if(action==='guide'){
  if(a.user.role!=='teacher')return fail('교사 전용 기능입니다.',403);
  const p=guideSchema.safeParse(body);if(!p.success)return fail('체크리스트 형식을 확인해 주세요.');
  if(!allowRequest(`inq-ai:${a.user.id}`,20))return fail('요청이 많습니다. 잠시 후 다시 시도해 주세요.',429);
  const saved=safeJson<CheckItem[]>(q.checklistJson,[]);
  const checklist=(p.data.checklist||(saved.length?saved:checklistFor(q.category))).map(c=>({...c,answer:cleanHeard(c.answer,names,q.student.alias)}));
  const summary=safeJson<InquirySummary>(q.summaryJson,{} as InquirySummary);
  const requests=safeJson<string[]>(q.requestsJson,[]);
  const useAi=hasAiConsent(a.user);
  const [draft,evidence]=await Promise.all([draftReply(q.category,summary,checklist,requests,useAi),evidenceFor(q.category,summary.heard||'',await db.caseLibrary.findMany())]);
  await db.$transaction(async tx=>{
   await tx.inquiry.update({where:{id},data:{checklistJson:protect(JSON.stringify(checklist)),replyDraft:protect(draft.draft)}});
   if(!q.events.some(e=>e.type==='guide'))await addEvent(tx,id,a.user.id,'guide');
  });
  return ok({checklist,draft:draft.draft,mode:draft.mode,evidence,notice:'AI 초안은 확인 표시한 사실만 사용합니다. 보내기 전에 직접 검토·수정하세요.'});
 }

 if(action==='reply'){
  if(a.user.role!=='teacher')return fail('교사 전용 기능입니다.',403);
  const p=replySchema.safeParse(body);if(!p.success)return fail('답변 내용을 검토하고 전송 확인을 선택해 주세요.');
  if(p.data.text.includes('�'))return fail('글자가 깨져서 전송되었습니다. 다시 입력해 주세요.');
  const analysis=analyzeEmotion(p.data.text,a.user.filterStrength as 'weak'|'normal'|'strong');
  if(analysis.warning&&!p.data.confirmedWarning)return fail(`표현을 다시 확인해 주세요: ${analysis.reason}`,409);
  const text=cleanHeard(p.data.text,[q.student.alias],q.student.alias);
  await db.$transaction(async tx=>{
   // 답변은 문의 타임라인에 남고, 학부모 메시지함에도 함께 전달된다.
   await tx.message.create({data:{fromId:a.user.id,toId:q.parentId,original:protect(`[문의 답변] ${text}`),emotionScore:analysis.score,warningFlag:analysis.warning,humanApprovedAt:new Date()}});
   await addEvent(tx,id,a.user.id,'reply',text);
   await tx.inquiry.update({where:{id},data:{replyDraft:protect(text),...(q.status==='new'?{status:'checking'}:{})}});
   await tx.auditLog.create({data:{userId:a.user.id,action:'inquiry.replied',detail:id}});
  });
  const fresh=await inquiryFor(a.user,id);
  return ok({success:true,inquiry:detailView(fresh!,'teacher')});
 }

 if(action==='opinion'){
  if(a.user.role!=='parent')return fail('학부모 전용 기능입니다.',403);
  const p=opinionSchema.safeParse(body);if(!p.success)return fail('의견을 확인해 주세요.');
  const label=p.data.type==='agree'?'동의':'추가 확인 요청';
  const text=`${label}${p.data.text?` · ${cleanHeard(p.data.text,names,q.student.alias)}`:''}`;
  await db.$transaction(async tx=>{
   await tx.inquiry.update({where:{id},data:{parentOpinion:protect(text)}});
   await addEvent(tx,id,a.user.id,'opinion',text);
   await tx.auditLog.create({data:{userId:a.user.id,action:'inquiry.opinion',detail:id}});
  });
  const fresh=await inquiryFor(a.user,id);
  return ok({success:true,inquiry:detailView(fresh!,'parent')});
 }
 return fail('존재하지 않는 작업입니다.',404);
}
