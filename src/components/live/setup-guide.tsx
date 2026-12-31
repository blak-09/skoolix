import Link from "next/link";
import {CopySchoolCode} from "./copy-school-code";
import {redirect} from "next/navigation";
import {z} from "zod";
import sharp from "sharp";
import {inArea,requireArea} from "@/server/area";
import {workEmail,contactPhone} from "@/lib/account-validation";

const info=z.object({
  official:workEmail, mobile:contactPhone.refine(Boolean),city:z.string().trim().min(2).max(80),
  state:z.string().trim().min(2).max(80),address:z.string().trim().max(300),
  board:z.enum(["CBSE","ICSE","State Board","Other","Not Applicable"]),
  students:z.coerce.number().int().min(0).max(1000000),teachers:z.coerce.number().int().min(0).max(100000),
  year:z.string().regex(/^\d{4}-\d{2}$/),adminName:z.string().trim().min(2).max(120),
  adminPhone:contactPhone.refine(Boolean),designation:z.string().trim().min(2).max(80)
});
async function save(form:FormData){
  "use server";
  if(!await requireArea("admin"))redirect("/live");
  try{
    const complete=form.get("action")==="complete";
    const image=form.get("logo");
    let logo:Buffer|undefined;
    if(image instanceof File && image.size){
      if(image.size>300000)throw Error("size");
      const source=sharp(Buffer.from(await image.arrayBuffer()),{limitInputPixels:4000000});
      const meta=await source.metadata();
      if(!["jpeg","webp","png"].includes(meta.format??"")||(meta.pages??1)>1)throw Error("format");
      logo=await source.rotate().resize(320,320,{fit:"inside",withoutEnlargement:true}).webp().toBuffer();
    }
    await inArea("admin",async(tx,{org})=>{
      if(complete){
        const rows=await tx.query(`update public.organizations o set setup_completed_at=now()
          where o.id=$1 and public.read_school_setup(o.id)->>'year'=(select label from public.academic_years where org_id=o.id and is_current)
          and exists(select 1 from public.teacher_assignments where org_id=o.id)
          and exists(select 1 from public.enrollments where org_id=o.id)
          and exists(select 1 from public.parent_links where org_id=o.id and status in ('approved','pending'))
          returning id`,[org.org_id]);
        if(!rows.length)throw Error("incomplete");
        return;
      }
      const data=info.parse(Object.fromEntries(form));
      const [year]=await tx.query("select id from public.academic_years where org_id=$1 and is_current and label=$2",[org.org_id,data.year]);
      if(!year)throw Error("year");
      await tx.query("select pg_advisory_xact_lock(hashtext($1::text))",[org.org_id]);
      await tx.query("select public.save_school_setup($1,coalesce(public.read_school_setup($1),'{}'::jsonb) || $2::jsonb)",[org.org_id,JSON.stringify(data)]);
      if(logo)await tx.query("update public.organizations set logo=$2,logo_mime='image/webp' where id=$1",[org.org_id,logo]);
    });
  }catch{redirect("/live/admin?setup=error#setup");}
  redirect("/live/admin?setup=saved#setup");
}

const field="block min-h-11 w-full rounded-lg border border-line px-3";
const button="min-h-11 rounded-lg bg-navy px-4 text-white";
export async function SetupGuide({notice,children}:{notice?:string;children:React.ReactNode}){
  const data=await inArea("admin",async(tx,{org,viewer})=>{
    const [r]=await tx.query<{profile:z.infer<typeof info>|null;year:string;join_code:string;done:boolean;classes:boolean;subjects:boolean;staff:boolean;enrolled:boolean;family:boolean}>(`
      select public.read_school_setup(o.id) profile,o.join_code,o.setup_completed_at is not null as done,
        (select label from public.academic_years where org_id=o.id and is_current) as year,
        exists(select 1 from public.groups where org_id=o.id) as classes,
        exists(select 1 from public.subjects where org_id=o.id) as subjects,
        exists(select 1 from public.teacher_assignments where org_id=o.id) as staff,
        exists(select 1 from public.enrollments where org_id=o.id) as enrolled,
        exists(select 1 from public.parent_links where org_id=o.id and status in ('approved','pending')) as family
      from public.organizations o where o.id=$1`,[org.org_id]);
    return {...r,viewer};
  });
  const p=data.profile;
  const steps=[!!p?.official,p?.year===data.year,data.classes,data.subjects,data.staff,data.enrolled,data.family,data.done];
  const count=steps.filter(Boolean).length;
  return <>
    <div id="parent-instructions" data-on-dark className="mt-5 grid items-center gap-3 rounded-2xl bg-navy p-5 text-white md:grid-cols-2 md:px-7">
      <div><p className="mb-1 text-sm font-semibold text-teal-100">School code</p>
      <CopySchoolCode code={data.join_code}/><Link className="mt-2 inline-block text-sm underline" href="/live/admin?view=letter">Print parent invitation</Link></div>
      <p className="text-sm leading-6">Share this code with teachers and parents. Parents also need the student’s admission number. You approve each request.</p>
    </div>
    {children}
    <details className="mt-6 scroll-mt-44 rounded-xl border border-line bg-white p-5" id="setup" open={!!notice||!data.done}>
    <summary className="cursor-pointer font-semibold">School setup · {count} of 8</summary>
    <progress className="my-3 h-2 w-full accent-teal" value={count} max={8} aria-label="Setup steps completed"/>
    {notice==="error"&&<p role="alert">Check the required fields, logo and remaining steps.</p>}
    {notice==="saved"&&<p role="status">Setup progress saved.</p>}
    <form action={save} className="grid gap-3 sm:grid-cols-2">
      <h2 className="font-bold sm:col-span-2">1. Institution profile</h2>
      {([["official","Official email","email"],["mobile","Contact number","tel"],["city","City","text"],["state","State","text"],["address","Address (optional)","text"],["students","Student count","number"],["teachers","Teacher count","number"],["adminName","Administrator name","text"],["adminPhone","Administrator phone","tel"],["designation","Designation","text"]] as const).map(([key,label,type])=>
        <label key={key}>{label}<input className={field} type={type} min={type==="number"?0:undefined} name={key} required={key!=="address"} defaultValue={p?.[key]??(key==="adminName"?data.viewer.fullName??"":"")}/></label>)}
      <label>Board<select className={field} name="board" defaultValue={p?.board}>{info.shape.board.options.map(b=><option key={b}>{b}</option>)}</select></label>
      <label>Logo (optional, up to 300 KB)<input className={field} type="file" accept="image/jpeg,image/png,image/webp" name="logo"/></label>
      <label>2. Current academic year<input className={field} readOnly name="year" value={data.year}/></label>
      <button className={button}>Save profile and year</button>
    </form>
    <ol className="my-4 grid gap-3">
      {["Add classes or batches","Review subjects in school setup","Approve teachers and assign classes","Enroll students or import CSV","Approve parent requests"].map((title,i)=>
        <li key={title}>{i+3}. <Link className="underline" href={i===1?"#subjects":i===2?"#school-tools":i===4?"#family-requests":"/live/directory"}>{title}</Link> · {steps[i+2]?"Ready":"Pending"}</li>)}
    </ol>
    <form className="mt-3" action={save}><button disabled={!steps.slice(0,7).every(Boolean)||data.done} name="action" value="complete" className={button+" disabled:opacity-50"}>8. {data.done?"Setup complete":"Complete setup"}</button></form>
  </details></>;
}
