// ③ 문의 상세(교사·학부모) · 상태·일정·체크리스트·초안·상담 기록 수정(교사)
import {z} from 'zod';
import {db} from '@/lib/db';
import {secure,ok,fail,parseBody} from '@/lib/api';
import {protect} from '@/lib/crypto';
import {cleanHeard,statusLabel} from '@/lib/inquiry';
import {addEvent,detailView,inquiryFor} from '@/lib/inquiry-server';

export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const a=await secure(req);if('error'in a)return a.error;
 const {id}=await params;
 let q=await inquiryFor(a.user,id);
 if(!q)return fail('문의를 찾을 수 없습니다.',404);
 // 교사가 새 문의를 처음 열면 '확인 중'으로 바뀌고 타임라인에 남는다.
 if(a.user.role==='teacher'&&q.status==='new'){
  await db.$transaction(async tx=>{await tx.inquiry.update({where:{id},data:{status:'checking'}});await addEvent(tx,id,a.user.id,'viewed');});
  q=await inquiryFor(a.user,id);
 }
 return ok({inquiry:detailView(q!,a.user.role)});
}

const dateish=z.string().max(40).refine(v=>Number.isFinite(Date.parse(v)),'날짜 형식').nullable();
const patchSchema=z.object({
 status:z.enum(['new','checking','scheduled','done']).optional(),
 consultAt:dateish.optional(),
 followUpAt:dateish.optional(),
 checklist:z.array(z.object({id:z.string().max(20),question:z.string().max(300),answer:z.string().max(1000),confirmed:z.boolean()}).strict()).max(20).optional(),
 replyDraft:z.string().max(4000).optional(),
 record:z.object({facts:z.string().max(4000).optional(),agreements:z.string().max(4000).optional(),notes:z.string().max(4000).optional()}).strict().optional()
}).strict().refine(v=>Object.keys(v).length>0);

export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
 const a=await secure(req,['teacher']);if('error'in a)return a.error;
 const {id}=await params;
 const q=await inquiryFor(a.user,id);if(!q)return fail('문의를 찾을 수 없습니다.',404);
 const p=patchSchema.safeParse(await parseBody(req));if(!p.success)return fail('수정할 내용을 확인해 주세요.');
 const b=p.data;const names=[q.parent.name,q.student.alias,a.user.name];
 const data:Record<string,unknown>={};
 if(b.checklist)data.checklistJson=protect(JSON.stringify(b.checklist.map(c=>({...c,answer:cleanHeard(c.answer,names,q.student.alias)}))));
 if(b.replyDraft!==undefined)data.replyDraft=b.replyDraft?protect(b.replyDraft):'';
 if(b.record)data.recordJson=protect(JSON.stringify({facts:cleanHeard(b.record.facts||'',names,q.student.alias),agreements:cleanHeard(b.record.agreements||'',names,q.student.alias),notes:cleanHeard(b.record.notes||'',names,q.student.alias)}));
 if(b.consultAt!==undefined)data.consultAt=b.consultAt?new Date(b.consultAt):null;
 if(b.followUpAt!==undefined)data.followUpAt=b.followUpAt?new Date(b.followUpAt):null;
 // 상담 일정을 잡으면 상태가 자동으로 '상담 예정'이 된다 (직접 다른 상태를 고른 경우 제외).
 const status=b.status??(b.consultAt&&q.status!=='done'?'scheduled':undefined);
 if(status)data.status=status;
 const fmt=(v:string)=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 await db.$transaction(async tx=>{
  await tx.inquiry.update({where:{id},data});
  if(b.consultAt)await addEvent(tx,id,a.user.id,'scheduled',fmt(b.consultAt));
  if(b.followUpAt)await addEvent(tx,id,a.user.id,'followup',fmt(b.followUpAt));
  if(b.record)await addEvent(tx,id,a.user.id,'record','확인된 사실·합의 내용 기록');
  if(status&&status!==q.status)await addEvent(tx,id,a.user.id,status==='done'?'done':'status',statusLabel(status));
  await tx.auditLog.create({data:{userId:a.user.id,action:'inquiry.updated',detail:id}});
 });
 const fresh=await inquiryFor(a.user,id);
 return ok({inquiry:detailView(fresh!,'teacher')});
}
