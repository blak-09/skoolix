"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { StaffFields } from "./staff-fields";
import { RolePicker } from "./role-picker";
import type { Mode } from "@/lib/account-validation";
import { authenticate, googleLogin } from "@/app/(live)/login/password";

const labels = {login:"Sign in",register:"Create account",forgot:"Request password reset",reset:"Reset password",change:"Change password"};
const link = "font-semibold text-teal-700 underline-offset-4 hover:underline";
const control = "min-h-12 rounded-xl border-[#c5cedb]";

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.74 3.27-8.09Z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.28-1.93-6.15-4.53H2.16v2.84A11 11 0 0 0 12 23Z"/>
    <path fill="#FBBC05" d="M5.85 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.16a11 11 0 0 0 0 9.88Z"/>
    <path fill="#EA4335" d="M12 5.37c1.62 0 3.06.56 4.21 1.65l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.84 6.06L5.85 9.9C6.72 7.3 9.14 5.37 12 5.37Z"/>
  </svg>;
}

export function AccountForm({mode,google=false,join,passwordSignup=true}:{mode:Mode;passwordSignup?:boolean;join?:"parent"|"teacher";google?:boolean}) {
  const [error,submit,busy]=useActionState(authenticate.bind(null,mode),"");
  const [show,toggle]=useState(false);
  const [opening,setOpening]=useState(false);
  const [googleError,setGoogleError]=useState("");
  const [email,setEmail]=useState("");
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [interest,selectInterest]=useState<string>(join??"");
  const registering=mode==="register";
  const newPassword=["register","change","reset"].includes(mode);
  const login=mode==="login";
  useEffect(()=>{
    const reset=()=>setOpening(false);
    window.addEventListener("pageshow",reset);
    return ()=>window.removeEventListener("pageshow",reset);
  },[]);
  async function openGoogle(){
    if(opening || busy) return;
    setOpening(true);
    setGoogleError("");
    try {
      const result=await googleLogin();
      if ("url" in result) {
        window.location.assign(result.url);
        return;
      }
      setGoogleError(result.error);
    } catch {
      setGoogleError("Could not reach Google sign-in. Check your connection and try again.");
    }
    setOpening(false);
  }
  const showForm=!registering||passwordSignup;
  return <div className="grid gap-5">
    {(login||registering) && <Link className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-center font-semibold text-teal-900" href="/register-school">Register a school</Link>}
    {!showForm && <p className="text-sm text-body">{google?"Use Google to get started. ":""}Password registration is currently closed. {join==="teacher"?"Sign in with the invited email, then activate your teacher code.":join==="parent"?"Sign in to request access for your child.":"School registration needs no staff code."}</p>}
    {google && (login||mode==="register") && <>
      <Button type="button" onClick={openGoogle} variant="secondary" className={control} loading={opening} disabled={busy||opening} icon={<GoogleMark/>}>
        {opening?"Opening Google…":"Continue with Google"}
      </Button>
      {registering && <p className="-mt-2 text-center text-sm text-body">With Google, you complete your school profile after sign-in.</p>}
      {googleError && <p role="alert" className="text-sm text-danger">{googleError}</p>}
      {showForm && <div className="flex items-center gap-4 text-sm text-muted"><span className="h-px flex-1 bg-slate-200"/>or use email<span className="h-px flex-1 bg-slate-200"/></div>}
    </>}
    {showForm && <form action={submit} className="grid gap-4">
      {registering && <>
        <RolePicker initial={join} onChange={selectInterest}/>
        <Field label="Full name" required mark={false}><Input className={control} name="full_name" autoComplete="name" minLength={2} maxLength={120} placeholder="First and last name" value={name} onChange={e=>setName(e.target.value)}/></Field>
      </>}
      {mode!=="change" && <Field label="Email address" required mark={false}><Input className={control} name="email" type="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} maxLength={200} autoComplete="email" /></Field>}
      {registering && <Field label="Mobile number" required><Input className={control} name="contact_phone" required type="tel" autoComplete="tel" maxLength={24} placeholder="Mobile number with country code" value={phone} onChange={e=>setPhone(e.target.value)}/></Field>}
      {(mode==="reset") && <Field label="Administrator reset token" required mark={false}><Input className={control+" tracking-[.24em]"} name="token" type="password" autoComplete="off" minLength={43} maxLength={43} /></Field>}
      {mode==="change" && <Field label="Current password" required><Input name="current" autoComplete="current-password" type={show?"text":"password"} /></Field>}
      {(newPassword || login) && <div className="relative">
        <Field label={newPassword?"New password":"Password"} required mark={false} hint={newPassword?"Use at least 12 characters with uppercase, lowercase and a number. Maximum 72 bytes.":undefined}>
          <Input className={control+" pr-14"} name="password" placeholder={login?"Enter your password":"Create a password"} type={show?"text":"password"} minLength={newPassword?12:1} maxLength={newPassword?72:256} autoComplete={newPassword?"new-password":"current-password"} />
        </Field>
        <button type="button" className="absolute top-8 right-1 grid size-11 place-items-center rounded-lg text-muted hover:text-navy" aria-label={show?"Hide password":"Show password"} onClick={()=>toggle(!show)}>
          {show?<EyeOff size={19}/>:<Eye size={19}/>}
        </button>
      </div>}
      {registering && <Field label="Confirm password" required mark={false}><Input className={control} name="confirmPassword" type={show?"text":"password"} autoComplete="new-password" minLength={12} maxLength={72} placeholder="Repeat your password"/></Field>}
      {registering && interest && (interest==="parent"?<fieldset className="grid gap-3">
        <legend className="mb-3 font-semibold">Link a child</legend>
        <Field label="School code" required><Input name="school" maxLength={6} required/></Field>
        <Field label="Admission number" required><Input name="admission" maxLength={30} required/></Field>
        <label>Relationship<select name="relation" className="block w-full rounded-lg border p-3"><option value="mother">Mother</option><option value="father">Father</option><option value="guardian">Guardian</option><option value="other">Other authorized guardian</option></select></label>
        <label><input type="checkbox" name="consent" required/> I am authorized to request access and accept the <Link className="underline" href="/privacy">privacy notice</Link>.</label>
      </fieldset>:<StaffFields/>)}
      {login && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex cursor-pointer items-center gap-2"><input className="size-4 accent-teal" type="checkbox" name="remember" /> Remember me</label>
        <Link className={link} href="/forgot-password">Forgot password?</Link>
      </div>}
      {error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger">{error}</p>}
      <Button type="submit" loading={busy} disabled={busy||opening} className="min-h-12 bg-teal hover:bg-teal-700">{labels[mode]}{!busy && <ArrowRight aria-hidden size={18}/>}</Button>
    </form>}
    <nav className="grid justify-items-center gap-3 text-center text-sm text-body">
      {login ? <>
        <p>New to Skoolix? <Link className={link} href="/login?mode=register">Create account</Link></p>
        <Link className={link} href="/join/parent">Join as a parent</Link>
        <Link className={link} href="/join/teacher">Accept teacher invitation</Link>
        <Link className={link} href="/request-demo">Request a demo</Link>
        <Link className={link} href="/">Back to homepage</Link>
      </> : mode==="change"?<Link className={link} href="/login?mode=forgot">Request administrator help</Link>:<Link className={link} href="/login">Back to sign in</Link>}
      {mode==="forgot" && <Link className={link} href="/reset-password">I have a reset token</Link>}
    </nav>
  </div>;
}
