"use client";
import {useState} from "react";
import type {AssessmentRow} from "@/server/data/assessment-report";

const fields = {kind:"Assessment", className:"Class and section", subject:"Subject", status:"Status", studentId:"Student"};
type Field = keyof typeof fields;

function downloadFile(filename:string, blob:Blob){
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url; link.download=filename; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Excel XML uses explicitly typed values. User-entered strings are never formulas.
export function exportExcel(name:string,rows:(string|number)[][]){
  const xml=rows.map(row=>"<Row>"+row.map(cell=>{
    const text=Array.from(String(cell)).filter(c=>c.charCodeAt(0)>=32||"\n\r\t".includes(c)).join("").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    return '<Cell><Data ss:Type="'+(typeof cell==="number"?"Number":"String")+'">'+text+'</Data></Cell>';
  }).join("")+"</Row>").join("");
  const ns="urn:schemas-microsoft-com:office:spreadsheet";
  const body='<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="'+ns+'" xmlns:ss="'+ns+'"><Worksheet ss:Name="Results"><Table>'+xml+'</Table></Worksheet></Workbook>';
  downloadFile(name+".xml",new Blob([body],{type:"application/xml;charset=utf-8"}));
}

export function exportRows(name:string, rows:(string|number)[][]){
  const csv=rows.map(row=>row.map(cell=>{
    const text=String(cell);
    return '"'+(/^[=+@-]/.test(text.trimStart())?"'":"")+text.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
  downloadFile(name+".csv",new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
}

export function AcademicReport({rows}:{rows:AssessmentRow[]}){
  const [filters,set]=useState<Partial<Record<Field|"from"|"to",string>>>({});
  const [offset,page]=useState(0);
  const keys=Object.keys(fields) as Field[];
  const source=rows.slice(0,5000);
  const filtered=source.filter(r=>keys.every(k=>!filters[k]||r[k]===filters[k])&&
    (!filters.from||r.day>=filters.from)&&(!filters.to||r.day<=filters.to));
  const active=filtered.filter(r=>r.status!=="Excused");
  const submitted=(r:AssessmentRow)=>!["Missing","Pending"].includes(r.status);
  const scored=active.filter(r=>r.total!==null && r.maximum>0);
  const max=scored.reduce((n,r)=>n+r.maximum,0);
  const score=scored.reduce((n,r)=>n+(r.total??0),0);
  const reportRows=[["Date","Assessment","Title","Class","Subject","Student","Status","Score","Maximum"],...filtered.map(r=>[r.day,r.kind,r.title,r.className,r.subject,r.student,r.status,r.total??"",r.maximum])];
  const stats={"Assigned":active.length,"Submitted":active.filter(submitted).length,
    "Missing":active.filter(r=>r.status==="Missing").length,"Processing":active.filter(r=>r.status==="Processing").length,
    "Needs review":active.filter(r=>r.status==="Needs review").length,"Completed":active.filter(r=>["Approved","Published"].includes(r.status)).length,
    "Published score":max?Math.round(100*score/max)+"%":"—"};
  function update(key:Field|"from"|"to",value:string){set({...filters,[key]:value});page(0);}
  return <section className="my-5 grid min-w-0 gap-4 rounded-2xl border border-line bg-white p-4 text-navy">
    <div><h2 className="text-xl font-bold">Academic progress</h2>
    <p className="text-sm text-muted">Current roster · Due dates and exam dates from the past 90 days onward. Counts are per student and task. Scores use only published marks.</p></div>
    {rows.length>5000 && <p role="alert">Limited to the latest 5,000 student tasks. Totals and exports cover these rows only.</p>}
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 print:hidden">
      {keys.map(k=><label className="min-w-0 text-sm" key={k}>{fields[k]}
        <select aria-label={fields[k]} className="block min-h-11 w-full rounded-lg border border-line bg-white px-2" value={filters[k]??""} onChange={e=>update(k,e.target.value)}>
          <option value="">All</option>
          {Array.from(new Map(source.map(r=>[r[k],k==="studentId"?r.student+" · "+r.className:r[k]]))).sort((a,b)=>a[1].localeCompare(b[1])).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>)}
      {(["from","to"] as const).map(k=><label key={k} className="min-w-0 text-sm">{k==="from"?"From":"Until"}<input type="date" value={filters[k]??""} className="block min-h-11 w-full rounded-lg border border-line px-1" onChange={e=>update(k,e.target.value)}/></label>)}
      <button onClick={()=>{set({});page(0);}}>Reset filters</button>
      <button disabled={!filtered.length} className="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50" onClick={()=>exportRows("academic-progress",reportRows)}>Export CSV</button>
      <button disabled={!filtered.length} className="rounded-lg border border-line p-2" onClick={()=>exportExcel("academic-progress",reportRows)}>Excel XML</button>
      <button disabled={!filtered.length} className="rounded-lg border border-line p-2" onClick={()=>window.print()}>Print / PDF</button>
    </div>
    {filters.from&&filters.to&&filters.from>filters.to?<p role="alert">Choose an end date on or after the start date.</p>:!filtered.length?<p>No assessment records match this selection.</p>:<>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(stats).map(([key,value])=><div key={key} className="rounded-xl bg-slate-50 p-3"><dt className="text-sm">{key}</dt><dd className="text-2xl font-bold tabular-nums">{value}</dd></div>)}</dl>
    <div className="grid gap-4 md:grid-cols-2">{(["className","subject"] as const).map(k=><div key={k}>
      <h3 className="font-semibold">Submission rate by {k==="className"?"class":"subject"}</h3>
      {Array.from(new Set(active.map(r=>r[k]))).map(label=>{
        const items=active.filter(r=>r[k]===label), count=items.filter(submitted).length;
        return <div key={label} className="my-2 text-sm"><span className="float-right">{count} / {items.length}</span>{label}
          <progress aria-label={label+" submissions"} className="block h-2 w-full accent-indigo-600" value={count} max={items.length}/></div>;
      })}
    </div>)}</div>
    <div className="hidden print:block">{filtered.map((r,i)=><p key={i}>{r.day} · {r.className} · {r.student} · {r.title} · {r.status} {r.total!==null && r.total+" / "+r.maximum}</p>)}</div>
    <details className="print:hidden"><summary className="cursor-pointer py-2 font-semibold">Student records ({filtered.length})</summary>
      {filtered.slice(offset,offset+12).map((r,i)=><div key={i} className="border-t border-line py-2 text-sm"><strong>{r.student} · {r.title}</strong> · {r.day} · {r.subject} · {r.className} · {r.status} {r.total!==null && <b>{r.total} / {r.maximum}</b>}</div>)}
      <div className="flex justify-between"><button disabled={!offset} onClick={()=>page(offset-12)}>Previous</button><span>{offset/12+1} / {Math.ceil(filtered.length/12)}</span><button disabled={offset+12>=filtered.length} onClick={()=>page(offset+12)}>Next</button></div>
    </details></>}
  </section>;
}
