// Offline by default. An operator must supply the independently verified Auth UUID.
import {z} from "zod";
import {createPostgresDb} from "../src/server/db/postgres";
import {assertTarget} from "../src/server/db/target";
assertTarget(process.env,true);
if(process.argv[2]!=="--target="+process.env.SKOOLIX_PROJECT_REF || !process.env.DATABASE_URL)throw Error("Explicit approved target required");
const account=z.uuid().safeParse(process.env.SKOOLIX_BOOTSTRAP_USER_ID);
if(!account.success)throw Error("An independently verified Auth user ID is required");
const db=createPostgresDb(process.env.DATABASE_URL);
try{
  const result=await db.asSystem(async tx=>{
    await tx.query("select pg_advisory_xact_lock(79412375)");
    const [owner]=await tx.query<{id:string}>("select id from public.profiles where is_platform_admin order by created_at limit 1");
    if(owner?.id===account.data)return "Already configured";
    if(owner)throw Error("Owner exists");
    const rows=await tx.query(`update public.profiles p set is_platform_admin=true from auth.users u
      where p.id=$1 and u.id=p.id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())
        and not exists(select 1 from private.account_settings a where a.user_id=p.id and a.disabled) returning p.id`,[account.data]);
    if(!rows.length)throw Error("Invalid profile");
    await tx.query("insert into private.activity(actor,event,target) values(null,'owner_bootstrapped',$1)",[account.data]);
    await tx.query("delete from private.web_sessions where user_id=$1",[account.data]);
    return "First owner provisioned. Sign in again.";
  });
  console.log(result);
}catch{console.error("Bootstrap refused. Check target, existing owner and account eligibility.");process.exitCode=1;}
finally{await db.close();}
