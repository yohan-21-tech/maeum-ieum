'use client';
// ② AI 상담·대응 가이드(교사) + ③ 상담 관리·이력(타임라인, 상담 기록, 학부모 의견)
import {useEffect,useState} from 'react';
import {useParams,useRouter} from 'next/navigation';
import {ArrowLeft,BookOpen,CalendarClock,CheckCircle2,ClipboardCheck,History,Send,Sparkles} from 'lucide-react';
import {api,usePending,Notice,Spinner,TitleBar,LoadingButton} from '@/components/ui';
import {STATUSES} from '@/lib/inquiry-meta';
import {statusPill,when} from '@/components/inquiry-ui';

type Check={id:string;question:string;answer:string;confirmed:boolean};
type Ev={id:string;type:string;label:string;detail:string;at:string};
type Detail={id:string;categoryLabel:string;student:string;oneLine:string;requests:string[];status:string;statusLabel:string;consultAt:string|null;followUpAt:string|null;createdAt:string;whenText:string;whereText:string;
 summary:{heard:string;whenWhere:string;requests:string;mode:string}|null;parentOpinion:string|null;parentName:string;teacher:{name:string};events:Ev[];
 heard?:string;checklist?:Check[];replyDraft?:string;record?:{facts?:string;agreements?:string;notes?:string}};
type Evidence={asOf:string;notice:string;laws:Array<{id:string;title:string;publisher?:string;url?:string;reviewDue?:string;reviewOverdue?:boolean;snippet?:string}>;cases:Array<{id:string;title:string;similarity:number;lesson?:string}>};
const local=(d:string|null)=>d?new Date(new Date(d).getTime()+9*3600e3).toISOString().slice(0,16):'';
const toIso=(v:string)=>v?new Date(v+':00+09:00').toISOString():null;

export default function InquiryDetail(){
 const {id}=useParams<{id:string}>();const router=useRouter();
 const [q,setQ]=useState<Detail|null>(null);const [role,setRole]=useState('');const [error,setError]=useState('');const [ok,setOk]=useState('');
 const [checklist,setChecklist]=useState<Check[]>([]);const [draft,setDraft]=useState('');const [evidence,setEvidence]=useState<Evidence|null>(null);const [draftMode,setDraftMode]=useState('');
 const [approved,setApproved]=useState(false);const [warn,setWarn]=useState('');
 const [consultAt,setConsultAt]=useState('');const [followUpAt,setFollowUpAt]=useState('');
 const [record,setRecord]=useState({facts:'',agreements:'',notes:''});
 const [opinion,setOpinion]=useState('');
 const guide=usePending(),send=usePending(),save=usePending(),op=usePending();

 function load(d:Detail){setQ(d);setChecklist(d.checklist||[]);setDraft(d.replyDraft||'');setConsultAt(local(d.consultAt));setFollowUpAt(local(d.followUpAt));setRecord({facts:d.record?.facts||'',agreements:d.record?.agreements||'',notes:d.record?.notes||''});}
 useEffect(()=>{if(new URLSearchParams(window.location.search).get('sent'))setOk('문의를 보냈어요. 선생님이 확인하면 상태가 바뀝니다.');
  Promise.all([api(`/api/inquiries/${id}`),api('/api/auth/me')]).then(([r,m])=>{setRole(m.user.role);load(r.inquiry)}).catch(e=>setError(e.message));},[id]);

 async function runGuide(){const r=await guide.run(()=>api(`/api/inquiries/${id}/guide`,{method:'POST',body:JSON.stringify(checklist.length?{checklist}:{})}));
  if(r){setChecklist(r.checklist);setDraft(r.draft);setEvidence(r.evidence);setDraftMode(r.mode);setApproved(false);}}
 async function sendReply(confirmedWarning=false){setWarn('');
  try{const r=await send.run(async()=>{try{return await api(`/api/inquiries/${id}/reply`,{method:'POST',body:JSON.stringify({text:draft,humanApproved:true,confirmedWarning})});}catch(e){if(e instanceof Error&&e.message.startsWith('표현을 다시 확인')){setWarn(e.message);return undefined;}throw e;}});
   if(r){load(r.inquiry);setApproved(false);setOk('답변을 보냈어요. 학부모 메시지함에도 전달되었습니다.');}}catch{}}
 async function patch(body:object,msg:string){const r=await save.run(()=>api(`/api/inquiries/${id}`,{method:'PATCH',body:JSON.stringify(body)}));if(r){load(r.inquiry);setOk(msg);}}
 async function sendOpinion(type:'agree'|'more'){const r=await op.run(()=>api(`/api/inquiries/${id}/opinion`,{method:'POST',body:JSON.stringify({type,text:opinion||undefined})}));if(r){load(r.inquiry);setOpinion('');setOk('의견을 선생님께 전달했어요.');}}

 if(error&&!q)return <><Notice error={error}/><button className="btn-outline w-full" onClick={()=>router.push('/inquiries')}>목록으로</button></>;
 if(!q)return <Spinner/>;
 const teacher=role==='teacher';const confirmedCount=checklist.filter(c=>c.confirmed).length;
 const replied=q.events.filter(e=>e.type==='reply');

 return <>
  <button className="text-xs text-muted flex items-center gap-1" onClick={()=>router.push('/inquiries')}><ArrowLeft size={15}/>{teacher?'문의함':'내 문의'}</button>
  <TitleBar eyebrow={q.categoryLabel} title={q.oneLine||'문의'} subtitle={`${q.student} · ${teacher?`${q.parentName} 학부모 · `:''}${when(q.createdAt)} 접수`}/>
  <div className="flex items-center gap-2 flex-wrap">{statusPill(q.status,q.statusLabel)}{q.requests.map(r=><span key={r} className="pill">{r}</span>)}{q.consultAt&&<span className="pill">상담 {when(q.consultAt)}</span>}</div>
  <Notice error={guide.error||send.error||save.error||op.error} success={ok}/>

  <section className="panel space-y-2" aria-labelledby="sum-h">
   <h2 id="sum-h" className="font-extrabold text-[15px]">{teacher?'AI 요약 (학부모가 확인 후 보냄)':'보낸 내용'}</h2>
   <dl className="text-[13px] space-y-1.5"><div className="flex gap-3"><dt className="w-16 shrink-0 text-muted">언제·어디</dt><dd>{q.summary?.whenWhere||`${q.whenText} · ${q.whereText}`}</dd></div><div className="flex gap-3"><dt className="w-16 shrink-0 text-muted">전해 들음</dt><dd className="leading-relaxed">{q.summary?.heard}</dd></div></dl>
   {teacher&&q.heard&&<details className="text-[12px] text-muted"><summary>학부모 원문 보기 (이름·연락처 가림)</summary><p className="mt-2 whitespace-pre-wrap">{q.heard}</p></details>}
  </section>

  {teacher&&<section className="panel space-y-3" aria-labelledby="guide-h">
   <div className="flex items-center justify-between"><h2 id="guide-h" className="font-extrabold text-[15px] flex items-center gap-1.5"><ClipboardCheck size={17} className="text-[#22a06b]"/>대응 가이드</h2>{checklist.length>0&&<span className="text-[11px] text-muted">확인 {confirmedCount}/{checklist.length}</span>}</div>
   {!checklist.length?<><p className="text-[13px] text-muted">유형에 맞는 사실 확인 체크리스트와 근거를 불러옵니다.</p><LoadingButton loading={guide.pending} onClick={runGuide} className="btn-primary w-full"><Sparkles size={16}/>대응 가이드 만들기</LoadingButton></>:<>
    <p className="text-[12px] text-muted">직접 확인한 내용을 적고 ‘확인함’을 표시하세요. 답변 초안은 확인한 사실만 씁니다.</p>
    <ul className="space-y-2.5">{checklist.map((c,i)=><li key={c.id} className={`rounded-2xl border p-3 space-y-2 ${c.confirmed?'border-[#bfe5cf] bg-[#f3fbf6]':'border-[#e5ecea]'}`}>
     <label className="flex items-start gap-2 font-semibold text-[13px] text-[#23303c]"><input type="checkbox" className="mt-0.5" checked={c.confirmed} onChange={e=>setChecklist(cs=>cs.map((x,j)=>j===i?{...x,confirmed:e.target.checked}:x))}/>{c.question}</label>
     <input aria-label={`${c.question} 확인 내용`} maxLength={1000} value={c.answer} onChange={e=>setChecklist(cs=>cs.map((x,j)=>j===i?{...x,answer:e.target.value}:x))} placeholder="확인한 내용 (예: 담임 직접 목격 아님, 두 학생 면담 완료)"/>
    </li>)}</ul>
    <LoadingButton loading={guide.pending} onClick={runGuide} className="btn-subtle w-full"><Sparkles size={16}/>확인한 사실로 답변 초안 만들기</LoadingButton>
   </>}
   {evidence&&<div className="rounded-2xl bg-[#fafcfb] border border-[#e3ebea] p-3 space-y-2 text-[12px]">
    <p className="font-bold flex items-center gap-1.5"><BookOpen size={15}/>참고 근거 <span className="font-normal text-muted">· 기준일 {evidence.asOf}</span></p>
    {evidence.laws.map(l=><div key={l.id}><p className="font-semibold">{l.title}{l.reviewOverdue&&<span className="ml-1 text-red-700">(재검토 필요)</span>}</p><p className="text-muted">{l.publisher}{l.reviewDue&&` · 다음 검토 ${l.reviewDue}`}{l.url&&/^https?:\/\//.test(l.url)&&<> · <a href={l.url} target="_blank" rel="noopener noreferrer" className="underline">원문 (새 창)</a></>}</p></div>)}
    {evidence.cases.map(c=><div key={c.id}><p className="font-semibold">가상 참고 사례 · {c.title}</p>{c.lesson&&<p>{c.lesson}</p>}<p className="text-muted">문장 유사도 {Math.round(c.similarity)}% · 법적 근거 아님</p></div>)}
    {!evidence.laws.length&&!evidence.cases.length&&<p className="text-muted">이 유형에 맞는 근거를 찾지 못했어요. 단정하지 말고 학교 규정을 확인하세요.</p>}
    <p className="text-[11px] text-muted">{evidence.notice}</p>
   </div>}
   {(draft||checklist.length>0)&&<div className="field">
    <label htmlFor="reply">답변 초안 {draftMode&&<span className="pill ml-1">{draftMode==='ai'?'AI 초안':'기본 초안'}</span>}</label>
    <textarea id="reply" rows={7} maxLength={4000} value={draft} onChange={e=>{setDraft(e.target.value);setApproved(false)}}/>
    <label className="flex items-center gap-2 text-[12px]"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>내용을 직접 검토했고, 이대로 보냅니다.</label>
    {warn&&<div className="rounded-xl bg-amber-50 text-amber-900 p-3 text-[12px] space-y-2"><p>{warn}</p><button className="btn-outline w-full" onClick={()=>sendReply(true)}>확인했어요, 그래도 보내기</button></div>}
    <LoadingButton loading={send.pending} disabled={!approved||draft.trim().length<2} onClick={()=>sendReply()} className="btn-primary w-full"><Send size={16}/>학부모에게 답변 보내기</LoadingButton>
   </div>}
  </section>}

  {!teacher&&replied.length>0&&<section className="panel space-y-2"><h2 className="font-extrabold text-[15px]">선생님 답변</h2>{replied.map(r=><div key={r.id} className="soft-panel text-[13px] leading-relaxed whitespace-pre-wrap"><p className="text-[11px] text-muted mb-1">{when(r.at)}</p>{r.detail}</div>)}</section>}

  {teacher&&<section className="panel space-y-3" aria-labelledby="manage-h">
   <h2 id="manage-h" className="font-extrabold text-[15px] flex items-center gap-1.5"><CalendarClock size={17} className="text-[#22a06b]"/>상태·일정</h2>
   <div className="grid grid-cols-4 gap-1.5">{STATUSES.map(s=><button key={s.id} aria-pressed={q.status===s.id} disabled={save.pending} onClick={()=>q.status!==s.id&&patch({status:s.id},`상태를 ‘${s.label}’(으)로 바꿨어요.`)} className={`rounded-xl border text-[12px] font-bold min-h-[40px] ${q.status===s.id?'border-[#22a06b] bg-[#effaf4] text-[#157a4e]':'border-[#e3ebe9] bg-white text-[#5d6a67]'}`}>{s.label}</button>)}</div>
   <div className="grid grid-cols-1 gap-3">
    <div className="field"><label htmlFor="consult">상담 일시</label><input id="consult" type="datetime-local" value={consultAt} onChange={e=>setConsultAt(e.target.value)}/></div>
    <div className="field"><label htmlFor="follow">사후 확인 일시 (선택)</label><input id="follow" type="datetime-local" value={followUpAt} onChange={e=>setFollowUpAt(e.target.value)}/></div>
   </div>
   <LoadingButton loading={save.pending} disabled={!consultAt&&!followUpAt} onClick={()=>patch({...(consultAt?{consultAt:toIso(consultAt)}:{}),...(followUpAt?{followUpAt:toIso(followUpAt)}:{})},'일정을 저장했어요.')} className="btn-subtle w-full">일정 저장</LoadingButton>
  </section>}

  {teacher&&<section className="panel space-y-3" aria-labelledby="rec-h">
   <h2 id="rec-h" className="font-extrabold text-[15px] flex items-center gap-1.5"><CheckCircle2 size={17} className="text-[#22a06b]"/>상담 기록</h2>
   <p className="text-[12px] text-muted">교사가 확인한 내용만 적습니다. 이름·연락처는 저장 전에 가려집니다.</p>
   <div className="field"><label htmlFor="rec-f">확인된 사실</label><textarea id="rec-f" rows={3} maxLength={4000} value={record.facts} onChange={e=>setRecord(r=>({...r,facts:e.target.value}))}/></div>
   <div className="field"><label htmlFor="rec-a">합의·안내 내용</label><textarea id="rec-a" rows={3} maxLength={4000} value={record.agreements} onChange={e=>setRecord(r=>({...r,agreements:e.target.value}))}/></div>
   <div className="field"><label htmlFor="rec-n">교사 메모 (학부모에게 보이지 않음)</label><textarea id="rec-n" rows={2} maxLength={4000} value={record.notes} onChange={e=>setRecord(r=>({...r,notes:e.target.value}))}/></div>
   {q.parentOpinion&&<div className="soft-panel text-[12px]"><b>학부모 의견</b> · {q.parentOpinion}</div>}
   <div className="grid grid-cols-2 gap-2">
    <LoadingButton loading={save.pending} disabled={!record.facts.trim()&&!record.agreements.trim()} onClick={()=>patch({record},'상담 기록을 저장했어요.')} className="btn-subtle">기록 저장</LoadingButton>
    <LoadingButton loading={save.pending} disabled={q.status==='done'||(!record.facts.trim()&&!q.record?.facts)} onClick={()=>patch({record,status:'done'},'기록을 저장하고 완료 처리했어요.')} className="btn-primary">저장 후 완료</LoadingButton>
   </div>
  </section>}

  {!teacher&&q.status!=='new'&&<section className="panel space-y-2" aria-labelledby="op-h">
   <h2 id="op-h" className="font-extrabold text-[15px]">내 의견 남기기</h2>
   <p className="text-[12px] text-muted">선생님 안내에 동의하거나, 더 확인이 필요한 점을 남길 수 있어요. 상담 기록에 함께 남습니다.</p>
   {q.parentOpinion&&<div className="soft-panel text-[12px]">지난 의견 · {q.parentOpinion}</div>}
   <textarea aria-label="의견 (선택)" rows={2} maxLength={1000} value={opinion} onChange={e=>setOpinion(e.target.value)} placeholder="(선택) 추가로 전하고 싶은 말"/>
   <div className="grid grid-cols-2 gap-2"><LoadingButton loading={op.pending} onClick={()=>sendOpinion('agree')} className="btn-subtle">안내에 동의해요</LoadingButton><LoadingButton loading={op.pending} onClick={()=>sendOpinion('more')} className="btn-outline">더 확인이 필요해요</LoadingButton></div>
  </section>}

  <section className="panel" aria-labelledby="tl-h">
   <h2 id="tl-h" className="font-extrabold text-[15px] flex items-center gap-1.5 mb-3"><History size={17}/>처리 이력</h2>
   <ol className="relative border-l-2 border-[#e3ebe9] ml-2 space-y-3">{q.events.map(e=><li key={e.id} className="pl-4 relative"><span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ${e.type==='done'?'bg-[#22a06b]':e.type==='reply'?'bg-[#e07b39]':'bg-[#b7c7c1]'}`}/>
    <p className="text-[13px] font-bold">{e.label}<span className="text-[11px] text-muted font-normal ml-2">{when(e.at)}</span></p>{e.detail&&e.type!=='reply'&&<p className="text-[12px] text-muted mt-0.5">{e.detail}</p>}</li>)}</ol>
  </section>
 </>;
}
