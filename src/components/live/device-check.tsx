"use client";

import {useEffect,useRef,useState} from "react";
import {deviceReadiness,verifyDevice} from "@/lib/ai/device";
import type {CheckKind} from "@/lib/ai/schema";

const messages={
  available:"This browser reports that image checking is available. Run a check to verify it.",
  unsupported:"This browser does not expose Chrome AI. Use a supported desktop Chrome installation or mark manually.",
  unavailable:"Image checking is unavailable on this device. Manual marking is available.",
  downloading:"The browser is preparing its model. Recheck when ready.",
  downloadable:"The local model is not installed. Skoolix will not download it. Manual marking is available.",
};

type Result=NonNullable<Awaited<ReturnType<typeof verifyDevice>>>;
type Stage=keyof typeof messages|"checking";

function testImage(){
  const canvas=document.createElement("canvas");
  canvas.width=600;
  canvas.height=280;
  const ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Canvas unavailable");
  ctx.fillStyle="white";
  ctx.fillRect(0,0,600,280);
  ctx.fillStyle="#14213d";
  ctx.font="44px sans-serif";
  ctx.fillText("Q1.  4",50,100);
  ctx.fillText("Q2.  9",50,210);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Image unavailable")),"image/png"));
}

export function DeviceCheck(){
  const [stage,setStage]=useState<Stage>("checking");
  const [active,setActive]=useState<CheckKind|null>(null);
  const [results,setResults]=useState<Partial<Record<CheckKind,Result>>>({});
  const [error,setError]=useState("");
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>{
    let mounted=true;
    void deviceReadiness().then(value=>{if(mounted)setStage(value);});
    return ()=>{mounted=false;controller.current?.abort();};
  },[]);
  async function run(kind:CheckKind){
    if(controller.current)return;
    const current=new AbortController();
    controller.current=current;
    setActive(kind);
    setError("");
    setResults(previous=>({...previous,[kind]:undefined}));
    try{
      const result=await verifyDevice(kind,await testImage(),current.signal);
      if(!result)setStage(await deviceReadiness());
      else setResults(previous=>({...previous,[kind]:result}));
    }catch{
      setError(current.signal.aborted?"Check cancelled.":"No valid result returned. Review manually before using this device.");
    }finally{
      controller.current=null;
      setActive(null);
    }
  }
  return <section className="mt-5 grid gap-4 rounded-2xl border border-line bg-white p-5">
    <h2 className="text-xl font-bold text-navy">Private AI setup</h2>
    <p role="status">{stage==="checking"?"Checking browser support…":messages[stage]}</p>
    <p className="text-sm text-muted">These checks use a generated image with two printed answers. Q1 should score 2/2 and Q2 should score 0/2. No student files are opened. This checks the workflow, not handwriting accuracy.</p>
    <div className="grid gap-3 lg:grid-cols-2">
      {(["homework","test"] as const).map(kind=>{
        const report=results[kind];
        const title=kind==="homework"?"homework":"exam";
        return <div key={kind} className="grid content-start gap-3 rounded-xl border border-line p-4">
          <strong>{kind==="homework"?"Homework · Practice feedback":"Exam · Strict marking"}</strong>
          <button type="button" disabled={stage!=="available"||!!active} className="min-h-11 rounded-xl bg-navy px-3 font-semibold text-white disabled:opacity-50" onClick={()=>run(kind)}>
            {active===kind?"Checking…":"Verify "+title}
          </button>
          {report && <div role="status">
            <strong>{report.passed?"Matched expected answers and marks":"Review needed"} · {report.result.total} / {report.result.max}</strong>
            {report.result.questions.map(q=><p key={q.no}>Q{q.no} · Read “{q.studentWrote}” · {q.marks}/{q.max} · {q.reason}</p>)}
          </div>}
        </div>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    {active?<button type="button" className="min-h-11 underline" onClick={()=>controller.current?.abort()}>Cancel check</button>:
      <button type="button" disabled={stage==="checking"} className="min-h-11 font-semibold text-teal-800 underline" onClick={async()=>{
        setStage("checking");setResults({});setError("");setStage(await deviceReadiness());
      }}>Recheck browser support</button>}
  </section>;
}
