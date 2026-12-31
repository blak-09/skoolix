import { schoolRoutes } from "@/lib/school-routes";
import { redirect } from "next/navigation";
export default async function Entry({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params;
  redirect(schoolRoutes["/admin/" + path.join("/")] ?? "/live/admin");
}
