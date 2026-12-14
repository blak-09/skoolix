"use client";

/**
 * React hooks over the data layer (TanStack Query). The query key includes the
 * demo context, so switching role, child, organisation type or forced state
 * re-fetches everything.
 */
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useSyncExternalStore } from "react";
import { useDemo } from "@/lib/demo/settings";
import * as api from "./index";
import type { SubjectId } from "./types";

const noop = () => () => {};

function useCtxKey(): QueryKey {
  const { role, orgType, forced, childId } = useDemo();
  // The language is part of the key: the demo data reads in Hindi when Hindi is chosen.
  const locale = useLocale();
  return [orgType, role, childId, forced, locale];
}

function useApi<T>(name: string, fn: () => Promise<T>, extra: unknown[] = []) {
  const ctx = useCtxKey();
  // Not before the saved demo settings are on screen (see AppShell): the key and the
  // data layer must agree on who is asking.
  const onClient = useSyncExternalStore(noop, () => true, () => false);
  return useQuery({ queryKey: [name, ...extra, ...ctx], queryFn: fn, enabled: onClient });
}

export const useOrg = () => useApi("org", api.getOrg);
export const useMe = () => useApi("me", api.getMe);
export const useNotifications = () => useApi("notifications", api.getNotifications);
export const useChildren = () => useApi("children", api.getChildren);
export const useParentHome = (studentId: string) => useApi("parentHome", () => api.getParentHome(studentId), [studentId]);
export const useParentMarks = (studentId: string) => useApi("parentMarks", () => api.getParentMarks(studentId), [studentId]);
export const useCheckedCopy = (copyId: string) => useApi("checkedCopy", () => api.getCheckedCopy(copyId), [copyId]);
export const useAttendanceMonth = (studentId: string, month: string) => useApi("attendanceMonth", () => api.getAttendanceMonth(studentId, month), [studentId, month]);
export const useParentHomework = (studentId: string) => useApi("parentHomework", () => api.getParentHomework(studentId), [studentId]);
export const useParentRemarks = (studentId: string) => useApi("parentRemarks", () => api.getParentRemarks(studentId), [studentId]);
export const useParentSports = (studentId: string) => useApi("parentSports", () => api.getParentSports(studentId), [studentId]);
export const useParentMeetings = (studentId: string) => useApi("parentMeetings", () => api.getParentMeetings(studentId), [studentId]);
export const useParentSettings = () => useApi("parentSettings", api.getParentSettings);
export const useJoinStatus = (linkId: string) => useApi("joinStatus", () => api.getJoinStatus(linkId), [linkId]);
export const useTeacherToday = () => useApi("teacherToday", api.getTeacherToday);
export const useRoster = (groupId: string) => useApi("roster", () => api.getRoster(groupId), [groupId]);
export const useMyClasses = () => useApi("myClasses", api.getMyClasses);
export const useAttendanceDay = (groupId: string, date: string, subjectId: SubjectId | null = null) =>
  useApi("attendanceDay", () => api.getAttendanceDay(groupId, date, subjectId), [groupId, date, subjectId]);
export const useTeacherHomework = () => useApi("teacherHomework", api.getTeacherHomework);
export const useHomeworkCheck = (id: string) => useApi("homeworkCheck", () => api.getHomeworkCheck(id), [id]);
export const useTeacherTests = () => useApi("teacherTests", api.getTeacherTests);
export const useTestDetail = (id: string) => useApi("testDetail", () => api.getTestDetail(id), [id]);
export const useTestReview = (id: string) => useApi("testReview", () => api.getTestReview(id), [id]);
export const useMyStudents = () => useApi("myStudents", api.getMyStudents);
export const useStudentProfile = (id: string) => useApi("studentProfile", () => api.getStudentProfile(id), [id]);
export const useTeacherMeetings = () => useApi("teacherMeetings", api.getTeacherMeetings);
export const useParentRequests = () => useApi("parentRequests", api.getParentRequests);
export const useAdminDashboard = () => useApi("adminDashboard", api.getAdminDashboard);
export const useAdminStudents = () => useApi("adminStudents", api.getAdminStudents);
export const useAdminTeachers = () => useApi("adminTeachers", api.getAdminTeachers);
export const useAdminGroups = () => useApi("adminGroups", api.getAdminGroups);
export const useAlertSettings = () => useApi("alertSettings", api.getAlertSettings);
export const useAdminReports = () => useApi("adminReports", () => api.getAdminReports());
export const useAuditLog = () => useApi("auditLog", api.getAuditLog);
export const useParentLetter = () => useApi("parentLetter", api.getParentLetter);

/** Any change: run it, then let every screen re-read. */
export function useApiMutation<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => fn(...args),
    // Do not wait for the re-read: the caller's onSuccess (toasts, next step) must run
    // before fresh data re-mounts the screen, or it would be dropped.
    onSettled: () => {
      void qc.invalidateQueries();
    },
  });
}
