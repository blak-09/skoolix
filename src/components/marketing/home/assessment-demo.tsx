"use client";
import {useState} from "react";
import {BookOpenCheck, Check, ClipboardList, RotateCcw} from "lucide-react";
import {Ink} from "./hero-showcase";

export function AssessmentDemo(){
  const [exam,mode]=useState(false);
  const [step,show]=useState(0);
  const [marks,mark]=useState(0);
  const visible=step>0, released=step===(exam?3:2);
  const max=exam?2:1;
  function reset(next:boolean){mode(next);show(0);mark(0);}
  return <section aria-label="Interactive checking demonstration" id="try-checking" className="scroll-mt-28 overflow-hidden rounded-3xl border border-slate-200 bg-white text-left text-[#16274c] shadow-[0_24px_65px_-28px_#1e3a8a55]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
      <div className="flex rounded-xl bg-slate-100 p-1">{["Homework","Exam"].map((name,i)=>{
        const Icon=i?ClipboardList:BookOpenCheck;
        return <button key={name} onClick={()=>reset(!!i)} aria-pressed={exam===!!i} className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold aria-pressed:bg-white aria-pressed:text-indigo-700 aria-pressed:shadow-sm"><Icon size={16}/>{name}</button>;
      })}</div>
      <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Demo data</span>
    </div>
    <div className="grid gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <span>Class 6 · Mathematics</span><span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-800">{released?"Family report":step===2?"Approved · private":visible?"Teacher review":"Original notebook"}</span>
      </div>
      <svg role="img" aria-label="Sample notebook. 72 times 10 equals 720. 6 times 4 is incorrectly written as 99." viewBox="0 0 530 178" className="w-full rounded-xl border border-slate-200 bg-[#fffdf7]">
        <path d="M0 40H530 M0 85H530 M0 130H530 M0 175H530" stroke="#cedaf1"/>
        <path d="M52 0V178" stroke="#f1a9ae"/>
        <Ink x={17} y={51} value="1"/><Ink x={77} y={51} value="72 × 10 = 720"/>
        <Ink x={17} y={97} value="2"/><Ink x={77} y={97} value="6 × 4 = 99"/>
        {visible&&<g fill="none" strokeWidth="4" strokeLinecap="round"><path d="M396 62l11 11 25-29" stroke="#16804d"/><path stroke="#c22e35" d="M392 103l24 24m-25 0 26-26 M240 101Q262 82 298 97Q321 129 278 134Q226 135 240 101Z"/></g>}
      </svg>
      {visible?<div className="grid gap-3 text-sm" aria-live="polite">
        <div className="flex justify-between font-semibold text-emerald-800"><span>Q1 · 720 is correct</span><span>{max} / {max}</span></div>
        <div className="flex justify-between gap-2 font-semibold text-red-800"><span>Q2 · Read 99, expected 24</span>
          {step===1?<select aria-label="Teacher marks for Q2" value={marks} onChange={e=>mark(Number(e.target.value))} className="min-h-9 rounded-md border border-slate-300 bg-white px-2 text-slate-800">{Array.from({length:max*2+1},(_,i)=><option key={i} value={i/2}>{i/2} / {max}</option>)}</select>:<span>{marks} / {max}</span>}
        </div>
        <p>{exam?"The final product is incorrect. No working is shown for method marks.":"Try adding four groups of six. Write the sum beside the multiplication."}</p>
        <strong>{released?"Released score":step===2?"Approved score":"Draft score"} · {max+marks} / {max*2}</strong>
      </div>:<p className="text-sm text-slate-600">Follow two handwritten answers from the page to the family report. Switch modes to compare practice feedback with exam marking.</p>}
      <div className="flex gap-2">
        {released?<span className="flex flex-1 items-center gap-2 font-bold text-emerald-800"><Check/>Teacher approved · Family can view</span>:
        <button className="min-h-12 flex-1 rounded-xl bg-indigo-700 px-3 text-sm font-bold text-white hover:bg-indigo-800" onClick={()=>show(step+1)}>{step===0?"Show suggested marks":step===2?"Publish demo result":exam?"Approve demo marks":"Approve and share demo"}</button>}
        <button className="grid size-12 place-items-center rounded-xl border border-slate-200" aria-label="Reset demo" onClick={()=>reset(exam)}><RotateCcw size={19}/></button>
      </div>
    </div>
  </section>;
}
