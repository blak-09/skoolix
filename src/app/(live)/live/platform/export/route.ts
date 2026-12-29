import { platform } from "@/server/platform";
import { findLeads } from "@/server/leads";

function cell(input:unknown) {
  const value=String(input??"").replaceAll('"','""');
  return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(value)?"'":"")+value+'"';
}

export async function GET(request:Request) {
  const params=new URL(request.url).searchParams;
  try {
    const data=await platform(async(tx,id)=>{
      const rows=["id,created,name,organization,email,phone,city,state,students,teachers,mode,preferred_date,preferred_time,features,status,scheduled,requirements,notes"];
      for(let page=0;;page++){
        const list=await findLeads(tx,params.get("q")??"",params.get("status")??"",page);
        for(const r of list.slice(0,25)) rows.push([r.id,r.created_at,r.name,r.org,r.email,r.phone,r.details.city,r.details.state,r.details.students,r.details.teachers,r.details.mode,r.details.preferred,r.details.time,r.details.features?.join(" | "),r.status,r.scheduled_at,r.details.requirements,r.notes].map(cell).join(","));
        if(list.length<=25) break;
      }
      await tx.query("insert into private.activity(actor,event) values($1,'leads_exported')",[id]);
      return rows.join("\r\n");
    });
    return new Response(data,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=skoolix-requests.csv","Cache-Control":"private, no-store"}});
  } catch {return new Response(null,{status:403});}
}
