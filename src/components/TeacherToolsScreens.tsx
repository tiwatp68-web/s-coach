import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  BookOpen,
  Bot,
  Award,
  FolderKanban,
  FileCheck2,
  X,
  ImagePlus,
  FileText,
  Download,
  Paperclip,
  Eye,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Trash2,
  RefreshCw,
  UserCheck,
  Lock,
  Bell,
  XCircle,
  Link2,
  ExternalLink,
  CalendarClock,
  BarChart3,
  History,
} from 'lucide-react';
import {
  ScoachState,
  ScreenId,
  GrowthGoal,
  GrowthMilestone,
  GoalEvidenceItem,
  GoalPdcaCycleSnapshot,
  GoalSuccessAssessment,
  computeSuggestedOutcomeStatus,
  computeSuggestedProcessStatus,
  createDefaultPdcaMilestones,
  getMilestoneFollowUpStatus,
  getMilestoneWorkStatus,
  TeachingLog,
  PortfolioItem,
  CertificateItem,
  SupervisorDirectoryEntry,
  TeacherDirectoryEntry,
  SUBJECT_GROUPS,
  SUPERVISOR_ALL_SUBJECT_GROUP,
} from '../types';
import { processImageForPdpa } from '../utils/pdpaImage';
import { MAX_PORTFOLIO_CHUNKED_FILE_BYTES } from '../firebase';
import { GoalPdcaDossier } from './GoalPdcaDossier';
import {
  GoalSuccessSummaryModal,
  IMPACT_STATUS_STYLE,
  OUTCOME_STATUS_STYLE,
  PROCESS_STATUS_STYLE,
} from './GoalPdcaSections';

/* =========================================================
   03. Teacher Growth Goals Screen
   ========================================================= */
export const GrowthGoalsScreen: React.FC<{
  state: ScoachState;
  currentUserName?: string;
  currentUserUid?: string;
  currentUserSubjectGroup?: string;
  isAdminUser?: boolean;
  supervisors?: SupervisorDirectoryEntry[];
  loadingSupervisors?: boolean;
  onRefreshSupervisors?: () => Promise<void> | void;
  teachers?: TeacherDirectoryEntry[];
  loadingTeachers?: boolean;
  onRefreshTeachers?: () => Promise<void> | void;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onMutateGoalMilestones?: (
    goalId: string,
    updater: (currentMilestones: GrowthMilestone[]) => GrowthMilestone[],
    logAction?: string
  ) => Promise<GrowthGoal | null>;
  onUploadGoalEvidence?: (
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
  onLoadGoalEvidenceBlobUrl?: (
    goalId: string,
    evidence: GoalEvidenceItem
  ) => Promise<string>;
  onRemoveGoalEvidence?: (
    goalId: string,
    milestoneId: string,
    evidence: GoalEvidenceItem
  ) => Promise<void>;
  onAddGoal: (goal: Omit<GrowthGoal, 'id' | 'updatedAt'>) => Promise<void> | void;
  onUpdateGoal?: (
    goalId: string,
    updates: Partial<Omit<GrowthGoal, 'id'>>,
    logAction?: string
  ) => Promise<void> | void;
  onDeleteGoal?: (goalId: string) => Promise<void> | void;
  onNavigate?: (screen: ScreenId) => void;
}> = ({
  state,
  currentUserName,
  currentUserUid,
  currentUserSubjectGroup,
  isAdminUser = false,
  supervisors = [],
  loadingSupervisors = false,
  onRefreshSupervisors,
  teachers = [],
  loadingTeachers = false,
  onRefreshTeachers,
  onToggleMilestone,
  onMutateGoalMilestones,
  onUploadGoalEvidence,
  onLoadGoalEvidenceBlobUrl,
  onRemoveGoalEvidence,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onNavigate,
}) => {
  const isTeacherView = state.role === 'teacher';

  const [showForm, setShowForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('วิทยาศาสตร์ ป.5');
  const [description, setDescription] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [supervisorUid, setSupervisorUid] = useState<string>(() => {
    if (!isTeacherView && currentUserUid && supervisors.some((s) => s.uid === currentUserUid)) {
      return currentUserUid;
    }
    return '';
  });
  const [teacherUid, setTeacherUid] = useState<string>(
    isTeacherView ? currentUserUid || '' : ''
  );
  const [milestonesDraft, setMilestonesDraft] = useState<GrowthMilestone[]>(() =>
    createDefaultPdcaMilestones()
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<GrowthGoal | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'pending'>('all');
  const [decliningGoalId, setDecliningGoalId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [summaryModalGoalId, setSummaryModalGoalId] = useState<string | null>(null);

  useEffect(() => {
    if (
      !editingGoalId &&
      !isTeacherView &&
      !supervisorUid &&
      currentUserUid &&
      supervisors.some((s) => s.uid === currentUserUid)
    ) {
      setSupervisorUid(currentUserUid);
    }
  }, [currentUserUid, editingGoalId, isTeacherView, supervisorUid, supervisors]);

  const activeTeacherSubject = isTeacherView
    ? currentUserSubjectGroup
    : teachers.find((t) => t.uid === teacherUid)?.subjectGroup || currentUserSubjectGroup;

  const filteredSupervisors = React.useMemo(() => {
    const matches = supervisors.filter((sup) => {
      if (subjectFilter === 'all') return true;
      return (
        sup.subjectGroup === subjectFilter ||
        sup.subjectGroup === SUPERVISOR_ALL_SUBJECT_GROUP
      );
    });
    return [...matches].sort((a, b) => {
      const aExact =
        activeTeacherSubject &&
        (a.subjectGroup === activeTeacherSubject ||
          a.subjectGroup === SUPERVISOR_ALL_SUBJECT_GROUP)
          ? 0
          : 1;
      const bExact =
        activeTeacherSubject &&
        (b.subjectGroup === activeTeacherSubject ||
          b.subjectGroup === SUPERVISOR_ALL_SUBJECT_GROUP)
          ? 0
          : 1;
      if (aExact !== bExact) return aExact - bExact;
      return a.displayName.localeCompare(b.displayName, 'th');
    });
  }, [activeTeacherSubject, subjectFilter, supervisors]);

  const canCurrentUserConfirm = (goal: GrowthGoal): boolean =>
    Boolean(
      goal.supervisorUid &&
        (isAdminUser ||
          (goal.supervisorUid === currentUserUid &&
            supervisors.some((s) => s.uid === currentUserUid)))
    );

  const resetGoalForm = () => {
    setEditingGoalId(null);
    setTitle('');
    setSubject('วิทยาศาสตร์ ป.5');
    setDescription('');
    setSubjectFilter('all');
    const defaultSup =
      !isTeacherView && currentUserUid ? supervisors.find((s) => s.uid === currentUserUid) : undefined;
    setSupervisorUid(defaultSup?.uid || '');
    setTeacherUid(isTeacherView ? currentUserUid || '' : '');
    setSubmitError(null);
    setMilestonesDraft(createDefaultPdcaMilestones());
  };

  const handleStartEditGoal = (goal: GrowthGoal) => {
    setEditingGoalId(goal.id);
    setTitle(goal.title);
    setSubject(goal.subject);
    setDescription(goal.description);
    setSubjectFilter('all');
    const matchedSup = supervisors.find((s) => s.uid === goal.supervisorUid);
    setSupervisorUid(matchedSup?.uid || '');
    const matchedTeacher = teachers.find((t) => t.uid === goal.teacherUid);
    setTeacherUid(
      matchedTeacher?.uid || goal.teacherUid || (isTeacherView ? currentUserUid || '' : '')
    );
    setSubmitError(null);
    setMilestonesDraft(
      goal.milestones.length > 0
        ? goal.milestones.map((m) => ({ ...m }))
        : [{ id: `m-${Date.now()}-1`, label: '', completed: false }]
    );
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;

    const chosenSup = supervisors.find((s) => s.uid === supervisorUid);
    if (!chosenSup) {
      setSubmitError('กรุณาเลือกคู่คิด / ศึกษานิเทศก์ที่มีรายชื่อในระบบ S-COACH เท่านั้น');
      return;
    }

    const chosenTeacher = !isTeacherView
      ? teachers.find((t) => t.uid === teacherUid)
      : undefined;
    const editingGoal = editingGoalId
      ? state.goals.find((g) => g.id === editingGoalId)
      : undefined;
    if (!isTeacherView && !chosenTeacher && !(editingGoal && editingGoal.teacherName)) {
      setSubmitError('กรุณาเลือกครูผู้ร่วมพัฒนาที่มีรายชื่อในระบบ S-COACH เท่านั้น');
      return;
    }

    const cleanedMilestones = milestonesDraft
      .map((m, idx) => ({
        ...m,
        id: m.id || `m-${Date.now()}-${idx}`,
        label: m.label.trim(),
      }))
      .filter((m) => m.label.length > 0);

    const effectiveTeacherUid = isTeacherView
      ? currentUserUid
      : chosenTeacher?.uid || editingGoal?.teacherUid;
    const effectiveTeacherName = isTeacherView
      ? currentUserName || 'ครูผู้สอน'
      : chosenTeacher?.displayName || editingGoal?.teacherName || 'ครูผู้สอน';
    const effectiveSchoolName = isTeacherView
      ? state.schoolName
      : chosenTeacher?.schoolName || editingGoal?.schoolName || state.schoolName;
    const effectiveSubjectGroup =
      (isTeacherView ? currentUserSubjectGroup : chosenTeacher?.subjectGroup) ||
      chosenSup.subjectGroup ||
      currentUserSubjectGroup ||
      undefined;

    const shouldResubmitPending = Boolean(
      editingGoal &&
        isTeacherView &&
        (!editingGoal.supervisorUid || editingGoal.createdByUid === currentUserUid) &&
        (editingGoal.goalConfirmation === 'ปฏิเสธ' ||
          editingGoal.supervisorUid !== chosenSup.uid)
    );

    const payload: Omit<GrowthGoal, 'id' | 'updatedAt'> = {
      title: title.trim(),
      subject: subject.trim() || 'กลุ่มสาระการเรียนรู้',
      description: description.trim() || 'พัฒนาการจัดการเรียนรู้ที่สอดคล้องกับผู้เรียน',
      coCreatedWith: chosenSup.displayName,
      supervisorUid: chosenSup.uid,
      supervisorRole: chosenSup.role,
      teacherUid: effectiveTeacherUid,
      teacherName: effectiveTeacherName,
      schoolName: effectiveSchoolName,
      subjectGroup: effectiveSubjectGroup,
      ...(shouldResubmitPending
        ? { goalConfirmation: 'รอ ศน. ยืนยัน', rejectionReason: undefined }
        : {}),
      milestones:
        cleanedMilestones.length > 0
          ? cleanedMilestones
          : [{ id: `m-${Date.now()}-1`, label: 'วางแผนและทดลองสอน', completed: false }],
    };

    setSubmitError(null);
    setSubmitting(true);
    try {
      if (editingGoalId && onUpdateGoal) {
        await onUpdateGoal(editingGoalId, payload);
      } else {
        await onAddGoal(payload);
      }
      resetGoalForm();
      setShowForm(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกเป้าหมายได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptGoal = (goal: GrowthGoal) => {
    if (!onUpdateGoal || !canCurrentUserConfirm(goal)) return;
    onUpdateGoal(
      goal.id,
      { goalConfirmation: 'ยืนยันแล้ว', rejectionReason: undefined },
      'ยืนยันเป้าหมายพัฒนาครู'
    );
    if (decliningGoalId === goal.id) {
      setDecliningGoalId(null);
      setDeclineReason('');
    }
  };

  const handleSubmitDeclineGoal = (e: React.FormEvent, goal: GrowthGoal) => {
    e.preventDefault();
    if (!onUpdateGoal || !canCurrentUserConfirm(goal)) return;
    onUpdateGoal(
      goal.id,
      {
        goalConfirmation: 'ปฏิเสธ',
        rejectionReason:
          declineReason.trim() || 'กรุณาปรับรายละเอียดเป้าหมายหรือเลือกคู่คิดใหม่อีกครั้ง',
      },
      'ปฏิเสธเป้าหมายพัฒนาครู'
    );
    setDecliningGoalId(null);
    setDeclineReason('');
  };

  const handleResetGoalPending = (goal: GrowthGoal) => {
    if (!onUpdateGoal || !canCurrentUserConfirm(goal)) return;
    onUpdateGoal(
      goal.id,
      { goalConfirmation: 'รอ ศน. ยืนยัน', rejectionReason: undefined },
      'เปลี่ยนสถานะเป้าหมายเป็นรอ ศน. ยืนยัน'
    );
  };

  const handleStartNewCycle = async (goal: GrowthGoal) => {
    if (!onUpdateGoal) return;
    const currentCycleNum = goal.cycleNumber || 1;
    const closedAt = new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
    const snapshot: GoalPdcaCycleSnapshot = {
      cycleNumber: currentCycleNum,
      closedAt,
      closedByName: currentUserName,
      baseline: goal.baseline,
      target: goal.target,
      indicators: goal.indicators,
      evidencePlan: goal.evidencePlan,
      indicatorEvaluations: goal.indicatorEvaluations,
      checkReflection: goal.checkReflection,
      checkSupervisorReview: goal.checkSupervisorReview,
      checkSummary: goal.checkSummary,
      actPlan: goal.actPlan,
      successAssessment: goal.successAssessment,
      milestonesSummary: goal.milestones.map((m) => ({
        phase: m.phase,
        label: m.label,
        workStatus: getMilestoneWorkStatus(m),
        supervisorFollowUpStatus: getMilestoneFollowUpStatus(m),
        entriesCount: m.progressEntries?.length || 0,
        linkedCount: m.linkedRecords?.length || 0,
        evidenceCount: m.evidences?.length || 0,
      })),
    };
    const nextHistory = [...(goal.cycleHistory || []), snapshot];
    await onUpdateGoal(
      goal.id,
      {
        cycleNumber: currentCycleNum + 1,
        cycleHistory: nextHistory,
        // Preserve Baseline / Target / Indicators / Evidence Plan as carrying foundation
        indicatorEvaluations: undefined,
        checkReflection: undefined,
        checkSupervisorReview: undefined,
        checkSummary: undefined,
        actPlan: undefined,
        successAssessment: undefined,
        milestones: createDefaultPdcaMilestones(),
      },
      `เริ่มวงจร PDCA รอบที่ ${currentCycleNum + 1} (บันทึกประวัติรอบที่ ${currentCycleNum} แล้ว)`
    );
  };

  const pendingIncomingGoals = state.goals.filter(
    (g) =>
      g.supervisorUid &&
      (g.goalConfirmation || 'รอ ศน. ยืนยัน') === 'รอ ศน. ยืนยัน' &&
      (isAdminUser || g.supervisorUid === currentUserUid)
  );

  const displayedGoals =
    filterMode === 'pending' && (!isTeacherView || isAdminUser)
      ? pendingIncomingGoals
      : state.goals;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">เป้าหมายพัฒนาครู (Co-Created Goals)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            ครูและศึกษานิเทศก์ในระบบร่วมกันเลือกสิ่งที่อยากพัฒนา (เห็นได้เฉพาะผู้ตั้งเป้าหมายและ ศน./แอดมิน ที่เลือก)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetGoalForm();
              setShowForm(false);
            } else {
              resetGoalForm();
              setShowForm(true);
            }
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          ตั้งเป้าหมายใหม่
        </button>
      </div>

      {(!isTeacherView || isAdminUser) && pendingIncomingGoals.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">
                แจ้งเตือน: มีเป้าหมายพัฒนาครู {pendingIncomingGoals.length} รายการ รอคุณยืนยัน
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                เฉพาะศึกษานิเทศก์หรือแอดมินที่ครูระบุชื่อเท่านั้นที่สามารถยืนยันเป้าหมายนี้ได้
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFilterMode(filterMode === 'pending' ? 'all' : 'pending')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'pending'
                ? 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-100'
                : 'bg-amber-600 text-white hover:bg-amber-700'
            }`}
          >
            {filterMode === 'pending'
              ? 'แสดงรายการทั้งหมด'
              : `ดูเฉพาะรอยืนยัน (${pendingIncomingGoals.length})`}
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-sky-200 p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {editingGoalId ? 'แก้ไขเป้าหมายการพัฒนา' : 'ร่วมตั้งเป้าหมายการพัฒนาใหม่'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อเป้าหมายที่อยากพัฒนา *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น การตั้งคำถามปลายเปิดเพื่อคิดวิเคราะห์"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                รายวิชา / ระดับชั้น
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className={`grid grid-cols-1 ${!isTeacherView ? 'sm:grid-cols-2' : ''} gap-4`}>
            {!isTeacherView && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    ชื่อครูผู้ร่วมพัฒนา *
                  </label>
                  {onRefreshTeachers && (
                    <button
                      type="button"
                      onClick={() => onRefreshTeachers()}
                      disabled={loadingTeachers}
                      className="text-[11px] font-medium text-sky-700 hover:underline inline-flex items-center gap-1 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${loadingTeachers ? 'animate-spin' : ''}`}
                      />
                      รีเฟรชรายชื่อ
                    </button>
                  )}
                </div>
                <select
                  required
                  value={teacherUid}
                  onChange={(e) => setTeacherUid(e.target.value)}
                  disabled={loadingTeachers && teachers.length === 0}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="">
                    {loadingTeachers
                      ? 'กำลังดึงรายชื่อครูในระบบ...'
                      : teachers.length === 0
                        ? 'ยังไม่มีรายชื่อครูในระบบ'
                        : '-- เลือกครูผู้สอนในระบบ --'}
                  </option>
                  {teachers.map((t) => (
                    <option key={t.uid} value={t.uid}>
                      {t.displayName} · {t.subjectGroup || 'ยังไม่ระบุกลุ่มสาระฯ'} · {t.schoolName}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-sky-600 shrink-0" />
                  เป้าหมายจะส่งตรงไปยังครูที่คุณเลือกในระบบ
                </p>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  คู่คิด / ผู้ร่วมกำหนดเป้าหมาย (ศน. / แอดมินในระบบ) *
                </label>
                {onRefreshSupervisors && (
                  <button
                    type="button"
                    onClick={() => onRefreshSupervisors()}
                    disabled={loadingSupervisors}
                    className="text-[11px] font-medium text-sky-700 hover:underline inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${loadingSupervisors ? 'animate-spin' : ''}`}
                    />
                    รีเฟรชรายชื่อ
                  </button>
                )}
              </div>
              <select
                aria-label="กรอง ศน. ตามกลุ่มสาระการเรียนรู้"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full min-h-[34px] px-2.5 mb-1.5 rounded-lg border border-sky-200 bg-sky-50/70 text-[11px] font-medium text-sky-900"
              >
                <option value="all">แสดง ศน. / แอดมินทั้งหมด ({supervisors.length} คน)</option>
                {activeTeacherSubject && (
                  <option value={activeTeacherSubject}>
                    เฉพาะกลุ่มสาระฯ {activeTeacherSubject} (และนิเทศภาพรวม)
                  </option>
                )}
                {SUBJECT_GROUPS.filter((sg) => sg !== activeTeacherSubject).map((sg) => (
                  <option key={sg} value={sg}>
                    กลุ่มสาระฯ {sg}
                  </option>
                ))}
              </select>
              <select
                required
                value={supervisorUid}
                onChange={(e) => setSupervisorUid(e.target.value)}
                disabled={loadingSupervisors && supervisors.length === 0}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">
                  {loadingSupervisors
                    ? 'กำลังดึงรายชื่อ ศน. / แอดมินในระบบ...'
                    : filteredSupervisors.length === 0
                      ? 'ไม่พบ ศน. / แอดมินในกลุ่มสาระที่เลือก'
                      : '-- เลือก ศน. หรือแอดมินที่เป็นสมาชิก S-COACH --'}
                </option>
                {filteredSupervisors.map((sup) => {
                  const isMatch = Boolean(
                    activeTeacherSubject &&
                      (sup.subjectGroup === activeTeacherSubject ||
                        sup.subjectGroup === SUPERVISOR_ALL_SUBJECT_GROUP)
                  );
                  return (
                    <option key={sup.uid} value={sup.uid}>
                      {isMatch ? '★ ' : ''}
                      {sup.displayName} ·{' '}
                      {sup.subjectGroup ||
                        (sup.role === 'admin' ? 'ผู้ดูแลระบบ / แอดมิน' : 'ยังไม่ระบุกลุ่มสาระฯ')}{' '}
                      · {sup.schoolName}
                    </option>
                  );
                })}
              </select>
              {!loadingSupervisors && supervisors.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-700">
                  ยังไม่มีรายชื่อศึกษานิเทศก์หรือแอดมินในฐานข้อมูล กรุณาให้ ศน. เข้าสู่ระบบก่อน
                </p>
              )}
              <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
                ต้องเลือกจากสมาชิก ศน. หรือแอดมินในระบบ S-COACH เท่านั้นจึงจะยืนยันเป้าหมายได้
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายละเอียดความตั้งใจ
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อยากเห็นการเปลี่ยนแปลงอะไรในห้องเรียน..."
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-700">
                ขั้นตอนสู่เป้าหมาย (Milestones)
              </label>
              <button
                type="button"
                onClick={() =>
                  setMilestonesDraft((prev) => [
                    ...prev,
                    { id: `m-${Date.now()}-${prev.length + 1}`, label: '', completed: false },
                  ])
                }
                className="text-xs font-semibold text-sky-700 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มขั้นตอน
              </button>
            </div>
            <div className="space-y-2">
              {milestonesDraft.map((m, idx) => (
                <div key={m.id} className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400 w-12 shrink-0">
                    ก้าวที่ {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) =>
                      setMilestonesDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                      )
                    }
                    placeholder="ระบุขั้นตอนที่อยากทำ..."
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {milestonesDraft.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMilestonesDraft((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`ลบขั้นตอนที่ ${idx + 1}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {submitError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                resetGoalForm();
                setShowForm(false);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                !supervisorUid ||
                (!isTeacherView && !teacherUid && !editingGoalId)
              }
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingGoalId ? 'บันทึกการแก้ไขเป้าหมาย' : 'ส่งเป้าหมายร่วมพัฒนา'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {displayedGoals.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              {filterMode === 'pending'
                ? 'ไม่มีเป้าหมายพัฒนาครูที่รอการยืนยันในขณะนี้'
                : 'ยังไม่มีเป้าหมายการพัฒนาที่บันทึกไว้'}
            </p>
            <p className="text-xs text-slate-500">
              {filterMode === 'pending'
                ? 'กด “แสดงรายการทั้งหมด” ด้านบนเพื่อดูเป้าหมายอื่น ๆ'
                : 'กดปุ่ม “ตั้งเป้าหมายใหม่” ด้านบนเพื่อเลือกคู่คิด ศน. หรือแอดมินและเริ่มกำหนดเป้าหมาย'}
            </p>
          </div>
        ) : (
          displayedGoals.map((goal) => {
            const done = goal.milestones.filter(
              (m) => getMilestoneWorkStatus(m) === 'ดำเนินการแล้ว'
            ).length;
            const pct = Math.round((done / Math.max(goal.milestones.length, 1)) * 100);
            const hasLinkedSup = Boolean(goal.supervisorUid);
            const confirmStatus = goal.goalConfirmation || 'รอ ศน. ยืนยัน';
            const userCanConfirm = canCurrentUserConfirm(goal);
            const isDeclining = decliningGoalId === goal.id;
            const isIncomingToMe = Boolean(
              currentUserUid &&
                goal.supervisorUid === currentUserUid &&
                goal.createdByUid !== currentUserUid
            );
            const isIncomingTeacherGoal = Boolean(
              currentUserUid &&
                goal.teacherUid === currentUserUid &&
                goal.createdByUid !== currentUserUid
            );

            return (
              <div key={goal.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{goal.subject}</span>
                      {goal.teacherName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>ครู: {goal.teacherName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        คู่คิด: {goal.coCreatedWith}
                        {goal.supervisorRole === 'admin' ? ' (แอดมิน)' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>อัปเดต {goal.updatedAt}</span>
                      {isIncomingToMe && (
                        <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-700 font-semibold text-[11px]">
                          เป้าหมายที่ส่งถึงคุณ
                        </span>
                      )}
                      {isIncomingTeacherGoal && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                          เป้าหมายร่วมจาก ศน.
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">{goal.title}</h2>
                      {((goal.cycleNumber || 1) > 1 || (goal.cycleHistory?.length || 0) > 0) && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg border bg-violet-50 text-violet-800 border-violet-200 inline-flex items-center gap-1">
                          <History className="w-3 h-3" />
                          PDCA รอบที่ {goal.cycleNumber || 1}
                        </span>
                      )}
                      {hasLinkedSup ? (
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                            confirmStatus === 'ยืนยันแล้ว'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : confirmStatus === 'ปฏิเสธ'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {confirmStatus}
                          {goal.confirmedByName ? ` · ${goal.confirmedByName}` : ''}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border bg-amber-50 text-amber-800 border-amber-200">
                          ยังไม่เชื่อมกับสมาชิก ศน. ในระบบ (กดแก้ไขเพื่อเลือก)
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">{goal.description}</p>
                    {/* Compact 3-level separated status strip (Process / Outcome / Impact) */}
                    {(() => {
                      const pStatus =
                        goal.successAssessment?.process || computeSuggestedProcessStatus(goal);
                      const oStatus =
                        goal.successAssessment?.outcome || computeSuggestedOutcomeStatus(goal);
                      const iStatus = goal.successAssessment?.impact || 'ยังไม่ติดตาม';
                      return (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`px-2 py-0.5 rounded-md border font-semibold ${PROCESS_STATUS_STYLE[pStatus]}`}
                          >
                            กระบวนการ (Process): {pStatus}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border font-semibold ${OUTCOME_STATUS_STYLE[oStatus]}`}
                          >
                            ผลลัพธ์ (Outcome): {oStatus}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border font-semibold ${IMPACT_STATUS_STYLE[iStatus]}`}
                          >
                            ผลกระทบ (Impact): {iStatus}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                  <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <div className="text-left sm:text-right">
                      <span className="text-2xl font-bold text-emerald-600 tabular-nums">{pct}%</span>
                      <p className="text-xs text-slate-500">
                        ดำเนินงาน {done}/{goal.milestones.length} ก้าว
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSummaryModalGoalId(goal.id)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-800 inline-flex items-center gap-1"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        สรุปผลความสำเร็จ
                      </button>
                      {onUpdateGoal && (
                        <button
                          type="button"
                          onClick={() => handleStartEditGoal(goal)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          แก้ไข
                        </button>
                      )}
                      {onDeleteGoal && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGoal(goal)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {hasLinkedSup && confirmStatus === 'ปฏิเสธ' && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                      เป้าหมายนี้ยังไม่ถูกยืนยันโดย {goal.confirmedByName || goal.coCreatedWith}
                    </p>
                    {goal.rejectionReason && (
                      <p className="text-red-700">ข้อเสนอแนะ: {goal.rejectionReason}</p>
                    )}
                    {!userCanConfirm && onUpdateGoal && (
                      <p className="text-red-700">
                        คุณสามารถกด “แก้ไข” เพื่อปรับเป้าหมายหรือเปลี่ยน ศน. คู่คิด แล้วส่งยืนยันใหม่อีกครั้งได้
                      </p>
                    )}
                  </div>
                )}

                {hasLinkedSup && onUpdateGoal && (userCanConfirm || confirmStatus === 'รอ ศน. ยืนยัน') && (
                  <div className="flex flex-wrap items-center gap-2">
                    {userCanConfirm && (
                      <>
                        {confirmStatus !== 'ยืนยันแล้ว' && (
                          <button
                            type="button"
                            onClick={() => handleAcceptGoal(goal)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            ยืนยันเป้าหมาย
                          </button>
                        )}
                        {confirmStatus !== 'ปฏิเสธ' && (
                          <button
                            type="button"
                            onClick={() => {
                              setDecliningGoalId(goal.id);
                              setDeclineReason(goal.rejectionReason || '');
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            ปฏิเสธ
                          </button>
                        )}
                        {confirmStatus !== 'รอ ศน. ยืนยัน' && (
                          <button
                            type="button"
                            onClick={() => handleResetGoalPending(goal)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
                          >
                            เปลี่ยนเป็นรอ ศน. ยืนยัน
                          </button>
                        )}
                      </>
                    )}
                    {!userCanConfirm && confirmStatus === 'รอ ศน. ยืนยัน' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                        <Lock className="w-3 h-3" />
                        รอ {goal.coCreatedWith || 'ศน. / แอดมิน'} ยืนยันเป้าหมายนี้
                      </span>
                    )}
                  </div>
                )}

                {isDeclining && userCanConfirm && (
                  <form
                    onSubmit={(e) => handleSubmitDeclineGoal(e, goal)}
                    className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-red-900">
                      ระบุเหตุผลหรือข้อเสนอแนะ (ส่งกลับไปยังครู {goal.teacherName || ''})
                    </p>
                    <textarea
                      rows={2}
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="เช่น แนะนำให้ปรับขั้นตอนให้เฉพาะเจาะจงมากขึ้น..."
                      className="w-full p-2.5 rounded-xl border border-red-200 bg-white text-xs sm:text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDecliningGoalId(null);
                          setDeclineReason('');
                        }}
                        className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        className="min-h-[36px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        ยืนยันปฏิเสธ
                      </button>
                    </div>
                  </form>
                )}

                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {onMutateGoalMilestones &&
                onUploadGoalEvidence &&
                onLoadGoalEvidenceBlobUrl &&
                onRemoveGoalEvidence ? (
                  <GoalPdcaDossier
                    goal={goal}
                    state={state}
                    currentUserUid={currentUserUid}
                    currentUserName={currentUserName}
                    isAdminUser={isAdminUser}
                    isAssignedSupervisor={userCanConfirm}
                    onSaveGoalFields={
                      onUpdateGoal
                        ? async (updates, logAction) => {
                            await onUpdateGoal(goal.id, updates, logAction);
                          }
                        : undefined
                    }
                    onStartNewCycle={
                      onUpdateGoal ? () => handleStartNewCycle(goal) : undefined
                    }
                    onNavigate={onNavigate}
                    onMutateMilestones={onMutateGoalMilestones}
                    onUploadEvidence={onUploadGoalEvidence}
                    onLoadEvidenceBlobUrl={onLoadGoalEvidenceBlobUrl}
                    onRemoveEvidence={onRemoveGoalEvidence}
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {goal.milestones.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => onToggleMilestone(goal.id, m.id)}
                        className="w-full min-h-[48px] py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 rounded-xl px-2 transition-colors"
                      >
                        {m.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                        )}
                        <span
                          className={`text-sm ${
                            m.completed ? 'text-slate-500 line-through' : 'text-slate-800 font-medium'
                          }`}
                        >
                          {m.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {confirmDeleteGoal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบเป้าหมายนี้?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบเป้าหมาย “{confirmDeleteGoal.title}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteGoal(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteGoal?.(confirmDeleteGoal.id);
                  if (editingGoalId === confirmDeleteGoal.id) {
                    resetGoalForm();
                    setShowForm(false);
                  }
                  setConfirmDeleteGoal(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบเป้าหมาย
              </button>
            </div>
          </div>
        </div>
      )}

      {summaryModalGoalId &&
        (() => {
          const targetGoal = state.goals.find((g) => g.id === summaryModalGoalId);
          if (!targetGoal) return null;
          const canEditSummary = Boolean(
            onUpdateGoal &&
              (isAdminUser ||
                !currentUserUid ||
                targetGoal.teacherUid === currentUserUid ||
                targetGoal.createdByUid === currentUserUid ||
                canCurrentUserConfirm(targetGoal))
          );
          return (
            <GoalSuccessSummaryModal
              goal={targetGoal}
              canEdit={canEditSummary}
              currentUserName={currentUserName}
              onClose={() => setSummaryModalGoalId(null)}
              onSaveAssessment={async (assessment: GoalSuccessAssessment) => {
                if (!onUpdateGoal) return;
                await onUpdateGoal(
                  targetGoal.id,
                  { successAssessment: assessment },
                  `ประเมินสรุปผลความสำเร็จ 3 ระดับ (${assessment.overall})`
                );
              }}
            />
          );
        })()}
    </div>
  );
};

/* =========================================================
   04. Teaching Log & Reflection Screen (Smart Low-Friction Form)
   ========================================================= */
const QUICK_METHODS = [
  'Station Rotation (ฐานเรียนรู้)',
  'Think-Pair-Share',
  'Inquiry-Based (สืบเสาะหาความรู้)',
  'เกมและสถานการณ์จำลอง',
  'Exit Ticket สะท้อนคิด 1 นาที',
];

export const TeachingLogScreen: React.FC<{
  state: ScoachState;
  onAddLog: (log: Omit<TeachingLog, 'id' | 'date'>) => void;
  onUpdateLog?: (logId: string, updates: Partial<Omit<TeachingLog, 'id'>>) => void;
  onDeleteLog?: (logId: string) => void;
  onReflectWithAi: (log: TeachingLog) => void;
  onOpenCoachingRecords?: () => void;
}> = ({
  state,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
  onReflectWithAi,
  onOpenCoachingRecords,
}) => {
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logDate, setLogDate] = useState('');
  const [subject, setSubject] = useState('วิทยาศาสตร์ ป.5');
  const [grade, setGrade] = useState('ป.5/1');
  const [topic, setTopic] = useState('');
  const [method, setMethod] = useState(QUICK_METHODS[0]);
  const [engagementNote, setEngagementNote] = useState('นักเรียนมีส่วนร่วมและกล้าถามตอบมากขึ้น');
  const [whatWorked, setWhatWorked] = useState('');
  const [nextAdjustment, setNextAdjustment] = useState('');
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [linkedCoachingId, setLinkedCoachingId] = useState<string>('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'teaching_log' | 'coaching_reflection'>('all');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmDeleteLog, setConfirmDeleteLog] = useState<TeachingLog | null>(null);

  const coachingReflections = React.useMemo(
    () => state.coachingRecords.filter((rec) => Boolean(rec.teacherReflection)),
    [state.coachingRecords]
  );

  const selectedLinkedCoaching = React.useMemo(
    () => coachingReflections.find((rec) => rec.id === linkedCoachingId),
    [coachingReflections, linkedCoachingId]
  );

  const applyCoachingReflectionToForm = (recId: string) => {
    setLinkedCoachingId(recId);
    const rec = coachingReflections.find((r) => r.id === recId);
    if (!rec?.teacherReflection) return;
    const ref = rec.teacherReflection;
    if (rec.subjectGroup) setSubject(rec.subjectGroup);
    setTopic(rec.topic || '');
    const workedParts = [
      ref.receivedFromSupervision ? `สิ่งที่ได้รับจากการนิเทศ: ${ref.receivedFromSupervision}` : '',
      ref.learnedFromCoaching ? `สิ่งที่เรียนรู้จากการ Coaching: ${ref.learnedFromCoaching}` : '',
    ].filter(Boolean);
    setWhatWorked(workedParts.join('\n'));
    const nextParts = [
      ref.plannedImprovements ? `สิ่งที่จะนำไปปรับปรุง: ${ref.plannedImprovements}` : '',
      ref.learningDevelopmentApproach ? `แนวทางพัฒนาการสอน: ${ref.learningDevelopmentApproach}` : '',
    ].filter(Boolean);
    setNextAdjustment(nextParts.join('\n'));
    const evidenceParts = [
      ref.evidenceFileName || '',
      ref.evidenceNote || '',
      ref.evidenceLink || '',
    ].filter(Boolean);
    if (evidenceParts.length > 0) {
      setEvidenceTitle(evidenceParts.join(' · '));
    }
    setSavedNotice(`ดึงข้อมูลจากสะท้อนคิดหลังนิเทศ “${rec.topic}” แล้ว`);
    setTimeout(() => setSavedNotice(null), 3000);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetLogForm = () => {
    setEditingLogId(null);
    setLogDate('');
    setSubject('วิทยาศาสตร์ ป.5');
    setGrade('ป.5/1');
    setTopic('');
    setMethod(QUICK_METHODS[0]);
    setEngagementNote('นักเรียนมีส่วนร่วมและกล้าถามตอบมากขึ้น');
    setWhatWorked('');
    setNextAdjustment('');
    setEvidenceTitle('');
    setLinkedCoachingId('');
  };

  const handleStartEditLog = (log: TeachingLog) => {
    setEditingLogId(log.id);
    setLogDate(log.date);
    setSubject(log.subject);
    setGrade(log.grade);
    setTopic(log.topic);
    setMethod(log.method);
    setEngagementNote(log.engagementNote);
    setWhatWorked(log.whatWorked);
    setNextAdjustment(log.nextAdjustment);
    setEvidenceTitle(log.evidenceTitle || '');
    setLinkedCoachingId(log.linkedCoachingRecordId || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !whatWorked.trim()) return;
    const linkedMeta = selectedLinkedCoaching
      ? {
          linkedCoachingRecordId: selectedLinkedCoaching.id,
          linkedCoachingTopic: selectedLinkedCoaching.topic,
          linkedCoachingDate: selectedLinkedCoaching.date,
          linkedSupervisorName: selectedLinkedCoaching.supervisorName,
          linkedFormat: selectedLinkedCoaching.format,
        }
      : linkedCoachingId
        ? { linkedCoachingRecordId: linkedCoachingId }
        : {
            linkedCoachingRecordId: undefined,
            linkedCoachingTopic: undefined,
            linkedCoachingDate: undefined,
            linkedSupervisorName: undefined,
            linkedFormat: undefined,
          };

    if (editingLogId && onUpdateLog) {
      onUpdateLog(editingLogId, {
        date: logDate.trim() || undefined,
        subject: subject.trim(),
        grade: grade.trim(),
        topic: topic.trim(),
        method,
        engagementNote: engagementNote.trim(),
        whatWorked: whatWorked.trim(),
        nextAdjustment: nextAdjustment.trim() || 'คงรูปแบบกิจกรรมนี้และเพิ่มคำถามท้าทายความคิด',
        evidenceTitle: evidenceTitle.trim() || undefined,
        ...linkedMeta,
      });
      resetLogForm();
      setSavedNotice('แก้ไขบันทึกการสอนเรียบร้อยแล้ว');
      setTimeout(() => setSavedNotice(null), 3000);
      return;
    }

    onAddLog({
      subject: subject.trim(),
      grade: grade.trim(),
      topic: topic.trim(),
      method,
      engagementNote: engagementNote.trim(),
      whatWorked: whatWorked.trim(),
      nextAdjustment: nextAdjustment.trim() || 'คงรูปแบบกิจกรรมนี้และเพิ่มคำถามท้าทายความคิด',
      evidenceTitle: evidenceTitle.trim() || undefined,
      ...linkedMeta,
    });
    resetLogForm();
    setSavedNotice('บันทึกสำเร็จและอัปเดต Growth Passport แล้ว');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          บันทึกการสอนและสะท้อนคิด (Smart Reflection)
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          ออกแบบให้กรอกสั้นที่สุด เน้นสิ่งที่ค้นพบจากห้องเรียน ไม่เก็บข้อมูลส่วนบุคคลนักเรียน
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`rounded-2xl bg-white border p-5 space-y-4 ${
          editingLogId ? 'border-sky-300' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            {editingLogId
              ? 'แก้ไขบันทึกการสอนและสะท้อนคิด'
              : 'บันทึกคาบสอนใหม่ (ใช้เวลาไม่เกิน 1 นาที)'}
          </h2>
          {savedNotice && (
            <span className="text-xs font-semibold text-emerald-700">{savedNotice}</span>
          )}
        </div>

        {coachingReflections.length > 0 && (
          <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-teal-900 inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                ดึงและเชื่อมโยงข้อมูลจาก “สะท้อนคิดหลังรับการนิเทศ” (Coaching Record)
              </label>
              {linkedCoachingId && (
                <button
                  type="button"
                  onClick={() => setLinkedCoachingId('')}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  ล้างการเชื่อมโยง
                </button>
              )}
            </div>
            <select
              aria-label="เลือกบันทึกสะท้อนคิดหลังรับการนิเทศ"
              value={linkedCoachingId}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  setLinkedCoachingId('');
                  return;
                }
                applyCoachingReflectionToForm(val);
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-teal-200 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">-- เลือกสะท้อนคิดหลังรับการนิเทศเพื่อกรอกอัตโนมัติ (ไม่บังคับ) --</option>
              {coachingReflections.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.topic} · ศน. {rec.supervisorName} · {rec.teacherReflection?.updatedAt || rec.date}
                </option>
              ))}
            </select>
            {selectedLinkedCoaching && (
              <p className="text-[11px] text-teal-800">
                เชื่อมโยงกับ: <span className="font-semibold">{selectedLinkedCoaching.topic}</span> ({selectedLinkedCoaching.format} · ศน. {selectedLinkedCoaching.supervisorName} · วันที่ {selectedLinkedCoaching.date})
              </p>
            )}
          </div>
        )}

        <div className={`grid grid-cols-1 ${editingLogId ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
          {editingLogId && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันที่บันทึก</label>
              <input
                type="text"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">รายวิชา</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ชั้นเรียน</label>
            <input
              type="text"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">เรื่องที่สอน *</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="เช่น แรงและการเคลื่อนที่"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            แตะเลือกรูปแบบกิจกรรมที่ใช้
          </label>
          <div className="flex flex-wrap gap-2">
            {QUICK_METHODS.map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMethod(m)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  method === m
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              สิ่งที่ทำได้ดี / นักเรียนตอบสนองอย่างไร *
            </label>
            <textarea
              rows={2}
              required
              value={whatWorked}
              onChange={(e) => setWhatWorked(e.target.value)}
              placeholder="เช่น เด็กๆ สนุกกับการทดลองกลุ่มและช่วยกันอธิบายผล..."
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              สิ่งที่จะลองปรับในครั้งถัดไป
            </label>
            <textarea
              rows={2}
              value={nextAdjustment}
              onChange={(e) => setNextAdjustment(e.target.value)}
              placeholder="เช่น เพิ่มเวลาช่วงสรุปความคิดรวบยอด..."
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              การมีส่วนร่วมภาพรวมของห้องเรียน
            </label>
            <input
              type="text"
              value={engagementNote}
              onChange={(e) => setEngagementNote(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              แนบชื่อหลักฐาน/ผลงาน (ถ้ามี · ไม่ระบุชื่อนักเรียน)
            </label>
            <input
              type="text"
              value={evidenceTitle}
              onChange={(e) => setEvidenceTitle(e.target.value)}
              placeholder="เช่น ภาพบอร์ดสรุปกลุ่ม / ใบงาน 1 แผ่น"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {editingLogId && (
            <button
              type="button"
              onClick={resetLogForm}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              ยกเลิกการแก้ไข
            </button>
          )}
          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            {editingLogId ? 'บันทึกการแก้ไข' : 'บันทึกการสอนและสะท้อนคิด'}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            ประวัติการจัดการเรียนรู้ ({state.teachingLogs.length + coachingReflections.length} รายการ)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                id: 'all' as const,
                label: `ทั้งหมด (${state.teachingLogs.length + coachingReflections.length})`,
              },
              {
                id: 'teaching_log' as const,
                label: `บันทึกการสอน (${state.teachingLogs.length})`,
              },
              {
                id: 'coaching_reflection' as const,
                label: `สะท้อนคิดหลังนิเทศ (${coachingReflections.length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                  historyFilter === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {state.teachingLogs.length === 0 && coachingReflections.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            ยังไม่มีประวัติการสอนที่บันทึกไว้ — กรอกแบบฟอร์มด้านบนหรือบันทึกสะท้อนคิดหลังรับการนิเทศในหน้า Coaching Record
          </div>
        ) : (
          <div className="space-y-3">
            {/* Live-linked Post-Supervision Reflections from Coaching Record */}
            {(historyFilter === 'all' || historyFilter === 'coaching_reflection') &&
              coachingReflections.map((rec) => {
                const ref = rec.teacherReflection!;
                const asAiLog: TeachingLog = {
                  id: `ref_link_${rec.id}`,
                  date: ref.updatedAt || rec.date,
                  subject: rec.subjectGroup || 'การจัดการเรียนรู้',
                  grade: rec.schoolName || '-',
                  topic: rec.topic,
                  method: rec.format,
                  engagementNote: ref.receivedFromSupervision,
                  whatWorked: [ref.receivedFromSupervision, ref.learnedFromCoaching]
                    .filter(Boolean)
                    .join('\n'),
                  nextAdjustment: [ref.plannedImprovements, ref.learningDevelopmentApproach]
                    .filter(Boolean)
                    .join('\n'),
                  evidenceTitle: ref.evidenceFileName || ref.evidenceNote || ref.evidenceLink,
                };
                return (
                  <div
                    key={`linked_ref_${rec.id}`}
                    className="rounded-2xl bg-white border border-teal-200 p-5 space-y-3"
                  >
                    <div className="rounded-xl bg-teal-50/80 border border-teal-200/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CalendarClock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        ที่มา: บันทึกการนิเทศและ Coaching (สะท้อนคิดหลังรับการนิเทศ)
                      </span>
                      <span className="text-[11px] text-teal-800">
                        ศน. {rec.supervisorName} · {rec.format} · วันที่นิเทศ {rec.date}
                        {rec.schoolName ? ` · ${rec.schoolName}` : ''}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>สะท้อนคิดเมื่อ {ref.updatedAt || rec.date}</span>
                          {rec.subjectGroup && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-teal-700">{rec.subjectGroup}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>โดย {ref.submittedByName || rec.teacherName}</span>
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{rec.topic}</h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 self-start">
                        <button
                          type="button"
                          onClick={() => applyCoachingReflectionToForm(rec.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-100 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          นำไปกรอกฟอร์มด้านบน
                        </button>
                        <button
                          type="button"
                          onClick={() => onReflectWithAi(asAiLog)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Bot className="w-4 h-4" />
                          ให้ AI Coach ช่วยต่อยอด
                        </button>
                        {onOpenCoachingRecords && (
                          <button
                            type="button"
                            onClick={onOpenCoachingRecords}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            เปิดต้นทาง
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                      <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                        <p className="text-xs font-semibold text-emerald-800">
                          สิ่งที่ได้รับจากการนิเทศครั้งนี้
                        </p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                          {ref.receivedFromSupervision}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-100">
                        <p className="text-xs font-semibold text-sky-800">
                          สิ่งที่ได้เรียนรู้จากการ Coaching
                        </p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                          {ref.learnedFromCoaching}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-xs font-semibold text-slate-700">
                          สิ่งที่ตนเองจะนำไปปรับปรุง
                        </p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                          {ref.plannedImprovements}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-xs font-semibold text-slate-700">
                          แนวทางการพัฒนาการจัดการเรียนรู้
                        </p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                          {ref.learningDevelopmentApproach}
                        </p>
                      </div>
                    </div>

                    {ref.supportNeededFromSupervisor && (
                      <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-xs sm:text-sm">
                        <p className="text-xs font-semibold text-amber-800">
                          สิ่งที่ต้องการให้ศึกษานิเทศก์ช่วยเหลือเพิ่มเติม
                        </p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                          {ref.supportNeededFromSupervisor}
                        </p>
                      </div>
                    )}

                    {(ref.evidenceNote || ref.evidenceFileName || ref.evidenceLink) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">หลักฐานการนำไปใช้:</span>
                        {ref.evidenceFileName && <span>{ref.evidenceFileName}</span>}
                        {ref.evidenceNote && <span>{ref.evidenceNote}</span>}
                        {ref.evidenceLink && /^https?:\/\//i.test(ref.evidenceLink) && (
                          <a
                            href={ref.evidenceLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-700 hover:underline inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            เปิดลิงก์หลักฐาน
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Saved Teaching Logs */}
            {(historyFilter === 'all' || historyFilter === 'teaching_log') &&
              state.teachingLogs.map((log) => {
                const liveSource = log.linkedCoachingRecordId
                  ? state.coachingRecords.find((r) => r.id === log.linkedCoachingRecordId)
                  : undefined;
                return (
                  <div key={log.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5">
                    {(log.linkedCoachingRecordId || liveSource) && (
                      <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-900">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Link2 className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                          เชื่อมโยงจากสะท้อนคิดหลังรับการนิเทศ:{' '}
                          {liveSource?.topic || log.linkedCoachingTopic || 'บันทึก Coaching'}
                        </span>
                        <span className="text-sky-800">
                          ศน. {liveSource?.supervisorName || log.linkedSupervisorName || '-'} ·{' '}
                          {liveSource?.format || log.linkedFormat || ''} ·{' '}
                          {liveSource?.date || log.linkedCoachingDate || ''}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{log.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-sky-700">{log.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>{log.grade}</span>
                          <span aria-hidden="true">·</span>
                          <span>{log.method}</span>
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{log.topic}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => onReflectWithAi(log)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Bot className="w-4 h-4" />
                          ให้ AI Coach ช่วยต่อยอด
                        </button>
                        {onUpdateLog && (
                          <button
                            type="button"
                            onClick={() => handleStartEditLog(log)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            แก้ไข
                          </button>
                        )}
                        {onDeleteLog && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLog(log)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            ลบ
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                        <p className="text-xs font-semibold text-emerald-800">จุดเด่นที่เกิดขึ้น</p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">{log.whatWorked}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-xs font-semibold text-slate-700">แนวทางปรับครั้งถัดไป</p>
                        <p className="mt-1 text-slate-700 whitespace-pre-wrap">{log.nextAdjustment}</p>
                      </div>
                    </div>
                    {log.evidenceTitle && (
                      <p className="text-xs text-slate-500">
                        หลักฐานที่แนบ: <span className="font-medium text-slate-700">{log.evidenceTitle}</span>
                      </p>
                    )}
                  </div>
                );
              })}

            {historyFilter === 'teaching_log' && state.teachingLogs.length === 0 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-xs text-slate-500">
                ยังไม่มีบันทึกคาบสอนในหมวดนี้
              </div>
            )}
            {historyFilter === 'coaching_reflection' && coachingReflections.length === 0 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-xs text-slate-500">
                ยังไม่มีบันทึกสะท้อนคิดหลังรับการนิเทศจากหน้า Coaching Record
              </div>
            )}
          </div>
        )}
      </section>

      {confirmDeleteLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบบันทึกการสอนนี้?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบบันทึกเรื่อง “{confirmDeleteLog.topic}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteLog(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLog?.(confirmDeleteLog.id);
                  if (editingLogId === confirmDeleteLog.id) {
                    resetLogForm();
                  }
                  setConfirmDeleteLog(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบบันทึก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================
   08. Teacher Growth Passport & Portfolio Screen
   ========================================================= */
const QUICK_CERT_ISSUERS = [
  'สพฐ. / OBEC',
  'สพป. / สพม.',
  'คุรุสภา',
  'Thai MOOC',
  'เครือข่าย PLC โรงเรียน',
];

const QUICK_CERT_HOURS = [3, 6, 12, 20];

function formatIsoToThaiShortDate(isoDate: string): string {
  const months = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  const parsed = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
}

const MAX_CERT_PDF_BYTES = 600 * 1024;

function readPdfFileAsDataUrl(file: File): Promise<string> {
  if (file.size > MAX_CERT_PDF_BYTES) {
    return Promise.reject(
      new Error('ไฟล์ PDF มีขนาดใหญ่เกิน 600 KB กรุณาย่อขนาดไฟล์หรือบันทึกเป็นรูปภาพแทน')
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:application/pdf;base64,')) {
        reject(new Error('รูปแบบไฟล์ PDF ไม่ถูกต้อง กรุณาเลือกไฟล์ใหม่อีกครั้ง'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ PDF นี้ได้'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlobUrl(dataUrl: string, fallbackMime = 'application/octet-stream'): string | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
    const mimeType = mimeMatch?.[1] || fallbackMime;
    const base64 = dataUrl.slice(commaIdx + 1);
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function pdfDataUrlToBlobUrl(dataUrl: string): string | null {
  return dataUrlToBlobUrl(dataUrl, 'application/pdf');
}

function triggerDataUrlDownload(dataUrl: string, fileName: string, fallbackMime?: string) {
  const blobUrl = dataUrlToBlobUrl(dataUrl, fallbackMime);
  const link = document.createElement('a');
  link.href = blobUrl || dataUrl;
  link.download = fileName || 'attachment';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (blobUrl) {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  }
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MAX_INLINE_PORTFOLIO_BYTES = 700 * 1024;

type PreparedPortfolioAttachment = {
  dataUrl?: string;
  rawFile?: File;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

async function readPortfolioAttachmentFile(file: File): Promise<PreparedPortfolioAttachment> {
  const isCompressibleImage =
    file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';
  if (isCompressibleImage) {
    const dataUrl = await processImageForPdpa(file);
    return {
      dataUrl,
      fileName: file.name,
      mimeType: 'image/jpeg',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };
  }

  if (file.size <= MAX_INLINE_PORTFOLIO_BYTES) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.startsWith('data:')) {
          reject(new Error('ไม่สามารถอ่านไฟล์นี้ได้ กรุณาลองใหม่อีกครั้ง'));
          return;
        }
        resolve({
          dataUrl: result,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });
      };
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์นี้ได้'));
      reader.readAsDataURL(file);
    });
  }

  if (file.size <= MAX_PORTFOLIO_CHUNKED_FILE_BYTES) {
    return {
      rawFile: file,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
    };
  }

  throw new Error('ไฟล์มีขนาดใหญ่เกิน 20 MB กรุณาย่อขนาดไฟล์หรือเลือกไฟล์ที่ขนาดเล็กลง');
}

export const GrowthPassportScreen: React.FC<{
  state: ScoachState;
  currentUserName?: string;
  onAddPortfolio: (
    item: Omit<PortfolioItem, 'id' | 'date'>,
    chunkedFile?: File,
    onProgress?: (percent: number) => void
  ) => Promise<void> | void;
  onUpdatePortfolio?: (
    itemId: string,
    updates: Partial<Omit<PortfolioItem, 'id'>>,
    options?: { chunkedFile?: File; onProgress?: (percent: number) => void; removeAttachment?: boolean }
  ) => Promise<void> | void;
  onDeletePortfolio?: (itemId: string) => Promise<void> | void;
  onLoadPortfolioAttachment?: (item: PortfolioItem) => Promise<string | null>;
  onAddCertificate: (cert: Omit<CertificateItem, 'id'>) => void;
  onUpdateCertificate?: (certId: string, updates: Partial<Omit<CertificateItem, 'id'>>) => void;
  onDeleteCertificate?: (certId: string) => void;
}> = ({
  state,
  currentUserName,
  onAddPortfolio,
  onUpdatePortfolio,
  onDeletePortfolio,
  onLoadPortfolioAttachment,
  onAddCertificate,
  onUpdateCertificate,
  onDeleteCertificate,
}) => {
  const [showAddPort, setShowAddPort] = useState(false);
  const [editingPortId, setEditingPortId] = useState<string | null>(null);
  const [portTitle, setPortTitle] = useState('');
  const [portCat, setPortCat] = useState<PortfolioItem['category']>('แผนการสอน');
  const [portDate, setPortDate] = useState('');
  const [portNote, setPortNote] = useState('');
  const [portAttachment, setPortAttachment] = useState<PreparedPortfolioAttachment | null>(null);
  const [existingPortFileLabel, setExistingPortFileLabel] = useState<string | null>(null);
  const [removeExistingPortFile, setRemoveExistingPortFile] = useState(false);
  const [portFileError, setPortFileError] = useState<string | null>(null);
  const [portUploading, setPortUploading] = useState(false);
  const [portSubmitting, setPortSubmitting] = useState(false);
  const [portSubmitProgress, setPortSubmitProgress] = useState<number | null>(null);
  const [portSubmitError, setPortSubmitError] = useState<string | null>(null);
  const [confirmDeletePortItem, setConfirmDeletePortItem] = useState<PortfolioItem | null>(null);
  const [deletingPortId, setDeletingPortId] = useState<string | null>(null);
  const [previewPortItem, setPreviewPortItem] = useState<PortfolioItem | null>(null);
  const [previewPortBlobUrl, setPreviewPortBlobUrl] = useState<string | null>(null);
  const [previewPortLoading, setPreviewPortLoading] = useState(false);
  const [previewPortError, setPreviewPortError] = useState<string | null>(null);
  const [downloadingPortId, setDownloadingPortId] = useState<string | null>(null);

  const [showAddCert, setShowAddCert] = useState(false);
  const [editingCertId, setEditingCertId] = useState<string | null>(null);
  const [certTitle, setCertTitle] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certHours, setCertHours] = useState<number>(6);
  const [certDateIso, setCertDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [certDisplayDate, setCertDisplayDate] = useState('');
  const [showCertOptional, setShowCertOptional] = useState(false);
  const [certDesc, setCertDesc] = useState('');
  const [certImageDataUrl, setCertImageDataUrl] = useState<string | undefined>(undefined);
  const [certPdfDataUrl, setCertPdfDataUrl] = useState<string | undefined>(undefined);
  const [certPdfFileName, setCertPdfFileName] = useState<string | undefined>(undefined);
  const [certFileError, setCertFileError] = useState<string | null>(null);
  const [certUploading, setCertUploading] = useState(false);
  const [confirmDeleteCertItem, setConfirmDeleteCertItem] = useState<CertificateItem | null>(null);

  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [selectedPdfBlobUrl, setSelectedPdfBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCert?.pdfDataUrl) {
      setSelectedPdfBlobUrl(null);
      return;
    }
    const url = pdfDataUrlToBlobUrl(selectedCert.pdfDataUrl);
    setSelectedPdfBlobUrl(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [selectedCert]);

  useEffect(() => {
    if (!previewPortItem) {
      setPreviewPortBlobUrl(null);
      setPreviewPortLoading(false);
      setPreviewPortError(null);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;
    setPreviewPortError(null);

    if (previewPortItem.attachmentDataUrl) {
      const isPdf =
        previewPortItem.attachmentMimeType === 'application/pdf' ||
        previewPortItem.attachmentFileName?.toLowerCase().endsWith('.pdf') ||
        previewPortItem.attachmentDataUrl.startsWith('data:application/pdf');
      if (isPdf) {
        createdObjectUrl = pdfDataUrlToBlobUrl(previewPortItem.attachmentDataUrl);
        setPreviewPortBlobUrl(createdObjectUrl);
      } else {
        setPreviewPortBlobUrl(previewPortItem.attachmentDataUrl);
      }
      setPreviewPortLoading(false);
      return () => {
        if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
      };
    }

    if (
      previewPortItem.attachmentChunkCount &&
      previewPortItem.attachmentChunkCount > 0 &&
      onLoadPortfolioAttachment
    ) {
      setPreviewPortLoading(true);
      setPreviewPortBlobUrl(null);
      onLoadPortfolioAttachment(previewPortItem)
        .then((url) => {
          if (cancelled) {
            if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
            return;
          }
          if (url && url.startsWith('blob:')) createdObjectUrl = url;
          setPreviewPortBlobUrl(url);
        })
        .catch((err) => {
          if (!cancelled) {
            setPreviewPortError(
              err instanceof Error ? err.message : 'ไม่สามารถโหลดไฟล์ตัวอย่างได้'
            );
          }
        })
        .finally(() => {
          if (!cancelled) setPreviewPortLoading(false);
        });
    }

    return () => {
      cancelled = true;
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
    };
  }, [previewPortItem, onLoadPortfolioAttachment]);

  const learningActivitiesCount = state.teachingLogs.length + state.coachingRecords.length;
  const portfolioCount = state.portfolioItems.length;
  const certCount = state.certificates.length;

  const resetPortForm = () => {
    setEditingPortId(null);
    setPortTitle('');
    setPortCat('แผนการสอน');
    setPortDate('');
    setPortNote('');
    setPortAttachment(null);
    setExistingPortFileLabel(null);
    setRemoveExistingPortFile(false);
    setPortFileError(null);
    setPortSubmitError(null);
  };

  const handleStartEditPortfolio = (item: PortfolioItem) => {
    setEditingPortId(item.id);
    setPortTitle(item.title);
    setPortCat(item.category);
    setPortDate(item.date);
    setPortNote(item.note);
    setPortAttachment(null);
    const hasFile = Boolean(
      item.attachmentDataUrl || (item.attachmentChunkCount && item.attachmentChunkCount > 0)
    );
    setExistingPortFileLabel(
      hasFile
        ? `${item.attachmentFileName || 'ไฟล์แนบผลงาน'}${
            item.attachmentSizeBytes ? ` (${formatFileSize(item.attachmentSizeBytes)})` : ''
          }`
        : null
    );
    setRemoveExistingPortFile(false);
    setPortFileError(null);
    setPortSubmitError(null);
    setShowAddPort(true);
  };

  const handlePortAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPortFileError(null);
    setPortSubmitError(null);
    setPortUploading(true);
    try {
      const attached = await readPortfolioAttachmentFile(file);
      setPortAttachment(attached);
      setRemoveExistingPortFile(false);
    } catch (err) {
      setPortFileError(err instanceof Error ? err.message : 'ไม่สามารถแนบไฟล์ได้');
    } finally {
      setPortUploading(false);
      e.target.value = '';
    }
  };

  const handleAddPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portTitle.trim() || portSubmitting || portUploading) return;
    setPortSubmitError(null);
    setPortSubmitting(true);
    setPortSubmitProgress(portAttachment?.rawFile ? 0 : null);
    try {
      if (editingPortId && onUpdatePortfolio) {
        await onUpdatePortfolio(
          editingPortId,
          {
            title: portTitle.trim(),
            category: portCat,
            date: portDate.trim() || undefined,
            note: portNote.trim() || 'จัดเก็บเพื่อต่อยอดการเรียนรู้ของตนเอง',
            ...(portAttachment
              ? {
                  ...(portAttachment.dataUrl ? { attachmentDataUrl: portAttachment.dataUrl } : {}),
                  attachmentFileName: portAttachment.fileName,
                  attachmentMimeType: portAttachment.mimeType,
                  attachmentSizeBytes: portAttachment.sizeBytes,
                }
              : {}),
          },
          {
            chunkedFile: portAttachment?.rawFile,
            onProgress: (pct) => setPortSubmitProgress(pct),
            removeAttachment: removeExistingPortFile && !portAttachment,
          }
        );
      } else {
        await onAddPortfolio(
          {
            title: portTitle.trim(),
            category: portCat,
            note: portNote.trim() || 'จัดเก็บเพื่อต่อยอดการเรียนรู้ของตนเอง',
            ...(portAttachment
              ? {
                  ...(portAttachment.dataUrl ? { attachmentDataUrl: portAttachment.dataUrl } : {}),
                  attachmentFileName: portAttachment.fileName,
                  attachmentMimeType: portAttachment.mimeType,
                  attachmentSizeBytes: portAttachment.sizeBytes,
                }
              : {}),
          },
          portAttachment?.rawFile,
          (pct) => setPortSubmitProgress(pct)
        );
      }
      resetPortForm();
      setShowAddPort(false);
    } catch (err) {
      setPortSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์และบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setPortSubmitting(false);
      setPortSubmitProgress(null);
    }
  };

  const handleDownloadPortfolioItem = async (item: PortfolioItem) => {
    if (item.attachmentDataUrl) {
      triggerDataUrlDownload(
        item.attachmentDataUrl,
        item.attachmentFileName || `${item.title}.bin`,
        item.attachmentMimeType
      );
      return;
    }
    if (!onLoadPortfolioAttachment) return;
    setDownloadingPortId(item.id);
    try {
      const blobUrl = await onLoadPortfolioAttachment(item);
      if (!blobUrl) return;
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = item.attachmentFileName || `${item.title}.bin`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (blobUrl.startsWith('blob:')) {
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      }
    } catch (err) {
      console.error('Failed to download portfolio attachment:', err);
    } finally {
      setDownloadingPortId(null);
    }
  };

  const resetCertForm = () => {
    setEditingCertId(null);
    setCertTitle('');
    setCertIssuer('');
    setCertHours(6);
    setCertDateIso(new Date().toISOString().slice(0, 10));
    setCertDisplayDate('');
    setCertDesc('');
    setCertImageDataUrl(undefined);
    setCertPdfDataUrl(undefined);
    setCertPdfFileName(undefined);
    setCertFileError(null);
    setShowCertOptional(false);
  };

  const handleStartEditCertificate = (cert: CertificateItem) => {
    setEditingCertId(cert.id);
    setCertTitle(cert.title);
    setCertIssuer(cert.issuer);
    setCertHours(cert.hours);
    setCertDisplayDate(cert.date);
    setCertDesc(cert.description || '');
    setShowCertOptional(Boolean(cert.description));
    setCertImageDataUrl(cert.imageDataUrl);
    setCertPdfDataUrl(cert.pdfDataUrl);
    setCertPdfFileName(cert.pdfFileName);
    setCertFileError(null);
    setSelectedCert(null);
    setShowAddCert(true);
  };

  const handleCertAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCertFileError(null);
    setCertUploading(true);
    try {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        const pdfUrl = await readPdfFileAsDataUrl(file);
        setCertPdfDataUrl(pdfUrl);
        setCertPdfFileName(file.name);
        setCertImageDataUrl(undefined);
      } else {
        const dataUrl = await processImageForPdpa(file);
        setCertImageDataUrl(dataUrl);
        setCertPdfDataUrl(undefined);
        setCertPdfFileName(undefined);
      }
    } catch (err) {
      setCertFileError(err instanceof Error ? err.message : 'ไม่สามารถแนบไฟล์ได้');
    } finally {
      setCertUploading(false);
      e.target.value = '';
    }
  };

  const handleAddCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certTitle.trim() || !certIssuer.trim()) return;
    if (editingCertId && onUpdateCertificate) {
      onUpdateCertificate(editingCertId, {
        title: certTitle.trim(),
        issuer: certIssuer.trim(),
        date: certDisplayDate.trim() || formatIsoToThaiShortDate(certDateIso),
        hours: Math.max(0, Number(certHours) || 0),
        description:
          certDesc.trim() ||
          'บันทึกเกียรติบัตรพัฒนาวิชาชีพจากหน่วยงานภายนอกเพื่อสะท้อนการเรียนรู้ต่อเนื่อง',
        imageDataUrl: certImageDataUrl,
        pdfDataUrl: certPdfDataUrl,
        pdfFileName: certPdfDataUrl ? certPdfFileName : undefined,
      });
    } else {
      onAddCertificate({
        title: certTitle.trim(),
        issuer: certIssuer.trim(),
        date: formatIsoToThaiShortDate(certDateIso),
        hours: Math.max(0, Number(certHours) || 0),
        description:
          certDesc.trim() ||
          'บันทึกเกียรติบัตรพัฒนาวิชาชีพจากหน่วยงานภายนอกเพื่อสะท้อนการเรียนรู้ต่อเนื่อง',
        source: 'external',
        ...(certImageDataUrl ? { imageDataUrl: certImageDataUrl } : {}),
        ...(certPdfDataUrl ? { pdfDataUrl: certPdfDataUrl, pdfFileName: certPdfFileName } : {}),
      });
    }
    resetCertForm();
    setShowAddCert(false);
  };

  return (
    <div className="space-y-6">
      {/* Passport Hero Summary matching Example Screen 3 */}
      <section className="rounded-2xl bg-gradient-to-br from-sky-600 to-emerald-600 p-5 sm:p-6 text-white">
        <p className="text-xs font-medium text-sky-100">Teacher Growth Passport</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">เส้นทางการเติบโตของฉัน</h1>
        <p className="mt-1 text-sm text-sky-50">
          บันทึกความสำเร็จ ประสบการณ์ และสิ่งที่ได้เรียนรู้ (ไม่ใช่คะแนนจัดอันดับหรือผลประเมิน)
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 text-center">
            <div className="text-2xl sm:text-3xl font-bold tabular-nums">
              {String(learningActivitiesCount).padStart(2, '0')}
            </div>
            <div className="text-xs text-sky-50 mt-0.5">กิจกรรมเรียนรู้</div>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 text-center">
            <div className="text-2xl sm:text-3xl font-bold tabular-nums">
              {String(portfolioCount).padStart(2, '0')}
            </div>
            <div className="text-xs text-sky-50 mt-0.5">ผลงาน</div>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 text-center">
            <div className="text-2xl sm:text-3xl font-bold tabular-nums">
              {String(certCount).padStart(2, '0')}
            </div>
            <div className="text-xs text-sky-50 mt-0.5">เกียรติบัตร</div>
          </div>
        </div>
      </section>

      {/* Growth Milestones */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">
          หมุดหมายการเติบโตทางวิชาชีพ
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              title: 'นักออกแบบการเรียนรู้',
              status: state.teachingLogs.length >= 1 ? 'สำเร็จ' : 'เริ่มต้นพัฒนา',
              detail: 'ออกแบบและทดลองสอน Active Learning พร้อมบันทึกหลังสอน',
              done: state.teachingLogs.length >= 1,
            },
            {
              title: 'นักสร้างสรรค์นวัตกรรม',
              status: state.portfolioItems.length >= 1 ? 'สำเร็จ' : 'เริ่มต้นพัฒนา',
              detail: 'รวบรวมสื่อและใบงานลดภาระครูในแฟ้มผลงาน',
              done: state.portfolioItems.length >= 1,
            },
            {
              title: 'เพื่อนคู่คิด PLC',
              status:
                currentUserName &&
                state.plcPosts.some((p) => p.author === currentUserName)
                  ? 'สำเร็จ'
                  : 'เริ่มต้นพัฒนา',
              detail: 'แบ่งปันแนวปฏิบัติที่ดีและให้กำลังใจเพื่อนครูในวง PLC',
              done: Boolean(
                currentUserName &&
                  state.plcPosts.some((p) => p.author === currentUserName)
              ),
            },
          ].map((badge) => (
            <div
              key={badge.title}
              className={`rounded-2xl border p-4 ${
                badge.done
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Award
                  className={`w-5 h-5 ${badge.done ? 'text-emerald-600' : 'text-sky-600'}`}
                />
                <span
                  className={`text-xs font-semibold ${
                    badge.done ? 'text-emerald-700' : 'text-sky-700'
                  }`}
                >
                  {badge.status}
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">{badge.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{badge.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Digital Portfolio */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900">แฟ้มสะสมผลงานดิจิทัล</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showAddPort) {
                resetPortForm();
                setShowAddPort(false);
              } else {
                resetPortForm();
                setShowAddPort(true);
              }
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            เพิ่มผลงาน
          </button>
        </div>

        {showAddPort && (
          <form onSubmit={handleAddPortfolio} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingPortId ? 'แก้ไขรายการผลงานในแฟ้มดิจิทัล' : 'เพิ่มผลงานลงแฟ้มดิจิทัล'}
            </h3>
            <div className={`grid grid-cols-1 ${editingPortId ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
              <input
                type="text"
                required
                value={portTitle}
                onChange={(e) => setPortTitle(e.target.value)}
                placeholder="ชื่อผลงาน / สื่อ / แผนการสอน"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <select
                value={portCat}
                onChange={(e) => setPortCat(e.target.value as PortfolioItem['category'])}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="แผนการสอน">แผนการสอน</option>
                <option value="สื่อและนวัตกรรม">สื่อและนวัตกรรม</option>
                <option value="บันทึกสะท้อนคิด">บันทึกสะท้อนคิด</option>
                <option value="ชิ้นงานนักเรียน (ไม่ระบุตัวตน)">ชิ้นงานนักเรียน (ไม่ระบุตัวตน)</option>
              </select>
              {editingPortId && (
                <input
                  type="text"
                  value={portDate}
                  onChange={(e) => setPortDate(e.target.value)}
                  placeholder="วันที่บันทึก"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              )}
            </div>
            <input
              type="text"
              value={portNote}
              onChange={(e) => setPortNote(e.target.value)}
              placeholder="คำอธิบายสั้นๆ เกี่ยวกับคุณค่าของผลงานนี้"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                แนบไฟล์ผลงาน (รูปภาพ, PDF หรือไฟล์อื่นๆ ทุกประเภท · ไม่บังคับ)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer inline-flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-sky-600" />
                  <span>
                    {portUploading
                      ? 'กำลังเตรียมไฟล์...'
                      : 'เลือกไฟล์แนบ (รูปภาพ, PDF, Word, PowerPoint, ฯลฯ)'}
                  </span>
                  <input
                    type="file"
                    onChange={handlePortAttachmentChange}
                    disabled={portUploading}
                    className="hidden"
                  />
                </label>

                {portAttachment ? (
                  <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-sky-200">
                    {portAttachment.dataUrl && portAttachment.mimeType.startsWith('image/') ? (
                      <img
                        src={portAttachment.dataUrl}
                        alt={portAttachment.fileName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-12 object-cover rounded-lg border border-slate-200"
                      />
                    ) : portAttachment.mimeType === 'application/pdf' ||
                      portAttachment.fileName.toLowerCase().endsWith('.pdf') ? (
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Paperclip className="w-4 h-4 text-sky-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 max-w-[180px] truncate">
                        {portAttachment.fileName}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {formatFileSize(portAttachment.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPortAttachment(null)}
                      disabled={portSubmitting}
                      className="text-xs text-red-600 hover:underline ml-1 disabled:opacity-50"
                    >
                      ลบ
                    </button>
                  </div>
                ) : (
                  existingPortFileLabel &&
                  !removeExistingPortFile && (
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-emerald-200 text-xs">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="max-w-[200px] truncate text-slate-800">
                        ไฟล์เดิม: {existingPortFileLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRemoveExistingPortFile(true)}
                        className="text-red-600 hover:underline ml-1"
                      >
                        ลบไฟล์เดิม
                      </button>
                    </div>
                  )
                )}

                {portFileError && (
                  <span className="text-xs text-red-600">{portFileError}</span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                รองรับรูปภาพ (บีบอัดอัตโนมัติ จากต้นฉบับสูงสุด 25 MB), ไฟล์ PDF, เอกสาร และไฟล์อื่นๆ ทุกประเภท ขนาดสูงสุด 20 MB
              </p>
            </div>

            {portSubmitError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {portSubmitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              {portSubmitting && portSubmitProgress !== null && (
                <span className="text-xs text-sky-700 font-medium mr-auto">
                  กำลังอัปโหลดไฟล์... {portSubmitProgress}%
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  resetPortForm();
                  setShowAddPort(false);
                }}
                disabled={portSubmitting}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium disabled:opacity-60"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={portUploading || portSubmitting}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                {portSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {portSubmitting
                  ? portSubmitProgress !== null
                    ? `กำลังอัปโหลด ${portSubmitProgress}%`
                    : 'กำลังบันทึก...'
                  : editingPortId
                    ? 'บันทึกการแก้ไขผลงาน'
                    : 'บันทึกเข้าแฟ้ม'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {state.portfolioItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              ยังไม่มีผลงานในแฟ้มสะสมผลงานของคุณ — กด “เพิ่มผลงาน” เพื่อจัดเก็บผลงานชิ้นแรก
            </p>
          ) : (
            state.portfolioItems.map((item) => {
              const hasAttachment = Boolean(
                item.attachmentDataUrl || (item.attachmentChunkCount && item.attachmentChunkCount > 0)
              );
              const isImg =
                hasAttachment &&
                (item.attachmentMimeType?.startsWith('image/') ||
                  item.attachmentDataUrl?.startsWith('data:image/'));
              const isPdf =
                hasAttachment &&
                (item.attachmentMimeType === 'application/pdf' ||
                  item.attachmentFileName?.toLowerCase().endsWith('.pdf') ||
                  item.attachmentDataUrl?.startsWith('data:application/pdf'));

              return (
                <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.date}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onUpdatePortfolio && (
                        <button
                          type="button"
                          onClick={() => handleStartEditPortfolio(item)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          แก้ไข
                        </button>
                      )}
                      {onDeletePortfolio && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePortItem(item)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600">{item.note}</p>

                  {hasAttachment && (
                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      {isImg && item.attachmentDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewPortItem(item)}
                          className="rounded-xl overflow-hidden border border-slate-200 hover:border-sky-300 transition-colors"
                        >
                          <img
                            src={item.attachmentDataUrl}
                            alt={item.attachmentFileName || item.title}
                            referrerPolicy="no-referrer"
                            className="h-14 w-20 object-cover"
                          />
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                        {isPdf ? (
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : isImg ? (
                          <ImagePlus className="w-4 h-4 text-sky-600 shrink-0" />
                        ) : (
                          <Paperclip className="w-4 h-4 text-sky-600 shrink-0" />
                        )}
                        <span className="text-xs font-medium text-slate-700 max-w-[200px] truncate">
                          {item.attachmentFileName || 'ไฟล์แนบผลงาน'}
                        </span>
                        {item.attachmentSizeBytes ? (
                          <span className="text-[11px] text-slate-400">
                            ({formatFileSize(item.attachmentSizeBytes)})
                          </span>
                        ) : null}

                        {(isImg || isPdf) && (
                          <button
                            type="button"
                            onClick={() => setPreviewPortItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            ดูตัวอย่าง
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadPortfolioItem(item)}
                          disabled={downloadingPortId === item.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-60"
                        >
                          {downloadingPortId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          {downloadingPortId === item.id ? 'กำลังเตรียม...' : 'ดาวน์โหลด'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Certificates */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900">
              เกียรติบัตรและการยกย่องการพัฒนา
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showAddCert) {
                resetCertForm();
                setShowAddCert(false);
              } else {
                resetCertForm();
                setShowAddCert(true);
              }
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            เพิ่มเกียรติบัตร
          </button>
        </div>

        {showAddCert && (
          <form
            onSubmit={handleAddCertificate}
            className="p-4 rounded-xl bg-slate-50 border border-emerald-200 space-y-3.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingCertId ? 'แก้ไขข้อมูลเกียรติบัตร' : 'บันทึกเกียรติบัตรภายนอก'}
              </h3>
              <span className="text-[11px] text-emerald-700 font-medium">
                กรอกแค่ 2 ช่องหลักก็บันทึกได้ทันที
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อเกียรติบัตร / หลักสูตรที่อบรม *
                </label>
                <input
                  type="text"
                  required
                  value={certTitle}
                  onChange={(e) => setCertTitle(e.target.value)}
                  placeholder="เช่น อบรมการจัดการเรียนรู้ Active Learning"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หน่วยงานผู้ออกเกียรติบัตร *
                </label>
                <input
                  type="text"
                  required
                  value={certIssuer}
                  onChange={(e) => setCertIssuer(e.target.value)}
                  placeholder="พิมพ์ชื่อหน่วยงาน หรือแตะเลือกด้านล่าง"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_CERT_ISSUERS.map((issuerPreset) => (
                    <button
                      type="button"
                      key={issuerPreset}
                      onClick={() => setCertIssuer(issuerPreset)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                        certIssuer === issuerPreset
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:border-emerald-300'
                      }`}
                    >
                      {issuerPreset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  จำนวนชั่วโมงพัฒนา (แตะเลือกไว)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_CERT_HOURS.map((hrs) => (
                    <button
                      type="button"
                      key={hrs}
                      onClick={() => setCertHours(hrs)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        certHours === hrs
                          ? 'bg-sky-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-300'
                      }`}
                    >
                      {hrs} ชม.
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={certHours}
                    onChange={(e) => setCertHours(Math.max(0, Number(e.target.value)))}
                    aria-label="ระบุจำนวนชั่วโมงเอง"
                    className="w-20 min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-sm text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingCertId ? 'วันที่ได้รับเกียรติบัตร' : 'วันที่ได้รับ (ค่าเริ่มต้นคือวันนี้)'}
                </label>
                {editingCertId ? (
                  <input
                    type="text"
                    value={certDisplayDate}
                    onChange={(e) => setCertDisplayDate(e.target.value)}
                    placeholder="เช่น 17 ธ.ค. 2569"
                    className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                ) : (
                  <input
                    type="date"
                    value={certDateIso}
                    onChange={(e) => setCertDateIso(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                แนบไฟล์เกียรติบัตร (รูปภาพ หรือ PDF · ไม่บังคับ)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer inline-flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-sky-600" />
                  <span>
                    {certUploading
                      ? 'กำลังเตรียมไฟล์...'
                      : 'เลือกรูปภาพ (JPG/PNG) หรือ ไฟล์ PDF'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                    onChange={handleCertAttachmentChange}
                    disabled={certUploading}
                    className="hidden"
                  />
                </label>

                {certImageDataUrl && (
                  <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                    <img
                      src={certImageDataUrl}
                      alt="ตัวอย่างรูปเกียรติบัตร"
                      referrerPolicy="no-referrer"
                      className="h-9 w-12 object-cover rounded-lg border border-slate-200"
                    />
                    <span className="text-xs text-emerald-700 font-medium">แนบรูปแล้ว</span>
                    <button
                      type="button"
                      onClick={() => setCertImageDataUrl(undefined)}
                      className="text-xs text-red-600 hover:underline ml-1"
                    >
                      ลบ
                    </button>
                  </div>
                )}

                {certPdfDataUrl && (
                  <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-200">
                    <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs text-slate-800 font-medium max-w-[180px] truncate">
                      {certPdfFileName || 'certificate.pdf'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCertPdfDataUrl(undefined);
                        setCertPdfFileName(undefined);
                      }}
                      className="text-xs text-red-600 hover:underline ml-1"
                    >
                      ลบ
                    </button>
                  </div>
                )}

                {certFileError && (
                  <span className="text-xs text-red-600">{certFileError}</span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                รองรับไฟล์รูปภาพ (บีบอัดอัตโนมัติ) และไฟล์ PDF ขนาดไม่เกิน 600 KB
              </p>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowCertOptional((v) => !v)}
                className="text-xs font-medium text-sky-700 hover:text-sky-800 flex items-center gap-1"
              >
                {showCertOptional ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                เพิ่มเติม: บันทึกสั้นๆ สิ่งที่ได้เรียนรู้ (ไม่บังคับ)
              </button>

              {showCertOptional && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-200/70">
                  <input
                    type="text"
                    value={certDesc}
                    onChange={(e) => setCertDesc(e.target.value)}
                    placeholder="สิ่งที่ได้เรียนรู้ หรือแนวทางนำไปปรับใช้ในห้องเรียน (ไม่บังคับ)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  resetCertForm();
                  setShowAddCert(false);
                }}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={certUploading}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
              >
                {editingCertId ? 'บันทึกการแก้ไขเกียรติบัตร' : 'บันทึกเกียรติบัตร'}
              </button>
            </div>
          </form>
        )}

        {state.certificates.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            ยังไม่มีเกียรติบัตรในระบบ — กด “เพิ่มเกียรติบัตร” หรือสะสมจากกิจกรรมพัฒนาและวง PLC
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.certificates.map((cert) => (
              <div
                key={cert.id}
                className="rounded-2xl border border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors flex flex-col justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCert(cert)}
                  className="text-left w-full"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 gap-2">
                    <span>
                      {cert.date}
                      {cert.source === 'external' ? ' · ภายนอก' : ''}
                    </span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      {cert.hours} ชั่วโมงพัฒนา
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900">{cert.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{cert.issuer}</p>
                </button>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCert(cert)}
                      className="font-semibold text-sky-700 hover:underline"
                    >
                      ดูเกียรติบัตร
                    </button>
                    {cert.pdfDataUrl ? (
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-emerald-600" />
                        PDF
                      </span>
                    ) : cert.imageDataUrl ? (
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
                        รูปภาพ
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onUpdateCertificate && (
                      <button
                        type="button"
                        onClick={() => handleStartEditCertificate(cert)}
                        className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        แก้ไข
                      </button>
                    )}
                    {onDeleteCertificate && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCertItem(cert)}
                        className="min-h-[30px] px-2 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        ลบ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Certificate Modal */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 relative text-center max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedCert(null)}
              aria-label="ปิดหน้าต่าง"
              className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Award className="w-8 h-8" />
            </div>
            <p className="mt-4 text-xs font-semibold text-sky-700">
              {selectedCert.source === 'external'
                ? 'เกียรติบัตรพัฒนาวิชาชีพ (หน่วยงานภายนอก)'
                : 'เกียรติบัตรรับรองการพัฒนาวิชาชีพเชิงบวก'}
            </p>
            <h3 className="mt-2 text-lg font-bold text-slate-900 text-balance">
              {selectedCert.title}
            </h3>
            <p className="mt-2 text-sm text-slate-600">{selectedCert.description}</p>

            {selectedCert.imageDataUrl && (
              <div className="mt-4 space-y-2">
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                  <img
                    src={selectedCert.imageDataUrl}
                    alt={selectedCert.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-64 object-contain mx-auto"
                  />
                </div>
                <a
                  href={selectedCert.imageDataUrl}
                  download={`${selectedCert.title.slice(0, 40) || 'certificate'}.jpg`}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  ดาวน์โหลดรูปเกียรติบัตร
                </a>
              </div>
            )}

            {selectedCert.pdfDataUrl && (
              <div className="mt-4 space-y-2.5 text-left">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {selectedCert.pdfFileName || 'เกียรติบัตร.pdf'}
                    </span>
                  </div>
                  {selectedPdfBlobUrl && (
                    <a
                      href={selectedPdfBlobUrl}
                      download={selectedCert.pdfFileName || 'certificate.pdf'}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      ดาวน์โหลด PDF
                    </a>
                  )}
                </div>
                {selectedPdfBlobUrl && (
                  <iframe
                    src={selectedPdfBlobUrl}
                    title={selectedCert.title}
                    className="w-full h-72 rounded-xl border border-slate-200 bg-white"
                  />
                )}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
              <p>
                ออกให้แก่:{' '}
                <strong className="text-slate-900">{currentUserName || 'ผู้ใช้งาน S-COACH AI'}</strong>
              </p>
              <p>หน่วยงาน: {selectedCert.issuer}</p>
              <p>วันที่มอบ: {selectedCert.date} · จำนวน {selectedCert.hours} ชั่วโมง</p>
            </div>
          </div>
        </div>
      )}

      {/* Portfolio Attachment Preview Modal */}
      {previewPortItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 relative max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 pr-10">
              <div>
                <p className="text-xs font-semibold text-sky-700">{previewPortItem.category}</p>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {previewPortItem.title}
                </h3>
                {previewPortItem.attachmentFileName && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {previewPortItem.attachmentFileName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewPortItem(null)}
                aria-label="ปิดหน้าต่าง"
                className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewPortLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                <span className="text-xs">กำลังโหลดไฟล์...</span>
              </div>
            ) : previewPortError ? (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                {previewPortError}
              </p>
            ) : (
              <>
                {(previewPortItem.attachmentMimeType?.startsWith('image/') ||
                  previewPortItem.attachmentDataUrl?.startsWith('data:image/')) &&
                  previewPortBlobUrl && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                      <img
                        src={previewPortBlobUrl}
                        alt={previewPortItem.attachmentFileName || previewPortItem.title}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[60vh] object-contain mx-auto"
                      />
                    </div>
                  )}

                {(previewPortItem.attachmentMimeType === 'application/pdf' ||
                  previewPortItem.attachmentFileName?.toLowerCase().endsWith('.pdf') ||
                  previewPortItem.attachmentDataUrl?.startsWith('data:application/pdf')) &&
                  previewPortBlobUrl && (
                    <iframe
                      src={previewPortBlobUrl}
                      title={previewPortItem.attachmentFileName || previewPortItem.title}
                      className="w-full h-[60vh] rounded-xl border border-slate-200 bg-white"
                    />
                  )}
              </>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPortfolioItem(previewPortItem)}
                disabled={downloadingPortId === previewPortItem.id}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {downloadingPortId === previewPortItem.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                ดาวน์โหลดไฟล์
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Portfolio Item Modal */}
      {confirmDeletePortItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบผลงานจากแฟ้ม?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบผลงาน “{confirmDeletePortItem.title}” และไฟล์แนบที่เกี่ยวข้องใช่หรือไม่
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingPortId === confirmDeletePortItem.id}
                onClick={() => setConfirmDeletePortItem(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingPortId === confirmDeletePortItem.id}
                onClick={async () => {
                  if (!onDeletePortfolio) return;
                  setDeletingPortId(confirmDeletePortItem.id);
                  try {
                    await onDeletePortfolio(confirmDeletePortItem.id);
                    if (editingPortId === confirmDeletePortItem.id) {
                      resetPortForm();
                      setShowAddPort(false);
                    }
                    setConfirmDeletePortItem(null);
                  } finally {
                    setDeletingPortId(null);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deletingPortId === confirmDeletePortItem.id && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                ยืนยันลบผลงาน
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Certificate Modal */}
      {confirmDeleteCertItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบเกียรติบัตรนี้?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบเกียรติบัตร “{confirmDeleteCertItem.title}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteCertItem(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCertificate?.(confirmDeleteCertItem.id);
                  if (editingCertId === confirmDeleteCertItem.id) {
                    resetCertForm();
                    setShowAddCert(false);
                  }
                  setConfirmDeleteCertItem(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบเกียรติบัตร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
