import {redirect,notFound} from "next/navigation";
import {getViewer} from "@/server/viewer";
export default async function Portal({params}:{params:Promise<{path?:string[]}>}){
  const user=await getViewer();
  if(!user)redirect("/login");
  if(!(user.isPlatformAdmin))redirect("/live");
  const paths=new Map(Object.entries({"demo-requests":"/live/platform#requests","institutions":"/live/platform#institutions","users":"/live/platform#users","settings":"/live/platform#settings"}));
  const key=(await params).path?.join("/");
  if(!key)redirect("/live/platform");
  const dest=paths.get(key);
  if(!dest)notFound();
  redirect(dest);
}
