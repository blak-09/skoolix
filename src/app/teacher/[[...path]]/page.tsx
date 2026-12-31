import { schoolRoutes } from "@/lib/school-routes";
import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  if(["homework","tests"].includes(path[0]) && path[1] && /^(new|[0-9a-f-]{36})$/i.test(path[1]))
    redirect("/live/teacher/"+path[0]+"/"+path[1]);
  redirect(schoolRoutes["/teacher/" + path.join("/")] ?? "/live/teacher");
}
