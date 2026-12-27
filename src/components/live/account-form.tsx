"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import type { Mode } from "@/lib/account-validation";
import { authenticate, googleLogin } from "@/app/(live)/login/password";

const labels = {login:"Sign in",register:"Create account",verify:"Verify email",forgot:"Send reset code",reset:"Reset password",change:"Change password"};

export function AccountForm({mode,google=false}:{mode:Mode; google?:boolean}) {
  const [error,submit,busy]=useActionState(authenticate.bind(null,mode),"");
  const [show,toggle]=useState(false);
  const newPassword=["register","change","reset"].includes(mode);
  return <div className="grid gap-4">
    <form action={submit} className="grid gap-4">
      {mode!=="change" && <Field label="Email address" required><Input name="email" type="email" maxLength={200} autoComplete="email" /></Field>}
      {(mode==="verify"||mode==="reset") && <Field label="Email code" required><Input name="token" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" /></Field>}
      {mode==="change" && <Field label="Current password" required><Input name="current" autoComplete="current-password" type={show?"text":"password"} /></Field>}
      {(newPassword || mode==="login") && <>
        <Field label={newPassword?"New password":"Password"} required hint={newPassword?"12 or more characters with uppercase, lowercase and a number. Maximum 72 bytes.":undefined}>
          <Input name="password" type={show?"text":"password"} minLength={newPassword?12:1} maxLength={newPassword?72:256} autoComplete={newPassword?"new-password":"current-password"} />
        </Field>
        <label><input type="checkbox" checked={show} onChange={e=>toggle(e.target.checked)}/> Show password</label>
      </>}
      {mode==="login" && <label><input type="checkbox" name="remember" /> Remember me for 14 days</label>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <Button type="submit" loading={busy}>{labels[mode]}</Button>
    </form>
    {google && (mode==="login"||mode==="register") && <form action={googleLogin}><Button type="submit" variant="secondary" block>Continue with Google</Button></form>}
    <nav className="flex flex-wrap gap-4 text-brand-700 underline">
      {mode==="login" ? <>
        <Link href="/login?mode=register">Create account</Link>
        <Link href="/login?mode=forgot">Forgot password?</Link>
        <Link href="/login?mode=verify">Verify email</Link>
      </> : mode==="change"?<Link href="/login?mode=forgot">Reset by email</Link>:<Link href="/login">Back to sign in</Link>}
    </nav>
  </div>;
}
