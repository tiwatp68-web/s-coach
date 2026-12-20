import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  History,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ACT_DIRECTION_OPTIONS,
  ACT_SUSTAINABILITY_OPTIONS,
  ActDirectionOption,
  computeSuggestedOutcomeStatus,
  computeSuggestedProcessStatus,
  EVIDENCE_PLAN_OPTIONS,
  getMilestoneFollowUpStatus,
  getMilestoneWorkStatus,
  GoalActPlan,
  GoalBaseline,
  GoalCheckReflection,
  GoalCheckSummary,
  GoalCheckSupervisorReview,
  GoalIndicator,
  GoalIndicatorEvaluation,
  GoalPlanSupervisorReview,
  GoalSuccessAssessment,
  GoalTarget,
  GrowthGoal,
  IMPACT_SUCCESS_STATUS_OPTIONS,
  ImpactSuccessStatus,
  INDICATOR_EVALUATION_STATUS_OPTIONS,
  IndicatorEvaluationStatus,
  OUTCOME_SUCCESS_STATUS_OPTIONS,
  OutcomeSuccessStatus,
  OVERALL_GOAL_STATUS_OPTIONS,
  OverallGoalStatus,
  PROCESS_SUCCESS_STATUS_OPTIONS,
  ProcessSuccessStatus,
  ScoachState,
} from '../types';

function todayThaiShort(): string {
  return new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
}

export const INDICATOR_STATUS_STYLE: Record<IndicatorEvaluationStatus, string> = {
  บรรลุตามเกณฑ์: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  บรรลุบางส่วน: 'bg-amber-50 text-amber-800 border-amber-200',
  ยังไม่บรรลุ: 'bg-red-50 text-red-700 border-red-200',
  ยังไม่มีข้อมูลเพียงพอ: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const PROCESS_STATUS_STYLE: Record<ProcessSuccessStatus, string> = {
  ยังไม่เริ่ม: 'bg-slate-100 text-slate-700 border-slate-200',
  กำลังดำเนินการ: 'bg-sky-50 text-sky-800 border-sky-200',
  ดำเนินการครบ: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ต้องปรับปรุงหรือดำเนินการต่อ: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const OUTCOME_STATUS_STYLE: Record<OutcomeSuccessStatus, string> = {
  ยังไม่บรรลุ: 'bg-red-50 text-red-700 border-red-200',
  บรรลุบางส่วน: 'bg-amber-50 text-amber-800 border-amber-200',
  บรรลุตามเป้าหมาย: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ยังไม่มีข้อมูลเพียงพอ: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const IMPACT_STATUS_STYLE: Record<ImpactSuccessStatus, string> = {
  ยังไม่ติดตาม: 'bg-slate-100 text-slate-600 border-slate-200',
  เริ่มเห็นผล: 'bg-sky-50 text-sky-800 border-sky-200',
  เกิดผลต่อเนื่อง: 'bg-teal-50 text-teal-800 border-teal-200',
  ขยายผลได้: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ยังไม่มีข้อมูลเพียงพอ: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const OVERALL_STATUS_STYLE: Record<OverallGoalStatus, string> = {
  อยู่ระหว่างดำเนินการ: 'bg-sky-50 text-sky-800 border-sky-200',
  บรรลุเป้าหมาย: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  บรรลุเป้าหมายบางส่วน: 'bg-amber-50 text-amber-800 border-amber-200',
  ยังไม่บรรลุเป้าหมาย: 'bg-red-50 text-red-700 border-red-200',
  รอติดตามผลระยะยาว: 'bg-violet-50 text-violet-800 border-violet-200',
};

function CollapsibleBox({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  tone = 'slate',
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  tone?: 'sky' | 'emerald' | 'amber' | 'violet' | 'indigo' | 'slate';
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const toneBorder = {
    sky: 'border-sky-200',
    emerald: 'border-emerald-200',
    amber: 'border-amber-200',
    violet: 'border-violet-200',
    indigo: 'border-indigo-200',
    slate: 'border-slate-200',
  }[tone];
  const toneHeader = {
    sky: 'bg-sky-50/70 hover:bg-sky-50',
    emerald: 'bg-emerald-50/70 hover:bg-emerald-50',
    amber: 'bg-amber-50/70 hover:bg-amber-50',
    violet: 'bg-violet-50/70 hover:bg-violet-50',
    indigo: 'bg-indigo-50/70 hover:bg-indigo-50',
    slate: 'bg-slate-50/70 hover:bg-slate-50',
  }[tone];

  return (
    <div className={`rounded-xl border ${toneBorder} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${toneHeader}`}
      >
        <div className="flex items-start gap-2 min-w-0">
          <span className="mt-0.5 shrink-0">{icon}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs sm:text-[13px] font-bold text-slate-900">{title}</span>
              {badge && (
                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-700">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && <p className="text-[11px] text-slate-600 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>
      {open && <div className="p-3.5 bg-white border-t border-slate-100 space-y-3">{children}</div>}
    </div>
  );
}

/* =========================================================
   P – Plan Structured Panel
   ========================================================= */
interface PlanPhasePanelProps {
  goal: GrowthGoal;
  canEditAsTeacher: boolean;
  canEditAsSupervisor: boolean;
  currentUserUid?: string;
  currentUserName?: string;
  onSaveGoalFields: (
    updates: Partial<Omit<GrowthGoal, 'id'>>,
    logAction?: string
  ) => Promise<void>;
}

export const PlanPhasePanel: React.FC<PlanPhasePanelProps> = ({
  goal,
  canEditAsTeacher,
  canEditAsSupervisor,
  currentUserUid,
  currentUserName,
  onSaveGoalFields,
}) => {
  const [baseline, setBaseline] = useState<GoalBaseline>(goal.baseline || {});
  const [target, setTarget] = useState<GoalTarget>(goal.target || {});
  const [indicators, setIndicators] = useState<GoalIndicator[]>(goal.indicators || []);
  const [evidencePlan, setEvidencePlan] = useState<string[]>(goal.evidencePlan || []);
  const [supReview, setSupReview] = useState<GoalPlanSupervisorReview>(
    goal.planSupervisorReview || {}
  );

  // Add indicator draft
  const [newIndName, setNewIndName] = useState('');
  const [newIndBaseline, setNewIndBaseline] = useState('');
  const [newIndTarget, setNewIndTarget] = useState('');
  const [newIndMethod, setNewIndMethod] = useState('');
  const [newIndEvidence, setNewIndEvidence] = useState('');
  const [showAddInd, setShowAddInd] = useState(false);

  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const markSaved = (key: string) => {
    setSavedKey(key);
    setTimeout(() => setSavedKey((prev) => (prev === key ? null : prev)), 2500);
  };

  const handleSaveBaselineAndTarget = async () => {
    setSavingKey('plan_core');
    try {
      const now = todayThaiShort();
      await onSaveGoalFields(
        {
          baseline: { ...baseline, updatedAt: now },
          target: { ...target, updatedAt: now },
        },
        'บันทึกสภาพปัจจุบัน (Baseline) และผลที่คาดหวัง (Target) ในขั้น P'
      );
      markSaved('plan_core');
    } finally {
      setSavingKey(null);
    }
  };

  const handleAddIndicator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIndName.trim()) return;
    const item: GoalIndicator = {
      id: `ind-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: newIndName.trim(),
      baselineValue: newIndBaseline.trim() || undefined,
      targetValue: newIndTarget.trim() || undefined,
      method: newIndMethod.trim() || undefined,
      evidenceSource: newIndEvidence.trim() || undefined,
    };
    const next = [...indicators, item];
    setIndicators(next);
    setNewIndName('');
    setNewIndBaseline('');
    setNewIndTarget('');
    setNewIndMethod('');
    setNewIndEvidence('');
    setShowAddInd(false);
    setSavingKey('indicators');
    try {
      await onSaveGoalFields({ indicators: next }, `เพิ่มตัวชี้วัดความสำเร็จ: ${item.name}`);
      markSaved('indicators');
    } finally {
      setSavingKey(null);
    }
  };

  const handleRemoveIndicator = async (id: string) => {
    const next = indicators.filter((i) => i.id !== id);
    setIndicators(next);
    await onSaveGoalFields({ indicators: next }, 'ลบตัวชี้วัดความสำเร็จในขั้น P');
  };

  const handleToggleEvidencePlan = async (label: string) => {
    if (!canEditAsTeacher) return;
    const next = evidencePlan.includes(label)
      ? evidencePlan.filter((x) => x !== label)
      : [...evidencePlan, label];
    setEvidencePlan(next);
    await onSaveGoalFields({ evidencePlan: next }, 'ปรับแผนหลักฐานที่ใช้ยืนยันในขั้น P');
  };

  const handleSaveSupReview = async () => {
    if (!canEditAsSupervisor) return;
    setSavingKey('sup_p');
    try {
      await onSaveGoalFields(
        {
          planSupervisorReview: {
            ...supReview,
            reviewedByUid: currentUserUid,
            reviewedByName: currentUserName || 'ศึกษานิเทศก์',
            updatedAt: todayThaiShort(),
          },
        },
        'ศน. บันทึกข้อเสนอแนะด้านการวางแผน (ขั้น P)'
      );
      markSaved('sup_p');
    } finally {
      setSavingKey(null);
    }
  };

  const hasBaselineOrTarget = Boolean(
    goal.baseline?.currentState ||
      goal.baseline?.problems ||
      goal.target?.expectedOutcome ||
      goal.target?.studentGoal
  );

  return (
    <div className="space-y-2.5">
      <CollapsibleBox
        title="สภาพปัจจุบัน (Baseline) และผลที่คาดหวัง (Target)"
        subtitle="บันทึกเท่าที่จำเป็นเพื่อให้เห็นว่าเริ่มต้นจากสภาพใด และต้องการเปลี่ยนแปลงอะไร (เชื่อมโยงไปใช้ต่อใน C อัตโนมัติ)"
        badge={hasBaselineOrTarget ? 'บันทึกแล้ว' : 'ยังไม่ระบุ'}
        icon={<Target className="w-4 h-4 text-sky-600" />}
        tone="sky"
        defaultOpen={!hasBaselineOrTarget}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-2">
            <p className="font-bold text-sky-900">สภาพปัจจุบัน (Baseline)</p>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                สภาพปัจจุบันของครูหรือผู้เรียน
              </label>
              <textarea
                rows={2}
                disabled={!canEditAsTeacher}
                value={baseline.currentState || ''}
                onChange={(e) => setBaseline((p) => ({ ...p, currentState: e.target.value }))}
                placeholder="เช่น ผู้เรียนส่วนใหญ่ยังไม่กล้าตั้งคำถามหรืออธิบายเหตุผล..."
                className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">ปัญหาที่พบ</label>
              <textarea
                rows={2}
                disabled={!canEditAsTeacher}
                value={baseline.problems || ''}
                onChange={(e) => setBaseline((p) => ({ ...p, problems: e.target.value }))}
                placeholder="เช่น กิจกรรมเน้นบรรยายทำให้ขาดการมีส่วนร่วม..."
                className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">ความต้องการพัฒนา</label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={baseline.developmentNeeds || ''}
                onChange={(e) => setBaseline((p) => ({ ...p, developmentNeeds: e.target.value }))}
                placeholder="เช่น ต้องการออกแบบคำถามปลายเปิดและกิจกรรมกลุ่ม"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                ข้อมูลที่ใช้ยืนยันสภาพปัจจุบัน
              </label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={baseline.supportingData || ''}
                onChange={(e) => setBaseline((p) => ({ ...p, supportingData: e.target.value }))}
                placeholder="เช่น ผลทดสอบก่อนเรียน / ผลสังเกตชั้นเรียนเดิม"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-bold text-emerald-900">เป้าหมายและผลที่คาดหวัง (Target)</p>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                ผลลัพธ์ภาพรวมที่ต้องการเห็น
              </label>
              <textarea
                rows={2}
                disabled={!canEditAsTeacher}
                value={target.expectedOutcome || ''}
                onChange={(e) => setTarget((p) => ({ ...p, expectedOutcome: e.target.value }))}
                placeholder="เช่น ครูจัดกิจกรรม Active Learning และนักเรียนคิดวิเคราะห์ได้ดีขึ้น..."
                className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                ผลที่คาดหวังด้านครู
              </label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={target.teacherGoal || ''}
                onChange={(e) => setTarget((p) => ({ ...p, teacherGoal: e.target.value }))}
                placeholder="เช่น ออกแบบกิจกรรม Active Learning ได้หลากหลายขึ้น"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                ผลที่คาดหวังด้านผู้เรียน
              </label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={target.studentGoal || ''}
                onChange={(e) => setTarget((p) => ({ ...p, studentGoal: e.target.value }))}
                placeholder="เช่น นักเรียนอธิบายเหตุผลและแก้ปัญหาได้ดีขึ้น"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">
                ระยะเวลา / ช่วงดำเนินการ
              </label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={target.timeline || ''}
                onChange={(e) => setTarget((p) => ({ ...p, timeline: e.target.value }))}
                placeholder="เช่น ภาคเรียนที่ 2/2569 (8 สัปดาห์)"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
          </div>
        </div>

        {canEditAsTeacher && (
          <div className="flex items-center justify-end gap-2 pt-1">
            {savedKey === 'plan_core' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                บันทึกแล้ว
              </span>
            )}
            <button
              type="button"
              disabled={savingKey === 'plan_core'}
              onClick={() => void handleSaveBaselineAndTarget()}
              className="min-h-[34px] px-3.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savingKey === 'plan_core' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึก Baseline & Target
            </button>
          </div>
        )}
      </CollapsibleBox>

      <CollapsibleBox
        title={`ตัวชี้วัดความสำเร็จ (Indicators)`}
        subtitle="กำหนดตามบริบทจริงของครูและห้องเรียน ระบบจะดึงไปใช้ประเมินในขั้น C โดยอัตโนมัติไม่ต้องกรอกซ้ำ"
        badge={`${indicators.length} ตัวชี้วัด`}
        icon={<TrendingUp className="w-4 h-4 text-emerald-600" />}
        tone="emerald"
        defaultOpen={indicators.length > 0}
      >
        {indicators.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            ยังไม่ได้กำหนดตัวชี้วัดความสำเร็จ กดปุ่มด้านล่างเพื่อเพิ่มตัวชี้วัด (รองรับมากกว่า 1 รายการ)
          </p>
        ) : (
          <div className="space-y-2">
            {indicators.map((ind, idx) => (
              <div
                key={ind.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900">
                    {idx + 1}. {ind.name}
                  </p>
                  {canEditAsTeacher && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveIndicator(ind.id)}
                      aria-label={`ลบตัวชี้วัด ${ind.name}`}
                      className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-500">ค่าเริ่มต้น (ก่อนพัฒนา): </span>
                    <span>{ind.baselineValue || 'ยังไม่ระบุ'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-emerald-700">ค่าเป้าหมาย / เกณฑ์: </span>
                    <span>{ind.targetValue || 'ยังไม่ระบุ'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">วิธีประเมิน: </span>
                    <span>{ind.method || 'ยังไม่ระบุ'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">แหล่งข้อมูล/หลักฐาน: </span>
                    <span>{ind.evidenceSource || 'ยังไม่ระบุ'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {canEditAsTeacher && (
          <>
            {!showAddInd ? (
              <button
                type="button"
                onClick={() => setShowAddInd(true)}
                className="min-h-[34px] px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มตัวชี้วัดความสำเร็จ
              </button>
            ) : (
              <form
                onSubmit={(e) => void handleAddIndicator(e)}
                className="rounded-xl border border-emerald-200 bg-slate-50 p-3 space-y-2 text-xs"
              >
                <input
                  type="text"
                  required
                  value={newIndName}
                  onChange={(e) => setNewIndName(e.target.value)}
                  placeholder="ชื่อตัวชี้วัด * (เช่น คุณภาพชิ้นงานการคิดวิเคราะห์ของนักเรียน)"
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newIndBaseline}
                    onChange={(e) => setNewIndBaseline(e.target.value)}
                    placeholder="ค่าเริ่มต้น / ก่อนพัฒนา (ถ้ามี)"
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newIndTarget}
                    onChange={(e) => setNewIndTarget(e.target.value)}
                    placeholder="ค่าเป้าหมาย / เกณฑ์ความสำเร็จ"
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newIndMethod}
                    onChange={(e) => setNewIndMethod(e.target.value)}
                    placeholder="วิธีการประเมิน (เช่น Rubric / แบบทดสอบ)"
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newIndEvidence}
                    onChange={(e) => setNewIndEvidence(e.target.value)}
                    placeholder="แหล่งข้อมูล/หลักฐานที่ใช้ตรวจสอบ"
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddInd(false)}
                    className="min-h-[32px] px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="min-h-[32px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    บันทึกตัวชี้วัด
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </CollapsibleBox>

      <CollapsibleBox
        title="หลักฐานที่ใช้ยืนยัน (Evidence Plan)"
        subtitle="เลือกประเภทหลักฐานที่คาดว่าจะใช้ล่วงหน้า ไม่จำเป็นต้องแนบไฟล์ตั้งแต่เริ่มต้น"
        badge={`${evidencePlan.length} ประเภท`}
        icon={<ClipboardCheck className="w-4 h-4 text-amber-600" />}
        tone="amber"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {EVIDENCE_PLAN_OPTIONS.map((opt) => {
            const checked = evidencePlan.includes(opt);
            return (
              <label
                key={opt}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs transition-colors ${
                  canEditAsTeacher ? 'cursor-pointer' : 'cursor-default opacity-85'
                } ${
                  checked
                    ? 'bg-amber-50 border-amber-300 text-amber-950 font-semibold'
                    : 'bg-slate-50/60 border-slate-200 text-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!canEditAsTeacher}
                  onChange={() => void handleToggleEvidencePlan(opt)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-600"
                />
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
      </CollapsibleBox>

      <CollapsibleBox
        title="ข้อเสนอแนะด้านการวางแผนจากศึกษานิเทศก์"
        subtitle={
          goal.planSupervisorReview?.reviewedByName
            ? `บันทึกล่าสุดโดย ${goal.planSupervisorReview.reviewedByName} · ${goal.planSupervisorReview.updatedAt || ''}`
            : 'สำหรับศึกษานิเทศก์ร่วมทบทวนความชัดเจนของเป้าหมาย ตัวชี้วัด และความสอดคล้องของแผน'
        }
        badge={goal.planSupervisorReview?.updatedAt ? 'มีข้อเสนอแนะแล้ว' : 'รอทบทวน'}
        icon={<ShieldCheck className="w-4 h-4 text-indigo-600" />}
        tone="indigo"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            { key: 'goalClarity' as const, label: 'ความชัดเจนของเป้าหมาย' },
            { key: 'indicatorSuitability' as const, label: 'ความเหมาะสมของตัวชี้วัด' },
            { key: 'activityAlignment' as const, label: 'ความสอดคล้องระหว่างเป้าหมายกับกิจกรรม' },
            { key: 'assessmentSuitability' as const, label: 'ความเหมาะสมของวิธีประเมินผล' },
          ].map((field) => (
            <div key={field.key}>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                {field.label}
              </label>
              <textarea
                rows={2}
                disabled={!canEditAsSupervisor}
                value={supReview[field.key] || ''}
                onChange={(e) => setSupReview((p) => ({ ...p, [field.key]: e.target.value }))}
                placeholder={
                  canEditAsSupervisor ? 'บันทึกข้อเสนอแนะ...' : 'รอข้อเสนอแนะจากศึกษานิเทศก์'
                }
                className="w-full p-2 rounded-lg border border-indigo-100 bg-indigo-50/30 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
          ))}
        </div>
        {canEditAsSupervisor && (
          <div className="flex items-center justify-end gap-2">
            {savedKey === 'sup_p' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                บันทึกแล้ว
              </span>
            )}
            <button
              type="button"
              disabled={savingKey === 'sup_p'}
              onClick={() => void handleSaveSupReview()}
              className="min-h-[34px] px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savingKey === 'sup_p' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกข้อเสนอแนะขั้น P
            </button>
          </div>
        )}
      </CollapsibleBox>
    </div>
  );
};

/* =========================================================
   C – Check Structured Panel
   ========================================================= */
interface CheckPhasePanelProps {
  goal: GrowthGoal;
  state: ScoachState;
  canEditAsTeacher: boolean;
  canEditAsSupervisor: boolean;
  currentUserUid?: string;
  currentUserName?: string;
  roleTag: 'teacher' | 'supervisor' | 'admin';
  onSaveGoalFields: (
    updates: Partial<Omit<GrowthGoal, 'id'>>,
    logAction?: string
  ) => Promise<void>;
}

export const CheckPhasePanel: React.FC<CheckPhasePanelProps> = ({
  goal,
  state,
  canEditAsTeacher,
  canEditAsSupervisor,
  currentUserUid,
  currentUserName,
  roleTag,
  onSaveGoalFields,
}) => {
  const indicators = goal.indicators || [];
  const [evals, setEvals] = useState<GoalIndicatorEvaluation[]>(
    () => goal.indicatorEvaluations || []
  );
  const [reflection, setReflection] = useState<GoalCheckReflection>(goal.checkReflection || {});
  const [supReview, setSupReview] = useState<GoalCheckSupervisorReview>(
    goal.checkSupervisorReview || {}
  );
  const [summary, setSummary] = useState<GoalCheckSummary>(goal.checkSummary || {});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const markSaved = (key: string) => {
    setSavedKey(key);
    setTimeout(() => setSavedKey((prev) => (prev === key ? null : prev)), 2500);
  };

  const getEvalFor = (indicatorId: string): GoalIndicatorEvaluation => {
    return (
      evals.find((e) => e.indicatorId === indicatorId) || {
        indicatorId,
        status: 'ยังไม่มีข้อมูลเพียงพอ',
      }
    );
  };

  const updateEvalField = (
    indicatorId: string,
    patch: Partial<GoalIndicatorEvaluation>
  ) => {
    setEvals((prev) => {
      const idx = prev.findIndex((e) => e.indicatorId === indicatorId);
      const base: GoalIndicatorEvaluation =
        idx >= 0
          ? prev[idx]
          : {
              indicatorId,
              status: 'ยังไม่มีข้อมูลเพียงพอ',
            };
      const updated: GoalIndicatorEvaluation = {
        ...base,
        ...patch,
        evaluationDate: patch.evaluationDate || base.evaluationDate || todayThaiShort(),
        evaluatorName: patch.evaluatorName || currentUserName || 'ผู้ใช้งาน',
        evaluatorRole: patch.evaluatorRole || roleTag,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      }
      return [...prev, updated];
    });
  };

  const handleSaveEvaluations = async () => {
    setSavingKey('evals');
    try {
      await onSaveGoalFields(
        { indicatorEvaluations: evals },
        'บันทึกผลการประเมินตามตัวชี้วัดในขั้น C'
      );
      markSaved('evals');
    } finally {
      setSavingKey(null);
    }
  };

  // Prefill teacher reflection from authorized coaching record reflection or teaching log (no overwrite until saved)
  const linkedReflections = useMemo(() => {
    const options: Array<{ key: string; label: string; whatWorked: string; studentChange: string; issues: string; needsImprovement: string }> = [];
    for (const cr of state.coachingRecords) {
      if (cr.teacherReflection) {
        options.push({
          key: `cr::${cr.id}`,
          label: `สะท้อนคิดหลังนิเทศ: ${cr.topic} (${cr.teacherReflection.updatedAt || cr.date})`,
          whatWorked: cr.teacherReflection.receivedFromSupervision || '',
          studentChange: cr.teacherReflection.learnedFromCoaching || '',
          issues: cr.teacherReflection.supportNeededFromSupervisor || '',
          needsImprovement:
            cr.teacherReflection.plannedImprovements ||
            cr.teacherReflection.learningDevelopmentApproach ||
            '',
        });
      }
    }
    for (const log of state.teachingLogs) {
      options.push({
        key: `log::${log.id}`,
        label: `Smart Reflection: ${log.topic} (${log.date})`,
        whatWorked: log.whatWorked || '',
        studentChange: log.engagementNote || '',
        issues: '',
        needsImprovement: log.nextAdjustment || '',
      });
    }
    return options;
  }, [state.coachingRecords, state.teachingLogs]);

  const handleSaveReflection = async () => {
    if (!canEditAsTeacher) return;
    setSavingKey('reflection');
    try {
      await onSaveGoalFields(
        { checkReflection: { ...reflection, updatedAt: todayThaiShort() } },
        'บันทึกสะท้อนคิดของครูในขั้น C'
      );
      markSaved('reflection');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSupReview = async () => {
    if (!canEditAsSupervisor) return;
    setSavingKey('sup_c');
    try {
      await onSaveGoalFields(
        {
          checkSupervisorReview: {
            ...supReview,
            reviewedByUid: currentUserUid,
            reviewedByName: currentUserName || 'ศึกษานิเทศก์',
            updatedAt: todayThaiShort(),
          },
        },
        'ศน. บันทึกผลการนิเทศและข้อค้นพบในขั้น C'
      );
      markSaved('sup_c');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveCheckSummary = async () => {
    setSavingKey('check_sum');
    try {
      await onSaveGoalFields(
        { checkSummary: summary },
        'บันทึกสรุปผลการตรวจสอบในขั้น C'
      );
      markSaved('check_sum');
    } finally {
      setSavingKey(null);
    }
  };

  const achievedCount = indicators.filter(
    (i) => getEvalFor(i.id).status === 'บรรลุตามเกณฑ์'
  ).length;

  return (
    <div className="space-y-2.5">
      <CollapsibleBox
        title="ประเมินผลตามตัวชี้วัดและเปรียบเทียบก่อน–หลัง"
        subtitle="ดึงตัวชี้วัดและ Baseline จากขั้น P มาแสดงโดยอัตโนมัติ (ห้ามตัดสินความสำเร็จจากจำนวนกิจกรรมหรือไฟล์)"
        badge={indicators.length > 0 ? `บรรลุ ${achievedCount}/${indicators.length}` : 'ยังไม่มีตัวชี้วัดใน P'}
        icon={<TrendingUp className="w-4 h-4 text-amber-600" />}
        tone="amber"
        defaultOpen
      >
        {indicators.length === 0 ? (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              ยังไม่ได้กำหนดตัวชี้วัดความสำเร็จในก้าวที่ 1 (P) กรุณากลับไปเพิ่มตัวชี้วัดในขั้น P ก่อน
              เพื่อให้ระบบดึงมาประเมินและเปรียบเทียบก่อน–หลังอัตโนมัติ
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Comparison summary table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-2 font-semibold border-b border-slate-200">ตัวชี้วัด (จาก P)</th>
                    <th className="p-2 font-semibold border-b border-slate-200">ก่อนพัฒนา</th>
                    <th className="p-2 font-semibold border-b border-slate-200">เป้าหมาย</th>
                    <th className="p-2 font-semibold border-b border-slate-200">ผลหลังพัฒนา</th>
                    <th className="p-2 font-semibold border-b border-slate-200">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {indicators.map((ind) => {
                    const ev = getEvalFor(ind.id);
                    return (
                      <tr key={`cmp-${ind.id}`} className="bg-white">
                        <td className="p-2 font-semibold text-slate-800">{ind.name}</td>
                        <td className="p-2 text-slate-600">
                          {ind.baselineValue || 'ไม่มีข้อมูลเพียงพอ'}
                        </td>
                        <td className="p-2 text-emerald-700 font-medium">
                          {ind.targetValue || 'ยังไม่กำหนด'}
                        </td>
                        <td className="p-2 text-slate-800 font-medium">
                          {ev.actualResult || 'ไม่มีข้อมูลเพียงพอ'}
                        </td>
                        <td className="p-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${INDICATOR_STATUS_STYLE[ev.status]}`}
                          >
                            {ev.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Per-indicator evaluation editor */}
            <div className="space-y-2.5">
              {indicators.map((ind, idx) => {
                const ev = getEvalFor(ind.id);
                const editable = canEditAsTeacher || canEditAsSupervisor;
                return (
                  <div
                    key={ind.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">
                        {idx + 1}. {ind.name}
                      </p>
                      <select
                        aria-label={`สถานะตัวชี้วัด ${ind.name}`}
                        disabled={!editable}
                        value={ev.status}
                        onChange={(e) =>
                          updateEvalField(ind.id, {
                            status: e.target.value as IndicatorEvaluationStatus,
                          })
                        }
                        className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-semibold ${INDICATOR_STATUS_STYLE[ev.status]}`}
                      >
                        {INDICATOR_EVALUATION_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        disabled={!editable}
                        value={ev.actualResult || ''}
                        onChange={(e) => updateEvalField(ind.id, { actualResult: e.target.value })}
                        placeholder="ผลการประเมินจริง (หากยังไม่มีให้เว้นว่าง)"
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="text"
                        disabled={!editable}
                        value={ev.evidenceNote || ''}
                        onChange={(e) => updateEvalField(ind.id, { evidenceNote: e.target.value })}
                        placeholder="หลักฐานประกอบการประเมิน"
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      disabled={!editable}
                      value={ev.findings || ''}
                      onChange={(e) => updateEvalField(ind.id, { findings: e.target.value })}
                      placeholder="ข้อค้นพบหรือคำอธิบายเพิ่มเติม (เทียบกับค่าเริ่มต้น)"
                      className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    {ev.evaluatorName && (
                      <p className="text-[10px] text-slate-500">
                        ประเมินล่าสุดโดย {ev.evaluatorName} · {ev.evaluationDate || todayThaiShort()}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {(canEditAsTeacher || canEditAsSupervisor) && (
              <div className="flex items-center justify-end gap-2">
                {savedKey === 'evals' && (
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    บันทึกผลประเมินแล้ว
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingKey === 'evals'}
                  onClick={() => void handleSaveEvaluations()}
                  className="min-h-[34px] px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {savingKey === 'evals' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  บันทึกผลการประเมินตัวชี้วัด
                </button>
              </div>
            )}
          </div>
        )}
      </CollapsibleBox>

      {/* Teacher Reflection (Teacher-only editable) */}
      <CollapsibleBox
        title="สะท้อนคิดของครู"
        subtitle="เฉพาะครูเท่านั้นที่บันทึก/แก้ไขในส่วนนี้ได้ สามารถดึงข้อมูลจากบันทึกสะท้อนคิดเดิมมาเติมได้"
        badge={goal.checkReflection?.updatedAt ? `อัปเดต ${goal.checkReflection.updatedAt}` : undefined}
        icon={<Sparkles className="w-4 h-4 text-teal-600" />}
        tone="emerald"
      >
        {canEditAsTeacher && linkedReflections.length > 0 && (
          <div className="p-2.5 rounded-lg bg-teal-50/60 border border-teal-100 space-y-1">
            <label className="block text-[11px] font-semibold text-teal-900">
              นำข้อมูลจากสะท้อนคิดหลังนิเทศ / Smart Reflection มาช่วยเติม (แก้ไขได้ก่อนบันทึก)
            </label>
            <select
              defaultValue=""
              onChange={(e) => {
                const picked = linkedReflections.find((x) => x.key === e.target.value);
                if (!picked) return;
                setReflection((p) => ({
                  ...p,
                  whatWorked: picked.whatWorked || p.whatWorked || '',
                  studentChange: picked.studentChange || p.studentChange || '',
                  issues: picked.issues || p.issues || '',
                  needsImprovement: picked.needsImprovement || p.needsImprovement || '',
                }));
                e.target.value = '';
              }}
              className="w-full min-h-[34px] px-2.5 rounded-lg border border-teal-200 bg-white text-xs"
            >
              <option value="">-- เลือกบันทึกสะท้อนคิดที่มีอยู่แล้ว (ไม่บังคับ) --</option>
              {linkedReflections.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              สิ่งที่ทำแล้วได้ผลดี
            </label>
            <textarea
              rows={2}
              disabled={!canEditAsTeacher}
              value={reflection.whatWorked || ''}
              onChange={(e) => setReflection((p) => ({ ...p, whatWorked: e.target.value }))}
              className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              นักเรียนเกิดการเปลี่ยนแปลงอย่างไร
            </label>
            <textarea
              rows={2}
              disabled={!canEditAsTeacher}
              value={reflection.studentChange || ''}
              onChange={(e) => setReflection((p) => ({ ...p, studentChange: e.target.value }))}
              className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">ปัญหาที่พบ</label>
            <textarea
              rows={2}
              disabled={!canEditAsTeacher}
              value={reflection.issues || ''}
              onChange={(e) => setReflection((p) => ({ ...p, issues: e.target.value }))}
              className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              สิ่งใดที่ต้องปรับปรุง
            </label>
            <textarea
              rows={2}
              disabled={!canEditAsTeacher}
              value={reflection.needsImprovement || ''}
              onChange={(e) => setReflection((p) => ({ ...p, needsImprovement: e.target.value }))}
              className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs disabled:opacity-80"
            />
          </div>
        </div>
        {canEditAsTeacher ? (
          <div className="flex items-center justify-end gap-2">
            {savedKey === 'reflection' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                บันทึกแล้ว
              </span>
            )}
            <button
              type="button"
              disabled={savingKey === 'reflection'}
              onClick={() => void handleSaveReflection()}
              className="min-h-[34px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savingKey === 'reflection' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกสะท้อนคิดของครู
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500 italic">
            ศึกษานิเทศก์ไม่สามารถบันทึกแทนครูในส่วนสะท้อนคิดของครูได้
          </p>
        )}
      </CollapsibleBox>

      {/* Supervisor Check Review */}
      <CollapsibleBox
        title="ผลการนิเทศและข้อเสนอแนะจากศึกษานิเทศก์"
        subtitle={
          goal.checkSupervisorReview?.reviewedByName
            ? `บันทึกล่าสุดโดย ${goal.checkSupervisorReview.reviewedByName} · ${goal.checkSupervisorReview.updatedAt || ''}`
            : 'ผลการสังเกต จุดเด่น ประเด็นควรพัฒนา และข้อค้นพบจากการร่วมวิเคราะห์หลักฐาน'
        }
        badge={goal.checkSupervisorReview?.updatedAt ? 'บันทึกแล้ว' : 'รอข้อเสนอแนะ'}
        icon={<ShieldCheck className="w-4 h-4 text-indigo-600" />}
        tone="indigo"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            { key: 'observationSummary' as const, label: 'ผลการสังเกตหรือผลการติดตาม' },
            { key: 'strengths' as const, label: 'จุดเด่นที่พบ' },
            { key: 'growthAreas' as const, label: 'ประเด็นที่ควรพัฒนา' },
            { key: 'feedback' as const, label: 'ข้อมูลย้อนกลับและข้อเสนอแนะ' },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] text-slate-600 mb-0.5">{f.label}</label>
              <textarea
                rows={2}
                disabled={!canEditAsSupervisor}
                value={supReview[f.key] || ''}
                onChange={(e) => setSupReview((p) => ({ ...p, [f.key]: e.target.value }))}
                className="w-full p-2 rounded-lg border border-indigo-100 bg-indigo-50/30 focus:bg-white text-xs disabled:opacity-80"
              />
            </div>
          ))}
        </div>
        <div>
          <label className="block text-[11px] text-slate-600 mb-0.5">
            ข้อค้นพบจากการร่วมวิเคราะห์หลักฐาน
          </label>
          <textarea
            rows={2}
            disabled={!canEditAsSupervisor}
            value={supReview.jointFindings || ''}
            onChange={(e) => setSupReview((p) => ({ ...p, jointFindings: e.target.value }))}
            className="w-full p-2 rounded-lg border border-indigo-100 bg-indigo-50/30 focus:bg-white text-xs disabled:opacity-80"
          />
        </div>
        {canEditAsSupervisor && (
          <div className="flex items-center justify-end gap-2">
            {savedKey === 'sup_c' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                บันทึกแล้ว
              </span>
            )}
            <button
              type="button"
              disabled={savingKey === 'sup_c'}
              onClick={() => void handleSaveSupReview()}
              className="min-h-[34px] px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savingKey === 'sup_c' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกผลการนิเทศขั้น C
            </button>
          </div>
        )}
      </CollapsibleBox>

      {/* Check Summary */}
      <CollapsibleBox
        title="สรุปผลการตรวจสอบ"
        subtitle="สรุปภาพรวมกระบวนการ ผลของครู ผลของผู้เรียน และประเด็นที่จะส่งต่อไปปรับปรุงในขั้น A"
        icon={<ClipboardCheck className="w-4 h-4 text-slate-600" />}
        tone="slate"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              กระบวนการดำเนินงานเป็นไปตามแผนหรือไม่
            </label>
            <input
              type="text"
              disabled={!(canEditAsTeacher || canEditAsSupervisor)}
              value={summary.processOnPlan || ''}
              onChange={(e) => setSummary((p) => ({ ...p, processOnPlan: e.target.value }))}
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">ผลการพัฒนาของครู</label>
            <input
              type="text"
              disabled={!(canEditAsTeacher || canEditAsSupervisor)}
              value={summary.teacherResult || ''}
              onChange={(e) => setSummary((p) => ({ ...p, teacherResult: e.target.value }))}
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              ผลที่เกิดขึ้นกับผู้เรียน
            </label>
            <input
              type="text"
              disabled={!(canEditAsTeacher || canEditAsSupervisor)}
              value={summary.studentResult || ''}
              onChange={(e) => setSummary((p) => ({ ...p, studentResult: e.target.value }))}
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              เรื่องที่ต้องนำไปปรับปรุงในขั้น A
            </label>
            <input
              type="text"
              disabled={!(canEditAsTeacher || canEditAsSupervisor)}
              value={summary.nextActFocus || ''}
              onChange={(e) => setSummary((p) => ({ ...p, nextActFocus: e.target.value }))}
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>
        {(canEditAsTeacher || canEditAsSupervisor) && (
          <div className="flex items-center justify-end gap-2">
            {savedKey === 'check_sum' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                บันทึกแล้ว
              </span>
            )}
            <button
              type="button"
              disabled={savingKey === 'check_sum'}
              onClick={() => void handleSaveCheckSummary()}
              className="min-h-[34px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savingKey === 'check_sum' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              บันทึกสรุปขั้น C
            </button>
          </div>
        )}
      </CollapsibleBox>
    </div>
  );
};

/* =========================================================
   A – Act Structured Panel
   ========================================================= */
interface ActPhasePanelProps {
  goal: GrowthGoal;
  canEditAsTeacher: boolean;
  onSaveGoalFields: (
    updates: Partial<Omit<GrowthGoal, 'id'>>,
    logAction?: string
  ) => Promise<void>;
  onStartNewCycle: () => Promise<void>;
}

export const ActPhasePanel: React.FC<ActPhasePanelProps> = ({
  goal,
  canEditAsTeacher,
  onSaveGoalFields,
  onStartNewCycle,
}) => {
  const [actPlan, setActPlan] = useState<GoalActPlan>(() => ({
    followUpStatus: 'รอติดตาม',
    ...(goal.actPlan || {}),
  }));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmNewCycle, setConfirmNewCycle] = useState(false);
  const [startingCycle, setStartingCycle] = useState(false);

  const handleToggleSustainability = (item: string) => {
    setActPlan((prev) => {
      const list = prev.sustainabilityItems || [];
      return {
        ...prev,
        sustainabilityItems: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
      };
    });
  };

  const handleSaveActPlan = async () => {
    if (!canEditAsTeacher) return;
    setSaving(true);
    try {
      await onSaveGoalFields(
        { actPlan: { ...actPlan, updatedAt: todayThaiShort() } },
        'บันทึกแนวทางการปรับปรุงและการต่อยอดในขั้น A'
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCycle = async () => {
    setStartingCycle(true);
    try {
      await onStartNewCycle();
      setConfirmNewCycle(false);
    } finally {
      setStartingCycle(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <CollapsibleBox
        title="แนวทางการปรับปรุง การต่อยอด และติดตามผล"
        subtitle="นำผลการตรวจสอบจากขั้น C มาวางแผนรักษาจุดเด่น ปรับปรุง หรือขยายผลผ่าน PLC"
        badge={actPlan.direction || 'ยังไม่ระบุแนวทาง'}
        icon={<Compass className="w-4 h-4 text-violet-600" />}
        tone="violet"
        defaultOpen
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              แนวทางดำเนินการต่อ
            </label>
            <select
              disabled={!canEditAsTeacher}
              value={actPlan.direction || ''}
              onChange={(e) =>
                setActPlan((p) => ({ ...p, direction: e.target.value as ActDirectionOption | '' }))
              }
              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            >
              <option value="">-- เลือกแนวทางดำเนินการ --</option>
              {ACT_DIRECTION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              เหตุผลและแนวทางที่เลือก
            </label>
            <textarea
              rows={2}
              disabled={!canEditAsTeacher}
              value={actPlan.reason || ''}
              onChange={(e) => setActPlan((p) => ({ ...p, reason: e.target.value }))}
              placeholder="สรุปสิ่งที่ประสบผลสำเร็จ สิ่งที่ต้องปรับ และเหตุผลในการเลือกแนวทางนี้..."
              className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-700">
              การต่อยอดและความยั่งยืน (เลือกเฉพาะรายการที่เกี่ยวข้อง)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {ACT_SUSTAINABILITY_OPTIONS.map((opt) => {
                const checked = (actPlan.sustainabilityItems || []).includes(opt);
                return (
                  <label
                    key={opt}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-[11px] ${
                      canEditAsTeacher ? 'cursor-pointer' : 'cursor-default opacity-85'
                    } ${
                      checked
                        ? 'bg-violet-50 border-violet-300 text-violet-950 font-semibold'
                        : 'bg-slate-50/60 border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canEditAsTeacher}
                      onChange={() => handleToggleSustainability(opt)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-violet-600"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">วันติดตามผลภายหลัง</label>
              <input
                type="date"
                disabled={!canEditAsTeacher}
                value={actPlan.nextFollowUpDate || ''}
                onChange={(e) => setActPlan((p) => ({ ...p, nextFollowUpDate: e.target.value }))}
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">ประเด็นติดตามต่อ</label>
              <input
                type="text"
                disabled={!canEditAsTeacher}
                value={actPlan.followUpScope || ''}
                onChange={(e) => setActPlan((p) => ({ ...p, followUpScope: e.target.value }))}
                placeholder="เช่น ติดตามการนำไปใช้ในบทเรียนถัดไป"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-0.5">สถานะติดตาม</label>
              <select
                disabled={!canEditAsTeacher}
                value={actPlan.followUpStatus || 'รอติดตาม'}
                onChange={(e) =>
                  setActPlan((p) => ({
                    ...p,
                    followUpStatus: e.target.value as GoalActPlan['followUpStatus'],
                  }))
                }
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
              >
                <option value="รอติดตาม">รอติดตาม</option>
                <option value="กำลังติดตาม">กำลังติดตาม</option>
                <option value="ติดตามแล้ว">ติดตามแล้ว</option>
              </select>
            </div>
          </div>

          {canEditAsTeacher && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmNewCycle(true)}
                className="min-h-[34px] px-3 rounded-lg border border-violet-300 bg-violet-50 hover:bg-violet-100 text-violet-900 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                เริ่มวงจร PDCA รอบที่ {(goal.cycleNumber || 1) + 1}
              </button>
              <div className="flex items-center gap-2">
                {saved && (
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    บันทึกแล้ว
                  </span>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveActPlan()}
                  className="min-h-[34px] px-3.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  บันทึกแนวทางขั้น A
                </button>
              </div>
            </div>
          )}

          {confirmNewCycle && (
            <div className="rounded-xl bg-violet-50 border border-violet-200 p-3 space-y-2 text-xs">
              <p className="font-bold text-violet-950">
                ยืนยันเริ่มวงจร PDCA รอบที่ {(goal.cycleNumber || 1) + 1}?
              </p>
              <p className="text-violet-800 leading-relaxed">
                ระบบจะเก็บประวัติรอบที่ {goal.cycleNumber || 1} ทั้งหมดไว้ใน “ประวัติรอบที่ผ่านมา”
                โดยไม่ลบหรือเขียนทับ จากนั้นนำ Baseline, Target และตัวชี้วัดเดิมมาใช้เป็นฐานในรอบใหม่ให้คุณปรับต่อได้ทันที
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={startingCycle}
                  onClick={() => setConfirmNewCycle(false)}
                  className="min-h-[32px] px-3 rounded-lg border border-slate-200 bg-white text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={startingCycle}
                  onClick={() => void handleConfirmCycle()}
                  className="min-h-[32px] px-3.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {startingCycle && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  ยืนยันเริ่มรอบใหม่
                </button>
              </div>
            </div>
          )}
        </div>
      </CollapsibleBox>
    </div>
  );
};

/* =========================================================
   3-Level Goal Success Summary Modal (Process / Outcome / Impact)
   ========================================================= */
interface GoalSuccessSummaryModalProps {
  goal: GrowthGoal;
  canEdit: boolean;
  currentUserName?: string;
  onClose: () => void;
  onSaveAssessment: (assessment: GoalSuccessAssessment) => Promise<void>;
}

export const GoalSuccessSummaryModal: React.FC<GoalSuccessSummaryModalProps> = ({
  goal,
  canEdit,
  currentUserName,
  onClose,
  onSaveAssessment,
}) => {
  const suggestedProcess = computeSuggestedProcessStatus(goal);
  const suggestedOutcome = computeSuggestedOutcomeStatus(goal);
  const initialAssessment: GoalSuccessAssessment = goal.successAssessment || {
    process: suggestedProcess,
    outcome: suggestedOutcome,
    impact: goal.actPlan?.sustainabilityItems?.length ? 'เริ่มเห็นผล' : 'ยังไม่ติดตาม',
    overall:
      suggestedOutcome === 'บรรลุตามเป้าหมาย'
        ? 'รอติดตามผลระยะยาว'
        : suggestedOutcome === 'บรรลุบางส่วน'
          ? 'บรรลุเป้าหมายบางส่วน'
          : 'อยู่ระหว่างดำเนินการ',
  };

  const [processStatus, setProcessStatus] = useState<ProcessSuccessStatus>(
    initialAssessment.process
  );
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeSuccessStatus>(
    initialAssessment.outcome
  );
  const [impactStatus, setImpactStatus] = useState<ImpactSuccessStatus>(initialAssessment.impact);
  const [overallStatus, setOverallStatus] = useState<OverallGoalStatus>(initialAssessment.overall);
  const [rationale, setRationale] = useState(initialAssessment.rationale || '');
  const [saving, setSaving] = useState(false);
  const [guardWarning, setGuardWarning] = useState<string | null>(null);
  const [expandedHistoryCycle, setExpandedHistoryCycle] = useState<number | null>(null);

  const totalLinks = goal.milestones.reduce((s, m) => s + (m.linkedRecords?.length || 0), 0);
  const totalEvidence = goal.milestones.reduce((s, m) => s + (m.evidences?.length || 0), 0);
  const indicators = goal.indicators || [];
  const evals = goal.indicatorEvaluations || [];
  const history = goal.cycleHistory || [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      overallStatus === 'บรรลุเป้าหมาย' &&
      (outcomeStatus === 'ยังไม่บรรลุ' || outcomeStatus === 'ยังไม่มีข้อมูลเพียงพอ')
    ) {
      setGuardWarning(
        'ไม่สามารถสรุปภาพรวมเป็น “บรรลุเป้าหมาย” ได้ ขณะที่ผลลัพธ์ (Outcome) ยังไม่บรรลุหรือยังไม่มีข้อมูลเพียงพอ แม้กระบวนการ (Process) จะดำเนินการครบแล้ว'
      );
      return;
    }
    setGuardWarning(null);
    setSaving(true);
    try {
      await onSaveAssessment({
        process: processStatus,
        outcome: outcomeStatus,
        impact: impactStatus,
        overall: overallStatus,
        rationale: rationale.trim() || undefined,
        updatedAt: todayThaiShort(),
        updatedByName: currentUserName || 'ผู้ใช้งาน',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-sky-600 to-emerald-600 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-sky-100">
              <Layers className="w-3.5 h-3.5" />
              <span>สรุปผลความสำเร็จ 3 ระดับ · รอบ PDCA ที่ {goal.cycleNumber || 1}</span>
            </div>
            <h2 className="mt-1 text-base sm:text-lg font-bold leading-snug">{goal.title}</h2>
            <p className="text-xs text-sky-50 mt-0.5">
              {goal.subject} · ครู: {goal.teacherName || '—'} · คู่คิด ศน.: {goal.coCreatedWith}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg hover:bg-white/20 text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 3-level separated cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5 space-y-2">
              <div>
                <p className="text-[11px] font-bold text-sky-800">1. Process</p>
                <p className="text-[11px] text-slate-600">ความสำเร็จของกระบวนการ</p>
              </div>
              <select
                disabled={!canEdit}
                value={processStatus}
                onChange={(e) => setProcessStatus(e.target.value as ProcessSuccessStatus)}
                className={`w-full min-h-[36px] px-2.5 rounded-lg border text-xs font-bold ${PROCESS_STATUS_STYLE[processStatus]}`}
              >
                {PROCESS_SUCCESS_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">
                คำนวณแนะนำจากก้าว PDCA: {suggestedProcess}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
              <div>
                <p className="text-[11px] font-bold text-emerald-800">2. Outcome</p>
                <p className="text-[11px] text-slate-600">ผลลัพธ์กับครูและผู้เรียน</p>
              </div>
              <select
                disabled={!canEdit}
                value={outcomeStatus}
                onChange={(e) => {
                  setOutcomeStatus(e.target.value as OutcomeSuccessStatus);
                  setGuardWarning(null);
                }}
                className={`w-full min-h-[36px] px-2.5 rounded-lg border text-xs font-bold ${OUTCOME_STATUS_STYLE[outcomeStatus]}`}
              >
                {OUTCOME_SUCCESS_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">
                คำนวณแนะนำจากตัวชี้วัดจริง: {suggestedOutcome}
              </p>
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 space-y-2">
              <div>
                <p className="text-[11px] font-bold text-violet-800">3. Impact & Sustainability</p>
                <p className="text-[11px] text-slate-600">ผลกระทบและความยั่งยืน</p>
              </div>
              <select
                disabled={!canEdit}
                value={impactStatus}
                onChange={(e) => setImpactStatus(e.target.value as ImpactSuccessStatus)}
                className={`w-full min-h-[36px] px-2.5 rounded-lg border text-xs font-bold ${IMPACT_STATUS_STYLE[impactStatus]}`}
              >
                {IMPACT_SUCCESS_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">
                ต่อยอดแล้ว {(goal.actPlan?.sustainabilityItems || []).length} รายการ
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900">สถานะภาพรวมของเป้าหมาย</p>
              <select
                disabled={!canEdit}
                value={overallStatus}
                onChange={(e) => {
                  setOverallStatus(e.target.value as OverallGoalStatus);
                  setGuardWarning(null);
                }}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-bold ${OVERALL_STATUS_STYLE[overallStatus]}`}
              >
                {OVERALL_GOAL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            {guardWarning && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{guardWarning}</span>
              </div>
            )}
            <textarea
              rows={2}
              disabled={!canEdit}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="เหตุผลประกอบการสรุปผลโดยอ้างอิงตัวชี้วัดและหลักฐานจริง (ไม่ใช้จำนวนกิจกรรมหรือไฟล์ตัดสิน)..."
              className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>

          {/* Baseline vs Target snapshot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <p className="font-bold text-slate-800">สภาพปัจจุบันก่อนพัฒนา (Baseline)</p>
              <p className="text-slate-600 whitespace-pre-wrap">
                {goal.baseline?.currentState || goal.baseline?.problems || 'ยังไม่ได้บันทึกในขั้น P'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <p className="font-bold text-emerald-800">ผลที่คาดหวัง (Target)</p>
              <p className="text-slate-600 whitespace-pre-wrap">
                {goal.target?.expectedOutcome ||
                  goal.target?.studentGoal ||
                  goal.description ||
                  'ยังไม่ได้บันทึกในขั้น P'}
              </p>
            </div>
          </div>

          {/* Indicators table */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-900">
              ตัวชี้วัดและผลประเมิน ({indicators.length} รายการ)
            </p>
            {indicators.length === 0 ? (
              <p className="text-xs text-slate-500 italic">ยังไม่มีตัวชี้วัดในขั้น P</p>
            ) : (
              <div className="space-y-1.5">
                {indicators.map((ind) => {
                  const ev = evals.find((e) => e.indicatorId === ind.id);
                  const status = ev?.status || 'ยังไม่มีข้อมูลเพียงพอ';
                  return (
                    <div
                      key={ind.id}
                      className="rounded-lg border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{ind.name}</p>
                        <p className="text-[11px] text-slate-500">
                          ก่อนพัฒนา: {ind.baselineValue || '—'} <ArrowRight className="inline w-3 h-3" />{' '}
                          ผลจริง: {ev?.actualResult || 'ไม่มีข้อมูลเพียงพอ'} · เกณฑ์:{' '}
                          {ind.targetValue || '—'}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${INDICATOR_STATUS_STYLE[status]}`}
                      >
                        {status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* PDCA progress overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {goal.milestones.map((ms) => (
              <div key={ms.id} className="rounded-xl border border-slate-200 p-2.5 space-y-1">
                <p className="font-bold text-slate-800 truncate">{ms.phase || '•'} · {ms.label}</p>
                <p className="text-[10px] text-slate-600">ครู: {getMilestoneWorkStatus(ms)}</p>
                <p className="text-[10px] text-indigo-700">ศน.: {getMilestoneFollowUpStatus(ms)}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-600 pt-1 border-t border-slate-100">
            <span>ข้อมูลเชื่อมโยงจริง: <strong className="text-slate-900">{totalLinks}</strong> รายการ</span>
            <span>·</span>
            <span>หลักฐานประกอบ: <strong className="text-slate-900">{totalEvidence}</strong> ชิ้น</span>
            {goal.actPlan?.nextFollowUpDate && (
              <>
                <span>·</span>
                <span>ติดตามผลครั้งถัดไป: <strong className="text-violet-800">{goal.actPlan.nextFollowUpDate}</strong> ({goal.actPlan.followUpStatus || 'รอติดตาม'})</span>
              </>
            )}
          </div>

          {/* Supervisor feedback & Act plan summary */}
          {(goal.checkSupervisorReview?.feedback || goal.actPlan?.direction) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3 space-y-1">
                <p className="font-bold text-indigo-900">ข้อเสนอแนะจากศึกษานิเทศก์</p>
                <p className="text-slate-700 whitespace-pre-wrap">
                  {goal.checkSupervisorReview?.feedback ||
                    goal.planSupervisorReview?.goalClarity ||
                    'ยังไม่มีข้อเสนอแนะเพิ่มเติม'}
                </p>
              </div>
              <div className="rounded-xl bg-violet-50/50 border border-violet-100 p-3 space-y-1">
                <p className="font-bold text-violet-900">แนวทางพัฒนาต่อไป (ขั้น A)</p>
                <p className="text-slate-700">
                  {goal.actPlan?.direction || 'ยังไม่ระบุ'}
                  {goal.actPlan?.reason ? ` — ${goal.actPlan.reason}` : ''}
                </p>
              </div>
            </div>
          )}

          {/* Previous PDCA Cycles History */}
          {history.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <p className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                <History className="w-4 h-4 text-violet-600" />
                ประวัติวงจร PDCA รอบที่ผ่านมา ({history.length} รอบ)
              </p>
              <div className="space-y-1.5">
                {[...history].reverse().map((snap) => {
                  const isOpen = expandedHistoryCycle === snap.cycleNumber;
                  return (
                    <div
                      key={snap.cycleNumber}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryCycle(isOpen ? null : snap.cycleNumber)
                        }
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-slate-100/70"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-violet-900">
                            รอบที่ {snap.cycleNumber}
                          </span>
                          <span className="text-slate-500">ปิดรอบเมื่อ {snap.closedAt}</span>
                          {snap.successAssessment?.overall && (
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${OVERALL_STATUS_STYLE[snap.successAssessment.overall]}`}
                            >
                              {snap.successAssessment.overall}
                            </span>
                          )}
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="p-3 bg-white border-t border-slate-100 text-[11px] space-y-1.5 text-slate-700">
                          <p>
                            <span className="font-semibold">Process:</span>{' '}
                            {snap.successAssessment?.process || '—'} ·{' '}
                            <span className="font-semibold">Outcome:</span>{' '}
                            {snap.successAssessment?.outcome || '—'} ·{' '}
                            <span className="font-semibold">Impact:</span>{' '}
                            {snap.successAssessment?.impact || '—'}
                          </p>
                          {snap.actPlan?.direction && (
                            <p>
                              <span className="font-semibold">แนวทางต่อยอด:</span>{' '}
                              {snap.actPlan.direction}
                              {snap.actPlan.reason ? ` (${snap.actPlan.reason})` : ''}
                            </p>
                          )}
                          {snap.checkReflection?.whatWorked && (
                            <p>
                              <span className="font-semibold">สะท้อนคิดครู:</span>{' '}
                              {snap.checkReflection.whatWorked}
                            </p>
                          )}
                          {snap.checkSupervisorReview?.feedback && (
                            <p>
                              <span className="font-semibold">ข้อเสนอแนะ ศน.:</span>{' '}
                              {snap.checkSupervisorReview.feedback}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ปิด
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                บันทึกสรุปผลความสำเร็จ
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
