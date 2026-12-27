import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  if(path[0]==="students") redirect("/live/directory?role=teacher");
  if(["attendance","sports","remarks","meetings"].includes(path[0])) redirect("/live/teacher/records");
  if(["homework","tests"].includes(path[0]) && path[1] && /^(new|[0-9a-f-]{36})$/i.test(path[1]))
    redirect("/live/teacher/"+path[0]+"/"+path[1]);
  redirect("/live/teacher");
}
