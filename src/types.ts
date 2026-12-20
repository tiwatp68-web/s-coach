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
  | 'coaching_appointment'
  | 'supervision_plan'
  | 'portfolio_item'
  | 'plc_post'
  | 'certificate';

export interface GoalSubActivity {
  id: string;
  label: string;
  completed: boolean;
  workStatus?: MilestoneWorkStatus;
}

export interface GoalProgressEntry {
  id: string;
  dateLabel: string;
  practiceDate?: string;
  createdAtMs?: number;
  authorUid?: string;
  authorName: string;
  authorRole: 'teacher' | 'supervisor' | 'admin';
  entryType: GoalProgressEntryType;
  summary: string;
  outcome?: string;
  issues?: string;
  adjustmentFromPlan?: string;
  replyToEntryId?: string;
}

export interface GoalLinkedRecordRef {
  id: string;
  sourceType: GoalLinkedSourceType;
  sourceId: string;
  label: string;
  sourceDateLabel?: string;
  sourceOwnerId?: string;
  sourceOwnerName?: string;
  sourceMenuLabel?: string;
  stage?: PdcaPhase;
  relationshipType?: string;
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

export const EVIDENCE_PLAN_OPTIONS = [
  'ผลการประเมินผู้เรียน',
  'ผลงานหรือชิ้นงานนักเรียน',
  'แผนการจัดการเรียนรู้',
  'ผลการสังเกตชั้นเรียน',
  'บันทึกสะท้อนคิด',
  'เครื่องมือวัดและประเมินผล',
] as const;

export const ACT_DIRECTION_OPTIONS = [
  'รักษาแนวทางเดิมที่ได้ผลดี',
  'ปรับปรุงบางส่วน',
  'เปลี่ยนแนวทางการพัฒนา',
  'ดำเนินการพัฒนาต่อเนื่อง',
  'ต่อยอดไปสู่เป้าหมายหรือประเด็นใหม่',
] as const;

export type ActDirectionOption = (typeof ACT_DIRECTION_OPTIONS)[number];

export const ACT_SUSTAINABILITY_OPTIONS = [
  'ครูนำแนวทางไปใช้กับบทเรียนอื่น',
  'ครูสามารถนำความรู้ไปใช้ได้อย่างต่อเนื่อง',
  'ผู้เรียนมีพัฒนาการต่อเนื่อง',
  'ครูมีการแลกเปลี่ยนเรียนรู้กับเพื่อนครู',
  'มีการขยายผลไปยังห้องเรียนหรือบริบทอื่น',
] as const;

export const INDICATOR_EVALUATION_STATUS_OPTIONS = [
  'บรรลุตามเกณฑ์',
  'บรรลุบางส่วน',
  'ยังไม่บรรลุ',
  'ยังไม่มีข้อมูลเพียงพอ',
] as const;

export type IndicatorEvaluationStatus = (typeof INDICATOR_EVALUATION_STATUS_OPTIONS)[number];

export const PROCESS_SUCCESS_STATUS_OPTIONS = [
  'ยังไม่เริ่ม',
  'กำลังดำเนินการ',
  'ดำเนินการครบ',
  'ต้องปรับปรุงหรือดำเนินการต่อ',
] as const;

export type ProcessSuccessStatus = (typeof PROCESS_SUCCESS_STATUS_OPTIONS)[number];

export const OUTCOME_SUCCESS_STATUS_OPTIONS = [
  'ยังไม่บรรลุ',
  'บรรลุบางส่วน',
  'บรรลุตามเป้าหมาย',
  'ยังไม่มีข้อมูลเพียงพอ',
] as const;

export type OutcomeSuccessStatus = (typeof OUTCOME_SUCCESS_STATUS_OPTIONS)[number];

export const IMPACT_SUCCESS_STATUS_OPTIONS = [
  'ยังไม่ติดตาม',
  'เริ่มเห็นผล',
  'เกิดผลต่อเนื่อง',
  'ขยายผลได้',
  'ยังไม่มีข้อมูลเพียงพอ',
] as const;

export type ImpactSuccessStatus = (typeof IMPACT_SUCCESS_STATUS_OPTIONS)[number];

export const OVERALL_GOAL_STATUS_OPTIONS = [
  'อยู่ระหว่างดำเนินการ',
  'บรรลุเป้าหมาย',
  'บรรลุเป้าหมายบางส่วน',
  'ยังไม่บรรลุเป้าหมาย',
  'รอติดตามผลระยะยาว',
] as const;

export type OverallGoalStatus = (typeof OVERALL_GOAL_STATUS_OPTIONS)[number];

export interface GoalBaseline {
  currentState?: string;
  problems?: string;
  developmentNeeds?: string;
  supportingData?: string;
  updatedAt?: string;
}

export interface GoalTarget {
  expectedOutcome?: string;
  teacherGoal?: string;
  studentGoal?: string;
  timeline?: string;
  updatedAt?: string;
}

export interface GoalIndicator {
  id: string;
  name: string;
  baselineValue?: string;
  targetValue?: string;
  method?: string;
  evidenceSource?: string;
}

export interface GoalPlanSupervisorReview {
  goalClarity?: string;
  indicatorSuitability?: string;
  activityAlignment?: string;
  assessmentSuitability?: string;
  note?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  updatedAt?: string;
}

export interface GoalIndicatorEvaluation {
  indicatorId: string;
  actualResult?: string;
  evidenceNote?: string;
  evaluationDate?: string;
  evaluatorName?: string;
  evaluatorRole?: 'teacher' | 'supervisor' | 'admin';
  findings?: string;
  status: IndicatorEvaluationStatus;
}

export interface GoalCheckReflection {
  whatWorked?: string;
  studentChange?: string;
  issues?: string;
  needsImprovement?: string;
  updatedAt?: string;
}

export interface GoalCheckSupervisorReview {
  observationSummary?: string;
  strengths?: string;
  growthAreas?: string;
  feedback?: string;
  jointFindings?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  updatedAt?: string;
}

export interface GoalCheckSummary {
  processOnPlan?: string;
  teacherResult?: string;
  studentResult?: string;
  nextActFocus?: string;
}

export interface GoalActPlan {
  direction?: ActDirectionOption | '';
  reason?: string;
  sustainabilityItems?: string[];
  nextFollowUpDate?: string;
  followUpScope?: string;
  followUpStatus?: 'รอติดตาม' | 'กำลังติดตาม' | 'ติดตามแล้ว';
  updatedAt?: string;
}

export interface GoalSuccessAssessment {
  process: ProcessSuccessStatus;
  outcome: OutcomeSuccessStatus;
  impact: ImpactSuccessStatus;
  overall: OverallGoalStatus;
  rationale?: string;
  updatedAt?: string;
  updatedByName?: string;
}

export interface GoalPdcaCycleSnapshot {
  cycleNumber: number;
  closedAt: string;
  closedByName?: string;
  baseline?: GoalBaseline;
  target?: GoalTarget;
  indicators?: GoalIndicator[];
  evidencePlan?: string[];
  indicatorEvaluations?: GoalIndicatorEvaluation[];
  checkReflection?: GoalCheckReflection;
  checkSupervisorReview?: GoalCheckSupervisorReview;
  checkSummary?: GoalCheckSummary;
  actPlan?: GoalActPlan;
  successAssessment?: GoalSuccessAssessment;
  milestonesSummary?: Array<{
    phase?: PdcaPhase;
    label: string;
    workStatus: MilestoneWorkStatus;
    supervisorFollowUpStatus: SupervisorFollowUpStatus;
    entriesCount: number;
    linkedCount: number;
    evidenceCount: number;
  }>;
}

export function computeSuggestedProcessStatus(goal: GrowthGoal): ProcessSuccessStatus {
  if (!goal.milestones || goal.milestones.length === 0) return 'ยังไม่เริ่ม';
  const statuses = goal.milestones.map((m) => getMilestoneWorkStatus(m));
  if (statuses.every((s) => s === 'ยังไม่เริ่ม')) return 'ยังไม่เริ่ม';
  if (statuses.some((s) => s === 'ปรับปรุง/ดำเนินการต่อ')) return 'ต้องปรับปรุงหรือดำเนินการต่อ';
  if (statuses.every((s) => s === 'ดำเนินการแล้ว')) return 'ดำเนินการครบ';
  return 'กำลังดำเนินการ';
}

export function computeSuggestedOutcomeStatus(goal: GrowthGoal): OutcomeSuccessStatus {
  const evals = goal.indicatorEvaluations || [];
  const meaningful = evals.filter(
    (ev) => ev.status !== 'ยังไม่มีข้อมูลเพียงพอ' || Boolean(ev.actualResult?.trim())
  );
  if (meaningful.length === 0) return 'ยังไม่มีข้อมูลเพียงพอ';
  const allMet = meaningful.every((ev) => ev.status === 'บรรลุตามเกณฑ์');
  const anyMet = meaningful.some((ev) => ev.status === 'บรรลุตามเกณฑ์');
  const anyPartial = meaningful.some((ev) => ev.status === 'บรรลุบางส่วน');
  const allUnmet = meaningful.every((ev) => ev.status === 'ยังไม่บรรลุ');
  if (allMet && meaningful.length >= (goal.indicators?.length || 1)) return 'บรรลุตามเป้าหมาย';
  if (anyMet || anyPartial) return 'บรรลุบางส่วน';
  if (allUnmet) return 'ยังไม่บรรลุ';
  return 'ยังไม่มีข้อมูลเพียงพอ';
}

export function createDefaultPdcaMilestones(seed = Date.now()): GrowthMilestone[] {
  return [
    {
      id: `m-p-${seed}-1`,
      phase: 'P',
      label: 'ก้าวที่ 1 (P) การวางแผนและกำหนดแนวทางการพัฒนา',
      detail: 'ระบุสภาพปัจจุบัน ปัญหา เป้าหมายที่คาดหวัง ตัวชี้วัด และวิธีตรวจสอบความสำเร็จร่วมกัน',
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
          label: 'วิเคราะห์สภาพปัญหาและความต้องการจำเป็น',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-p-${seed}-3`,
          label: 'กำหนดเป้าหมายและผลลัพธ์ที่คาดหวัง',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-p-${seed}-4`,
          label: 'ออกแบบแผนการจัดการเรียนรู้ กิจกรรมการเรียนรู้ หรือแนวทางพัฒนา',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-p-${seed}-5`,
          label: 'กำหนดวิธีการวัดและประเมินผล',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-p-${seed}-6`,
          label: 'กำหนดระยะเวลาและแนวทางดำเนินงาน',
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
      detail: 'นำแผนจากขั้น P ไปปฏิบัติจริง ติดตามความก้าวหน้าและเชื่อมโยงหลักฐานจากการทำงานจริง',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-d-${seed}-1`,
          label: 'เตรียมแผนการจัดการเรียนรู้ สื่อ และเครื่องมือ',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-d-${seed}-2`,
          label: 'ดำเนินกิจกรรมการเรียนรู้ตามแนวทางที่วางไว้',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-d-${seed}-3`,
          label: 'ทดลองใช้วิธีการหรือเทคนิคที่ต้องการพัฒนา',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-d-${seed}-4`,
          label: 'เก็บรวบรวมข้อมูลจากการปฏิบัติจริง',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-d-${seed}-5`,
          label: 'ปรับปรุงแนวทางระหว่างดำเนินการเมื่อพบปัญหา',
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
      detail: 'ตรวจสอบผลการดำเนินงานเทียบกับ Baseline ตัวชี้วัด และสะท้อนคิดร่วมกับศึกษานิเทศก์',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-c-${seed}-1`,
          label: 'ตรวจสอบผลการดำเนินงานเทียบกับแผน',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-c-${seed}-2`,
          label: 'วิเคราะห์ผลการจัดการเรียนรู้และข้อมูลผู้เรียน',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-c-${seed}-3`,
          label: 'ประเมินผลตามตัวชี้วัดและเกณฑ์ความสำเร็จ',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-c-${seed}-4`,
          label: 'สังเกตชั้นเรียนหรือติดตามการปฏิบัติเมื่อจำเป็น',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-c-${seed}-5`,
          label: 'สะท้อนคิดและวิเคราะห์สิ่งที่ได้ผลและสิ่งที่ต้องพัฒนา',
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
      detail: 'นำผลจากขั้น C มาปรับปรุง รักษาแนวทางที่ได้ผล ขยายผลผ่าน PLC และวางแผนติดตามต่อเนื่อง',
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [
        {
          id: `sa-a-${seed}-1`,
          label: 'วิเคราะห์ผลการประเมินและสาเหตุของปัญหา',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-2`,
          label: 'ปรับปรุงแผนหรือแนวทางการจัดการเรียนรู้',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-3`,
          label: 'ทดลองใช้แนวทางที่ปรับปรุงแล้ว',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-4`,
          label: 'รักษาแนวทางที่ประสบผลสำเร็จ',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-5`,
          label: 'ต่อยอดแนวทางไปสู่บทเรียนหรือบริบทอื่น',
          completed: false,
          workStatus: 'ยังไม่เริ่ม',
        },
        {
          id: `sa-a-${seed}-6`,
          label: 'แลกเปลี่ยนเรียนรู้และขยายผลผ่าน PLC ตามความเหมาะสม',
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
  baseline?: GoalBaseline;
  target?: GoalTarget;
  indicators?: GoalIndicator[];
  evidencePlan?: string[];
  planSupervisorReview?: GoalPlanSupervisorReview;
  indicatorEvaluations?: GoalIndicatorEvaluation[];
  checkReflection?: GoalCheckReflection;
  checkSupervisorReview?: GoalCheckSupervisorReview;
  checkSummary?: GoalCheckSummary;
  actPlan?: GoalActPlan;
  successAssessment?: GoalSuccessAssessment;
  cycleNumber?: number;
  cycleHistory?: GoalPdcaCycleSnapshot[];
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
