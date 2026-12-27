import { expect, it } from "vitest";
import { familySummary } from "@/server/data/family-summary";
import type { ChildView } from "@/server/data/checking";

it("counts deadlines and only includes released teacher results in subject totals", () => {
  const base = { title:"Practice", subjectName:"Maths", files:[], feedback:"", marks:[], max:4 };
  const child: ChildView = {
    studentId:"sample", name:"Sample", groupName:"A",
    toDo:["2026-01-01","2026-01-03"].map(dueAt => ({...base,dueAt,id:dueAt,status:"not_submitted"})),
    homework:[
      {...base,id:"1",status:"needs_teacher",checkedByKind:null,total:4},
      {...base,id:"2",status:"checked",checkedByKind:"teacher",total:1.5},
    ],
    tests:[{...base,id:"3",heldOn:"2026-01-01",total:0}],
  };
  expect(familySummary(child,new Date("2026-01-02"))).toEqual({
    overdue:1,upcoming:1,waiting:1,rows:[{name:"Maths",count:2,earned:1.5,possible:8}],
  });
});
