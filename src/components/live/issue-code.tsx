"use client";
import {useActionState} from "react";
import {issueCode} from "@/app/(live)/live/issue";
type Option={id:string;name:string};
export function IssueCode({id,kind,groups,subjects}:{id:string;kind:"admin"|"teacher"|"reset";groups?:Option[];subjects?:Option[]}){
  const [state,action,pending]=useActionState(issueCode,"");
  return <form className="grid gap-2 rounded-xl bg-slate-50 p-3" action={action}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="kind" value={kind}/>
    {kind==="teacher" && <>
      <label>Assigned class<select className="block w-full rounded-lg border p-2" name="group" required defaultValue=""><option value="">Choose a class</option>{groups?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label>Assigned subject<select className="block w-full rounded-lg border p-2" name="subject" required defaultValue=""><option value="">Choose a subject</option>{subjects?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
    </>}
    <label><input required type="checkbox" name="verified"/> I verified the recipient independently and will share privately.</label>
    <button disabled={pending} className="min-h-11 rounded-lg bg-navy px-4 text-white">{pending?"Issuing…":kind==="reset"?"Issue reset token":"Issue activation code"}</button>
    {state && <div role="status" className="break-all">{state==="failed"?"Unable to issue. Check your access and selection.":<>Share once with the intended recipient. Valid for {kind==="reset"?"15 minutes at /reset-password":"48 hours at /join/teacher"}. A new code replaces the previous one.<output className="block select-all rounded bg-white p-3 font-mono">{state}</output></>}</div>}
  </form>;
}
