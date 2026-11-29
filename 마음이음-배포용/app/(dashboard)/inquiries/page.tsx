'use client';
// ③ 문의함: 교사는 상태별 대시보드, 학부모는 내가 보낸 문의 목록
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ChevronRight,Inbox,Plus} from 'lucide-react';
import {api,Notice,Spinner,TitleBar} from '@/components/ui';
import {STATUSES} from '@/lib/inquiry-meta';
import {statusPill,when} from '@/components/inquiry-ui';

type Row={id:string;categoryLabel:string;student:string;oneLine:string;requests:string[];status:string;statusLabel:string;consultAt:string|null;createdAt:string};

export default function Inquiries(){
 const [rows,setRows]=useState<Row[]|null>(null);const [counts,setCounts]=useState<Record<string,number>>({});
 const [role,setRole]=useState('');const [filter,setFilter]=useState('all');const [error,setError]=useState('');
 useEffect(()=>{Promise.all([api('/api/inquiries'),api('/api/auth/me')]).then(([r,m])=>{setRows(r.inquiries);setCounts(r.counts);setRole(m.user.role)}).catch(e=>setError(e.message));},[]);
 const teacher=role==='teacher';
 const shown=(rows||[]).filter(r=>filter==='all'||r.status===filter);
 return <>
  <TitleBar eyebrow={teacher?'INQUIRY INBOX':'MY INQUIRIES'} title={teacher?'문의함':'내 문의'} subtitle={teacher?'학부모 문의를 상태별로 보고, 하나씩 확인·답변·기록하세요.':'보낸 문의의 처리 상태와 선생님 답변을 확인하세요.'}/>
  <Notice error={error}/>
  {!rows?<Spinner/>:<>
   {!teacher&&<Link href="/inquiries/new" className="btn-primary w-full"><Plus size={17}/>새 문의하기</Link>}
   <div className="grid grid-cols-4 gap-2" role="group" aria-label="상태별 보기">
    {STATUSES.map(s=><button key={s.id} aria-pressed={filter===s.id} onClick={()=>setFilter(f=>f===s.id?'all':s.id)} className={`rounded-2xl border p-2.5 text-center transition ${filter===s.id?'border-[#22a06b] bg-[#effaf4] ring-2 ring-[#22a06b22]':'border-[#e3ebe9] bg-white'}`}><p className="text-[22px] font-black leading-none">{counts[s.id]||0}</p><p className="text-[11px] text-muted mt-1 font-semibold">{s.label}</p></button>)}
   </div>
   {filter!=='all'&&<button className="text-xs text-[#45836c] font-semibold" onClick={()=>setFilter('all')}>전체 보기</button>}
   {shown.length?<ul className="space-y-2">{shown.map(r=><li key={r.id}><Link href={`/inquiries/${r.id}`} className="panel flex items-start gap-3">
    <div className="flex-1 min-w-0 space-y-1.5">
     <div className="flex items-center gap-1.5 flex-wrap">{statusPill(r.status,r.statusLabel)}<span className="pill">{r.categoryLabel}</span>{r.requests.map(q=><span key={q} className="text-[11px] text-muted">· {q}</span>)}</div>
     <p className="text-[14px] font-bold leading-snug line-clamp-2">{r.oneLine||'(요약 없음)'}</p>
     <p className="text-[11px] text-muted">{r.student} · {when(r.createdAt)}{r.consultAt&&` · 상담 ${when(r.consultAt)}`}</p>
    </div><ChevronRight size={18} className="text-muted mt-1 shrink-0"/></Link></li>)}</ul>
   :<div className="panel text-center py-10"><Inbox size={28} className="mx-auto text-[#9fb2ac]"/><p className="font-semibold mt-2">{filter==='all'?'아직 문의가 없어요':'해당 상태의 문의가 없어요'}</p><p className="text-sm text-muted mt-1">{teacher?'학부모가 문의를 보내면 여기에 정리되어 도착합니다.':'궁금한 일이 생기면 몇 번의 선택으로 정리해 보낼 수 있어요.'}</p></div>}
  </>}
 </>;
}
