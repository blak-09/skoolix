"use client";
import {useState} from "react";
import {pdfPages} from "@/lib/pdf-pages";
import {checkPhoto} from "@/lib/photo-quality";
import {LIVE_ACCEPT,shrinkPhoto} from "@/lib/ai/shrink";
import {useRouter} from "next/navigation";

type Item={file:File;student:string;state:"Ready"|"Sending"|"Sent"|"Failed"};
type Learner={id:string;name:string;roll:string|null};
export function BatchCopies({kind,id,students}:{kind:"homework"|"test";id:string;students:Learner[]}){
  const [items,set]=useState<Item[]>([]);
  const [busy,toggle]=useState(false);
  const [notice,say]=useState("");
  const [confirmed,confirm]=useState(false);
  const router=useRouter();
  const pending=items.filter(x=>x.state!=="Sent");
  const mapped=items.every(x=>x.student) && new Set(items.map(x=>x.student)).size===items.length;
  async function send(){
    if(!confirmed||busy||!mapped)return;
    toggle(true);
    const next=items.slice();
    for(const [i,item] of next.entries()){
      if(item.state==="Sent")continue;
      next[i]={...item,state:"Sending"};set([...next]);
      try{
        const body=new FormData();
        body.set(kind==="test"?"testId":"assignmentId",id);
        body.set("studentId",item.student);
        if(item.file.type==="application/pdf"||/\.pdf$/i.test(item.file.name)){
          const pages=await pdfPages(item.file);
          pages.forEach((page,index)=>body.append("page",page,"page-"+(index+1)+".jpg"));
        }else{
          const quality=await checkPhoto(item.file);
          if(quality.dark||quality.cropped||quality.blurry)throw Error();
          body.append("page",await shrinkPhoto(item.file),"page-1.jpg");
        }
        const response=await fetch("/api/copies/"+kind,{method:"POST",body,redirect:"error"});
        if(!response.ok||!(await response.json()).status)throw Error();
        next[i]={...item,state:"Sent"};
      }catch{next[i]={...item,state:"Failed"};}
      set([...next]);
    }
    toggle(false);
    if(next.every(x=>x.state==="Sent")){say("All copies submitted.");router.refresh();}
    else say("Check failed files and the roster before retrying. Successful uploads are skipped. Use individual upload to replace a file.");
  }
  if(!students.length)return null;
  return <details className="my-3 rounded-xl border border-line bg-white p-4">
    <summary className="cursor-pointer font-bold">Batch upload</summary>
    <p className="my-2">One PDF (up to 6 pages) or photo per student, up to 20 files of 4 MiB each. A filename matching a roll number suggests a student. Confirm every match.</p>
    <input className="max-w-full" type="file" disabled={busy} multiple accept={LIVE_ACCEPT+",application/pdf"} onChange={e=>{
      const files=Array.from(e.target.files??[]);e.target.value="";
      if(!files.length)return;
      if(files.length>Math.min(20,students.length)||files.some(f=>f.size>4194304||!f.size))return say("Check the file sizes and number of unsubmitted students.");
      confirm(false);say("");
      set(files.map(file=>{
        const matches=students.filter(s=>s.roll && s.roll===file.name.replace(/\.[^.]+$/,""));
        return {file,student:matches.length===1?matches[0].id:"",state:"Ready"};
      }));
    }}/>
    {items.map((item,i)=><label key={i} className="my-3 grid min-w-0 items-center gap-2 break-all sm:grid-cols-[1fr_1fr_auto]">{item.file.name}
      <select className="min-h-11 w-full rounded-lg border border-line" disabled={busy||item.state==="Sent"} value={item.student} onChange={e=>{confirm(false);set(items.map((x,j)=>i===j?{...x,student:e.target.value}:x));}}>
        <option value="">Choose student</option>
        {students.map(s=><option key={s.id} value={s.id}>{s.roll} · {s.name}</option>)}
      </select>{item.state}</label>)}
    {!!pending.length&&<>
      {!mapped&&<p>Choose a different student for each file.</p>}
      <label className="block"><input type="checkbox" disabled={!mapped||busy} checked={confirmed} onChange={e=>confirm(e.target.checked)}/> I verified every student and file.</label>
      <button className="my-3 rounded-xl bg-indigo-700 px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={!confirmed||!mapped||busy} onClick={send}>Upload {pending.length} copies</button>
    </>}
    <p role="status">{!!items.length && (items.length-pending.length)+" / "+items.length+" sent. "}{notice}</p>
  </details>;
}
