// 문의 화면 공용 표시 요소
const TONE:Record<string,string>={new:'bg-[#fff0e4] text-[#a54b20] border-[#f6cfb2]',checking:'bg-[#eef4ff] text-[#2f57a8] border-[#d3e0fb]',scheduled:'bg-[#e9f8f0] text-[#157a4e] border-[#c9ebd8]',done:'bg-[#f1f3f2] text-[#5d6a67] border-[#e0e5e3]'};
export const statusPill=(s:string,label:string)=><span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${TONE[s]||TONE.done}`}>{label}</span>;
export const when=(d:string)=>new Date(d).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
