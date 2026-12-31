import { schoolRoutes } from "@/lib/school-routes";
import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  if(path[0]==="marks") redirect(schoolRoutes["/parent/marks"]);
  redirect(schoolRoutes["/parent/" + path.join("/")] ?? "/live/parent");
}
