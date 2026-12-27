import type { ChildView } from "./checking";

// Only use the child's released results. No separate queue can retain a withdrawn score.
export function familySummary(child: ChildView, now: Date) {
  const overdue = child.toDo.filter(item => new Date(item.dueAt) < now).length;
  const subjects = new Map<string, { name: string; count: number; earned: number; possible: number }>();
  const checked = child.homework.filter(item => item.status === "checked" && item.checkedByKind === "teacher");
  for (const item of [...checked, ...child.tests]) {
    if (item.total === null || !Number.isFinite(item.total) || !Number.isFinite(item.max) ||
        item.total < 0 || item.max <= 0 || item.total > item.max) continue;
    const row = subjects.get(item.subjectName) ?? { name: item.subjectName, count: 0, earned: 0, possible: 0 };
    row.count++;
    row.earned += item.total;
    row.possible += item.max;
    subjects.set(row.name, row);
  }
  return {
    overdue, upcoming: child.toDo.length - overdue,
    waiting: child.homework.length - checked.length,
    rows: [...subjects.values()].sort((a,b) => a.name.localeCompare(b.name)),
  };
}
