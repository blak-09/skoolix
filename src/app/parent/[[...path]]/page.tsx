import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  if(path[0]==="settings") redirect("/live/account");
  redirect("/live/parent");
}
