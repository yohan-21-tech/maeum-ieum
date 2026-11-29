// 문의 API가 함께 쓰는 서버 쪽 도우미: 권한 확인, 이벤트 기록, 화면용 변환.
import {z} from 'zod';
import {db} from './db';
import {protect,reveal,safeJson} from './crypto';
import {CATEGORIES,EVENT_LABELS,categoryLabel,statusLabel,type CheckItem,type InquirySummary} from './inquiry';
import type {Principal} from './auth';
import type {Prisma,Inquiry,InquiryEvent} from '@prisma/client';

type Tx=Prisma.TransactionClient|typeof db;

// 교사는 자기 반 문의만, 학부모는 자기가 보낸 문의만 볼 수 있다.
export async function inquiryFor(user:Principal,id:string){
 const where=user.role==='teacher'?{id,teacherId:user.id}:{id,parentId:user.id};
 return db.inquiry.findFirst({where,include:{events:{orderBy:{createdAt:'asc'}},student:{select:{alias:true,classId:true}},parent:{select:{id:true,name:true}},teacher:{select:{id:true,name:true,availableStart:true,availableEnd:true}}}});
}
export async function addEvent(tx:Tx,inquiryId:string,actorId:string|null,type:string,detail=''){
 await tx.inquiryEvent.create({data:{inquiryId,actorId,type,detail:detail?protect(detail):''}});
}
// 학부모에게는 교사 내부 단계(가이드 생성 등)와 교사 메모를 보여주지 않는다.
const PARENT_HIDDEN=new Set(['guide','viewed']);
export function eventsView(events:InquiryEvent[],role:'teacher'|'parent'){
 return events.filter(e=>role==='teacher'||!PARENT_HIDDEN.has(e.type)).map(e=>({id:e.id,type:e.type,label:EVENT_LABELS[e.type]||e.type,detail:e.detail?reveal(e.detail):'',at:e.createdAt}));
}
export function listView(q:Inquiry&{student:{alias:string}}){
 const s=safeJson<InquirySummary|null>(q.summaryJson,null);
 return {id:q.id,category:q.category,categoryLabel:categoryLabel(q.category),student:q.student.alias,oneLine:s?.oneLine||'',requests:safeJson<string[]>(q.requestsJson,[]),status:q.status,statusLabel:statusLabel(q.status),consultAt:q.consultAt,createdAt:q.createdAt,updatedAt:q.updatedAt};
}
export function detailView(q:NonNullable<Awaited<ReturnType<typeof inquiryFor>>>,role:'teacher'|'parent'){
 const base={...listView(q),whenText:q.whenText,whereText:q.whereText,summary:safeJson<InquirySummary|null>(q.summaryJson,null),parentOpinion:q.parentOpinion?reveal(q.parentOpinion):null,followUpAt:q.followUpAt,
  teacher:{name:q.teacher.name,availableStart:q.teacher.availableStart,availableEnd:q.teacher.availableEnd},parentName:q.parent.name,events:eventsView(q.events,role)};
 if(role==='parent')return base;
 // 교사만: 학부모 원문(가린 상태), 체크리스트, 답변 초안, 상담 기록
 return {...base,heard:reveal(q.heard),checklist:safeJson<CheckItem[]>(q.checklistJson,[]),replyDraft:q.replyDraft?reveal(q.replyDraft):'',record:safeJson<{facts?:string;agreements?:string;notes?:string}>(q.recordJson,{})};
}

export const inquiryInputSchema=z.object({
 studentId:z.string().min(1).max(100),
 category:z.enum(CATEGORIES.map(c=>c.id) as [string,...string[]]),
 whenText:z.string().trim().min(1).max(60),
 whereText:z.string().trim().min(1).max(60),
 heard:z.string().trim().min(5).max(2000),
 requests:z.array(z.string().max(30)).min(1).max(3)
});
