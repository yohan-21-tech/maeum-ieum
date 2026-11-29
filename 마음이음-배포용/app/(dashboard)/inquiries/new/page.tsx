'use client';
// ① 스마트 문의 접수: 유형 선택 → 언제·어디서·들은 내용 → 원하는 도움 → AI 정리 확인 후 보내기
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft,Check,Clock,MessageCircle,ShieldCheck,Sparkles} from 'lucide-react';
import {api,usePending,Notice,TitleBar,LoadingButton,Spinner} from '@/components/ui';
import {CATEGORIES,REQUESTS} from '@/lib/inquiry-meta';

type Student={id:string;alias:string};
type Summary={oneLine:string;category:string;whenWhere:string;heard:string;requests:string;mode:'ai'|'mock'|'fallback'};
type Preview={summary:Summary;teacher:{name:string;availableStart:string;availableEnd:string};student:{alias:string};privacyNotice:string};
const WHEN=['오늘','어제','이번 주','지난주'];
const WHERE=['교실','쉬는 시간','점심시간','운동장','방과후','등하교길'];
const STEPS=['유형','상황','요청','확인'];

function Chips({options,value,onPick}:{options:readonly string[];value:string|string[];onPick:(v:string)=>void}){
 return <div className="flex flex-wrap gap-2">{options.map(o=>{const on=Array.isArray(value)?value.includes(o):value===o;return <button type="button" key={o} aria-pressed={on} onClick={()=>onPick(o)} className={`min-h-[38px] rounded-full px-3.5 text-[13px] font-semibold border transition ${on?'bg-[#fff0e4] border-[#f0b48c] text-[#a54b20]':'bg-white border-[#dae5e3] text-[#4b5c59]'}`}>{on&&<Check size={13} className="inline mr-1 -mt-0.5"/>}{o}</button>})}</div>;
}

export default function NewInquiry(){
 const router=useRouter();const task=usePending();
 const [students,setStudents]=useState<Student[]|null>(null);
 const [step,setStep]=useState(0);
 const [studentId,setStudentId]=useState('');
 const [category,setCategory]=useState('');
 const [whenText,setWhen]=useState('');const [whereText,setWhere]=useState('');
 const [heard,setHeard]=useState('');
 const [requests,setRequests]=useState<string[]>([]);
 const [preview,setPreview]=useState<Preview|null>(null);
 const [editHeard,setEditHeard]=useState('');

 useEffect(()=>{api('/api/students').then(r=>{setStudents(r.students);setStudentId(r.students[0]?.id||'')}).catch(e=>task.setError(e.message));},[]);

 const input={studentId,category,whenText,whereText,heard,requests};
 const canNext=[!!studentId&&!!category,!!whenText.trim()&&!!whereText.trim()&&heard.trim().length>=5,requests.length>0,!!preview][step];

 async function next(){
  if(step<2){setStep(step+1);return;}
  if(step===2){const r=await task.run(()=>api<Preview>('/api/inquiries/preview',{method:'POST',body:JSON.stringify(input)}));if(r){setPreview(r);setEditHeard(r.summary.heard);setStep(3);}return;}
  const r=await task.run(()=>api<{inquiryId:string}>('/api/inquiries',{method:'POST',body:JSON.stringify({...input,summaryHeard:editHeard,summaryOneLine:preview!.summary.oneLine,summaryMode:preview!.summary.mode})}));
  if(r)router.push(`/inquiries/${r.inquiryId}?sent=1`);
 }
 const toggleReq=(v:string)=>setRequests(rs=>rs.includes(v)?rs.filter(x=>x!==v):[...rs,v]);

 if(!students)return <Spinner/>;
 if(!students.length)return <><TitleBar eyebrow="SMART INQUIRY" title="문의하기"/><div className="panel text-sm space-y-3"><p className="font-bold">아직 연결된 자녀가 없어요</p><p className="text-muted text-[13px]">선생님께 받은 연결 코드를 내 정보에서 입력하면 문의를 보낼 수 있습니다.</p><Link href="/profile" className="btn-primary w-full">연결 코드 입력하기</Link></div></>;

 return <>
  <button className="text-xs text-muted flex items-center gap-1" onClick={()=>step?setStep(step-1):router.push('/inquiries')}><ArrowLeft size={15}/>{step?'이전 단계':'문의 목록'}</button>
  <TitleBar eyebrow="SMART INQUIRY" title="선생님께 문의하기" subtitle="몇 번의 선택으로 상황을 정리하면, 선생님이 빠르고 정확하게 확인할 수 있어요."/>
  <ol className="flex gap-1.5" aria-label="진행 단계">{STEPS.map((s,i)=><li key={s} aria-current={i===step?'step':undefined} className="flex-1"><div className={`h-1.5 rounded-full ${i<=step?'bg-[#e07b39]':'bg-[#e8ecea]'}`}/><p className={`text-[11px] mt-1.5 ${i===step?'font-bold text-[#a54b20]':'text-muted'}`}>{i+1}. {s}</p></li>)}</ol>
  <Notice error={task.error}/>

  {step===0&&<div className="panel space-y-4">
   {students.length>1&&<div className="field"><label htmlFor="inq-student">자녀</label><select id="inq-student" value={studentId} onChange={e=>setStudentId(e.target.value)}>{students.map(s=><option key={s.id} value={s.id}>{s.alias}</option>)}</select></div>}
   <fieldset><legend className="text-[13px] font-bold text-[#445463] mb-2">어떤 일로 문의하시나요?</legend>
    <div className="grid grid-cols-2 gap-2">{CATEGORIES.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} onClick={()=>setCategory(c.id)} className={`text-left rounded-2xl border p-3 min-h-[74px] transition ${category===c.id?'border-[#e07b39] bg-[#fff6ef] ring-2 ring-[#ff8a3d22]':'border-[#e3ebe9] bg-white'}`}><p className="text-[14px] font-bold">{c.label}</p><p className="text-[11px] text-muted mt-1 leading-snug">{c.hint}</p></button>)}</div>
   </fieldset>
  </div>}

  {step===1&&<div className="panel space-y-5">
   <div className="field"><span className="text-[13px] font-bold text-[#445463]">언제 있었던 일인가요?</span><Chips options={WHEN} value={whenText} onPick={setWhen}/><input aria-label="언제 (직접 입력)" maxLength={60} value={whenText} onChange={e=>setWhen(e.target.value)} placeholder="직접 입력 (예: 11월 27일 오후)"/></div>
   <div className="field"><span className="text-[13px] font-bold text-[#445463]">어디서 있었던 일인가요?</span><Chips options={WHERE} value={whereText} onPick={setWhere}/><input aria-label="어디서 (직접 입력)" maxLength={60} value={whereText} onChange={e=>setWhere(e.target.value)} placeholder="직접 입력"/></div>
   <div className="field"><label htmlFor="inq-heard">아이에게 들은 내용</label><textarea id="inq-heard" maxLength={2000} rows={5} value={heard} onChange={e=>setHeard(e.target.value)} placeholder="아이가 말한 그대로 적어 주세요. 판단이나 추측은 빼도 괜찮아요."/><p className="text-[11px] text-muted">이름·연락처는 보내기 전에 자동으로 가려집니다.</p></div>
  </div>}

  {step===2&&<div className="panel space-y-4">
   <div className="field"><span className="text-[13px] font-bold text-[#445463]">어떤 도움을 원하세요? (여러 개 선택 가능)</span><Chips options={REQUESTS} value={requests} onPick={toggleReq}/></div>
   <div className="soft-panel text-[12px] text-[#5b6b68] leading-relaxed">다음 단계에서 AI가 입력하신 내용을 선생님이 읽기 쉬운 형태로 정리합니다. 보내기 전에 직접 확인하고 고칠 수 있어요.</div>
  </div>}

  {step===3&&preview&&<div className="space-y-3">
   <div className="panel space-y-3">
    <div className="flex items-center justify-between"><p className="font-extrabold text-[15px] flex items-center gap-1.5"><Sparkles size={16} className="text-[#e07b39]"/>AI가 이렇게 정리했어요</p><span className="pill">{preview.summary.mode==='ai'?'AI 정리':'기본 정리'}</span></div>
    <dl className="text-[13px] space-y-2">
     <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted">유형</dt><dd className="font-semibold">{preview.summary.category}</dd></div>
     <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted">언제·어디</dt><dd className="font-semibold">{preview.summary.whenWhere}</dd></div>
     <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted">요청</dt><dd className="font-semibold">{preview.summary.requests}</dd></div>
    </dl>
    <div className="field"><label htmlFor="inq-edit">전해 들은 내용 (고칠 수 있어요)</label><textarea id="inq-edit" rows={4} maxLength={2000} value={editHeard} onChange={e=>setEditHeard(e.target.value)}/></div>
    <p className="text-[11px] text-muted flex gap-1.5"><ShieldCheck size={14} className="shrink-0 text-[#2b9a6f]"/>{preview.privacyNotice}</p>
   </div>
   <div className="soft-panel text-[12px] flex gap-2"><Clock size={15} className="shrink-0 mt-0.5"/><span>{preview.teacher.name} 선생님은 <b>{preview.teacher.availableStart}~{preview.teacher.availableEnd}</b>에 확인합니다. 근무시간 외에 보낸 문의는 다음 근무일에 확인돼요.</span></div>
   <Link href="/chat" className="btn-outline w-full"><MessageCircle size={16}/>보내기 전에 AI 안내 먼저 보기</Link>
  </div>}

  <LoadingButton loading={task.pending} disabled={!canNext||(step===3&&editHeard.trim().length<5)} onClick={next} className="btn-primary w-full">{step<2?'다음':step===2?'AI로 정리하기':'선생님께 보내기'}</LoadingButton>
 </>;
}
