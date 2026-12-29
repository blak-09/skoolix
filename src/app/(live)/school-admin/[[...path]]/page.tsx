import {redirect,notFound} from "next/navigation";
import {getViewer} from "@/server/viewer";
export default async function Portal({params}:{params:Promise<{path?:string[]}>}){
  const user=await getViewer();
  if(!user)redirect("/login");
  if(!(user.memberships.some(m=>m.role==="admin")))redirect("/live");
  const paths=new Map(Object.entries({"students":"/live/directory","teachers":"/live/directory","classes":"/live/directory","settings":"/live/admin#setup","approvals":"/live/admin#school-tools","parents":"/live/admin#school-tools","reports":"/live/admin#school-tools"}));
  const key=(await params).path?.join("/");
  if(!key)redirect("/live/admin");
  const dest=paths.get(key);
  if(!dest)notFound();
  redirect(dest);
}
