"use client";

import { BookOpenCheck, Users, Building2 } from "lucide-react";
import { useState } from "react";
import { roleNames, type SchoolRole } from "@/lib/account-validation";

const roles = [
  { id:"teacher", icon:BookOpenCheck, help:"Enter your school code after sign-in. Your admin adds you to a class." },
  { id:"parent", icon:Users, help:"After sign-in, use your school code and the student's admission number. The school approves the link." },
  { id:"admin", icon:Building2, help:"Create a new school or coaching centre. This does not grant admin access to an existing school." },
] as const;

export function RolePicker({initial, onChange}:{initial?:SchoolRole;onChange?:(id:SchoolRole)=>void}) {
  const [choice,setChoice]=useState(initial);
  return <fieldset className="min-w-0">
    <legend className="mb-2 font-medium text-ink">How will you use Skoolix?</legend>
    <div className="grid grid-cols-3 gap-2">
      {roles.map(({id,icon:Icon})=><label key={id} className="cursor-pointer">
        <input type="radio" name="interest" className="peer sr-only" value={id} checked={choice===id} required
          onChange={()=>{setChoice(id);onChange?.(id);}}/>
        <span className="flex flex-col items-center gap-1 rounded-xl border border-slate-300 bg-white px-1 py-3 text-sm font-semibold text-navy transition hover:border-teal peer-checked:border-teal peer-checked:bg-teal-50 peer-checked:text-teal-800 peer-checked:ring-1 peer-checked:ring-teal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
          <Icon size={22} aria-hidden/>{roleNames[id]}
        </span>
      </label>)}
    </div>
    <p className="mt-2 text-sm text-body" aria-live="polite">{roles.find(r=>r.id===choice)?.help??"Choose a role for setup. Your school confirms access."}</p>
  </fieldset>;
}
