export type UserRole = 'teacher' | 'supervisor' | 'director' | 'admin';

export const SUBJECT_GROUPS = [
  'ภาษาไทย',
  'คณิตศาสตร์',
  'วิทยาศาสตร์และเทคโนโลยี',
  'สังคมศึกษา ศาสนา และวัฒนธรรม',
  'สุขศึกษาและพลศึกษา',
  'ศิลปะ',
  'การงานอาชีพ',
  'ภาษาต่างประเทศ',
  'ปฐมวัย / กิจกรรมพัฒนาผู้เรียน / อื่นๆ',
] as const;

export const SUPERVISOR_ALL_SUBJECT_GROUP = 'ทุกกลุ่มสาระการเรียนรู้ (นิเทศภาพรวม)';

export type ScreenId =
  | 'dashboard'
  | 'supervision_plan'
  | 'growth_goals'
  | 'teaching_log'
  | 'ai_coach'
  | 'coaching_record'
  | 'plc'
  | 'passport'
  | 'trust_center'
  | 'profile'
  | 'admin_portal';

export type AiMode =
  | 'lesson_plan'
  | 'worksheet'
  | 'active_learning'
  | 'reflection'
  | 'supervisor_report';

export interface GrowthMilestone {
  id: string;
  label: string;
  completed: boolean;
}

export interface GrowthGoal {
  id: string;
  title: string;
  description: string;
  subject: string;
  coCreatedWith: string;
  milestones: GrowthMilestone[];
  updatedAt: string;
}

export interface TeachingLog {
  id: string;
  date: string;
  subject: string;
  grade: string;
  topic: string;
  method: string;
  engagementNote: string;
  whatWorked: string;
  nextAdjustment: string;
  evidenceTitle?: string;
}

export interface SupervisionPlan {
  id: string;
  title: string;
  targetGroup: string;
  needIdentified: string;
  sharedGoal: string;
  methods: string[];
  tools: string;
  period: string;
  status: 'กำลังดำเนินการ' | 'วางแผนร่วมกัน' | 'สรุปผลแล้ว';
}

export interface SupervisorDirectoryEntry {
  uid: string;
  displayName: string;
  schoolName: string;
  subjectGroup?: string;
  role: 'supervisor' | 'admin';
}

export interface TeacherDirectoryEntry {
  uid: string;
  displayName: string;
  schoolName: string;
  subjectGroup?: string;
}

export interface CoachingRecord {
  id: string;
  createdByUid?: string;
  date: string;
  appointmentTime?: string;
  appointmentDateIso?: string;
  teacherUid?: string;
  teacherName: string;
  schoolName: string;
  supervisorUid?: string;
  supervisorName: string;
  supervisorRole?: 'supervisor' | 'admin';
  subjectGroup?: string;
  format: 'เยี่ยมชั้นเรียนกัลยาณมิตร' | 'สนทนาสะท้อนคิด' | 'Co-teaching' | 'นัดหมายออนไลน์';
  topic: string;
  sharedAgreement: string;
  prepNote?: string;
  encouragementNote: string;
  status: 'บันทึกแล้ว' | 'นัดหมายล่วงหน้า' | 'ดำเนินการแล้ว' | 'ติดตามผลแล้ว';
  locationOrClassroom?: string;
  meetingLink?: string;
  prepLink?: string;
  prepAttachmentDataUrl?: string;
  prepAttachmentFileName?: string;
  prepAttachmentMimeType?: string;
  prepAttachmentSizeBytes?: number;
  prepAttachmentChunkCount?: number;
  appointmentConfirmation?: 'รอ ศน. ยืนยัน' | 'ยืนยันแล้ว' | 'ปฏิเสธนัดหมาย';
  confirmedByUid?: string;
  confirmedByName?: string;
  rejectionReason?: string;
  followUpOutcome?: 'ดีขึ้น' | 'ต้องปรับเพิ่ม' | 'ทดลองใช้แล้ว';
  followUpNote?: string;
  followUpDate?: string;
}

export interface PlcComment {
  id: string;
  authorUid?: string;
  author: string;
  roleLabel: string;
  text: string;
  createdAt: string;
}

export interface PlcPost {
  id: string;
  authorUid?: string;
  author: string;
  school: string;
  group: string;
  category: 'แบ่งปันแผนการสอน' | 'แลกเปลี่ยนนวัตกรรม' | 'ปรึกษาปัญหาการสอน' | 'Best Practice';
  title: string;
  summary: string;
  images?: string[];
  pdpaConfirmed?: boolean;
  likes: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: PlcComment[];
  createdAt: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: 'แผนการสอน' | 'สื่อและนวัตกรรม' | 'บันทึกสะท้อนคิด' | 'ชิ้นงานนักเรียน (ไม่ระบุตัวตน)';
  date: string;
  note: string;
  attachmentDataUrl?: string;
  attachmentFileName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  attachmentChunkCount?: number;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  hours: number;
  description: string;
  source?: 'system' | 'external';
  imageDataUrl?: string;
  pdfDataUrl?: string;
  pdfFileName?: string;
}

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'ai';
  mode?: AiMode;
  text: string;
  timestamp: string;
}

export interface PrivacyConsentSettings {
  shareGoalsWithSupervisor: boolean;
  shareTeachingLogsWithSupervisor: boolean;
  sharePlcPostsPublicly: boolean;
  allowAiSynthesisWithHumanReview: boolean;
  strictSeparateEvaluationData: boolean;
  disableStudentPii: boolean;
}

export interface AccessLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  action: string;
  purpose: string;
}

export interface TeacherSummaryForSupervisor {
  id: string;
  name: string;
  school: string;
  subject: string;
  focusGoal: string;
  progressPercent: number;
  lastCoachingDate: string;
  supportNeed: string;
}

export interface ScoachState {
  role: UserRole;
  schoolName: string;
  goals: GrowthGoal[];
  teachingLogs: TeachingLog[];
  supervisionPlans: SupervisionPlan[];
  coachingRecords: CoachingRecord[];
  plcPosts: PlcPost[];
  portfolioItems: PortfolioItem[];
  certificates: CertificateItem[];
  aiMessages: AiChatMessage[];
  privacy: PrivacyConsentSettings;
  accessLogs: AccessLogEntry[];
  supervisedTeachers: TeacherSummaryForSupervisor[];
  synthesizedReportNote: string;
}
