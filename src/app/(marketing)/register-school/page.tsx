import {redirect} from "next/navigation";
import {sessionUserId} from "@/server/session";

export default async function RegisterSchool(){
  redirect(await sessionUserId()?"/live/join?role=admin":"/login?mode=register&join=admin");
}
