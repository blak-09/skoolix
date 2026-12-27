import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  if(path.length===1 && ["students","groups","branding","teachers"].includes(path[0])) redirect("/live/directory");
  redirect("/live/admin");
}
