"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { enterSample } from "./sample-actions";
import { samplePassword } from "./sample-password";

export function SignInScreen() {
  const [error, action, pending] = useActionState(enterSample, "");
  const [show, setShow] = useState(false);
  return (
    <Card className="mx-auto w-full max-w-md p-5 sm:p-7">
      <form action={action} className="space-y-5" autoComplete="off">
        <div>
          <h1 className="text-3xl font-bold text-navy">Demo sign-in</h1>
          <p className="mt-2 text-body">Explore Skoolix with sample data. Do not use a personal password or real student details.</p>
        </div>
        <Field label="Demo role" required>
          <Select name="role" defaultValue="teacher">
            <option value="teacher">Teacher</option>
            <option value="parent">Parent</option>
            <option value="admin">Admin</option>
          </Select>
        </Field>
        <div>
          <label htmlFor="sample-password" className="font-medium text-ink">Demo password</label>
          <div className="relative mt-1.5">
            <Input id="sample-password" name="password" type={show ? "text" : "password"} autoComplete="off"
              required maxLength={32} className="pr-12" aria-describedby="sample-hint" aria-invalid={!!error} />
            <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center"
              aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
          <p id="sample-hint" className="mt-3 rounded-lg bg-info-bg p-3 text-ink">
            Use <strong className="select-all font-mono">{samplePassword}</strong> for all three roles.
          </p>
        </div>
        <Button type="submit" block size="lg" loading={pending} icon={<ArrowRight aria-hidden />}>Open demo</Button>
      </form>
    </Card>
  );
}
