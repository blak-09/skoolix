"use client";
import {useState} from "react";
import Image from "next/image";
import {Button} from "@/components/ui/button";

export function PageEditor({urls, form, busy, submit, cancel, student}:{
  urls:string[];form:FormData;busy:boolean;submit:(body:FormData)=>Promise<void>;cancel:()=>void;student?:string;
}){
  const [pages,set]=useState(()=>urls.map((url,i)=>({url,file:form.getAll("page")[i] as File})));
  const [editing,edit]=useState(false);
  const [error,warn]=useState("");
  const disabled=busy||editing;
  function move(i:number,j:number){
    const next=pages.slice();
    [next[i],next[j]]=[next[j],next[i]];
    set(next);
  }
  async function transform(index:number,rotate:boolean){
    edit(true);warn("");
    try{
      const image=await createImageBitmap(pages[index].file);
      const canvas=document.createElement("canvas");
      const margin=rotate?0:0.05;
      const w=Math.round(image.width*(1-2*margin)),h=Math.round(image.height*(1-2*margin));
      canvas.width=rotate?h:w;
      canvas.height=rotate?w:h;
      try{
        const ctx=canvas.getContext("2d");
        if(!ctx || w<200 || h<200)throw Error();
        if(rotate){ctx.translate(h,0);ctx.rotate(Math.PI/2);}
        ctx.drawImage(image,image.width*margin,image.height*margin,w,h,0,0,w,h);
      }finally{image.close();}
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),"image/jpeg",0.91));
      if(blob.size>4194304)throw Error();
      const file=new File([blob],"page.jpg",{type:"image/jpeg"});
      const url=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(Error());
        reader.readAsDataURL(file);
      });
      set(pages.map((p,i)=>i===index?{file,url}:p));
    }catch{warn("Cannot edit this page safely. The previous image was kept.");}
    finally{edit(false);}
  }
  function confirm(){
    const body=new FormData();
    for(const [key,value] of form.entries())if(key!=="page")body.append(key,value);
    pages.forEach((p,i)=>body.append("page",p.file,"page-"+(i+1)+".jpg"));
    return submit(body);
  }
  return <section className="grid min-w-0 gap-3" aria-label="Copy preview">
    <strong>{student?"Confirm student · "+student:"Check your homework"}</strong>
    <p>Check every answer is visible. Cropping removes 5% from each edge.</p>
    <div className="grid gap-3 sm:grid-cols-2">{pages.map((p,i)=>
      <article key={i} className="min-w-0 rounded-lg bg-slate-50 p-2">
        <Image unoptimized src={p.url} alt={(student?"Copy":"Homework")+" page "+(i+1)} width={280} height={380} className="mx-auto h-64 w-full object-contain"/>
        <fieldset disabled={disabled} className="flex flex-wrap gap-1 text-sm font-semibold text-indigo-800 [&_button]:min-h-11 [&_button]:px-2">
          <legend>Page {i+1}</legend>
          <button type="button" onClick={()=>transform(i,true)}>Rotate 90°</button>
          <button type="button" onClick={()=>transform(i,false)}>Crop edges</button>
          {i>0&&<button type="button" onClick={()=>move(i,i-1)}>Move earlier</button>}
          {i<pages.length-1&&<button type="button" onClick={()=>move(i,i+1)}>Move later</button>}
          {pages.length>1&&<button type="button" onClick={()=>set(pages.filter((_,j)=>i!==j))}>Remove page</button>}
        </fieldset>
      </article>)}</div>
    {error&&<p role="alert">{error}</p>}
    <button type="button" className="min-h-11 underline" disabled={disabled} onClick={()=>{warn("");set(urls.map((url,i)=>({url,file:form.getAll("page")[i] as File})));}}>Restore original pages</button>
    <Button type="button" loading={busy} disabled={disabled} onClick={confirm}>{student?"Confirm and upload":"Submit homework"}</Button>
    <Button type="button" variant="secondary" disabled={disabled} onClick={cancel}>Cancel upload</Button>
  </section>;
}
