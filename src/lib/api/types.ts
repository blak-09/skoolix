/**
 * The shapes of all Skoolix data, shared by the screens and (later) the backend.
 * Dates are ISO strings: "2026-12-14" for a day, full ISO for a moment.
 * Money is in paise (100 paise = ₹1) so it never has rounding errors.
 */

export type ID = string;
export type ISODate = string;
export type ISODateTime = string;

export type OrgType = "school" | "coaching";
export type Role = "parent" | "teacher" | "admin";
export type Locale = "en" | "hi";
/** Classes 6 to 10 study science and social science; classes 11 and 12 (science stream) study physics, chemistry and biology. */
export type SubjectId = "maths" | "science" | "english" | "hindi" | "social" | "physics" | "chemistry" | "biology";

export interface Organisation {
  id: ID;
  type: OrgType;
  name: string;
  city: string;
  /** Two letters shown when there is no logo. */
  initials: string;
  joinCode: string;
  themeId: string;
  /** The school's logo as a small data URL (PNG, JPEG or WebP only, never SVG). BACKEND: stored as in docs/decisions.md 4 and served by our own /api/logo/[orgId]. */
  logo?: string;
  /** "2026-27": April to March. */
  academicYear: string;
}

export interface Group {
  id: ID;
  orgId: ID;
  /** A school has sections ("8 B"), a coaching centre has batches. */
  kind: "section" | "batch";
  name: string;
  classLevel: number;
  classTeacherId: ID | null;
  /** Batches only: when it meets, e.g. "Mon, Wed, Fri · 5–7 PM". */
  schedule?: string;
}

export interface Subject {
  id: SubjectId;
  /** AI checking is offered only for short-answer subjects at first. */
  aiCheckable: boolean;
}

export interface Teacher {
  id: ID;
  orgId: ID;
  name: string;
  phone: string;
  /** Mr / Ms, used in "approved by Ms Verma". */
  title: "Mr" | "Ms" | "Dr";
  status: "active" | "invited" | "disabled";
}

/** School admin or centre owner. */
export interface Admin {
  id: ID;
  orgId: ID;
  name: string;
  title: "Mr" | "Ms" | "Dr";
  /** "Principal", "Owner", "Office". */
  position: string;
}

export interface TeacherAssignment {
  teacherId: ID;
  groupId: ID;
  subjectId: SubjectId;
}

export interface Student {
  id: ID;
  orgId: ID;
  groupId: ID;
  name: string;
  admissionNo: string;
  rollNo: number;
  status: "active" | "left";
}

export interface AlertChannels {
  inApp: boolean;
  whatsapp: boolean;
  sms: boolean;
  email: boolean;
}

export interface Parent {
  id: ID;
  orgId: ID;
  name: string;
  phone: string;
  locale: Locale;
  /** How this parent wants alerts. In-app is always on. */
  channels: AlertChannels;
}

export type LinkStatus = "pending" | "approved" | "rejected";

export interface ParentLink {
  id: ID;
  parentId: ID;
  studentId: ID;
  relationship: "mother" | "father" | "guardian";
  status: LinkStatus;
  requestedAt: ISODateTime;
  /** What the parent typed. A mismatch with the student's record is shown to the approver. */
  admissionNoEntered: string;
  decidedBy?: ID;
  decidedAt?: ISODateTime;
  rejectReason?: string;
}

export interface Consent {
  parentId: ID;
  scope: "privacy_notice" | "ai_checking" | "whatsapp_alerts";
  noticeVersion: string;
  accepted: boolean;
  at: ISODateTime;
}

export type AttendanceStatus = "present" | "absent" | "late";

export interface AttendanceRecord {
  studentId: ID;
  date: ISODate;
  status: AttendanceStatus;
  markedBy: ID;
  /** The subject period this mark is for. Missing means the class register for the whole day. */
  subjectId?: SubjectId;
}

/* ---------- Answer sheets (shared by homework and tests) ---------- */

export type HandwritingStyle = "neat" | "cursive" | "rough";

/** One line of handwriting on a sheet. Positions are in sheet units (the sheet is 600 × 800). */
export interface SheetLine {
  text: string;
  /** Question this line answers, if any. */
  qNo?: number;
  y: number;
  x?: number;
}

export type AnnotationKind = "tick" | "cross" | "circle" | "note";

/** A red teacher-style mark on the sheet, in sheet units. */
export interface Annotation {
  id: ID;
  qNo: number;
  kind: AnnotationKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  text?: string;
}

export interface QualityCheck {
  blurry: boolean;
  dark: boolean;
  cropped: boolean;
  /** 0–1, shown as "photo quality". */
  score: number;
}

export interface SheetPage {
  id: ID;
  pageNo: number;
  style: HandwritingStyle;
  lang: Locale;
  /** Small rotation in degrees, like a real phone photo. */
  tilt: number;
  /** A header such as name and date written at the top. */
  header: string;
  lines: SheetLine[];
  annotations: Annotation[];
  quality: QualityCheck;
}

export interface Question {
  no: number;
  prompt: string;
  answer: string;
  marks: number;
  /** SAMPLE DATA ONLY: a typical wrong answer and its feedback, so the fake AI can make realistic results. */
  sampleMistake?: { answer: string; feedback: string };
}

export type Verdict = "correct" | "partial" | "wrong" | "unanswered";

export interface QuestionResult {
  qNo: number;
  verdict: Verdict;
  marks: number;
  max: number;
  /** What the AI read in the handwriting. */
  read: string;
  /** Short feedback for the student, e.g. "You added instead of subtracting." */
  feedback: string;
  /** 0–1. */
  confidence: number;
}

/** What the AI said. Untrusted until a rule or a teacher accepts it. */
export interface AiResult {
  questions: QuestionResult[];
  total: number;
  max: number;
  confidence: number;
  /** Share of questions attempted, 0–1. */
  completeness: number;
  /** Why it went to the teacher, if it did. */
  flagReason?: "low_confidence" | "unreadable" | "possible_copy" | "cap_reached" | "invalid_output";
  model: string;
  costPaise: number;
  checkedAt: ISODateTime;
}

/* ---------- Homework ---------- */

export type HomeworkStatus =
  | "not_submitted"
  | "submitted"
  | "checking"
  | "checked"
  | "needs_teacher"
  | "excused"
  | "late";

export interface HomeworkAssignment {
  id: ID;
  groupId: ID;
  subjectId: SubjectId;
  title: string;
  instructions: string;
  createdBy: ID;
  createdAt: ISODateTime;
  dueAt: ISODateTime;
  graceMinutes: number;
  maxMarks: number;
  checkMode: "ai_auto" | "teacher_only";
  hasWorksheet: boolean;
  questions: Question[];
}

export interface HomeworkSubmission {
  id: ID;
  assignmentId: ID;
  studentId: ID;
  status: HomeworkStatus;
  submittedAt?: ISODateTime;
  submittedVia?: "parent" | "scan_corner" | "teacher_bulk";
  attemptNo: number;
  pages: SheetPage[];
  ai?: AiResult;
  /** Final marks and feedback the student sees (from AI, or the teacher's override). */
  result?: {
    marks: number;
    max: number;
    feedback: string;
    source: "ai" | "teacher";
    by?: ID;
    at: ISODateTime;
  };
  /** Quiet signal for the teacher only, never a verdict, never shown to parents. */
  possibleCopyOf?: ID;
  excuseReason?: string;
  /** One "not done" alert at most per assignment per child. */
  notDoneAlertSent?: boolean;
  /** Waiting for quiet hours to end (BACKEND: the alert queue sends it at 7 AM). */
  notDoneAlertQueued?: boolean;
  /** The teacher asked for this to be done again. */
  redoNote?: string;
}

/* ---------- Tests ---------- */

export interface Test {
  id: ID;
  groupId: ID;
  subjectId: SubjectId;
  title: string;
  date: ISODate;
  questions: Question[];
  totalMarks: number;
  createdBy: ID;
  status: "draft" | "checking" | "in_review" | "published";
  /** "ai": copies are photographed and AI suggests marks. "manual": the teacher types totals. */
  mode?: "ai" | "manual";
  /** Copies added but not yet sent for AI checking (one per student). */
  uploads?: { studentId: ID; quality: QualityCheck; pages: number }[];
}

export interface TeacherReview {
  marks: Record<number, number>;
  comment: string;
  approvedBy: ID;
  approvedAt: ISODateTime;
}

export interface TestCopy {
  id: ID;
  testId: ID;
  studentId: ID;
  pages: SheetPage[];
  ai: AiResult;
  /** Exists only after a teacher approves. Parents see nothing before that. */
  review?: TeacherReview;
  status: "ai_done" | "approved";
  reopenedAt?: ISODateTime;
  /** After a reopen: the teacher's last marks, kept as a starting point. Never shown to parents. */
  draft?: TeacherReview;
}

/* ---------- Daily layer ---------- */

export interface Remark {
  id: ID;
  studentId: ID;
  teacherId: ID;
  type: "positive" | "attention";
  category: "academic" | "behaviour";
  text: string;
  date: ISODate;
  visibleToParent: boolean;
}

export interface SportsEntry {
  id: ID;
  studentId: ID;
  event: string;
  result: string;
  date: ISODate;
  hasCertificate: boolean;
}

export interface MeetingRequest {
  id: ID;
  studentId: ID;
  parentId: ID;
  teacherId: ID;
  reason: string;
  preferredSlot: string;
  status: "waiting" | "confirmed" | "declined";
  reply?: string;
  createdAt: ISODateTime;
}

export type NotificationKind =
  | "absent"
  | "absent_subject"
  | "late"
  | "homework_new"
  | "homework_checked"
  | "homework_not_done"
  | "homework_excused"
  | "marks_published"
  | "remark"
  | "sports"
  | "meeting"
  | "link_approved"
  | "leave_note"
  | "homework_redo"
  | "homework_summary"
  | "homework_pattern"
  | "link_request";

export interface Notification {
  id: ID;
  /** Who receives it. */
  parentId?: ID;
  teacherId?: ID;
  studentId?: ID;
  kind: NotificationKind;
  /** Values for the translated message, e.g. { subject: "maths", title: "Fractions" }. */
  params: Record<string, string | number>;
  createdAt: ISODateTime;
  read: boolean;
  /** Where tapping it goes. */
  href?: string;
}

/** A parent's request to get a copy of their data or to withdraw consent (and delete). */
export interface DataRequest {
  id: ID;
  parentId: ID;
  kind: "export" | "withdraw_consent";
  status: "received" | "in_progress" | "done";
  requestedAt: ISODateTime;
}

/** A leave note sent by a parent to the class teacher. */
export interface LeaveNote {
  id: ID;
  studentId: ID;
  parentId: ID;
  from: ISODate;
  to: ISODate;
  reason: string;
  sentAt: ISODateTime;
}

export interface AuditEntry {
  id: ID;
  actorName: string;
  actorRole: Role;
  action: string;
  target: string;
  at: ISODateTime;
}

export interface AiUsageMonth {
  month: string;
  checks: number;
  costPaise: number;
  capPaise: number;
  sentToTeacher: number;
}

export interface AlertSettings {
  reminderHoursBefore: number;
  graceMinutes: number;
  weeklyCapPerChild: number;
  missesBeforeTeacherTold: number;
  quietHours: { from: string; to: string };
  channels: AlertChannels;
}

/** The whole fake database. Later each collection is a backend table. */
export interface DemoDb {
  version: number;
  createdAt: ISODateTime;
  org: Organisation;
  groups: Group[];
  subjects: Subject[];
  admins: Admin[];
  teachers: Teacher[];
  assignments: TeacherAssignment[];
  students: Student[];
  parents: Parent[];
  links: ParentLink[];
  consents: Consent[];
  attendance: AttendanceRecord[];
  homework: HomeworkAssignment[];
  submissions: HomeworkSubmission[];
  tests: Test[];
  copies: TestCopy[];
  remarks: Remark[];
  sports: SportsEntry[];
  meetings: MeetingRequest[];
  notifications: Notification[];
  dataRequests: DataRequest[];
  leaveNotes: LeaveNote[];
  audit: AuditEntry[];
  aiUsage: AiUsageMonth[];
  alertSettings: AlertSettings;
}

/** Who is using the demo right now (the backend will get this from the login session). */
export interface Viewer {
  role: Role;
  userId: ID;
  /** Parents: the child currently selected. */
  studentId?: ID;
}
