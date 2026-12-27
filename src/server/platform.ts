import "server-only";
import { getViewer } from "./viewer";
import { getDb, type Tx } from "./db";

export async function platform<T>(run:(tx:Tx,id:string)=>Promise<T>) {
  const viewer=await getViewer();
  if(!viewer?.isPlatformAdmin) throw new Error("Access denied");
  return (await getDb()).asSystem(async tx=>{
    const rows=await tx.query(`select p.id from public.profiles p left join private.account_settings a on p.id=a.user_id
      where p.id=$1 and p.is_platform_admin and not coalesce(a.disabled,false)`,[viewer.userId]);
    if(!rows.length) throw new Error("Access denied");
    return run(tx,viewer.userId);
  });
}
