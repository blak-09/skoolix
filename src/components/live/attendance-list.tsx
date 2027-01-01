"use client";

import {useState} from "react";
import {useTranslations} from "next-intl";
import {Submit} from "./submit";

type Student={id:string;full_name:string;roll_no:string|null};
type Mark="present"|"absent"|"late"|"leave";

export function AttendanceList({students,initial,locked}:{
  students:Student[];
  initial:Record<string,string>;
  locked:boolean;
}){
  const t=useTranslations("live.records");
  const [marks,setMarks]=useState(initial);
  const remaining=students.filter(s=>!marks[s.id]);
  const changed=students.filter(s=>marks[s.id] && marks[s.id]!==initial[s.id]);
  if(!students.length)return <p>No active students in this class.</p>;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 p-3">
      <p aria-live="polite">{students.length-remaining.length} of {students.length} marked · {changed.length} unsaved</p>
      <button type="button" disabled={locked||!remaining.length} className="min-h-11 rounded-lg border border-teal-700 px-3 font-semibold text-teal-800 disabled:opacity-50"
        onClick={()=>setMarks({...marks,...Object.fromEntries(remaining.map(s=>[s.id,"present"]))})}>
        Mark remaining present
      </button>
    </div>
    {locked && <p>Attendance can only be recorded for today or a past date.</p>}
    {changed.map(s=><input key={s.id} type="hidden" name={"previous:"+s.id} value={initial[s.id]||""}/>)}
    {students.map(s=><label key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
      {s.roll_no} {s.full_name}
      <select name={"roll:"+s.id} disabled={locked} className="min-h-11 max-w-full rounded-lg border border-line bg-surface px-3"
        value={marks[s.id]||""} onChange={e=>setMarks({...marks,[s.id]:e.target.value})}>
        {!initial[s.id] && <option value="">{t("skip")}</option>}
        {(["present","absent","late","leave"] as Mark[]).map(k=><option key={k} value={k}>{t(k)}</option>)}
      </select>
    </label>)}
    <div className="flex flex-wrap gap-3">
      <button type="button" className="min-h-11 rounded-lg border px-3 disabled:opacity-50" disabled={!changed.length} onClick={()=>setMarks(initial)}>Undo changes</button>
      <Submit disabled={locked||!changed.length} className="min-h-11 flex-1 rounded-lg bg-navy px-4 font-semibold text-white disabled:opacity-50">{t("save")}</Submit>
    </div>
  </>;
}
