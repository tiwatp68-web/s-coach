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

export type PdcaPhase = 'P' | 'D' | 'C' | 'A';

export type MilestoneWorkStatus =
  | 'ยังไม่เริ่ม'
  | 'กำลังดำเนินการ'
  | 'ดำเนินการแล้ว'
  | 'ปรับปรุง/ดำเนินการต่อ';

export const MILESTONE_WORK_STATUS_OPTIONS: readonly MilestoneWorkStatus[] = [
  'ยังไม่เริ่ม',
  'กำลังดำเนินการ',
  'ดำเนินการแล้ว',
  'ปรับปรุง/ดำเนินการต่อ',
] as const;

export type SupervisorFollowUpStatus =
  | 'ยังไม่ได้ให้ข้อเสนอแนะ'
  | 'ให้ข้อเสนอแนะแล้ว'
  | 'อยู่ระหว่างติดตาม'
  | 'ทบทวนร่วมกันแล้ว';

export const SUPERVISOR_FOLLOW_UP_STATUS_OPTIONS: readonly SupervisorFollowUpStatus[] = [
  'ยังไม่ได้ให้ข้อเสนอแนะ',
  'ให้ข้อเสนอแนะแล้ว',
  'อยู่ระหว่างติดตาม',
  'ทบทวนร่วมกันแล้ว',
] as const;

export type GoalProgressEntryType =
  | 'activity'
  | 'reflection'
  | 'adjustment'
  | 'supervisor_feedback'
  | 'teacher_reply';

export type GoalLinkedSourceType =
  | 'supervision_result'
  | 'teacher_reflection'
  | 'supervisor_feedback'
  | 'teaching_log'
  | 'coaching_appointment';

export interface GoalSubActivity {
  id: string;
  label: string;
  completed: boolean;
  workStatus?: MilestoneWorkStatus;
}

export interface GoalProgressEntry {
  id: string;
  dateLabel: string;
  createdAtMs?: number;
  authorUid?: string;
  authorName: string;
  authorRole: 'teacher' | 'supervisor' | 'admin';
  entryType: GoalProgressEntryType;
  summary: string;
  outcome?: string;
  issues?: string;
  replyToEntryId?: string;
}

export interface GoalLinkedRecordRef {
  id: string;
  sourceType: GoalLinkedSourceType;
  sourceId: string;
  label: string;
  sourceDateLabel?: string;
  linkedAt: string;
  linkedByUid?: string;
  linkedByName?: string;
}

export interface GoalEvidenceItem {
  id: string;
  kind: 'image' | 'file' | 'video' | 'link';
  title: string;
  url?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  chunkCount?: number;
  chunkKey?: string;
  dataUrl?: string;
  addedAt: string;
  addedByUid?: string;
  addedByName?: string;
}

export interface GrowthMilestone {
  id: string;
  label: string;
  completed: boolean;
  phase?: PdcaPhase;
  detail?: string;
  workStatus?: MilestoneWorkStatus;
  supervisorFollowUpStatus?: SupervisorFollowUpStatus;
  subActivities?: GoalSubActivity[];
  progressEntries?: GoalProgressEntry[];
  linkedRecords?: GoalLinkedRecordRef[];
  evidences?: GoalEvidenceItem[];
}

export function getMilestoneWorkStatus(m: GrowthMilestone): MilestoneWorkStatus {
  if (m.workStatus) return m.workStatus;
  return m.completed ? 'ดำเนินการแล้ว' : 'ยังไม่เริ่ม';
}

export function getMilestoneFollowUpStatus(m: GrowthMilestone): SupervisorFollowUpStatus {
  return m.supervisorFollowUpStatus || 'ยังไม่ได้ให้ข้อเสนอแนะ';
}

export function createDefaultPdcaMilestones(seed = Date.now()): GrowthMilestone[] {
  return [
    {
      id: `m-p-${seed}-1`,
      phase: 'P',
      label: 'ก้าวที่ 1 (P) การวางแผนและกำหนดแนวทางการพัฒนา',
      detail: 'วิเคราะห์สภาพปัญหาและความต้องการของผู้เรียน กำหนดแนวทาง สื่อ และแผนการจัดการเรียนรู้ร่วมกัน',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-p-${seed}-1`,
          label: 'วิเคราะห์ข้อมูลผู้เรียนและประเด็นที่ต้องการพัฒนา',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-p-${seed}-2`,
          label: 'ออกแบบแผนการสอน / กิจกรรมการเรียนรู้ / เครื่องมือวัดผล',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
      ],
      progressEntries: [],
      linkedRecords: [],
      evidences: [],
    },
    {
      id: `m-d-${seed}-2`,
      phase: 'D',
      label: 'ก้าวที่ 2 (D) การลงมือปฏิบัติและดำเนินการพัฒนา',
      detail: 'นำแผนและนวัตกรรมไปใช้จริงในห้องเรียน เก็บข้อมูลระหว่างสอน และประสานการนิเทศกัลยาณมิตร',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-d-${seed}-1`,
          label: 'จัดกิจกรรมการเรียนรู้ตามแผนที่ออกแบบไว้ในห้องเรียนจริง',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-d-${seed}-2`,
          label: 'บันทึกการสังเกตพฤติกรรมผู้เรียนและเก็บหลักฐานชิ้นงาน',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
      ],
      progressEntries: [],
      linkedRecords: [],
      evidences: [],
    },
    {
      id: `m-c-${seed}-3`,
      phase: 'C',
      label: 'ก้าวที่ 3 (C) การตรวจสอบ ประเมินผล และสะท้อนคิด',
      detail: 'ตรวจสอบผลลัพธ์ผู้เรียน สะท้อนคิดหลังสอน และทบทวนร่วมกับข้อเสนอแนะจากศึกษานิเทศก์',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-c-${seed}-1`,
          label: 'สรุปผลการประเมินผู้เรียนเปรียบเทียบกับเป้าหมายที่ตั้งไว้',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-c-${seed}-2`,
          label: 'บันทึกสะท้อนคิดและแลกเปลี่ยนเรียนรู้หลังรับการนิเทศ',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
      ],
      progressEntries: [],
      linkedRecords: [],
      evidences: [],
    },
    {
      id: `m-a-${seed}-4`,
      phase: 'A',
      label: 'ก้าวที่ 4 (A) การปรับปรุง พัฒนา และต่อยอดผลการดำเนินงาน',
      detail: 'นำผลสะท้อนคิดมาปรับปรุงแผนการสอน จัดทำแนวปฏิบัติที่ดี และขยายผลในชุมชน PLC',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-a-${seed}-1`,
          label: 'ปรับปรุงแผนการสอนหรือสื่อการเรียนรู้จากปัญหาที่พบ',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-2`,
          label: 'สรุปบทเรียน / Best Practice เพื่อต่อยอดหรือแบ่งปันใน PLC',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
      ],
      progressEntries: [],
      linkedRecords: [],
      evidences: [],
    },
  ];
}

export interface GrowthGoal {
  id: string;
  createdByUid?: string;
  teacherUid?: string;
  teacherName?: string;
  schoolName?: string;
  supervisorUid?: string;
  supervisorRole?: 'supervisor' | 'admin';
  subjectGroup?: string;
  title: string;
  description: string;
  subject: string;
  coCreatedWith: string;
  milestones: GrowthMilestone[];
  goalConfirmation?: 'รอ ศน. ยืนยัน' | 'ยืนยันแล้ว' | 'ปฏิเสธ';
  confirmedByUid?: string;
  confirmedByName?: string;
  rejectionReason?: string;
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
  linkedCoachingRecordId?: string;
  linkedCoachingTopic?: string;
  linkedCoachingDate?: string;
  linkedSupervisorName?: string;
  linkedFormat?: string;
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

export interface TeacherPostSupervisionReflection {
  receivedFromSupervision: string;
  learnedFromCoaching: string;
  plannedImprovements: string;
  learningDevelopmentApproach: string;
  supportNeededFromSupervisor: string;
  evidenceNote?: string;
  evidenceLink?: string;
  evidenceDataUrl?: string;
  evidenceFileName?: string;
  evidenceMimeType?: string;
  evidenceSizeBytes?: number;
  evidenceChunkCount?: number;
  submittedByUid?: string;
  submittedByName?: string;
  updatedAt?: string;
}

export interface SupervisorResultRecord {
  supervisionTopicCovered: string;
  classroomObservation: string;
  teacherStrengths: string;
  areasForGrowth: string;
  coachingSuggestions: string;
  sharedDevelopmentPlan: string;
  evidenceImages?: string[];
  evidenceLink?: string;
  evidenceFileDataUrl?: string;
  evidenceFileName?: string;
  evidenceFileMimeType?: string;
  evidenceFileSizeBytes?: number;
  evidenceFileChunkCount?: number;
  submittedByUid?: string;
  submittedByName?: string;
  updatedAt?: string;
}

export type CoachingAttachmentSlot = 'prep' | 'tref' | 'supres';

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
  teacherReflection?: TeacherPostSupervisionReflection;
  supervisionResult?: SupervisorResultRecord;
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
