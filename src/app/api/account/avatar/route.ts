import { getDb } from "@/server/db";
import { sessionUserId } from "@/server/session";

export async function GET(){
  const id=await sessionUserId();
  if(!id) return new Response(null,{status:401});
  const [row]=await (await getDb()).asSystem(tx=>tx.query<{avatar:Uint8Array}>("select avatar from private.account_settings where user_id=$1",[id]));
  if(!row?.avatar) return new Response(null,{status:404});
  return new Response(new Uint8Array(row.avatar),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
