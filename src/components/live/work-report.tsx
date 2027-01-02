"use client";
import type {WorkDetail} from "@/server/data/checking";
import {exportRows} from "./academic-report";

export function WorkReport({work}:{work:WorkDetail}){
  const first=work.key[0];
  const released=work.copies.filter(c=>c.review?.source==="teacher" && (c.status==="checked"||c.status==="published"));
  const stats=work.key.map(q=>{
    const lines=released.flatMap(c=>c.review?.marks.filter(m=>m.no===q.no)??[]);
    const earned=lines.reduce((n,m)=>n+m.marks,0);
    return {question:q.no,topic:q.topic||q.question||"—",earned,possible:q.marks*lines.length,below:lines.filter(m=>m.marks<m.max).length};
  });
  const bands=["Under 40%","40–59%","60–79%","80–100%"].map(label=>({label,count:0}));
  for(const c of released){
    const score=c.review!.total*100/work.maxMarks;
    bands[score<40?0:score<60?1:score<80?2:3].count++;
  }
  const average=released.reduce((n,c)=>n+c.review!.total,0)/released.length;
  return <section className="my-4 rounded-xl border border-line bg-surface p-4">
    <p className="whitespace-pre-wrap break-words">{work.instructions}</p>
    <p className="text-sm font-semibold text-indigo-700">{[first?.chapter,first?.examType,first?.duration && first.duration+" minutes"].filter(Boolean).join(" · ")}</p>
    <div className="flex flex-wrap gap-3 py-2 print:hidden">
      <button type="button" className="min-h-11 rounded-xl border border-line px-3 font-semibold" onClick={()=>window.print()} disabled={!work.key.length || work.key.some(q=>!q.question)}>Print question paper / PDF</button>
      <button type="button" className="min-h-11 rounded-xl border border-line px-3 font-semibold disabled:opacity-50" disabled={!released.length} onClick={()=>exportRows("released-marks",[
        ["Student","Roll number","Title",...work.key.map(q=>"Q"+q.no),"Total","Maximum"],
        ...released.map(c=>[c.studentName,c.rollNo??"",work.title,...work.key.map(q=>c.review!.marks.find(m=>m.no===q.no)?.marks??""),c.review!.total,work.maxMarks]),
      ])}>Export released marks</button>
    </div>
    {work.key.some(q=>!q.question)&&<p className="text-sm text-muted">Printing requires question text on every line.</p>}
    <details className="mt-2"><summary className="cursor-pointer font-semibold">Question analysis · {released.length} released</summary>
      {!released.length?<p>No released marks yet.</p>:<>
        <p>Average {average.toFixed(1)} / {work.maxMarks}</p>
        <div className="my-3 grid grid-cols-2 gap-2 md:grid-cols-4">{bands.map(b=><div key={b.label} className="rounded-lg bg-slate-50 p-3"><p className="text-sm">{b.label}</p><strong>{b.count} students</strong></div>)}</div>
        {stats.map(q=><div key={q.question} className="border-t border-line py-2">
          <strong>Q{q.question} · {q.topic}</strong> · {q.earned} / {q.possible} marks across the class · {q.below} below full marks
          {q.possible>0&&<progress aria-label={"Question "+q.question} className="block h-2 w-full accent-indigo-600" value={q.earned} max={q.possible}/>}
        </div>)}
      </>}
    </details>
    <div className="assessment-paper hidden">
      <h1 className="text-2xl font-bold">{work.title}</h1>
      <p>{work.groupName} · {work.subjectName} · {work.maxMarks} marks {first?.duration && " · "+first.duration+" minutes"}</p>
      <p>{work.instructions}</p>
      {work.key.map(q=><p key={q.no} className="my-6 break-inside-avoid"><strong>Q{q.no}.</strong> {q.question} ({q.marks})</p>)}
    </div>
  </section>;
}
