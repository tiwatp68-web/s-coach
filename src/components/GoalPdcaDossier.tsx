import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Reply,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  CoachingRecord,
  createDefaultPdcaMilestones,
  getMilestoneFollowUpStatus,
  getMilestoneWorkStatus,
  GoalEvidenceItem,
  GoalLinkedRecordRef,
  GoalLinkedSourceType,
  GoalProgressEntry,
  GoalProgressEntryType,
  GoalSubActivity,
  GrowthGoal,
  GrowthMilestone,
  MILESTONE_WORK_STATUS_OPTIONS,
  MilestoneWorkStatus,
  PdcaPhase,
  ScoachState,
  SUPERVISOR_FOLLOW_UP_STATUS_OPTIONS,
  SupervisorFollowUpStatus,
  TeachingLog,
} from '../types';
import { MAX_PORTFOLIO_CHUNKED_FILE_BYTES } from '../firebase';
import { processImageForPdpa } from '../utils/pdpaImage';

interface GoalPdcaDossierProps {
  goal: GrowthGoal;
  state: ScoachState;
  currentUserUid?: string;
  currentUserName?: string;
  isAdminUser?: boolean;
  isAssignedSupervisor: boolean;
  onMutateMilestones: (
    goalId: string,
    updater: (currentMilestones: GrowthMilestone[]) => GrowthMilestone[],
    logAction?: string
  ) => Promise<GrowthGoal | null>;
  onUploadEvidence: (
    goalId: string,
    milestoneId: string,
    fileOrBlob: Blob,
    meta: {
      kind: 'image' | 'file';
      title: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    },
    onProgress?: (percent: number) => void
  ) => Promise<GoalEvidenceItem>;
  onLoadEvidenceBlobUrl: (goalId: string, evidence: GoalEvidenceItem) => Promise<string>;
  onRemoveEvidence: (
    goalId: string,
    milestoneId: string,
    evidence: GoalEvidenceItem
  ) => Promise<void>;
}

const PHASE_META: Record<
  PdcaPhase,
  { badge: string; ring: string; label: string; shortTitle: string }
> = {
  P: {
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    ring: 'border-sky-200',
    label: 'P · วางแผน',
    shortTitle: 'การวางแผน',
  },
  D: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    ring: 'border-emerald-200',
    label: 'D · ปฏิบัติ',
    shortTitle: 'การลงมือปฏิบัติ',
  },
  C: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    ring: 'border-amber-200',
    label: 'C · ตรวจสอบ',
    shortTitle: 'ตรวจสอบและสะท้อนคิด',
  },
  A: {
    badge: 'bg-violet-100 text-violet-800 border-violet-200',
    ring: 'border-violet-200',
    label: 'A · ปรับปรุง',
    shortTitle: 'ปรับปรุงและต่อยอด',
  },
};

const WORK_STATUS_STYLE: Record<MilestoneWorkStatus, string> = {
  ยังไม่เริ่ม: 'bg-slate-100 text-slate-700 border-slate-200',
  กำลังดำเนินการ: 'bg-sky-50 text-sky-800 border-sky-200',
  ดำเนินการแล้ว: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'ปรับปรุง/ดำเนินการต่อ': 'bg-amber-50 text-amber-800 border-amber-200',
};

const FOLLOW_UP_STATUS_STYLE: Record<SupervisorFollowUpStatus, string> = {
  ยังไม่ได้ให้ข้อเสนอแนะ: 'bg-slate-50 text-slate-600 border-slate-200',
  ให้ข้อเสนอแนะแล้ว: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  อยู่ระหว่างติดตาม: 'bg-amber-50 text-amber-800 border-amber-200',
  ทบทวนร่วมกันแล้ว: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const ENTRY_TYPE_META: Record<
  GoalProgressEntryType,
  { label: string; badge: string }
> = {
  activity: {
    label: 'บันทึกการดำเนินงาน',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  reflection: {
    label: 'สะท้อนคิด',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  adjustment: {
    label: 'ปรับปรุง / แก้ไข',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  supervisor_feedback: {
    label: 'ข้อเสนอแนะจาก ศน.',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  teacher_reply: {
    label: 'ตอบกลับข้อเสนอแนะ',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

const LINKED_SOURCE_META: Record<
  GoalLinkedSourceType,
  { label: string; short: string; color: string }
> = {
  supervision_result: {
    label: 'บันทึกผลการนิเทศ',
    short: 'ผลการนิเทศ',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  teacher_reflection: {
    label: 'บันทึกสะท้อนคิดของครู',
    short: 'สะท้อนคิดครู',
    color: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  supervisor_feedback: {
    label: 'ข้อเสนอแนะจากศึกษานิเทศก์',
    short: 'ข้อเสนอแนะ ศน.',
    color: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  teaching_log: {
    label: 'ผลการประเมินผู้เรียน / บันทึกการสอน',
    short: 'ผลผู้เรียน',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  coaching_appointment: {
    label: 'การนัดหมาย Coaching',
    short: 'นัด Coaching',
    color: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

const LINKED_CATEGORY_ORDER: GoalLinkedSourceType[] = [
  'supervision_result',
  'teacher_reflection',
  'supervisor_feedback',
  'teaching_log',
  'coaching_appointment',
];

function nowThaiLabel(): string {
  return new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isValidHttpUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return null;
  }
  return null;
}

function detectIsVideoUrl(url: string): boolean {
  return /(youtube\.com|youtu\.be|vimeo\.com|loom\.com|tiktok\.com|\.mp4($|\?)|\.webm($|\?))/i.test(
    url
  );
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(b64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

interface ResolvedLiveLink {
  accessible: boolean;
  title: string;
  dateLabel?: string;
  statusLabel?: string;
  highlights: Array<{ label: string; value: string }>;
}

function resolveLinkedRecord(
  ref: GoalLinkedRecordRef,
  coachingRecords: CoachingRecord[],
  teachingLogs: TeachingLog[]
): ResolvedLiveLink {
  if (ref.sourceType === 'teaching_log') {
    const log = teachingLogs.find((l) => l.id === ref.sourceId);
    if (!log) {
      return {
        accessible: false,
        title: ref.label,
        dateLabel: ref.sourceDateLabel,
        highlights: [],
      };
    }
    const highlights: Array<{ label: string; value: string }> = [];
    if (log.engagementNote) highlights.push({ label: 'การมีส่วนร่วม / ผลผู้เรียน', value: log.engagementNote });
    if (log.whatWorked) highlights.push({ label: 'สิ่งที่ได้ผลดี', value: log.whatWorked });
    if (log.nextAdjustment) highlights.push({ label: 'แนวทางปรับต่อ', value: log.nextAdjustment });
    return {
      accessible: true,
      title: `${log.subject} (${log.grade}) — ${log.topic}`,
      dateLabel: log.date,
      statusLabel: log.method,
      highlights,
    };
  }

  const cr = coachingRecords.find((r) => r.id === ref.sourceId);
  if (!cr) {
    return {
      accessible: false,
      title: ref.label,
      dateLabel: ref.sourceDateLabel,
      highlights: [],
    };
  }

  if (ref.sourceType === 'supervision_result') {
    const sr = cr.supervisionResult;
    if (!sr) {
      return {
        accessible: false,
        title: ref.label,
        dateLabel: cr.date,
        highlights: [],
      };
    }
    const highlights: Array<{ label: string; value: string }> = [];
    if (sr.classroomObservation) highlights.push({ label: 'สิ่งที่พบจากการสังเกต', value: sr.classroomObservation });
    if (sr.teacherStrengths) highlights.push({ label: 'จุดเด่นของครู', value: sr.teacherStrengths });
    if (sr.areasForGrowth) highlights.push({ label: 'ประเด็นพัฒนาต่อ', value: sr.areasForGrowth });
    if (sr.sharedDevelopmentPlan) highlights.push({ label: 'แผนพัฒนาร่วม', value: sr.sharedDevelopmentPlan });
    return {
      accessible: true,
      title: `ผลการนิเทศ: ${sr.supervisionTopicCovered || cr.topic}`,
      dateLabel: sr.updatedAt || cr.date,
      statusLabel: cr.supervisorName ? `โดย ${cr.supervisorName}` : undefined,
      highlights,
    };
  }

  if (ref.sourceType === 'teacher_reflection') {
    const tr = cr.teacherReflection;
    if (!tr) {
      return {
        accessible: false,
        title: ref.label,
        dateLabel: cr.date,
        highlights: [],
      };
    }
    const highlights: Array<{ label: string; value: string }> = [];
    if (tr.receivedFromSupervision) highlights.push({ label: 'สิ่งที่ได้รับจากการนิเทศ', value: tr.receivedFromSupervision });
    if (tr.learnedFromCoaching) highlights.push({ label: 'สิ่งที่เรียนรู้จาก Coaching', value: tr.learnedFromCoaching });
    if (tr.plannedImprovements) highlights.push({ label: 'สิ่งที่นำไปปรับปรุง', value: tr.plannedImprovements });
    if (tr.learningDevelopmentApproach) highlights.push({ label: 'แนวทางพัฒนาการสอน', value: tr.learningDevelopmentApproach });
    return {
      accessible: true,
      title: `สะท้อนคิดหลังนิเทศ: ${cr.topic}`,
      dateLabel: tr.updatedAt || cr.date,
      statusLabel: cr.teacherName ? `โดย ${cr.teacherName}` : undefined,
      highlights,
    };
  }

  if (ref.sourceType === 'supervisor_feedback') {
    const highlights: Array<{ label: string; value: string }> = [];
    if (cr.supervisionResult?.coachingSuggestions) {
      highlights.push({ label: 'ข้อเสนอแนะเชิง Coaching', value: cr.supervisionResult.coachingSuggestions });
    }
    if (cr.sharedAgreement) highlights.push({ label: 'ข้อตกลงร่วม', value: cr.sharedAgreement });
    if (cr.encouragementNote) highlights.push({ label: 'ข้อความเสริมพลังใจ', value: cr.encouragementNote });
    return {
      accessible: true,
      title: `ข้อเสนอแนะจาก ศน.: ${cr.topic}`,
      dateLabel: cr.supervisionResult?.updatedAt || cr.date,
      statusLabel: cr.supervisorName ? `ศน. ${cr.supervisorName}` : undefined,
      highlights,
    };
  }

  const highlights: Array<{ label: string; value: string }> = [];
  if (cr.format) highlights.push({ label: 'รูปแบบ', value: cr.format });
  if (cr.appointmentTime) highlights.push({ label: 'เวลา', value: cr.appointmentTime });
  if (cr.locationOrClassroom) highlights.push({ label: 'สถานที่', value: cr.locationOrClassroom });
  if (cr.prepNote) highlights.push({ label: 'สิ่งที่เตรียม/อยากปรึกษา', value: cr.prepNote });
  return {
    accessible: true,
    title: `นัดหมาย Coaching: ${cr.topic}`,
    dateLabel: cr.date,
    statusLabel: `${cr.status}${cr.appointmentConfirmation ? ` · ${cr.appointmentConfirmation}` : ''}`,
    highlights,
  };
}

interface LinkableCandidate {
  key: string;
  sourceType: GoalLinkedSourceType;
  sourceId: string;
  label: string;
  subtitle: string;
  sourceDateLabel?: string;
}

export const GoalPdcaDossier: React.FC<GoalPdcaDossierProps> = ({
  goal,
  state,
  currentUserUid,
  currentUserName,
  isAdminUser = false,
  isAssignedSupervisor,
  onMutateMilestones,
  onUploadEvidence,
  onLoadEvidenceBlobUrl,
  onRemoveEvidence,
}) => {
  const canEditAsTeacher = Boolean(
    isAdminUser ||
      !currentUserUid ||
      goal.teacherUid === currentUserUid ||
      goal.createdByUid === currentUserUid ||
      !goal.supervisorUid
  );
  const canEditAsSupervisor = Boolean(isAdminUser || isAssignedSupervisor);
  const roleTag: 'teacher' | 'supervisor' | 'admin' = isAdminUser
    ? 'admin'
    : isAssignedSupervisor && goal.teacherUid !== currentUserUid
      ? 'supervisor'
      : 'teacher';

  const [expandedId, setExpandedId] = useState<string | null>(
    goal.milestones[0]?.id || null
  );
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [editMilestoneLabel, setEditMilestoneLabel] = useState('');
  const [editMilestonePhase, setEditMilestonePhase] = useState<PdcaPhase | ''>('');
  const [confirmDeleteMilestoneId, setConfirmDeleteMilestoneId] = useState<string | null>(null);

  // Add milestone inline form
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');
  const [newMilestonePhase, setNewMilestonePhase] = useState<PdcaPhase | ''>('');

  // Detail draft per milestone
  const [detailDrafts, setDetailDrafts] = useState<Record<string, string>>({});
  const [savingDetailId, setSavingDetailId] = useState<string | null>(null);

  // Sub-activity drafts
  const [newSubDrafts, setNewSubDrafts] = useState<Record<string, string>>({});
  const [editingSubKey, setEditingSubKey] = useState<string | null>(null);
  const [editingSubText, setEditingSubText] = useState('');

  // Progress entry form state
  const [openEntryFormFor, setOpenEntryFormFor] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<GoalProgressEntryType>(
    roleTag === 'supervisor' ? 'supervisor_feedback' : 'activity'
  );
  const [entrySummary, setEntrySummary] = useState('');
  const [entryOutcome, setEntryOutcome] = useState('');
  const [entryIssues, setEntryIssues] = useState('');
  const [replyToEntry, setReplyToEntry] = useState<GoalProgressEntry | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  // Live link picker modal
  const [linkModalMilestoneId, setLinkModalMilestoneId] = useState<string | null>(null);
  const [linkCategoryTab, setLinkCategoryTab] = useState<GoalLinkedSourceType | 'all'>('all');
  const [selectedLinkKeys, setSelectedLinkKeys] = useState<Set<string>>(new Set());
  const [expandedLiveLinkKeys, setExpandedLiveLinkKeys] = useState<Set<string>>(new Set());

  // Evidence upload / link state
  const [uploadingMilestoneId, setUploadingMilestoneId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  const [showLinkFormFor, setShowLinkFormFor] = useState<string | null>(null);
  const [evLinkTitle, setEvLinkTitle] = useState('');
  const [evLinkUrl, setEvLinkUrl] = useState('');
  const [confirmDeleteEvidenceId, setConfirmDeleteEvidenceId] = useState<string | null>(null);
  const [evidenceBlobUrls, setEvidenceBlobUrls] = useState<Record<string, string>>({});
  const [loadingEvidenceIds, setLoadingEvidenceIds] = useState<Set<string>>(new Set());
  const [previewImage, setPreviewImage] = useState<{ title: string; url: string } | null>(null);
  const blobUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    blobUrlsRef.current = evidenceBlobUrls;
  }, [evidenceBlobUrls]);

  useEffect(() => {
    return () => {
      Object.values(blobUrlsRef.current).forEach((url) => {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      });
    };
  }, []);

  // Automatically load thumbnails for image evidences in the expanded milestone
  useEffect(() => {
    if (!expandedId) return;
    const ms = goal.milestones.find((m) => m.id === expandedId);
    if (!ms?.evidences) return;
    const imagesToLoad = ms.evidences.filter(
      (ev) => ev.kind === 'image' && ev.chunkKey && !evidenceBlobUrls[ev.id] && !loadingEvidenceIds.has(ev.id)
    );
    if (imagesToLoad.length === 0) return;

    imagesToLoad.forEach((ev) => {
      setLoadingEvidenceIds((prev) => new Set(prev).add(ev.id));
      onLoadEvidenceBlobUrl(goal.id, ev)
        .then((url) => {
          setEvidenceBlobUrls((prev) => ({ ...prev, [ev.id]: url }));
        })
        .catch(() => undefined)
        .finally(() => {
          setLoadingEvidenceIds((prev) => {
            const next = new Set(prev);
            next.delete(ev.id);
            return next;
          });
        });
    });
  }, [expandedId, goal.id, goal.milestones, evidenceBlobUrls, loadingEvidenceIds, onLoadEvidenceBlobUrl]);

  const hasAllPdcaPhases = useMemo(() => {
    const phases = new Set(goal.milestones.map((m) => m.phase).filter(Boolean));
    return phases.has('P') && phases.has('D') && phases.has('C') && phases.has('A');
  }, [goal.milestones]);

  // Candidates available for explicit linking from viewer's authorized state
  const linkCandidates = useMemo<LinkableCandidate[]>(() => {
    const list: LinkableCandidate[] = [];
    for (const cr of state.coachingRecords) {
      if (cr.supervisionResult) {
        list.push({
          key: `supervision_result::${cr.id}`,
          sourceType: 'supervision_result',
          sourceId: cr.id,
          label: `ผลการนิเทศ: ${cr.supervisionResult.supervisionTopicCovered || cr.topic}`,
          subtitle: `ศน. ${cr.supervisorName} · ${cr.supervisionResult.updatedAt || cr.date}`,
          sourceDateLabel: cr.supervisionResult.updatedAt || cr.date,
        });
      }
      if (cr.teacherReflection) {
        list.push({
          key: `teacher_reflection::${cr.id}`,
          sourceType: 'teacher_reflection',
          sourceId: cr.id,
          label: `สะท้อนคิดหลังนิเทศ: ${cr.topic}`,
          subtitle: `ครู ${cr.teacherName} · ${cr.teacherReflection.updatedAt || cr.date}`,
          sourceDateLabel: cr.teacherReflection.updatedAt || cr.date,
        });
      }
      if (cr.supervisionResult?.coachingSuggestions || cr.sharedAgreement || cr.encouragementNote) {
        list.push({
          key: `supervisor_feedback::${cr.id}`,
          sourceType: 'supervisor_feedback',
          sourceId: cr.id,
          label: `ข้อเสนอแนะจาก ศน.: ${cr.topic}`,
          subtitle: `ศน. ${cr.supervisorName} · ${cr.supervisionResult?.updatedAt || cr.date}`,
          sourceDateLabel: cr.supervisionResult?.updatedAt || cr.date,
        });
      }
      list.push({
        key: `coaching_appointment::${cr.id}`,
        sourceType: 'coaching_appointment',
        sourceId: cr.id,
        label: `นัดหมาย Coaching: ${cr.topic}`,
        subtitle: `${cr.format} · ${cr.date} · ${cr.status}`,
        sourceDateLabel: cr.date,
      });
    }
    for (const log of state.teachingLogs) {
      list.push({
        key: `teaching_log::${log.id}`,
        sourceType: 'teaching_log',
        sourceId: log.id,
        label: `ผลผู้เรียน/บันทึกสอน: ${log.subject} (${log.grade}) — ${log.topic}`,
        subtitle: `${log.method} · ${log.date}`,
        sourceDateLabel: log.date,
      });
    }
    return list;
  }, [state.coachingRecords, state.teachingLogs]);

  const handleApplyPdcaTemplate = async () => {
    const defaults = createDefaultPdcaMilestones();
    await onMutateMilestones(
      goal.id,
      (current) => {
        const existingPhases = new Set(current.map((m) => m.phase).filter(Boolean));
        const missing = defaults.filter((d) => d.phase && !existingPhases.has(d.phase));
        return [...missing, ...current];
      },
      'เพิ่มโครงสร้าง 4 ก้าว PDCA ในเป้าหมายพัฒนาครู'
    );
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneLabel.trim()) return;
    const newId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const ms: GrowthMilestone = {
      id: newId,
      label: newMilestoneLabel.trim(),
      phase: newMilestonePhase || undefined,
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
      supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
      subActivities: [],
      progressEntries: [],
      linkedRecords: [],
      evidences: [],
    };
    await onMutateMilestones(
      goal.id,
      (current) => [...current, ms],
      `เพิ่มขั้นตอนเป้าหมาย: ${ms.label}`
    );
    setNewMilestoneLabel('');
    setNewMilestonePhase('');
    setShowAddMilestone(false);
    setExpandedId(newId);
  };

  const handleSaveMilestoneTitle = async (milestoneId: string) => {
    if (!editMilestoneLabel.trim()) return;
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                label: editMilestoneLabel.trim(),
                phase: editMilestonePhase || undefined,
              }
            : m
        ),
      'แก้ไขชื่อขั้นตอนเป้าหมายพัฒนาครู'
    );
    setEditingMilestoneId(null);
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    await onMutateMilestones(
      goal.id,
      (current) => current.filter((m) => m.id !== milestoneId),
      'ลบขั้นตอนเป้าหมายพัฒนาครู'
    );
    setConfirmDeleteMilestoneId(null);
    if (expandedId === milestoneId) setExpandedId(null);
  };

  const handleUpdateWorkStatus = async (milestoneId: string, nextStatus: MilestoneWorkStatus) => {
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                workStatus: nextStatus,
                completed: nextStatus === 'ดำเนินการแล้ว',
              }
            : m
        ),
      `อัปเดตสถานะการดำเนินงานเป็น "${nextStatus}"`
    );
  };

  const handleUpdateFollowUpStatus = async (
    milestoneId: string,
    nextStatus: SupervisorFollowUpStatus
  ) => {
    if (!canEditAsSupervisor) return;
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? { ...m, supervisorFollowUpStatus: nextStatus }
            : m
        ),
      `ศน. อัปเดตสถานะการติดตามเป็น "${nextStatus}"`
    );
  };

  const handleSaveDetail = async (milestoneId: string) => {
    const val = detailDrafts[milestoneId] ?? '';
    setSavingDetailId(milestoneId);
    try {
      await onMutateMilestones(
        goal.id,
        (current) =>
          current.map((m) => (m.id === milestoneId ? { ...m, detail: val.trim() } : m)),
        'บันทึกรายละเอียดของก้าวพัฒนา'
      );
      setDetailDrafts((prev) => {
        const next = { ...prev };
        delete next[milestoneId];
        return next;
      });
    } finally {
      setSavingDetailId(null);
    }
  };

  const handleAddSubActivity = async (milestoneId: string) => {
    const text = (newSubDrafts[milestoneId] || '').trim();
    if (!text) return;
    const sa: GoalSubActivity = {
      id: `sa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: text,
      completed: false,
      workStatus: 'ยังไม่เริ่ม',
    };
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? { ...m, subActivities: [...(m.subActivities || []), sa] }
            : m
        ),
      `เพิ่มกิจกรรมย่อย: ${text}`
    );
    setNewSubDrafts((prev) => ({ ...prev, [milestoneId]: '' }));
  };

  const handleUpdateSubActivityStatus = async (
    milestoneId: string,
    subId: string,
    nextStatus: MilestoneWorkStatus
  ) => {
    await onMutateMilestones(goal.id, (current) =>
      current.map((m) =>
        m.id === milestoneId
          ? {
              ...m,
              subActivities: (m.subActivities || []).map((sa) =>
                sa.id === subId
                  ? { ...sa, workStatus: nextStatus, completed: nextStatus === 'ดำเนินการแล้ว' }
                  : sa
              ),
            }
          : m
      )
    );
  };

  const handleSaveSubEdit = async (milestoneId: string, subId: string) => {
    if (!editingSubText.trim()) return;
    await onMutateMilestones(goal.id, (current) =>
      current.map((m) =>
        m.id === milestoneId
          ? {
              ...m,
              subActivities: (m.subActivities || []).map((sa) =>
                sa.id === subId ? { ...sa, label: editingSubText.trim() } : sa
              ),
            }
          : m
      )
    );
    setEditingSubKey(null);
    setEditingSubText('');
  };

  const handleDeleteSubActivity = async (milestoneId: string, subId: string) => {
    await onMutateMilestones(goal.id, (current) =>
      current.map((m) =>
        m.id === milestoneId
          ? { ...m, subActivities: (m.subActivities || []).filter((sa) => sa.id !== subId) }
          : m
      )
    );
  };

  const openNewEntryForm = (
    milestoneId: string,
    defaultType: GoalProgressEntryType,
    replyTarget?: GoalProgressEntry
  ) => {
    setOpenEntryFormFor(milestoneId);
    setEntryType(defaultType);
    setReplyToEntry(replyTarget || null);
    setEditingEntryId(null);
    setEntrySummary('');
    setEntryOutcome('');
    setEntryIssues('');
  };

  const openEditEntryForm = (milestoneId: string, entry: GoalProgressEntry) => {
    setOpenEntryFormFor(milestoneId);
    setEntryType(entry.entryType);
    setReplyToEntry(null);
    setEditingEntryId(entry.id);
    setEntrySummary(entry.summary);
    setEntryOutcome(entry.outcome || '');
    setEntryIssues(entry.issues || '');
  };

  const handleSubmitEntry = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault();
    if (!entrySummary.trim() || savingEntry) return;
    setSavingEntry(true);
    try {
      const dateLabel = nowThaiLabel();
      if (editingEntryId) {
        await onMutateMilestones(
          goal.id,
          (current) =>
            current.map((m) =>
              m.id === milestoneId
                ? {
                    ...m,
                    progressEntries: (m.progressEntries || []).map((item) =>
                      item.id === editingEntryId
                        ? {
                            ...item,
                            entryType,
                            summary: entrySummary.trim(),
                            outcome: entryOutcome.trim() || undefined,
                            issues: entryIssues.trim() || undefined,
                          }
                        : item
                    ),
                  }
                : m
            ),
          'แก้ไขบันทึกความก้าวหน้าในเป้าหมายพัฒนาครู'
        );
      } else {
        const isSupFeedback = entryType === 'supervisor_feedback';
        const newEntry: GoalProgressEntry = {
          id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          dateLabel,
          createdAtMs: Date.now(),
          authorUid: currentUserUid,
          authorName: currentUserName || (isSupFeedback ? 'ศึกษานิเทศก์' : 'ครูผู้สอน'),
          authorRole: isSupFeedback ? (isAdminUser ? 'admin' : 'supervisor') : roleTag,
          entryType,
          summary: entrySummary.trim(),
          outcome: entryOutcome.trim() || undefined,
          issues: entryIssues.trim() || undefined,
          replyToEntryId: replyToEntry?.id,
        };
        await onMutateMilestones(
          goal.id,
          (current) =>
            current.map((m) => {
              if (m.id !== milestoneId) return m;
              const nextFollowUp =
                isSupFeedback &&
                getMilestoneFollowUpStatus(m) === 'ยังไม่ได้ให้ข้อเสนอแนะ'
                  ? 'ให้ข้อเสนอแนะแล้ว'
                  : m.supervisorFollowUpStatus;
              return {
                ...m,
                supervisorFollowUpStatus: nextFollowUp,
                progressEntries: [...(m.progressEntries || []), newEntry],
              };
            }),
          isSupFeedback
            ? 'ศน. บันทึกข้อเสนอแนะในเป้าหมายพัฒนาครู'
            : `บันทึกความก้าวหน้า (${ENTRY_TYPE_META[entryType].label})`
        );
      }
      setOpenEntryFormFor(null);
      setReplyToEntry(null);
      setEditingEntryId(null);
      setEntrySummary('');
      setEntryOutcome('');
      setEntryIssues('');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (milestoneId: string, entryId: string) => {
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                progressEntries: (m.progressEntries || []).filter((item) => item.id !== entryId),
              }
            : m
        ),
      'ลบบันทึกความก้าวหน้าในเป้าหมายพัฒนาครู'
    );
    setConfirmDeleteEntryId(null);
  };

  const openLinkModal = (milestone: GrowthMilestone) => {
    setLinkModalMilestoneId(milestone.id);
    setLinkCategoryTab('all');
    const existingKeys = new Set(
      (milestone.linkedRecords || []).map((lr) => `${lr.sourceType}::${lr.sourceId}`)
    );
    setSelectedLinkKeys(existingKeys);
  };

  const handleSaveLinkedRecords = async () => {
    if (!linkModalMilestoneId) return;
    const ms = goal.milestones.find((m) => m.id === linkModalMilestoneId);
    if (!ms) return;
    const existingMap = new Map(
      (ms.linkedRecords || []).map((lr) => [`${lr.sourceType}::${lr.sourceId}`, lr])
    );

    const nextLinks: GoalLinkedRecordRef[] = [];
    // Preserve inaccessible existing links that weren't in viewer's candidate list
    for (const lr of ms.linkedRecords || []) {
      const k = `${lr.sourceType}::${lr.sourceId}`;
      const inCandidates = linkCandidates.some((c) => c.key === k);
      if (!inCandidates || selectedLinkKeys.has(k)) {
        nextLinks.push(lr);
      }
    }
    // Add newly selected candidates
    for (const key of selectedLinkKeys) {
      if (existingMap.has(key)) continue;
      const cand = linkCandidates.find((c) => c.key === key);
      if (!cand) continue;
      nextLinks.push({
        id: `lr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceType: cand.sourceType,
        sourceId: cand.sourceId,
        label: cand.label,
        sourceDateLabel: cand.sourceDateLabel,
        linkedAt: nowThaiLabel(),
        linkedByUid: currentUserUid,
        linkedByName: currentUserName,
      });
    }

    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === linkModalMilestoneId ? { ...m, linkedRecords: nextLinks } : m
        ),
      'เชื่อมโยงข้อมูลจากระบบเข้าสู่เป้าหมายพัฒนาครู'
    );
    setLinkModalMilestoneId(null);
  };

  const handleUnlinkRecord = async (milestoneId: string, linkId: string) => {
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId
            ? { ...m, linkedRecords: (m.linkedRecords || []).filter((lr) => lr.id !== linkId) }
            : m
        ),
      'ยกเลิกการเชื่อมโยงข้อมูลจากระบบ'
    );
  };

  const handleUploadImage = async (milestoneId: string, file: File | undefined) => {
    if (!file) return;
    setUploadError((prev) => ({ ...prev, [milestoneId]: '' }));
    setUploadingMilestoneId(milestoneId);
    setUploadProgress(15);
    try {
      const processedDataUrl = await processImageForPdpa(file);
      const blob = dataUrlToBlob(processedDataUrl);
      const safeName = file.name.replace(/\.[^/.]+$/, '') + '.jpg';
      const ev = await onUploadEvidence(
        goal.id,
        milestoneId,
        blob,
        {
          kind: 'image',
          title: file.name.replace(/\.[^/.]+$/, ''),
          fileName: safeName,
          mimeType: blob.type || 'image/jpeg',
          sizeBytes: blob.size,
        },
        (p) => setUploadProgress(p)
      );
      const localPreviewUrl = URL.createObjectURL(blob);
      setEvidenceBlobUrls((prev) => ({ ...prev, [ev.id]: localPreviewUrl }));
    } catch (err) {
      setUploadError((prev) => ({
        ...prev,
        [milestoneId]:
          err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้ กรุณาลองใหม่',
      }));
    } finally {
      setUploadingMilestoneId(null);
      setUploadProgress(0);
    }
  };

  const handleUploadDocument = async (milestoneId: string, file: File | undefined) => {
    if (!file) return;
    setUploadError((prev) => ({ ...prev, [milestoneId]: '' }));
    if (file.size > MAX_PORTFOLIO_CHUNKED_FILE_BYTES) {
      setUploadError((prev) => ({
        ...prev,
        [milestoneId]: `ไฟล์มีขนาดใหญ่เกิน ${Math.round(MAX_PORTFOLIO_CHUNKED_FILE_BYTES / (1024 * 1024))} MB`,
      }));
      return;
    }
    setUploadingMilestoneId(milestoneId);
    setUploadProgress(5);
    try {
      await onUploadEvidence(
        goal.id,
        milestoneId,
        file,
        {
          kind: 'file',
          title: file.name,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        },
        (p) => setUploadProgress(p)
      );
    } catch (err) {
      setUploadError((prev) => ({
        ...prev,
        [milestoneId]:
          err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์ได้ กรุณาลองใหม่',
      }));
    } finally {
      setUploadingMilestoneId(null);
      setUploadProgress(0);
    }
  };

  const handleAddExternalLink = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault();
    const validUrl = isValidHttpUrl(evLinkUrl);
    if (!validUrl) {
      setUploadError((prev) => ({
        ...prev,
        [milestoneId]: 'กรุณาระบุลิงก์ที่ขึ้นต้นด้วย https:// หรือ http://',
      }));
      return;
    }
    const isVideo = detectIsVideoUrl(validUrl);
    const newEv: GoalEvidenceItem = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: isVideo ? 'video' : 'link',
      title: evLinkTitle.trim() || (isVideo ? 'วิดีโอประกอบการพัฒนา' : 'ลิงก์เอกสารอ้างอิง'),
      url: validUrl,
      addedAt: nowThaiLabel(),
      addedByUid: currentUserUid,
      addedByName: currentUserName || 'ผู้ใช้งาน',
    };
    await onMutateMilestones(
      goal.id,
      (current) =>
        current.map((m) =>
          m.id === milestoneId ? { ...m, evidences: [...(m.evidences || []), newEv] } : m
        ),
      `เพิ่มลิงก์หลักฐานประกอบ: ${newEv.title}`
    );
    setEvLinkTitle('');
    setEvLinkUrl('');
    setShowLinkFormFor(null);
    setUploadError((prev) => ({ ...prev, [milestoneId]: '' }));
  };

  const handleDownloadEvidence = async (ev: GoalEvidenceItem) => {
    try {
      let url = evidenceBlobUrls[ev.id];
      if (!url) {
        url = await onLoadEvidenceBlobUrl(goal.id, ev);
        setEvidenceBlobUrls((prev) => ({ ...prev, [ev.id]: url }));
      }
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = ev.fileName || ev.title || 'evidence';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      // handled silently by inline UI fallback
    }
  };

  const activeLinkMilestone = goal.milestones.find((m) => m.id === linkModalMilestoneId);
  const filteredCandidates =
    linkCategoryTab === 'all'
      ? linkCandidates
      : linkCandidates.filter((c) => c.sourceType === linkCategoryTab);

  return (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-800">
            ขั้นตอนสู่เป้าหมาย (Milestones) · แฟ้มพัฒนาวิชาชีพ PDCA
          </p>
          <p className="text-[11px] text-slate-500">
            สถานะการดำเนินงาน (ครู) คิดความก้าวหน้าได้ทันที โดยไม่ต้องรอการอนุมัติจาก ศน.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!hasAllPdcaPhases && canEditAsTeacher && (
            <button
              type="button"
              onClick={() => void handleApplyPdcaTemplate()}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-[11px] font-semibold text-sky-800 inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              เติม 4 ก้าว PDCA
            </button>
          )}
          {canEditAsTeacher && (
            <button
              type="button"
              onClick={() => setShowAddMilestone((v) => !v)}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มก้าวใหม่
            </button>
          )}
        </div>
      </div>

      {showAddMilestone && (
        <form
          onSubmit={handleAddMilestone}
          className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row gap-2"
        >
          <select
            aria-label="เลือกขั้น PDCA"
            value={newMilestonePhase}
            onChange={(e) => setNewMilestonePhase(e.target.value as PdcaPhase | '')}
            className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          >
            <option value="">ไม่ระบุขั้น</option>
            <option value="P">P · วางแผน</option>
            <option value="D">D · ปฏิบัติ</option>
            <option value="C">C · ตรวจสอบ</option>
            <option value="A">A · ปรับปรุง</option>
          </select>
          <input
            type="text"
            required
            value={newMilestoneLabel}
            onChange={(e) => setNewMilestoneLabel(e.target.value)}
            placeholder="ชื่อขั้นตอนที่ต้องการเพิ่ม..."
            className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setShowAddMilestone(false)}
              className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-3.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              เพิ่ม
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {goal.milestones.map((ms) => {
          const isExpanded = expandedId === ms.id;
          const phaseInfo = ms.phase ? PHASE_META[ms.phase] : undefined;
          const workStatus = getMilestoneWorkStatus(ms);
          const followUpStatus = getMilestoneFollowUpStatus(ms);
          const subActivities = ms.subActivities || [];
          const subDone = subActivities.filter(
            (sa) => sa.workStatus === 'ดำเนินการแล้ว' || sa.completed
          ).length;
          const entries = [...(ms.progressEntries || [])].sort(
            (a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)
          );
          const linkedRecords = ms.linkedRecords || [];
          const evidences = ms.evidences || [];
          const detailDraftValue =
            detailDrafts[ms.id] !== undefined ? detailDrafts[ms.id] : ms.detail || '';
          const isDetailDirty =
            detailDrafts[ms.id] !== undefined && detailDrafts[ms.id] !== (ms.detail || '');

          return (
            <div
              key={ms.id}
              className={`rounded-xl border transition-colors ${
                isExpanded
                  ? `${phaseInfo?.ring || 'border-sky-200'} bg-white shadow-xs`
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              {/* Milestone header */}
              <div className="p-3 sm:p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : ms.id)}
                    className="flex-1 min-w-0 text-left flex items-start gap-2.5 group"
                  >
                    <span
                      className={`mt-0.5 shrink-0 px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                        phaseInfo?.badge || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {ms.phase || '•'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-bold leading-snug ${
                          workStatus === 'ดำเนินการแล้ว'
                            ? 'text-emerald-900'
                            : 'text-slate-900 group-hover:text-sky-800'
                        }`}
                      >
                        {ms.label}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        {subActivities.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            กิจกรรมย่อย {subDone}/{subActivities.length}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-sky-600" />
                          บันทึก {entries.length}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="w-3 h-3 text-indigo-600" />
                          เชื่อมโยง {linkedRecords.length}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="w-3 h-3 text-amber-600" />
                          หลักฐาน {evidences.length}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {canEditAsTeacher && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMilestoneId(ms.id);
                            setEditMilestoneLabel(ms.label);
                            setEditMilestonePhase(ms.phase || '');
                          }}
                          aria-label={`แก้ไข ${ms.label}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {goal.milestones.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMilestoneId(ms.id)}
                            aria-label={`ลบ ${ms.label}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : ms.id)}
                      aria-label={isExpanded ? 'พับรายละเอียดก้าว' : 'ขยายรายละเอียดก้าว'}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline edit milestone title */}
                {editingMilestoneId === ms.id && (
                  <div className="rounded-lg bg-slate-50 border border-sky-200 p-2.5 flex flex-col sm:flex-row gap-2">
                    <select
                      aria-label="เปลี่ยนขั้น PDCA"
                      value={editMilestonePhase}
                      onChange={(e) => setEditMilestonePhase(e.target.value as PdcaPhase | '')}
                      className="min-h-[34px] px-2 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="">ไม่ระบุ</option>
                      <option value="P">P</option>
                      <option value="D">D</option>
                      <option value="C">C</option>
                      <option value="A">A</option>
                    </select>
                    <input
                      type="text"
                      value={editMilestoneLabel}
                      onChange={(e) => setEditMilestoneLabel(e.target.value)}
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingMilestoneId(null)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveMilestoneTitle(ms.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                      >
                        บันทึก
                      </button>
                    </div>
                  </div>
                )}

                {confirmDeleteMilestoneId === ms.id && (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-900">
                    <span>ยืนยันลบ “{ms.label}” และข้อมูลภายในก้าวนี้?</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMilestoneId(null)}
                        className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMilestone(ms.id)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-red-600 text-white font-semibold"
                      >
                        ยืนยันลบ
                      </button>
                    </div>
                  </div>
                )}

                {/* DUAL SEPARATE STATUSES */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-600 shrink-0">
                      การดำเนินงาน (ครู):
                    </span>
                    {canEditAsTeacher ? (
                      <select
                        aria-label="สถานะการดำเนินงาน"
                        value={workStatus}
                        onChange={(e) =>
                          void handleUpdateWorkStatus(ms.id, e.target.value as MilestoneWorkStatus)
                        }
                        className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 ${WORK_STATUS_STYLE[workStatus]}`}
                      >
                        {MILESTONE_WORK_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${WORK_STATUS_STYLE[workStatus]}`}
                      >
                        {workStatus}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-600 shrink-0 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-indigo-500 shrink-0" />
                      การติดตาม (ศน.):
                    </span>
                    {canEditAsSupervisor ? (
                      <select
                        aria-label="สถานะการติดตามจากศึกษานิเทศก์"
                        value={followUpStatus}
                        onChange={(e) =>
                          void handleUpdateFollowUpStatus(
                            ms.id,
                            e.target.value as SupervisorFollowUpStatus
                          )
                        }
                        className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${FOLLOW_UP_STATUS_STYLE[followUpStatus]}`}
                      >
                        {SUPERVISOR_FOLLOW_UP_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${FOLLOW_UP_STATUS_STYLE[followUpStatus]}`}
                      >
                        {followUpStatus}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded 4-section PDCA dossier */}
              {isExpanded && (
                <div className="border-t border-slate-200 p-3 sm:p-4 space-y-5 bg-white rounded-b-xl">
                  {/* SECTION 1: รายละเอียดของก้าว */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-sky-600 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                        1. รายละเอียดของก้าว
                      </h3>
                    </div>

                    <div className="space-y-1.5">
                      <textarea
                        rows={2}
                        value={detailDraftValue}
                        disabled={!canEditAsTeacher}
                        onChange={(e) =>
                          setDetailDrafts((prev) => ({ ...prev, [ms.id]: e.target.value }))
                        }
                        placeholder="อธิบายแนวทาง เป้าประสงค์ หรือขอบเขตของก้าวนี้..."
                        className="w-full p-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-80"
                      />
                      {isDetailDirty && canEditAsTeacher && (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailDrafts((prev) => {
                                const next = { ...prev };
                                delete next[ms.id];
                                return next;
                              })
                            }
                            className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 text-[11px] text-slate-600"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            disabled={savingDetailId === ms.id}
                            onClick={() => void handleSaveDetail(ms.id)}
                            className="min-h-[30px] px-3 rounded-lg bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            {savingDetailId === ms.id && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            บันทึกรายละเอียด
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Level 2: Sub-activities */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        กิจกรรมย่อย (ระดับที่ 2) — เพิ่ม แก้ไข ลบ และอัปเดตสถานะได้เอง
                      </p>
                      <div className="space-y-1.5">
                        {subActivities.length === 0 ? (
                          <p className="text-xs text-slate-400 italic py-1">
                            ยังไม่มีกิจกรรมย่อยในก้าวนี้
                          </p>
                        ) : (
                          subActivities.map((sa) => {
                            const saStatus =
                              sa.workStatus || (sa.completed ? 'ดำเนินการแล้ว' : 'ยังไม่เริ่ม');
                            const editKey = `${ms.id}::${sa.id}`;
                            return (
                              <div
                                key={sa.id}
                                className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-lg border border-slate-100 bg-slate-50/70"
                              >
                                <div className="flex items-start gap-2 flex-1 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={saStatus === 'ดำเนินการแล้ว'}
                                    disabled={!canEditAsTeacher}
                                    onChange={() =>
                                      void handleUpdateSubActivityStatus(
                                        ms.id,
                                        sa.id,
                                        saStatus === 'ดำเนินการแล้ว'
                                          ? 'กำลังดำเนินการ'
                                          : 'ดำเนินการแล้ว'
                                      )
                                    }
                                    className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600"
                                  />
                                  {editingSubKey === editKey ? (
                                    <div className="flex-1 flex gap-1.5">
                                      <input
                                        type="text"
                                        value={editingSubText}
                                        onChange={(e) => setEditingSubText(e.target.value)}
                                        className="flex-1 min-h-[30px] px-2 rounded-md border border-sky-200 bg-white text-xs"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveSubEdit(ms.id, sa.id)}
                                        className="px-2 rounded-md bg-sky-600 text-white text-[11px] font-semibold"
                                      >
                                        บันทึก
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingSubKey(null)}
                                        className="px-2 rounded-md border border-slate-200 bg-white text-[11px]"
                                      >
                                        ยกเลิก
                                      </button>
                                    </div>
                                  ) : (
                                    <span
                                      className={`text-xs sm:text-[13px] leading-snug ${
                                        saStatus === 'ดำเนินการแล้ว'
                                          ? 'text-slate-500 line-through'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {sa.label}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 pl-6 sm:pl-0">
                                  {canEditAsTeacher ? (
                                    <select
                                      aria-label={`สถานะกิจกรรมย่อย ${sa.label}`}
                                      value={saStatus}
                                      onChange={(e) =>
                                        void handleUpdateSubActivityStatus(
                                          ms.id,
                                          sa.id,
                                          e.target.value as MilestoneWorkStatus
                                        )
                                      }
                                      className={`min-h-[26px] px-1.5 rounded-md border text-[10px] font-semibold ${WORK_STATUS_STYLE[saStatus]}`}
                                    >
                                      {MILESTONE_WORK_STATUS_OPTIONS.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${WORK_STATUS_STYLE[saStatus]}`}
                                    >
                                      {saStatus}
                                    </span>
                                  )}
                                  {canEditAsTeacher && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubKey(editKey);
                                          setEditingSubText(sa.label);
                                        }}
                                        aria-label="แก้ไขกิจกรรมย่อย"
                                        className="p-1 rounded text-slate-400 hover:text-sky-700"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteSubActivity(ms.id, sa.id)}
                                        aria-label="ลบกิจกรรมย่อย"
                                        className="p-1 rounded text-slate-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {canEditAsTeacher && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newSubDrafts[ms.id] || ''}
                            onChange={(e) =>
                              setNewSubDrafts((prev) => ({ ...prev, [ms.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleAddSubActivity(ms.id);
                              }
                            }}
                            placeholder="เพิ่มกิจกรรมย่อยใหม่..."
                            className="flex-1 min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAddSubActivity(ms.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            เพิ่ม
                          </button>
                        </div>
                      )}
                    </div>
                  </section>

                  <hr className="border-slate-100" />

                  {/* SECTION 2: บันทึกความก้าวหน้า */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          2. บันทึกความก้าวหน้า ({entries.length})
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {canEditAsTeacher && (
                          <button
                            type="button"
                            onClick={() => openNewEntryForm(ms.id, 'activity')}
                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            เพิ่มบันทึกความก้าวหน้า
                          </button>
                        )}
                        {canEditAsSupervisor && (
                          <button
                            type="button"
                            onClick={() => openNewEntryForm(ms.id, 'supervisor_feedback')}
                            className="min-h-[32px] px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            ให้ข้อเสนอแนะ (ศน.)
                          </button>
                        )}
                      </div>
                    </div>

                    {openEntryFormFor === ms.id && (
                      <form
                        onSubmit={(e) => void handleSubmitEntry(e, ms.id)}
                        className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-800">
                            {editingEntryId
                              ? 'แก้ไขบันทึก'
                              : replyToEntry
                                ? `ตอบกลับข้อเสนอแนะของ ${replyToEntry.authorName}`
                                : entryType === 'supervisor_feedback'
                                  ? 'บันทึกข้อเสนอแนะจากศึกษานิเทศก์'
                                  : 'บันทึกความก้าวหน้าใหม่'}
                          </p>
                          {!replyToEntry && entryType !== 'supervisor_feedback' && (
                            <select
                              aria-label="ประเภทบันทึก"
                              value={entryType}
                              onChange={(e) =>
                                setEntryType(e.target.value as GoalProgressEntryType)
                              }
                              className="min-h-[30px] px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                            >
                              <option value="activity">บันทึกการดำเนินงาน</option>
                              <option value="reflection">สะท้อนคิด</option>
                              <option value="adjustment">ปรับปรุง / แก้ไข</option>
                            </select>
                          )}
                        </div>
                        {replyToEntry && (
                          <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-100 text-[11px] text-indigo-900">
                            อ้างถึง: “{replyToEntry.summary}”
                          </div>
                        )}
                        <textarea
                          rows={2}
                          required
                          value={entrySummary}
                          onChange={(e) => setEntrySummary(e.target.value)}
                          placeholder={
                            entryType === 'supervisor_feedback'
                              ? 'พิมพ์ข้อเสนอแนะ แนวทางเสริมพลัง หรือประเด็นที่ชวนครูทบทวน...'
                              : replyToEntry
                                ? 'พิมพ์การตอบกลับหรือแนวทางที่นำไปปรับใช้...'
                                : 'ได้ดำเนินการอะไรไปแล้วบ้าง *'
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
                        />
                        {entryType !== 'supervisor_feedback' && entryType !== 'teacher_reply' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={entryOutcome}
                              onChange={(e) => setEntryOutcome(e.target.value)}
                              placeholder="ผลเป็นอย่างไร (เช่น ผู้เรียนมีส่วนร่วมมากขึ้น)"
                              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={entryIssues}
                              onChange={(e) => setEntryIssues(e.target.value)}
                              placeholder="พบปัญหาหรืออุปสรรคอะไร (ถ้ามี)"
                              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                          </div>
                        )}
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenEntryFormFor(null);
                              setReplyToEntry(null);
                              setEditingEntryId(null);
                            }}
                            className="min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            disabled={savingEntry}
                            className="min-h-[34px] px-3.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                          >
                            {savingEntry && <Loader2 className="w-3 h-3 animate-spin" />}
                            บันทึก
                          </button>
                        </div>
                      </form>
                    )}

                    {entries.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        ยังไม่มีบันทึกความก้าวหน้าหรือข้อเสนอแนะในก้าวนี้
                      </p>
                    ) : (
                      <div className="space-y-2 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200 pl-6">
                        {entries.map((entry) => {
                          const meta = ENTRY_TYPE_META[entry.entryType] || ENTRY_TYPE_META.activity;
                          const isMine =
                            isAdminUser ||
                            (currentUserUid && entry.authorUid === currentUserUid);
                          const repliedTarget = entry.replyToEntryId
                            ? entries.find((x) => x.id === entry.replyToEntryId)
                            : undefined;

                          return (
                            <div
                              key={entry.id}
                              className={`relative rounded-xl border p-3 text-xs space-y-1.5 ${
                                entry.entryType === 'supervisor_feedback'
                                  ? 'bg-indigo-50/50 border-indigo-200'
                                  : entry.entryType === 'teacher_reply'
                                    ? 'bg-emerald-50/40 border-emerald-200 ml-3'
                                    : 'bg-slate-50/70 border-slate-200'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`absolute -left-[20px] top-3.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                                  entry.entryType === 'supervisor_feedback'
                                    ? 'bg-indigo-500'
                                    : entry.entryType === 'teacher_reply'
                                      ? 'bg-emerald-500'
                                      : 'bg-sky-500'
                                }`}
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badge}`}
                                  >
                                    {meta.label}
                                  </span>
                                  <span className="font-semibold text-slate-800">
                                    {entry.authorName}
                                  </span>
                                  <span className="text-[10px] text-slate-500">
                                    ({entry.authorRole === 'supervisor' ? 'ศน.' : entry.authorRole === 'admin' ? 'แอดมิน' : 'ครู'}) · {entry.dateLabel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  {entry.entryType === 'supervisor_feedback' && canEditAsTeacher && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openNewEntryForm(ms.id, 'teacher_reply', entry)
                                      }
                                      className="px-2 py-0.5 rounded-md border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 text-[10px] font-semibold inline-flex items-center gap-1"
                                    >
                                      <Reply className="w-3 h-3" />
                                      ตอบกลับ
                                    </button>
                                  )}
                                  {isMine && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openEditEntryForm(ms.id, entry)}
                                        aria-label="แก้ไขบันทึก"
                                        className="p-1 text-slate-400 hover:text-sky-700"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteEntryId(entry.id)}
                                        aria-label="ลบบันทึก"
                                        className="p-1 text-slate-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {repliedTarget && (
                                <p className="text-[11px] text-slate-500 italic border-l-2 border-indigo-200 pl-2">
                                  ตอบกลับ: “{repliedTarget.summary.slice(0, 100)}”
                                </p>
                              )}

                              <p className="text-xs sm:text-[13px] text-slate-800 whitespace-pre-wrap leading-relaxed">
                                {entry.summary}
                              </p>

                              {(entry.outcome || entry.issues) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px]">
                                  {entry.outcome && (
                                    <div className="p-2 rounded-lg bg-white border border-slate-100">
                                      <span className="font-semibold text-emerald-700">ผลที่ได้: </span>
                                      <span className="text-slate-700">{entry.outcome}</span>
                                    </div>
                                  )}
                                  {entry.issues && (
                                    <div className="p-2 rounded-lg bg-white border border-slate-100">
                                      <span className="font-semibold text-amber-700">ปัญหาที่พบ: </span>
                                      <span className="text-slate-700">{entry.issues}</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {confirmDeleteEntryId === entry.id && (
                                <div className="pt-1 flex items-center justify-end gap-1.5">
                                  <span className="text-[11px] text-red-700">ยืนยันลบบันทึกนี้?</span>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteEntryId(null)}
                                    className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[11px]"
                                  >
                                    ยกเลิก
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteEntry(ms.id, entry.id)}
                                    className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-semibold"
                                  >
                                    ลบ
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <hr className="border-slate-100" />

                  {/* SECTION 3: ข้อมูลที่เชื่อมโยง (LIVE LINKING — NEVER COPY) */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-indigo-600 shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          3. ข้อมูลที่เชื่อมโยง ({linkedRecords.length})
                        </h3>
                      </div>
                      {(canEditAsTeacher || canEditAsSupervisor) && (
                        <button
                          type="button"
                          onClick={() => openLinkModal(ms)}
                          className="min-h-[32px] px-3 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          เชื่อมโยงข้อมูลจากระบบ
                        </button>
                      )}
                    </div>

                    {linkedRecords.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        ยังไม่ได้เชื่อมโยงบันทึกจากระบบ กด “เชื่อมโยงข้อมูลจากระบบ” เพื่อเลือกรายการที่เกี่ยวข้อง (ดึงข้อมูลล่าสุดอัตโนมัติ)
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {linkedRecords.map((lr) => {
                          const meta =
                            LINKED_SOURCE_META[lr.sourceType] ||
                            LINKED_SOURCE_META.coaching_appointment;
                          const resolved = resolveLinkedRecord(
                            lr,
                            state.coachingRecords,
                            state.teachingLogs
                          );
                          const isDetailOpen = expandedLiveLinkKeys.has(lr.id);

                          return (
                            <div
                              key={lr.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.color}`}
                                    >
                                      {meta.short}
                                    </span>
                                    {resolved.accessible ? (
                                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                        ข้อมูลล่าสุดจากต้นทาง
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                                        <Lock className="w-2.5 h-2.5" />
                                        จำกัดสิทธิ์ต้นทาง
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                                    {resolved.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {resolved.accessible
                                      ? `${resolved.dateLabel || lr.sourceDateLabel || ''}${resolved.statusLabel ? ` · ${resolved.statusLabel}` : ''}`
                                      : `ข้อมูลต้นทางจำกัดสิทธิ์การเข้าถึงหรือไม่พบข้อมูลแล้ว · เชื่อมโยงเมื่อ ${lr.linkedAt}`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {resolved.accessible && resolved.highlights.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedLiveLinkKeys((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(lr.id)) next.delete(lr.id);
                                          else next.add(lr.id);
                                          return next;
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      {isDetailOpen ? 'ซ่อน' : 'ดูรายละเอียด'}
                                    </button>
                                  )}
                                  {(canEditAsTeacher || canEditAsSupervisor) && (
                                    <button
                                      type="button"
                                      onClick={() => void handleUnlinkRecord(ms.id, lr.id)}
                                      aria-label={`ยกเลิกเชื่อมโยง ${resolved.title}`}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {resolved.accessible && isDetailOpen && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/70">
                                  {resolved.highlights.map((h, i) => (
                                    <div
                                      key={i}
                                      className="p-2 rounded-lg bg-white border border-slate-100 text-[11px]"
                                    >
                                      <p className="font-semibold text-slate-600">{h.label}</p>
                                      <p className="text-slate-800 whitespace-pre-wrap mt-0.5">
                                        {h.value}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <hr className="border-slate-100" />

                  {/* SECTION 4: หลักฐานประกอบ */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Paperclip className="w-4 h-4 text-amber-600 shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          4. หลักฐานประกอบ ({evidences.length})
                        </h3>
                      </div>
                      {(canEditAsTeacher || canEditAsSupervisor) && (
                        <div className="flex flex-wrap gap-1.5">
                          <label className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-800 inline-flex items-center gap-1 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
                            <span>รูปภาพ</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingMilestoneId === ms.id}
                              onChange={(e) => {
                                void handleUploadImage(ms.id, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          <label className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-200 text-xs font-semibold text-slate-700 hover:text-amber-800 inline-flex items-center gap-1 cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-amber-600" />
                            <span>ไฟล์/PDF</span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
                              disabled={uploadingMilestoneId === ms.id}
                              onChange={(e) => {
                                void handleUploadDocument(ms.id, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setShowLinkFormFor(showLinkFormFor === ms.id ? null : ms.id)
                            }
                            className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-violet-50 hover:border-violet-200 text-xs font-semibold text-slate-700 hover:text-violet-800 inline-flex items-center gap-1"
                          >
                            <Video className="w-3.5 h-3.5 text-violet-600" />
                            <span>วิดีโอ/ลิงก์</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {uploadingMilestoneId === ms.id && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-sky-700">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>กำลังอัปโหลดหลักฐาน... {uploadProgress}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-sky-500 transition-all"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {uploadError[ms.id] && (
                      <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {uploadError[ms.id]}
                      </p>
                    )}

                    {showLinkFormFor === ms.id && (
                      <form
                        onSubmit={(e) => void handleAddExternalLink(e, ms.id)}
                        className="rounded-xl bg-slate-50 border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2"
                      >
                        <input
                          type="text"
                          value={evLinkTitle}
                          onChange={(e) => setEvLinkTitle(e.target.value)}
                          placeholder="ชื่อหลักฐาน / วิดีโอ (เช่น คลิปสอนกลุ่มทดลอง)"
                          className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={evLinkUrl}
                          onChange={(e) => setEvLinkUrl(e.target.value)}
                          placeholder="https://youtube.com/... หรือลิงก์ Google Drive"
                          className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                        <div className="sm:col-span-2 flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowLinkFormFor(null)}
                            className="min-h-[32px] px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            className="min-h-[32px] px-3.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
                          >
                            เพิ่มลิงก์
                          </button>
                        </div>
                      </form>
                    )}

                    {evidences.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        ยังไม่มีหลักฐานประกอบในก้าวนี้ (รองรับภาพปลอดภัย PDPA, PDF/เอกสาร ≤20 MB และลิงก์วิดีโอ/อ้างอิง)
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {evidences.map((ev) => {
                          const imgSrc =
                            ev.kind === 'image' ? evidenceBlobUrls[ev.id] || ev.dataUrl : undefined;
                          const canDeleteEv =
                            isAdminUser ||
                            canEditAsTeacher ||
                            (currentUserUid && ev.addedByUid === currentUserUid);

                          return (
                            <div
                              key={ev.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 flex gap-2.5 items-start"
                            >
                              {ev.kind === 'image' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (imgSrc) setPreviewImage({ title: ev.title, url: imgSrc });
                                  }}
                                  className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center"
                                >
                                  {imgSrc ? (
                                    <img
                                      src={imgSrc}
                                      alt={ev.title}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                                  )}
                                </button>
                              ) : (
                                <div
                                  className={`w-10 h-10 rounded-lg border shrink-0 flex items-center justify-center ${
                                    ev.kind === 'video'
                                      ? 'bg-violet-50 border-violet-200 text-violet-600'
                                      : ev.kind === 'link'
                                        ? 'bg-sky-50 border-sky-200 text-sky-600'
                                        : 'bg-amber-50 border-amber-200 text-amber-700'
                                  }`}
                                >
                                  {ev.kind === 'video' ? (
                                    <Video className="w-4 h-4" />
                                  ) : ev.kind === 'link' ? (
                                    <ExternalLink className="w-4 h-4" />
                                  ) : (
                                    <FileText className="w-4 h-4" />
                                  )}
                                </div>
                              )}

                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-xs font-semibold text-slate-800 truncate">
                                  {ev.title}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {ev.addedByName || 'ผู้ใช้งาน'} · {ev.addedAt}
                                  {ev.sizeBytes ? ` · ${formatBytes(ev.sizeBytes)}` : ''}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  {ev.kind === 'file' && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDownloadEvidence(ev)}
                                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:bg-sky-50 text-[10px] font-semibold text-sky-700 inline-flex items-center gap-1"
                                    >
                                      <Download className="w-3 h-3" />
                                      ดาวน์โหลด
                                    </button>
                                  )}
                                  {(ev.kind === 'video' || ev.kind === 'link') && ev.url && (
                                    <a
                                      href={ev.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:bg-violet-50 text-[10px] font-semibold text-violet-700 inline-flex items-center gap-1"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      เปิดลิงก์
                                    </a>
                                  )}
                                  {ev.kind === 'image' && imgSrc && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewImage({ title: ev.title, url: imgSrc })
                                      }
                                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:bg-sky-50 text-[10px] font-semibold text-sky-700"
                                    >
                                      ดูภาพขยาย
                                    </button>
                                  )}
                                  {canDeleteEv &&
                                    (confirmDeleteEvidenceId === ev.id ? (
                                      <span className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteEvidenceId(null)}
                                          className="px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px]"
                                        >
                                          ยกเลิก
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            void onRemoveEvidence(goal.id, ms.id, ev);
                                            setConfirmDeleteEvidenceId(null);
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold"
                                        >
                                          ยืนยันลบ
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteEvidenceId(ev.id)}
                                        aria-label={`ลบหลักฐาน ${ev.title}`}
                                        className="p-0.5 text-slate-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal: เชื่อมโยงข้อมูลจากระบบ */}
      {linkModalMilestoneId && activeLinkMilestone && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  เชื่อมโยงข้อมูลจากระบบ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกเฉพาะรายการที่เกี่ยวข้องกับ “{activeLinkMilestone.label}” (ระบบดึงข้อมูลสดจากต้นทางโดยไม่คัดลอกซ้ำ)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLinkModalMilestoneId(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap gap-1.5 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setLinkCategoryTab('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  linkCategoryTab === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ทั้งหมด ({linkCandidates.length})
              </button>
              {LINKED_CATEGORY_ORDER.map((cat) => {
                const count = linkCandidates.filter((c) => c.sourceType === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLinkCategoryTab(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      linkCategoryTab === cat
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {LINKED_SOURCE_META[cat].short} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredCandidates.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  ไม่พบข้อมูลในหมวดหมู่นี้ที่คุณมีสิทธิ์เข้าถึง
                </div>
              ) : (
                filteredCandidates.map((cand) => {
                  const checked = selectedLinkKeys.has(cand.key);
                  const meta = LINKED_SOURCE_META[cand.sourceType];
                  return (
                    <label
                      key={cand.key}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? 'border-indigo-300 bg-indigo-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedLinkKeys((prev) => {
                            const next = new Set(prev);
                            if (next.has(cand.key)) next.delete(cand.key);
                            else next.add(cand.key);
                            return next;
                          })
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 mt-1">
                          {cand.label}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{cand.subtitle}</p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <span className="text-xs text-slate-600">
                เลือกไว้ {selectedLinkKeys.size} รายการ
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLinkModalMilestoneId(null)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveLinkedRecords()}
                  className="min-h-[38px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  บันทึกการเชื่อมโยง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox preview for evidence images */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="max-w-3xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-slate-900 truncate">{previewImage.title}</p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-950 flex items-center justify-center">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
