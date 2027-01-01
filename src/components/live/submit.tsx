"use client";

import {useFormStatus} from "react-dom";
import type {ComponentProps} from "react";

export function Submit({children,disabled,...props}:ComponentProps<"button">){
  const {pending,data}=useFormStatus();
  const active=pending && (!props.name || data?.get(props.name)===props.value);
  return <button {...props} type="submit" disabled={pending||disabled} aria-busy={active}>
    {active?"Saving…":children}
  </button>;
}
