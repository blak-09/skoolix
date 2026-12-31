"use client";

export function PrintButton(){
  return <button type="button" onClick={()=>window.print()} className="my-4 min-h-11 rounded-xl bg-navy px-5 font-bold text-white print:hidden">Print or save as PDF</button>;
}
