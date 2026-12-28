import Link from "next/link";
import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";

function Notebook() {
  return <svg aria-hidden="true" viewBox="0 0 460 316" className="w-full max-w-[480px] max-h-[38vh]">
    <defs>
      <linearGradient id="paper"><stop stopColor="#fffefa"/><stop offset="1" stopColor="#dfe9ed"/></linearGradient>
      <pattern id="rules" width="16" height="17" patternUnits="userSpaceOnUse"><path d="M0 16H16" stroke="#accdd4"/></pattern>
    </defs>
    <ellipse cx="226" cy="278" rx="180" ry="15" fill="#08172f" opacity=".55"/>
    <path d="M62 175C5 92 145 25 183 82S111 145 137 94 247 24 299 60" stroke="#78ded2" fill="none" strokeWidth="2.5" strokeDasharray="5 9" strokeLinecap="round"/>
    <g transform="rotate(-8 315 50)">
      <path fill="#ffaf52" d="M255 38 400 10 320 99 309 64Z"/>
      <path fill="#e27622" d="M309 64 400 10 321 73 320 99Z"/>
      <path fill="#ffcf8a" d="M321 73 400 10 368 95Z"/>
    </g>
    <path d="M65 148 Q145 118 225 164 Q305 118 385 148L423 265Q319 247 239 287H211Q126 247 27 265Z" fill="#258e97" stroke="#5dd1cc" strokeWidth="5" strokeLinejoin="round"/>
    <path d="M73 143 Q145 121 225 162 Q305 121 377 143L410 252Q314 236 225 277Q136 236 40 252Z" fill="#b3cbd8"/>
    <path d="M225 268Q147 221 46 241L80 123Q167 107 225 152Z" fill="url(#paper)"/>
    <path d="M225 268Q303 221 404 241L370 123Q283 107 225 152Z" fill="#fffcf2"/>
    <path fill="url(#rules)" d="M80 219L100 144Q161 137 208 166V232Q137 202 80 219M242 232V166Q289 137 350 144L370 219Q313 202 242 232"/>
    <path d="M275 236V293L290 280L304 289V229Z" fill="#ffad4a"/>
    <g transform="rotate(16 165 178)" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="156" cy="177" r="26" stroke="#187b7c"/>
      <path d="m143 177 10 10 22-30" stroke="#187b7c"/>
    </g>
    <g transform="rotate(36 309 163)">
      <rect x="299" y="95" width="19" height="93" rx="3" fill="#ffb454"/>
      <path d="M311 106H318V188H311Z" fill="#e57d2a"/>
      <path d="M299 188H318L308 211Z" fill="#ffdcb1"/>
      <path d="M304 201H312L308 211Z" fill="#122443"/>
      <rect x="299" y="87" width="19" height="17" rx="5" fill="#ff8f87"/>
      <rect x="299" y="100" width="19" height="9" fill="#b7d0dd"/>
    </g>
    <path fill="#ffd382" d="m66 36 5 16 16 5-16 5-5 16-5-16-16-5 16-5zM414 125l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/>
    <circle cx="230" cy="94" r="5" fill="#7cdace"/>
  </svg>;
}

export function PublicFrame({ children }: { children: ReactNode }) {
  return <main id="main" className="grid min-h-dvh bg-white lg:grid-cols-[46%_54%]">
    <div className="relative flex flex-col overflow-hidden bg-navy px-6 py-5 text-white lg:sticky lg:top-0 lg:h-dvh lg:min-h-[610px] lg:p-[4vw]" style={{backgroundImage:"radial-gradient(ellipse at 85% 65%, #175063 0%, transparent 67%), radial-gradient(#ffffff18 1px, transparent 1px)",backgroundSize:"auto, 22px 22px"}}>
      <Link href="/" className="flex w-fit items-center gap-3 font-display text-2xl font-bold tracking-tight">
        <span className="grid size-10 place-items-center rounded-xl bg-orange text-navy"><BookOpen aria-hidden size={24}/></span>
        <span>Skoolix <span className="text-orange">AI</span></span>
      </Link>
      <div className="my-auto hidden flex-col items-center gap-6 py-4 lg:flex">
        <Notebook/>
        <div className="max-w-md text-center">
          <p className="font-display text-[clamp(2rem,3.1vw,3.45rem)] leading-[1.1] font-bold tracking-tight">From the classroom<br/><span className="text-[#8ce1d4]">to home.</span></p>
          <p className="mx-auto mt-5 max-w-sm text-lg leading-relaxed text-slate-200">Teachers review the work. Families see the feedback and know what to practise next.</p>
        </div>
      </div>
    </div>
    <div className="flex min-w-0 flex-col justify-center px-6 py-9 sm:px-10">
      <div className="mx-auto w-full max-w-[410px]">{children}</div>
    </div>
  </main>;
}
