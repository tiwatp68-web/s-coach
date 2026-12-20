import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  Plus,
  CalendarClock,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  MessageSquarePlus,
  MapPin,
  Video,
  UserCheck,
  Paperclip,
  Link2,
  CalendarPlus,
  Download,
  Loader2,
  FileText,
  ExternalLink,
  Clock,
  Pencil,
  Trash2,
  RefreshCw,
  Bell,
  XCircle,
  Lock,
  BookMarked,
  BookOpenCheck,
  ClipboardCheck,
  X,
} from 'lucide-react';
import {
  ScoachState,
  SupervisionPlan,
  CoachingRecord,
  GrowthGoal,
  PdcaPhase,
  SupervisorDirectoryEntry,
  TeacherDirectoryEntry,
  CoachingAttachmentSlot,
  TeacherPostSupervisionReflection,
  SupervisorResultRecord,
  SUBJECT_GROUPS,
  SUPERVISOR_ALL_SUBJECT_GROUP,
} from '../types';
import { processImageForPdpa } from '../utils/pdpaImage';
import { MAX_PORTFOLIO_CHUNKED_FILE_BYTES } from '../firebase';
import {
  SharedPostSupervisionSummaries,
  SupervisorResultModal,
  TeacherReflectionModal,
} from './CoachingPostSupervisionSections';

/* =========================================================
   02. Supervision Plan & Needs Analysis Screen
   ========================================================= */
export const SupervisionPlanScreen: React.FC<{
  state: ScoachState;
  onAddPlan: (plan: Omit<SupervisionPlan, 'id'>) => void;
  onUpdatePlan?: (planId: string, updates: Partial<Omit<SupervisionPlan, 'id'>>) => void;
  onDeletePlan?: (planId: string) => void;
}> = ({ state, onAddPlan, onUpdatePlan, onDeletePlan }) => {
  const [showForm, setShowForm] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [targetGroup, setTargetGroup] = useState('ครูกลุ่มสาระการเรียนรู้ (12 คน)');
  const [needIdentified, setNeedIdentified] = useState('');
  const [sharedGoal, setSharedGoal] = useState('');
  const [methodsText, setMethodsText] = useState('Coaching แบบคู่คิด, วง PLC แลกเปลี่ยนเรียนรู้');
  const [tools, setTools] = useState('AI Teaching Assistant · แบบสะท้อนคิด 1 นาที');
  const [period, setPeriod] = useState('ภาคเรียนที่ 2 / 2569');
  const [status, setStatus] = useState<SupervisionPlan['status']>('วางแผนร่วมกัน');
  const [confirmDeletePlan, setConfirmDeletePlan] = useState<SupervisionPlan | null>(null);

  const resetPlanForm = () => {
    setEditingPlanId(null);
    setTitle('');
    setTargetGroup('ครูกลุ่มสาระการเรียนรู้ (12 คน)');
    setNeedIdentified('');
    setSharedGoal('');
    setMethodsText('Coaching แบบคู่คิด, วง PLC แลกเปลี่ยนเรียนรู้');
    setTools('AI Teaching Assistant · แบบสะท้อนคิด 1 นาที');
    setPeriod('ภาคเรียนที่ 2 / 2569');
    setStatus('วางแผนร่วมกัน');
  };

  const handleStartEditPlan = (plan: SupervisionPlan) => {
    setEditingPlanId(plan.id);
    setTitle(plan.title);
    setTargetGroup(plan.targetGroup);
    setNeedIdentified(plan.needIdentified);
    setSharedGoal(plan.sharedGoal);
    setMethodsText(plan.methods.join(', '));
    setTools(plan.tools);
    setPeriod(plan.period);
    setStatus(plan.status);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !needIdentified.trim()) return;
    const parsedMethods = methodsText
      .split(/[,·]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Omit<SupervisionPlan, 'id'> = {
      title: title.trim(),
      targetGroup: targetGroup.trim() || 'กลุ่มเป้าหมายครูในเครือข่าย',
      needIdentified: needIdentified.trim(),
      sharedGoal: sharedGoal.trim() || 'ร่วมออกแบบและทดลองใช้ในห้องเรียนอย่างมั่นใจ',
      methods: parsedMethods.length > 0 ? parsedMethods : ['Coaching แบบคู่คิด'],
      tools: tools.trim() || 'AI Teaching Assistant · แบบสะท้อนคิด 1 นาที',
      period: period.trim() || 'ภาคเรียนที่ 2 / 2569',
      status,
    };

    if (editingPlanId && onUpdatePlan) {
      onUpdatePlan(editingPlanId, payload);
    } else {
      onAddPlan(payload);
    }
    resetPlanForm();
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            แผนการนิเทศและวิเคราะห์ความต้องการจำเป็น
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            กำหนดประเด็นจากปัญหาและความต้องการจริงของครู พร้อมเครื่องมือที่ไม่เพิ่มภาระเอกสาร
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetPlanForm();
              setShowForm(false);
            } else {
              resetPlanForm();
              setShowForm(true);
            }
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          สร้างแผนการนิเทศใหม่
        </button>
      </div>

      {/* Needs Analysis Summary */}
      <section className="rounded-2xl bg-sky-50 border border-sky-200 p-5">
        <h2 className="text-sm font-bold text-sky-900">
          สรุปความต้องการจำเป็นของครู (Needs Assessment)
        </h2>
        {state.supervisionPlans.length === 0 ? (
          <p className="mt-2 text-xs text-sky-800">
            ยังไม่มีข้อมูลความต้องการจำเป็นที่บันทึกไว้ — ข้อมูลจะสรุปอัตโนมัติเมื่อคุณสร้างแผนการนิเทศร่วมกับครู
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white border border-sky-100 p-3.5">
              <p className="text-xs text-slate-500">แผนการนิเทศที่บันทึก</p>
              <p className="mt-1 text-lg font-bold text-sky-700 tabular-nums">
                {state.supervisionPlans.length} แผน
              </p>
              <p className="mt-0.5 text-xs text-slate-600">สอดคล้องกับความต้องการจริงของครู</p>
            </div>
            <div className="rounded-xl bg-white border border-sky-100 p-3.5">
              <p className="text-xs text-slate-500">กิจกรรม Coaching ที่เชื่อมโยง</p>
              <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                {state.coachingRecords.length} ครั้ง
              </p>
              <p className="mt-0.5 text-xs text-slate-600">ร่วมคิดและสนับสนุนเชิงกัลยาณมิตร</p>
            </div>
            <div className="rounded-xl bg-white border border-sky-100 p-3.5">
              <p className="text-xs text-slate-500">นวัตกรรมในชุมชน PLC</p>
              <p className="mt-1 text-lg font-bold text-sky-700 tabular-nums">
                {state.plcPosts.length} รายการ
              </p>
              <p className="mt-0.5 text-xs text-slate-600">พร้อมนำมาต่อยอดในวงเรียนรู้</p>
            </div>
          </div>
        )}
      </section>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-sky-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {editingPlanId ? 'แก้ไขแผนการนิเทศกัลยาณมิตร' : 'สร้างแผนการนิเทศกัลยาณมิตรใหม่'}
            </h2>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as SupervisionPlan['status'])}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
            >
              <option value="วางแผนร่วมกัน">วางแผนร่วมกัน</option>
              <option value="กำลังดำเนินการ">กำลังดำเนินการ</option>
              <option value="สรุปผลแล้ว">สรุปผลแล้ว</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">ชื่อแผน / ประเด็นนิเทศ *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น การส่งเสริมทักษะการอ่านคิดวิเคราะห์ ป.4–6"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">กลุ่มเป้าหมาย</label>
              <input
                type="text"
                value={targetGroup}
                onChange={(e) => setTargetGroup(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ช่วงเวลา / ภาคเรียน</label>
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ปัญหาและความต้องการจำเป็นของครู *</label>
            <textarea
              rows={2}
              required
              value={needIdentified}
              onChange={(e) => setNeedIdentified(e.target.value)}
              placeholder="สรุปเสียงสะท้อนจากครูว่าอยากให้ช่วยเรื่องอะไร..."
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">เป้าหมายที่ตกลงร่วมกัน</label>
              <input
                type="text"
                value={sharedGoal}
                onChange={(e) => setSharedGoal(e.target.value)}
                placeholder="ผลลัพธ์ที่ครูและ ศน. อยากเห็นร่วมกัน"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                รูปแบบ / วิธีการ (คั่นด้วย ,)
              </label>
              <input
                type="text"
                value={methodsText}
                onChange={(e) => setMethodsText(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">เครื่องมือที่ใช้</label>
              <input
                type="text"
                value={tools}
                onChange={(e) => setTools(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetPlanForm();
                setShowForm(false);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              {editingPlanId ? 'บันทึกการแก้ไขแผน' : 'บันทึกแผนการนิเทศ'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {state.supervisionPlans.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            ยังไม่มีแผนการนิเทศที่บันทึกไว้ — กด “สร้างแผนการนิเทศใหม่” ด้านบนเพื่อเริ่มต้น
          </div>
        ) : (
          state.supervisionPlans.map((plan) => (
            <div key={plan.id} className="rounded-2xl bg-white border border-slate-200 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <ClipboardList className="w-4 h-4 text-sky-600" />
                  <span>{plan.period}</span>
                  <span aria-hidden="true">·</span>
                  <span>{plan.targetGroup}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-700 mr-1">{plan.status}</span>
                  {onUpdatePlan && (
                    <button
                      type="button"
                      onClick={() => handleStartEditPlan(plan)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      แก้ไข
                    </button>
                  )}
                  {onDeletePlan && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePlan(plan)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      ลบ
                    </button>
                  )}
                </div>
              </div>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900">{plan.title}</h3>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-semibold text-slate-500">ความต้องการจำเป็น</p>
                  <p className="mt-1 text-slate-800">{plan.needIdentified}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100">
                  <p className="text-xs font-semibold text-emerald-800">เป้าหมายร่วมกัน</p>
                  <p className="mt-1 text-slate-800">{plan.sharedGoal}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600">
                วิธีการ & เครื่องมือ: <span className="font-medium text-slate-800">{plan.methods.join(' · ')} ({plan.tools})</span>
              </p>
            </div>
          ))
        )}
      </div>

      {confirmDeletePlan && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันการลบแผนการนิเทศ?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบแผน “{confirmDeletePlan.title}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePlan(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePlan?.(confirmDeletePlan.id);
                  if (editingPlanId === confirmDeletePlan.id) {
                    resetPlanForm();
                    setShowForm(false);
                  }
                  setConfirmDeletePlan(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบแผน
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================
   06. Coaching Record Screen
   ========================================================= */
const TOPIC_QUICK_CHIPS = [
  'ออกแบบคำถามกระตุ้นคิดขั้นนำ',
  'จัดกิจกรรม Active Learning',
  'ปรับใบงาน/สื่อลดภาระครู',
  'การวัดผลตามสภาพจริงในชั้นเรียน',
  'เสริมบรรยากาศเชิงบวกในห้องเรียน',
];

const AGREEMENT_QUICK_CHIPS = [
  'ทดลองใช้คำถามปลายเปิด 2-3 ข้อในคาบถัดไป',
  'จัดกิจกรรมจับคู่/กลุ่มย่อย 10 นาที',
  'ปรับใบงานให้กระชับ เน้นลงมือปฏิบัติ',
  'เก็บเสียงสะท้อนผู้เรียน 1 นาทีท้ายคาบ',
];

const PREP_QUICK_CHIPS = [
  'ขอคำปรึกษาการออกแบบกิจกรรมนำเข้าสู่บทเรียน',
  'ทบทวนแผนการสอนและใบงานก่อนใช้จริง',
  'หาแนวทางช่วยผู้เรียนที่ไม่กล้าตอบคำถาม',
  'ปรึกษาเกณฑ์การวัดและประเมินผลตามสภาพจริง',
];

const MAX_INLINE_PREP_BYTES = 180 * 1024;

type PreparedCoachingFile = {
  dataUrl?: string;
  rawFile?: File;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

async function readCoachingPrepFile(file: File): Promise<PreparedCoachingFile> {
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
  if (file.size <= MAX_INLINE_PREP_BYTES) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.startsWith('data:')) {
          reject(new Error('ไม่สามารถอ่านไฟล์นี้ได้'));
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

function formatCoachingFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function formatIsoToThaiShort(isoDate: string): string {
  const months = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  const d = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return isoDate || 'วันนี้';
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function computeCalendarWindow(rec: CoachingRecord): { startStr: string; endStr: string } {
  const baseDate = rec.appointmentDateIso
    ? new Date(`${rec.appointmentDateIso}T00:00:00`)
    : new Date();
  const safeBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  let hour = 13;
  let minute = 30;
  if (rec.appointmentTime) {
    const m = /^(\d{1,2}):(\d{2})/.exec(rec.appointmentTime.trim());
    if (m) {
      hour = Math.min(23, Math.max(0, Number(m[1])));
      minute = Math.min(59, Math.max(0, Number(m[2])));
    }
  }

  const start = new Date(
    safeBase.getFullYear(),
    safeBase.getMonth(),
    safeBase.getDate(),
    hour,
    minute,
    0
  );
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const pad = (n: number) => String(n).padStart(2, '0');
  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

  return { startStr: fmtLocal(start), endStr: fmtLocal(end) };
}

function buildGoogleCalendarUrl(rec: CoachingRecord): string {
  const { startStr, endStr } = computeCalendarWindow(rec);
  const title = `Coaching: ${rec.topic}`;
  const location =
    rec.format === 'นัดหมายออนไลน์'
      ? rec.meetingLink || 'ออนไลน์'
      : rec.locationOrClassroom || rec.schoolName;
  const detailsParts = [
    `ครูผู้ร่วมพัฒนา: ${rec.teacherName}`,
    `คู่คิดนิเทศ / ศน.: ${rec.supervisorName}`,
    `รูปแบบ: ${rec.format}`,
    rec.prepNote || rec.sharedAgreement
      ? `สิ่งที่ปรึกษา / เตรียมล่วงหน้า: ${rec.prepNote || rec.sharedAgreement}`
      : '',
    rec.prepLink ? `ลิงก์เอกสาร: ${rec.prepLink}` : '',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startStr}/${endStr}`,
    details: detailsParts.join('\n'),
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadAppointmentIcs(rec: CoachingRecord): void {
  const { startStr, endStr } = computeCalendarWindow(rec);
  const location =
    rec.format === 'นัดหมายออนไลน์'
      ? rec.meetingLink || 'ออนไลน์'
      : rec.locationOrClassroom || rec.schoolName;
  const description = [
    `ครูผู้ร่วมพัฒนา: ${rec.teacherName}`,
    `คู่คิดนิเทศ / ศน.: ${rec.supervisorName}`,
    `สิ่งที่ปรึกษา/เตรียมล่วงหน้า: ${rec.prepNote || rec.sharedAgreement || '-'}`,
  ]
    .join('\\n')
    .replace(/,/g, '\\,');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//S-COACH AI//Coaching Appointment//TH',
    'BEGIN:VEVENT',
    `UID:${rec.id}@scoach.ai`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:Coaching: ${rec.topic.replace(/,/g, '\\,')}`,
    `LOCATION:${location.replace(/,/g, '\\,')}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `coaching-${rec.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const CoachingRecordScreen: React.FC<{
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
  onAddCoaching: (record: Omit<CoachingRecord, 'id'>, chunkedFile?: File) => Promise<void> | void;
  onUpdateCoaching?: (
    recordId: string,
    updates: Partial<CoachingRecord>,
    logAction?: string,
    options?: { chunkedFile?: File; removePrepAttachment?: boolean }
  ) => Promise<void> | void;
  onDeleteCoaching?: (recordId: string) => Promise<void> | void;
  onLoadCoachingAttachment?: (rec: CoachingRecord) => Promise<string | null>;
  onLoadCoachingSlotAttachment?: (
    rec: CoachingRecord,
    slot: CoachingAttachmentSlot
  ) => Promise<string | null>;
  onSaveTeacherReflection?: (
    recordId: string,
    reflection: Omit<
      TeacherPostSupervisionReflection,
      'submittedByUid' | 'submittedByName' | 'updatedAt'
    >,
    options?: { chunkedFile?: File; removeEvidence?: boolean }
  ) => Promise<void>;
  onLinkReflectionToGoal?: (
    goalId: string,
    phase: PdcaPhase,
    record: CoachingRecord
  ) => Promise<void>;
  onSaveSupervisionResult?: (
    recordId: string,
    result: Omit<SupervisorResultRecord, 'submittedByUid' | 'submittedByName' | 'updatedAt'>,
    options?: { chunkedFile?: File; removeEvidenceFile?: boolean }
  ) => Promise<void>;
  onUpdateFollowUp?: (
    recordId: string,
    followUp: {
      status: CoachingRecord['status'];
      followUpOutcome: NonNullable<CoachingRecord['followUpOutcome']>;
      followUpNote: string;
    }
  ) => void;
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
  onAddCoaching,
  onUpdateCoaching,
  onDeleteCoaching,
  onLoadCoachingAttachment,
  onLoadCoachingSlotAttachment,
  onSaveTeacherReflection,
  onLinkReflectionToGoal,
  onSaveSupervisionResult,
  onUpdateFollowUp,
}) => {
  const isTeacherView = state.role === 'teacher';

  const [showForm, setShowForm] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [teacherUid, setTeacherUid] = useState<string>(
    isTeacherView ? currentUserUid || '' : ''
  );
  const [teacherName, setTeacherName] = useState(isTeacherView ? currentUserName || '' : '');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [supervisorUid, setSupervisorUid] = useState<string>(() => {
    if (!isTeacherView && currentUserUid && supervisors.some((s) => s.uid === currentUserUid)) {
      return currentUserUid;
    }
    return '';
  });
  const [supervisorName, setSupervisorName] = useState(
    !isTeacherView ? currentUserName || '' : ''
  );
  const [format, setFormat] = useState<CoachingRecord['format']>('สนทนาสะท้อนคิด');
  const [date, setDate] = useState('วันนี้');
  const [appointmentDateIso, setAppointmentDateIso] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [appointmentTime, setAppointmentTime] = useState('13:30');
  const [locationOrClassroom, setLocationOrClassroom] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [topic, setTopic] = useState('');
  const [sharedAgreement, setSharedAgreement] = useState('');
  const [encouragementNote, setEncouragementNote] = useState('');
  const [prepLink, setPrepLink] = useState('');
  const [prepFile, setPrepFile] = useState<PreparedCoachingFile | null>(null);
  const [existingAttachmentLabel, setExistingAttachmentLabel] = useState<string | null>(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);
  const [prepFileError, setPrepFileError] = useState<string | null>(null);
  const [prepFileReading, setPrepFileReading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [status, setStatus] = useState<CoachingRecord['status']>(
    isTeacherView ? 'นัดหมายล่วงหน้า' : 'บันทึกแล้ว'
  );
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<CoachingRecord | null>(null);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'pending'>('all');
  const [decliningRecordId, setDecliningRecordId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const [completingRecordId, setCompletingRecordId] = useState<string | null>(null);
  const [completeAgreement, setCompleteAgreement] = useState('');
  const [completeEncouragement, setCompleteEncouragement] = useState('');

  const [editingFollowUpId, setEditingFollowUpId] = useState<string | null>(null);
  const [followUpOutcome, setFollowUpOutcome] =
    useState<NonNullable<CoachingRecord['followUpOutcome']>>('ดีขึ้น');
  const [followUpNote, setFollowUpNote] = useState('');
  const [downloadingRecId, setDownloadingRecId] = useState<string | null>(null);
  const [downloadingSlotKey, setDownloadingSlotKey] = useState<string | null>(null);
  const [reflectionModalRecordId, setReflectionModalRecordId] = useState<string | null>(null);
  const [resultModalRecordId, setResultModalRecordId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; alt: string } | null>(null);

  useEffect(() => {
    if (
      !editingRecordId &&
      !isTeacherView &&
      !supervisorUid &&
      currentUserUid &&
      supervisors.some((s) => s.uid === currentUserUid)
    ) {
      const me = supervisors.find((s) => s.uid === currentUserUid);
      setSupervisorUid(currentUserUid);
      if (me) setSupervisorName(me.displayName);
    }
  }, [currentUserUid, editingRecordId, isTeacherView, supervisorUid, supervisors]);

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

  const isScheduledMode = status === 'นัดหมายล่วงหน้า';
  const isOnlineFormat = format === 'นัดหมายออนไลน์';

  const canCurrentUserConfirm = (rec: CoachingRecord): boolean =>
    Boolean(
      isAdminUser ||
        (rec.supervisorUid &&
          rec.supervisorUid === currentUserUid &&
          supervisors.some((s) => s.uid === currentUserUid))
    );

  const hasDraftContent = Boolean(
    editingRecordId ||
      topic.trim() ||
      sharedAgreement.trim() ||
      locationOrClassroom.trim() ||
      meetingLink.trim() ||
      prepLink.trim() ||
      prepFile ||
      (!isTeacherView && !isScheduledMode && encouragementNote.trim()) ||
      (!isTeacherView && (teacherUid || teacherName.trim())) ||
      (isTeacherView && supervisorUid)
  );

  const resetFormFields = () => {
    setEditingRecordId(null);
    setTeacherUid(isTeacherView ? currentUserUid || '' : '');
    setTeacherName(isTeacherView ? currentUserName || '' : '');
    setSubjectFilter('all');
    const defaultSup =
      !isTeacherView && currentUserUid ? supervisors.find((s) => s.uid === currentUserUid) : undefined;
    setSupervisorUid(defaultSup?.uid || '');
    setSupervisorName(defaultSup?.displayName || (!isTeacherView ? currentUserName || '' : ''));
    setFormat('สนทนาสะท้อนคิด');
    setDate('วันนี้');
    setAppointmentDateIso(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
    setAppointmentTime('13:30');
    setTopic('');
    setSharedAgreement('');
    setEncouragementNote('');
    setLocationOrClassroom('');
    setMeetingLink('');
    setPrepLink('');
    setPrepFile(null);
    setExistingAttachmentLabel(null);
    setRemoveExistingAttachment(false);
    setPrepFileError(null);
    setSubmitError(null);
    setStatus(isTeacherView ? 'นัดหมายล่วงหน้า' : 'บันทึกแล้ว');
  };

  const handleStartEditRecord = (rec: CoachingRecord) => {
    setEditingRecordId(rec.id);
    const matchedTeacher = teachers.find((t) => t.uid === rec.teacherUid);
    setTeacherUid(matchedTeacher?.uid || rec.teacherUid || (isTeacherView ? currentUserUid || '' : ''));
    setTeacherName(matchedTeacher?.displayName || rec.teacherName || '');
    setSubjectFilter('all');
    const matchedSup = supervisors.find((s) => s.uid === rec.supervisorUid);
    setSupervisorUid(matchedSup?.uid || '');
    setSupervisorName(matchedSup?.displayName || rec.supervisorName || '');
    setFormat(rec.format);
    setStatus(rec.status);
    setDate(rec.date || 'วันนี้');
    setAppointmentDateIso(
      rec.appointmentDateIso || new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    );
    setAppointmentTime(rec.appointmentTime || '13:30');
    setLocationOrClassroom(rec.locationOrClassroom || '');
    setMeetingLink(rec.meetingLink || '');
    setTopic(rec.topic || '');
    setSharedAgreement(
      rec.status === 'นัดหมายล่วงหน้า'
        ? rec.prepNote || rec.sharedAgreement || ''
        : rec.sharedAgreement || ''
    );
    setEncouragementNote(rec.encouragementNote || '');
    setPrepLink(rec.prepLink || '');
    setPrepFile(null);
    const hasExistingFile = Boolean(
      rec.prepAttachmentDataUrl ||
        (rec.prepAttachmentChunkCount && rec.prepAttachmentChunkCount > 0)
    );
    setExistingAttachmentLabel(
      hasExistingFile
        ? `${rec.prepAttachmentFileName || 'ไฟล์แนบเตรียมคุย'}${
            rec.prepAttachmentSizeBytes
              ? ` (${formatCoachingFileSize(rec.prepAttachmentSizeBytes)})`
              : ''
          }`
        : null
    );
    setRemoveExistingAttachment(false);
    setPrepFileError(null);
    setSubmitError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestCloseForm = () => {
    if (submitting) return;
    if (hasDraftContent) {
      setConfirmCancelOpen(true);
      return;
    }
    resetFormFields();
    setShowForm(false);
  };

  const handleConfirmDiscard = () => {
    resetFormFields();
    setConfirmCancelOpen(false);
    setShowForm(false);
  };

  const appendQuickChip = (
    currentValue: string,
    chip: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const trimmed = currentValue.trim();
    if (!trimmed) {
      setter(chip);
      return;
    }
    if (trimmed.includes(chip)) return;
    setter(`${trimmed} · ${chip}`);
  };

  const handlePrepFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPrepFileError(null);
    setPrepFileReading(true);
    try {
      const prepared = await readCoachingPrepFile(file);
      setPrepFile(prepared);
      setRemoveExistingAttachment(false);
    } catch (err) {
      setPrepFileError(err instanceof Error ? err.message : 'ไม่สามารถแนบไฟล์ได้');
    } finally {
      setPrepFileReading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || submitting || prepFileReading) return;

    const chosenTeacher = !isTeacherView
      ? teachers.find((t) => t.uid === teacherUid)
      : undefined;

    if (!isTeacherView && !chosenTeacher && !(editingRecordId && teacherName.trim())) {
      setSubmitError('กรุณาเลือกครูผู้ร่วมพัฒนาที่มีรายชื่อในระบบ S-COACH เท่านั้น');
      return;
    }

    const chosenSup = supervisors.find((s) => s.uid === supervisorUid);
    if (!chosenSup) {
      setSubmitError('กรุณาเลือกศึกษานิเทศก์ที่มีรายชื่อในระบบ S-COACH เท่านั้น');
      return;
    }

    const effectiveTeacherUid = isTeacherView ? currentUserUid : chosenTeacher?.uid;
    const effectiveTeacherName = isTeacherView
      ? currentUserName || teacherName.trim()
      : chosenTeacher?.displayName || teacherName.trim();
    const effectiveSchoolName = isTeacherView
      ? state.schoolName
      : chosenTeacher?.schoolName || state.schoolName;
    const effectiveSubjectGroup =
      (isTeacherView ? currentUserSubjectGroup : chosenTeacher?.subjectGroup) ||
      chosenSup.subjectGroup ||
      currentUserSubjectGroup ||
      undefined;

    if (!effectiveTeacherName) {
      setSubmitError('กรุณาเลือกครูผู้ร่วมพัฒนา');
      return;
    }

    const canSelfConfirm = Boolean(
      isAdminUser ||
        (chosenSup.uid === currentUserUid && supervisors.some((s) => s.uid === currentUserUid))
    );

    setSubmitError(null);
    setSubmitting(true);
    try {
      const displayDate = isScheduledMode
        ? formatIsoToThaiShort(appointmentDateIso)
        : date.trim() || 'วันนี้';
      const cleanedAgreement = sharedAgreement.trim();

      if (editingRecordId && onUpdateCoaching) {
        const existingEditingRec = state.coachingRecords.find((r) => r.id === editingRecordId);
        const shouldResubmitPending = Boolean(
          isTeacherView &&
            existingEditingRec &&
            (existingEditingRec.appointmentConfirmation === 'ปฏิเสธนัดหมาย' ||
              existingEditingRec.supervisorUid !== chosenSup.uid)
        );
        const updates: Partial<CoachingRecord> = {
          date: displayDate,
          appointmentDateIso: isScheduledMode ? appointmentDateIso : undefined,
          appointmentTime: isScheduledMode ? appointmentTime.trim() || '13:30' : undefined,
          teacherUid: effectiveTeacherUid,
          teacherName: effectiveTeacherName,
          schoolName: effectiveSchoolName,
          subjectGroup: effectiveSubjectGroup,
          supervisorUid: chosenSup.uid,
          supervisorName: chosenSup.displayName,
          supervisorRole: chosenSup.role,
          format,
          topic: topic.trim(),
          status,
          ...(shouldResubmitPending
            ? { appointmentConfirmation: 'รอ ศน. ยืนยัน', rejectionReason: undefined }
            : {}),
          meetingLink: isOnlineFormat ? meetingLink.trim() || undefined : undefined,
          locationOrClassroom: !isOnlineFormat ? locationOrClassroom.trim() || undefined : undefined,
          prepLink: prepLink.trim() || undefined,
          prepNote: isScheduledMode
            ? cleanedAgreement || 'เตรียมประเด็นและสื่อประกอบการสอนเพื่อแลกเปลี่ยนร่วมกัน'
            : undefined,
          sharedAgreement: isScheduledMode
            ? ''
            : cleanedAgreement || 'ร่วมทดลองกิจกรรมตามบริบทห้องเรียน',
          encouragementNote:
            isTeacherView || isScheduledMode
              ? ''
              : encouragementNote.trim() || 'พร้อมสนับสนุนสื่อและแนวทางเพิ่มเติมเสมอครับ',
          ...(prepFile
            ? {
                ...(prepFile.dataUrl ? { prepAttachmentDataUrl: prepFile.dataUrl } : {}),
                prepAttachmentFileName: prepFile.fileName,
                prepAttachmentMimeType: prepFile.mimeType,
                prepAttachmentSizeBytes: prepFile.sizeBytes,
              }
            : {}),
        };

        await onUpdateCoaching(editingRecordId, updates, 'แก้ไขบันทึก / นัดหมาย Coaching', {
          chunkedFile: prepFile?.rawFile,
          removePrepAttachment: removeExistingAttachment && !prepFile,
        });
      } else {
        await onAddCoaching(
          {
            date: displayDate,
            ...(isScheduledMode
              ? {
                  appointmentDateIso,
                  appointmentTime: appointmentTime.trim() || '13:30',
                  appointmentConfirmation: canSelfConfirm ? 'ยืนยันแล้ว' : 'รอ ศน. ยืนยัน',
                  prepNote:
                    cleanedAgreement || 'เตรียมประเด็นและสื่อประกอบการสอนเพื่อแลกเปลี่ยนร่วมกัน',
                }
              : {
                  appointmentConfirmation: canSelfConfirm ? 'ยืนยันแล้ว' : 'รอ ศน. ยืนยัน',
                }),
            teacherUid: effectiveTeacherUid,
            teacherName: effectiveTeacherName,
            schoolName: effectiveSchoolName,
            subjectGroup: effectiveSubjectGroup,
            supervisorUid: chosenSup.uid,
            supervisorName: chosenSup.displayName,
            supervisorRole: chosenSup.role,
            format,
            topic: topic.trim(),
            sharedAgreement: isScheduledMode
              ? ''
              : cleanedAgreement || 'ร่วมทดลองกิจกรรมตามบริบทห้องเรียน',
            encouragementNote:
              isTeacherView || isScheduledMode
                ? ''
                : encouragementNote.trim() || 'พร้อมสนับสนุนสื่อและแนวทางเพิ่มเติมเสมอครับ',
            status,
            ...(isOnlineFormat && meetingLink.trim() ? { meetingLink: meetingLink.trim() } : {}),
            ...(!isOnlineFormat && locationOrClassroom.trim()
              ? { locationOrClassroom: locationOrClassroom.trim() }
              : {}),
            ...(prepLink.trim() ? { prepLink: prepLink.trim() } : {}),
            ...(prepFile
              ? {
                  ...(prepFile.dataUrl ? { prepAttachmentDataUrl: prepFile.dataUrl } : {}),
                  prepAttachmentFileName: prepFile.fileName,
                  prepAttachmentMimeType: prepFile.mimeType,
                  prepAttachmentSizeBytes: prepFile.sizeBytes,
                }
              : {}),
          },
          prepFile?.rawFile
        );
      }
      resetFormFields();
      setShowForm(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCompleteTalk = (rec: CoachingRecord) => {
    setCompletingRecordId(rec.id);
    setCompleteAgreement(rec.sharedAgreement || rec.prepNote || '');
    setCompleteEncouragement(rec.encouragementNote || '');
  };

  const handleSaveCompleteTalk = (e: React.FormEvent, rec: CoachingRecord) => {
    e.preventDefault();
    if (!onUpdateCoaching) return;
    const allowConfirm = canCurrentUserConfirm(rec);
    onUpdateCoaching(
      rec.id,
      {
        status: 'ดำเนินการแล้ว',
        sharedAgreement:
          completeAgreement.trim() || 'ร่วมทดลองกิจกรรมตามที่ได้หารือร่วมกัน',
        encouragementNote: isTeacherView
          ? rec.encouragementNote || ''
          : completeEncouragement.trim() || 'พร้อมสนับสนุนและเป็นกำลังใจให้ในการทดลองใช้ครับ',
        appointmentConfirmation: allowConfirm
          ? 'ยืนยันแล้ว'
          : rec.appointmentConfirmation || 'รอ ศน. ยืนยัน',
        ...(allowConfirm ? { rejectionReason: undefined } : {}),
      },
      'บันทึกผลหลังการพูดคุย (ดำเนินการแล้ว)'
    );
    setCompletingRecordId(null);
    setCompleteAgreement('');
    setCompleteEncouragement('');
  };

  const handleAcceptAppointment = (rec: CoachingRecord) => {
    if (!onUpdateCoaching || !canCurrentUserConfirm(rec)) return;
    onUpdateCoaching(
      rec.id,
      { appointmentConfirmation: 'ยืนยันแล้ว', rejectionReason: undefined },
      'ตอบรับยืนยันนัดหมาย Coaching'
    );
    if (decliningRecordId === rec.id) {
      setDecliningRecordId(null);
      setDeclineReason('');
    }
  };

  const handleOpenDecline = (rec: CoachingRecord) => {
    if (!canCurrentUserConfirm(rec)) return;
    setDecliningRecordId(rec.id);
    setDeclineReason(rec.rejectionReason || '');
  };

  const handleSubmitDecline = (e: React.FormEvent, rec: CoachingRecord) => {
    e.preventDefault();
    if (!onUpdateCoaching || !canCurrentUserConfirm(rec)) return;
    onUpdateCoaching(
      rec.id,
      {
        appointmentConfirmation: 'ปฏิเสธนัดหมาย',
        rejectionReason:
          declineReason.trim() || 'ไม่สะดวกในช่วงเวลาที่นัดหมาย กรุณาเลือกวัน-เวลาใหม่อีกครั้ง',
      },
      'ปฏิเสธนัดหมาย Coaching'
    );
    setDecliningRecordId(null);
    setDeclineReason('');
  };

  const handleResetToPending = (rec: CoachingRecord) => {
    if (!onUpdateCoaching || !canCurrentUserConfirm(rec)) return;
    onUpdateCoaching(
      rec.id,
      { appointmentConfirmation: 'รอ ศน. ยืนยัน', rejectionReason: undefined },
      'เปลี่ยนสถานะนัดหมายเป็นรอ ศน. ยืนยัน'
    );
  };

  const handleDownloadPrepFile = async (rec: CoachingRecord) => {
    if (!onLoadCoachingAttachment) return;
    setDownloadingRecId(rec.id);
    try {
      const url = await onLoadCoachingAttachment(rec);
      if (!url) return;
      const link = document.createElement('a');
      link.href = url;
      link.download = rec.prepAttachmentFileName || `${rec.topic}.bin`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (url.startsWith('blob:')) {
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } catch (err) {
      console.error('Failed to download prep file:', err);
    } finally {
      setDownloadingRecId(null);
    }
  };

  const handleDownloadSlotFile = async (
    rec: CoachingRecord,
    slot: CoachingAttachmentSlot,
    fileName: string
  ) => {
    const loader = onLoadCoachingSlotAttachment
      ? (r: CoachingRecord) => onLoadCoachingSlotAttachment(r, slot)
      : slot === 'prep'
        ? onLoadCoachingAttachment
        : undefined;
    if (!loader) return;
    const key = `${rec.id}:${slot}`;
    setDownloadingSlotKey(key);
    try {
      const url = await loader(rec);
      if (!url) return;
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (url.startsWith('blob:')) {
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } catch (err) {
      console.error('Failed to download evidence file:', err);
    } finally {
      setDownloadingSlotKey(null);
    }
  };

  const handleOpenFollowUpEditor = (rec: CoachingRecord) => {
    setEditingFollowUpId(rec.id);
    setFollowUpOutcome(rec.followUpOutcome || 'ดีขึ้น');
    setFollowUpNote(rec.followUpNote || '');
  };

  const handleSaveFollowUp = (e: React.FormEvent, recordId: string) => {
    e.preventDefault();
    if (!onUpdateFollowUp) return;
    onUpdateFollowUp(recordId, {
      status: 'ติดตามผลแล้ว',
      followUpOutcome,
      followUpNote:
        followUpNote.trim() ||
        (followUpOutcome === 'ดีขึ้น'
          ? 'ทดลองนำไปใช้ในห้องเรียนแล้ว ผู้เรียนมีส่วนร่วมและผลลัพธ์ดีขึ้น'
          : followUpOutcome === 'ต้องปรับเพิ่ม'
            ? 'ทดลองนำไปใช้แล้ว พบจุดที่ควรปรับจูนเพิ่มเติมในรอบถัดไป'
            : 'ทดลองนำไปใช้จริงในห้องเรียนเรียบร้อยแล้ว'),
    });
    setEditingFollowUpId(null);
    setFollowUpNote('');
  };

  const activeAgreementChips = isScheduledMode ? PREP_QUICK_CHIPS : AGREEMENT_QUICK_CHIPS;

  const pendingIncomingRecords = state.coachingRecords.filter(
    (r) =>
      r.status === 'นัดหมายล่วงหน้า' &&
      (r.appointmentConfirmation || 'รอ ศน. ยืนยัน') === 'รอ ศน. ยืนยัน' &&
      (isAdminUser || r.supervisorUid === currentUserUid)
  );

  const displayedRecords =
    filterMode === 'pending' && (!isTeacherView || isAdminUser)
      ? pendingIncomingRecords
      : state.coachingRecords;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            บันทึกการนิเทศและ Coaching (Coaching Record)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            บันทึกข้อตกลงร่วมกันและนัดหมายกับศึกษานิเทศก์ในระบบ (เห็นได้เฉพาะผู้ส่งนัดและ ศน. ที่เลือกเท่านั้น)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              handleRequestCloseForm();
            } else {
              setShowForm(true);
            }
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <CalendarClock className="w-4 h-4" />
          บันทึก / นัดหมาย Coaching
        </button>
      </div>

      {(!isTeacherView || isAdminUser) && pendingIncomingRecords.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">
                แจ้งเตือน: มีคำขอนัดหมายจากครู {pendingIncomingRecords.length} รายการ รอคุณตอบรับหรือปฏิเสธ
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                เฉพาะศึกษานิเทศก์ที่ครูระบุชื่อเท่านั้นที่มองเห็นคำขอนัดหมายนี้ สามารถกดตอบรับหรือปฏิเสธได้ทันที
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFilterMode(filterMode === 'pending' ? 'all' : 'pending')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                filterMode === 'pending'
                  ? 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              {filterMode === 'pending'
                ? 'แสดงรายการทั้งหมด'
                : `ดูเฉพาะรอตอบรับ (${pendingIncomingRecords.length})`}
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {editingRecordId
                ? 'แก้ไขบันทึก / นัดหมาย Coaching'
                : isScheduledMode
                  ? 'นัดหมาย Coaching ล่วงหน้า'
                  : 'บันทึกกิจกรรม Coaching หรือนัดหมายล่วงหน้า'}
            </h2>
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">สถานะ:</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CoachingRecord['status'])}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
              >
                <option value="บันทึกแล้ว">บันทึกแล้ว</option>
                <option value="นัดหมายล่วงหน้า">นัดหมายล่วงหน้า</option>
                <option value="ดำเนินการแล้ว">ดำเนินการแล้ว</option>
                <option value="ติดตามผลแล้ว">ติดตามผลแล้ว</option>
              </select>
            </div>
          </div>

          {/* Row 1: Teacher (Strict DB Select in Supervisor Mode), Supervisor Assignee (Strict DB Select + Subject Match), Format */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  ชื่อครูผู้ร่วมพัฒนา *
                </label>
                {!isTeacherView && onRefreshTeachers && (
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
              {isTeacherView ? (
                <div className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 flex flex-col justify-center">
                  <span className="font-medium truncate">{currentUserName || teacherName}</span>
                  {currentUserSubjectGroup && (
                    <span className="text-[11px] text-sky-700 truncate">
                      กลุ่มสาระฯ {currentUserSubjectGroup}
                    </span>
                  )}
                </div>
              ) : (
                <>
                  <select
                    required
                    value={teacherUid}
                    onChange={(e) => {
                      const nextUid = e.target.value;
                      setTeacherUid(nextUid);
                      const matched = teachers.find((t) => t.uid === nextUid);
                      setTeacherName(matched?.displayName || '');
                    }}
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
                        {t.displayName} · {t.subjectGroup || 'ยังไม่ระบุกลุ่มสาระฯ'} ·{' '}
                        {t.schoolName}
                      </option>
                    ))}
                  </select>
                  {!loadingTeachers && teachers.length === 0 && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      ยังไม่มีสมาชิกหมวดครูผู้สอนในฐานข้อมูล กรุณาให้ครูเข้าสู่ระบบหรือให้แอดมินเพิ่มรายชื่อก่อน
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-sky-600 shrink-0" />
                    นัดหมายจะส่งตรงไปยังครูที่คุณเลือกในระบบ
                  </p>
                </>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  ชื่อคู่คิดนิเทศ / ศน. ผู้รับนัด *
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
                <option value="all">แสดง ศน. ทุกกลุ่มสาระ ({supervisors.length} คน)</option>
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
                onChange={(e) => {
                  const nextUid = e.target.value;
                  setSupervisorUid(nextUid);
                  const matched = supervisors.find((s) => s.uid === nextUid);
                  setSupervisorName(matched?.displayName || '');
                }}
                disabled={loadingSupervisors && supervisors.length === 0}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="">
                  {loadingSupervisors
                    ? 'กำลังดึงรายชื่อศึกษานิเทศก์ในระบบ...'
                    : filteredSupervisors.length === 0
                      ? 'ไม่พบศึกษานิเทศก์ในกลุ่มสาระที่เลือก'
                      : '-- เลือกศึกษานิเทศก์ในระบบ --'}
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
                        (sup.role === 'admin' ? 'ผู้ดูแลระบบ / ศน.' : 'ยังไม่ระบุกลุ่มสาระฯ')}{' '}
                      · {sup.schoolName}
                    </option>
                  );
                })}
              </select>
              {!loadingSupervisors && supervisors.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-700">
                  ยังไม่มีสมาชิกหมวดศึกษานิเทศก์ในฐานข้อมูล กรุณาให้ ศน. เข้าสู่ระบบหรือให้แอดมินกำหนดสิทธิ์ก่อน
                </p>
              )}
              <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
                ส่งตรงและเห็นได้เฉพาะครูกับ ศน. ที่เลือกเท่านั้น
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">รูปแบบ</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as CoachingRecord['format'])}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="สนทนาสะท้อนคิด">สนทนาสะท้อนคิด</option>
                <option value="เยี่ยมชั้นเรียนกัลยาณมิตร">เยี่ยมชั้นเรียนกัลยาณมิตร</option>
                <option value="Co-teaching">Co-teaching (สอนร่วมกัน)</option>
                <option value="นัดหมายออนไลน์">นัดหมายออนไลน์</option>
              </select>
            </div>
          </div>

          {/* Row 2: Date/Time + Parallel Location OR Online Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isScheduledMode ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    วันที่นัดหมาย
                  </label>
                  <input
                    type="date"
                    value={appointmentDateIso}
                    onChange={(e) => setAppointmentDateIso(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    เวลานัดหมาย
                  </label>
                  <input
                    type="time"
                    value={appointmentTime}
                    onChange={(e) => setAppointmentTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  วันที่บันทึกกิจกรรม
                </label>
                <input
                  type="text"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  placeholder="เช่น วันนี้ / 18 ธ.ค. 2569"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            )}

            {isOnlineFormat ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-sky-600" />
                  ลิงก์ประชุมออนไลน์
                </label>
                <input
                  type="text"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="เช่น https://meet.google.com/xxx-yyyy-zzz"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  สถานที่ / อาคาร-ห้องเรียน / ระดับชั้นและวิชา
                </label>
                <input
                  type="text"
                  value={locationOrClassroom}
                  onChange={(e) => setLocationOrClassroom(e.target.value)}
                  placeholder="เช่น อาคาร 2 ห้อง 204 · วิทยาศาสตร์ ป.5/1"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            )}
          </div>

          {/* Topic + Quick Chips */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              ประเด็นที่ร่วมคิดร่วมเรียนรู้ *
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="เช่น ออกแบบคำถามกระตุ้นคิดขั้นนำ 5 นาที"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1 mr-0.5">
                <Sparkles className="w-3 h-3 text-sky-600" />
                เลือกด่วน:
              </span>
              {TOPIC_QUICK_CHIPS.map((chip) => {
                const selected = topic.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendQuickChip(topic, chip, setTopic)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    + {chip}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Agreement / Prep Note + Conditional Encouragement Box */}
          <div
            className={`grid grid-cols-1 ${
              isTeacherView || isScheduledMode ? '' : 'sm:grid-cols-2'
            } gap-3`}
          >
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                {isScheduledMode
                  ? 'สิ่งที่อยากปรึกษา / เตรียมล่วงหน้า'
                  : 'ข้อตกลงร่วมเพื่อทดลองใช้'}
              </label>
              <textarea
                rows={2}
                value={sharedAgreement}
                onChange={(e) => setSharedAgreement(e.target.value)}
                placeholder={
                  isScheduledMode
                    ? 'ประเด็นที่อยากปรึกษา หรือสิ่งที่อยากให้ช่วยเตรียมก่อนคุย...'
                    : 'สิ่งที่จะลองปรับใช้ในคาบเรียนถัดไป...'
                }
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-0.5">แตะแทรก:</span>
                {activeAgreementChips.map((chip) => {
                  const selected = sharedAgreement.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => appendQuickChip(sharedAgreement, chip, setSharedAgreement)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      + {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            {!isTeacherView && !isScheduledMode && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  ข้อความเสริมพลังใจจาก ศน.
                </label>
                <textarea
                  rows={2}
                  value={encouragementNote}
                  onChange={(e) => setEncouragementNote(e.target.value)}
                  placeholder="สิ่งที่ประทับใจและกำลังใจถึงครู..."
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                />
                <p className="text-[11px] text-slate-500">
                  สำหรับคู่คิดนิเทศ/ผู้สังเกตการณ์ หรือบันทึกกำลังใจให้ตัวเอง
                </p>
              </div>
            )}
          </div>

          {/* Optional Prep Link & File Attachment */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">
              แนบไฟล์ / ลิงก์แผนการสอนเตรียมก่อนคุย (ไม่บังคับ)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={prepLink}
                  onChange={(e) => setPrepLink(e.target.value)}
                  placeholder="วางลิงก์แผนการสอน / Google Drive (ถ้ามี)"
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                  <Paperclip className="w-3.5 h-3.5 text-sky-600" />
                  <span>{prepFileReading ? 'กำลังเตรียมไฟล์...' : 'แนบไฟล์ (รูป / PDF / เอกสาร)'}</span>
                  <input
                    type="file"
                    onChange={handlePrepFileChange}
                    disabled={prepFileReading || submitting}
                    className="hidden"
                  />
                </label>
                {prepFile ? (
                  <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-sky-200 text-xs">
                    <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="max-w-[140px] truncate text-slate-800">{prepFile.fileName}</span>
                    <span className="text-[10px] text-slate-500">
                      {formatCoachingFileSize(prepFile.sizeBytes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPrepFile(null)}
                      className="text-red-600 hover:underline ml-0.5"
                    >
                      ลบ
                    </button>
                  </div>
                ) : (
                  existingAttachmentLabel &&
                  !removeExistingAttachment && (
                    <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-emerald-200 text-xs">
                      <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="max-w-[160px] truncate text-slate-800">
                        ไฟล์เดิม: {existingAttachmentLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRemoveExistingAttachment(true)}
                        className="text-red-600 hover:underline ml-0.5"
                      >
                        ลบไฟล์เดิม
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
            {prepFileError && <p className="text-xs text-red-600">{prepFileError}</p>}
          </div>

          {submitError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleRequestCloseForm}
              disabled={submitting}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm hover:bg-slate-50 disabled:opacity-60"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                prepFileReading ||
                !supervisorUid ||
                (!isTeacherView && !teacherUid && !(editingRecordId && teacherName.trim()))
              }
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingRecordId
                ? 'บันทึกการแก้ไข'
                : isScheduledMode
                  ? isTeacherView
                    ? 'ส่งนัดหมายถึง ศน.'
                    : 'ส่งนัดหมายถึงครู'
                  : 'บันทึก Coaching'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {displayedRecords.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            {filterMode === 'pending'
              ? 'ไม่มีคำขอนัดหมายที่รอการตอบรับในขณะนี้'
              : 'ยังไม่มีบันทึกหรือนัดหมาย Coaching — กดปุ่ม “บันทึก / นัดหมาย Coaching” ด้านบนเพื่อเริ่มต้น'}
          </div>
        ) : (
          displayedRecords.map((rec) => {
            const isScheduled = rec.status === 'นัดหมายล่วงหน้า';
            const isFollowedUp = rec.status === 'ติดตามผลแล้ว';
            const isDone = rec.status === 'ดำเนินการแล้ว' || rec.status === 'บันทึกแล้ว';
            const isCompleting = completingRecordId === rec.id;
            const isDeclining = decliningRecordId === rec.id;
            const isEditingFollowUp = editingFollowUpId === rec.id;
            const safeMeetingUrl = toSafeExternalUrl(rec.meetingLink);
            const safePrepUrl = toSafeExternalUrl(rec.prepLink);
            const hasPrepAttachment = Boolean(
              rec.prepAttachmentDataUrl ||
                (rec.prepAttachmentChunkCount && rec.prepAttachmentChunkCount > 0)
            );
            const confirmStatus = rec.appointmentConfirmation || 'รอ ศน. ยืนยัน';
            const userCanConfirm = canCurrentUserConfirm(rec);
            const isIncomingToMe = Boolean(
              currentUserUid &&
                rec.supervisorUid === currentUserUid &&
                rec.createdByUid !== currentUserUid
            );
            const isIncomingTeacherAppt = Boolean(
              currentUserUid &&
                rec.teacherUid === currentUserUid &&
                rec.createdByUid !== currentUserUid
            );

            return (
              <div key={rec.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                {/* Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">{rec.date}</span>
                    {rec.appointmentTime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <Clock className="w-3.5 h-3.5 text-sky-600" />
                          {rec.appointmentTime} น.
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-700 font-medium">{rec.format}</span>
                    {rec.subjectGroup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <BookMarked className="w-3.5 h-3.5 text-sky-600" />
                          {rec.subjectGroup}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>ครู: {rec.teacherName}</span>
                    {rec.supervisorName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          ศน. ผู้รับนัด: {rec.supervisorName}
                        </span>
                      </>
                    )}
                    {isIncomingToMe && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-700 font-semibold text-[11px]">
                        นัดหมายที่ส่งถึงคุณ
                      </span>
                    )}
                    {isIncomingTeacherAppt && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                        นัดหมายนิเทศจาก ศน.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isScheduled && (
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                          confirmStatus === 'ยืนยันแล้ว'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : confirmStatus === 'ปฏิเสธนัดหมาย'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {confirmStatus}
                        {rec.confirmedByName ? ` · ${rec.confirmedByName}` : ''}
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        isFollowedUp
                          ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isScheduled
                            ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200'
                            : isDone
                              ? 'text-emerald-700'
                              : 'text-emerald-700'
                      }`}
                    >
                      {isFollowedUp && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {rec.status}
                    </span>
                    {onUpdateCoaching && (
                      <button
                        type="button"
                        onClick={() => handleStartEditRecord(rec)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        แก้ไข
                      </button>
                    )}
                    {onDeleteCoaching && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRecord(rec)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        ลบ
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-bold text-slate-900">{rec.topic}</h3>

                {/* Location OR Online Meeting Link Badge */}
                {(rec.meetingLink || rec.locationOrClassroom) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {rec.format === 'นัดหมายออนไลน์' && rec.meetingLink ? (
                      safeMeetingUrl ? (
                        <a
                          href={safeMeetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 font-semibold hover:bg-sky-100"
                        >
                          <Video className="w-3.5 h-3.5" />
                          เข้าร่วมประชุมออนไลน์
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 text-slate-700 border border-slate-200">
                          <Video className="w-3.5 h-3.5 text-sky-600" />
                          ลิงก์ออนไลน์: {rec.meetingLink}
                        </span>
                      )
                    ) : rec.locationOrClassroom ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 text-slate-700 border border-slate-200">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        สถานที่ / ห้องเรียน: {rec.locationOrClassroom}
                      </span>
                    ) : null}
                  </div>
                )}

                {/* Prep Note / Shared Agreement / Encouragement Boxes */}
                {isScheduled ? (
                  <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-100 text-sm">
                    <p className="text-xs font-semibold text-sky-800">
                      สิ่งที่อยากปรึกษา / เตรียมล่วงหน้า
                    </p>
                    <p className="mt-1 text-slate-700">
                      {rec.prepNote || rec.sharedAgreement || 'เตรียมประเด็นร่วมแลกเปลี่ยนเรียนรู้'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {rec.prepNote && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">สิ่งที่ปรึกษา / เตรียมล่วงหน้า: </span>
                        {rec.prepNote}
                      </div>
                    )}
                    <div
                      className={`grid grid-cols-1 ${
                        !isTeacherView && rec.encouragementNote ? 'sm:grid-cols-2' : ''
                      } gap-3 text-sm`}
                    >
                      <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-100">
                        <p className="text-xs font-semibold text-sky-800">ข้อตกลงร่วมกัน</p>
                        <p className="mt-1 text-slate-700">{rec.sharedAgreement}</p>
                      </div>
                      {!isTeacherView && rec.encouragementNote && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                          <p className="text-xs font-semibold text-emerald-800">พลังใจจากกัลยาณมิตร</p>
                          <p className="mt-1 text-slate-700">{rec.encouragementNote}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Optional Prep Link & Attachment Row */}
                {(safePrepUrl || rec.prepLink || hasPrepAttachment) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {safePrepUrl ? (
                      <a
                        href={safePrepUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-sky-700 font-semibold hover:bg-sky-50"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        เปิดลิงก์แผนการสอน / เอกสาร
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : rec.prepLink ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                        <Link2 className="w-3.5 h-3.5 text-slate-500" />
                        เอกสารเตรียมคุย: {rec.prepLink}
                      </span>
                    ) : null}

                    {hasPrepAttachment && (
                      <button
                        type="button"
                        onClick={() => handleDownloadPrepFile(rec)}
                        disabled={downloadingRecId === rec.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-emerald-700 font-semibold hover:bg-emerald-50 disabled:opacity-60"
                      >
                        {downloadingRecId === rec.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {rec.prepAttachmentFileName || 'ไฟล์เตรียมคุย'}
                          {rec.prepAttachmentSizeBytes
                            ? ` (${formatCoachingFileSize(rec.prepAttachmentSizeBytes)})`
                            : ''}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Scheduled Appointment Controls: Convert to Completed + Accept/Decline (Supervisor/Admin Only) + Add to Calendar */}
                {isScheduled && (
                  <div className="pt-1 space-y-3">
                    {confirmStatus === 'ปฏิเสธนัดหมาย' && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                        <p className="font-semibold flex items-center gap-1.5">
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          นัดหมายนี้ถูกปฏิเสธโดย {rec.confirmedByName || rec.supervisorName}
                        </p>
                        {rec.rejectionReason && (
                          <p className="text-red-700">เหตุผล / ข้อเสนอแนะ: {rec.rejectionReason}</p>
                        )}
                        {!userCanConfirm && onUpdateCoaching && (
                          <p className="text-red-700">
                            คุณสามารถกด “แก้ไข” เพื่อปรับวัน-เวลา หรือเปลี่ยน ศน. ผู้รับนัด แล้วส่งคำขอใหม่อีกครั้งได้
                          </p>
                        )}
                      </div>
                    )}

                    {!isCompleting ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {onUpdateCoaching && (
                          <button
                            type="button"
                            onClick={() => handleOpenCompleteTalk(rec)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            บันทึกผลหลังการพูดคุย
                          </button>
                        )}

                        {onUpdateCoaching && userCanConfirm && (
                          <>
                            {confirmStatus !== 'ยืนยันแล้ว' && (
                              <button
                                type="button"
                                onClick={() => handleAcceptAppointment(rec)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                ตอบรับนัดหมาย
                              </button>
                            )}
                            {confirmStatus !== 'ปฏิเสธนัดหมาย' && (
                              <button
                                type="button"
                                onClick={() => handleOpenDecline(rec)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1.5"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                ปฏิเสธนัดหมาย
                              </button>
                            )}
                            {confirmStatus !== 'รอ ศน. ยืนยัน' && (
                              <button
                                type="button"
                                onClick={() => handleResetToPending(rec)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                              >
                                เปลี่ยนเป็นรอ ศน. ยืนยัน
                              </button>
                            )}
                          </>
                        )}

                        {!userCanConfirm && confirmStatus === 'รอ ศน. ยืนยัน' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                            <Lock className="w-3 h-3" />
                            รอ {rec.supervisorName || 'ศึกษานิเทศก์'} ตอบรับนัดหมาย
                          </span>
                        )}

                        <a
                          href={buildGoogleCalendarUrl(rec)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-sky-700 inline-flex items-center gap-1.5"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          เพิ่มลง Google Calendar
                        </a>
                        <button
                          type="button"
                          onClick={() => downloadAppointmentIcs(rec)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          ปฏิทิน (.ics)
                        </button>
                      </div>
                    ) : null}

                    {isDeclining && userCanConfirm && (
                      <form
                        onSubmit={(e) => handleSubmitDecline(e, rec)}
                        className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 space-y-2.5"
                      >
                        <p className="text-xs font-bold text-red-900">
                          ระบุเหตุผลหรือข้อเสนอวัน-เวลาใหม่ (ส่งแจ้งเตือนกลับไปยังครู {rec.teacherName})
                        </p>
                        <textarea
                          rows={2}
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          placeholder="เช่น ติดภารกิจนิเทศโรงเรียนอื่นช่วงบ่าย ขอเลื่อนเป็นวันถัดไปเวลา 13.30 น."
                          className="w-full p-2.5 rounded-xl border border-red-200 bg-white text-xs sm:text-sm"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDecliningRecordId(null);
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
                            ยืนยันปฏิเสธนัดหมาย
                          </button>
                        </div>
                      </form>
                    )}

                    {isCompleting && (
                      <form
                        onSubmit={(e) => handleSaveCompleteTalk(e, rec)}
                        className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3"
                      >
                        <p className="text-xs font-bold text-emerald-900">
                          บันทึกผลหลังการพูดคุย (เปลี่ยนสถานะเป็น “ดำเนินการแล้ว”)
                        </p>
                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-slate-700">
                            ข้อตกลงร่วมเพื่อทดลองใช้
                          </label>
                          <textarea
                            rows={2}
                            required
                            value={completeAgreement}
                            onChange={(e) => setCompleteAgreement(e.target.value)}
                            placeholder="สรุปแนวทางหรือข้อตกลงที่จะทดลองใช้ในห้องเรียน..."
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                              แตะแทรก:
                            </span>
                            {AGREEMENT_QUICK_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() =>
                                  appendQuickChip(completeAgreement, chip, setCompleteAgreement)
                                }
                                className="px-2 py-1 rounded-lg text-[11px] font-medium border bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                              >
                                + {chip}
                              </button>
                            ))}
                          </div>
                        </div>

                        {!isTeacherView && (
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-slate-700">
                              ข้อความเสริมพลังใจจาก ศน.
                            </label>
                            <textarea
                              rows={2}
                              value={completeEncouragement}
                              onChange={(e) => setCompleteEncouragement(e.target.value)}
                              placeholder="สิ่งที่ประทับใจและกำลังใจถึงครู..."
                              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                            />
                            <p className="text-[11px] text-slate-500">
                              สำหรับคู่คิดนิเทศ/ผู้สังเกตการณ์ หรือบันทึกกำลังใจให้ตัวเอง
                            </p>
                          </div>
                        )}

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setCompletingRecordId(null)}
                            className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            className="min-h-[38px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            บันทึกเป็นดำเนินการแล้ว
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Post-Confirmation Actions: Teacher Reflection & Supervisor Result Buttons */}
                {(() => {
                  const isPostConfirmReady = confirmStatus === 'ยืนยันแล้ว' || !isScheduled;
                  const canEditTeacherRef = Boolean(
                    onSaveTeacherReflection &&
                      (isTeacherView ||
                        (currentUserUid &&
                          (rec.teacherUid === currentUserUid ||
                            (rec.createdByUid === currentUserUid &&
                              rec.supervisorUid !== currentUserUid))))
                  );
                  const canEditSupRes = Boolean(
                    onSaveSupervisionResult &&
                      !isTeacherView &&
                      (isAdminUser || (currentUserUid && rec.supervisorUid === currentUserUid))
                  );
                  const showActionRow =
                    isPostConfirmReady && (canEditTeacherRef || canEditSupRes);

                  return (
                    <>
                      {showActionRow && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {canEditTeacherRef && (
                            <button
                              type="button"
                              onClick={() => setReflectionModalRecordId(rec.id)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <BookOpenCheck className="w-3.5 h-3.5" />
                              {rec.teacherReflection
                                ? 'แก้ไขสะท้อนคิดหลังรับการนิเทศ'
                                : 'สะท้อนคิดหลังรับการนิเทศ'}
                            </button>
                          )}
                          {canEditSupRes && (
                            <button
                              type="button"
                              onClick={() => setResultModalRecordId(rec.id)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              {rec.supervisionResult
                                ? 'แก้ไขบันทึกผลการนิเทศ'
                                : 'บันทึกผลการนิเทศ'}
                            </button>
                          )}
                        </div>
                      )}

                      <SharedPostSupervisionSummaries
                        record={rec}
                        canEditTeacherReflection={canEditTeacherRef}
                        canEditSupervisionResult={canEditSupRes}
                        onEditTeacherReflection={() => setReflectionModalRecordId(rec.id)}
                        onEditSupervisionResult={() => setResultModalRecordId(rec.id)}
                        onDownloadSlotFile={handleDownloadSlotFile}
                        downloadingKey={downloadingSlotKey}
                        onPreviewImage={(url, alt) => setLightboxImage({ url, alt })}
                      />
                    </>
                  );
                })()}

                {/* Follow-up Outcome Summary Box */}
                {(rec.followUpOutcome || rec.followUpNote) && !isEditingFollowUp && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          ผลหลังทดลองใช้ในห้องเรียน
                        </span>
                        {rec.followUpOutcome && (
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                              rec.followUpOutcome === 'ดีขึ้น'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : rec.followUpOutcome === 'ต้องปรับเพิ่ม'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}
                          >
                            ลองใช้แล้ว · {rec.followUpOutcome}
                          </span>
                        )}
                      </div>
                      {rec.followUpDate && (
                        <span className="text-[11px] text-slate-400">{rec.followUpDate}</span>
                      )}
                    </div>
                    {rec.followUpNote && (
                      <p className="text-xs text-slate-700 leading-relaxed">{rec.followUpNote}</p>
                    )}
                  </div>
                )}

                {/* Follow-up Action / Inline Editor (for completed records) */}
                {!isScheduled && onUpdateFollowUp && (
                  <div>
                    {!isEditingFollowUp ? (
                      <button
                        type="button"
                        onClick={() => handleOpenFollowUpEditor(rec)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        {rec.followUpOutcome || rec.followUpNote
                          ? 'แก้ไขผลหลังทดลองใช้'
                          : 'อัปเดตผลหลังทดลองใช้'}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => handleSaveFollowUp(e, rec.id)}
                        className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5"
                      >
                        <p className="text-xs font-semibold text-slate-800">
                          อัปเดตผลหลังนำไปใช้จริงในห้องเรียน (บันทึกเป็นสถานะ “ติดตามผลแล้ว”)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              { val: 'ดีขึ้น', label: 'ลองใช้แล้ว -> ดีขึ้น' },
                              { val: 'ต้องปรับเพิ่ม', label: 'ลองใช้แล้ว -> ต้องปรับเพิ่ม' },
                              { val: 'ทดลองใช้แล้ว', label: 'ลองใช้แล้วตามข้อตกลง' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setFollowUpOutcome(opt.val)}
                              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                                followUpOutcome === opt.val
                                  ? opt.val === 'ต้องปรับเพิ่ม'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={followUpNote}
                          onChange={(e) => setFollowUpNote(e.target.value)}
                          placeholder="บันทึกสั้นๆ เช่น นักเรียนกล้าถามตอบมากขึ้น หรือรอบหน้าควรปรับเวลา..."
                          className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFollowUpId(null);
                              setFollowUpNote('');
                            }}
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            className="min-h-[36px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            บันทึกผลติดตาม
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Confirm Discard Unsaved Changes Modal */}
      {confirmCancelOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ยืนยันการยกเลิกและล้างข้อมูล?
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณมีข้อความที่กำลังพิมพ์ค้างไว้ในแบบฟอร์ม หากกดยืนยัน ข้อมูลทั้งหมดที่กรอกไว้จะถูกล้างออก
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                กลับไปแก้ไขต่อ
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันล้างข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Coaching Record Modal */}
      {confirmDeleteRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ยืนยันลบบันทึก Coaching นี้?
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบรายการ “{confirmDeleteRecord.topic}” (ครู: {confirmDeleteRecord.teacherName}) ใช่หรือไม่ ข้อมูลและไฟล์แนบในรายการนี้จะถูกลบถาวร
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingRecordId === confirmDeleteRecord.id}
                onClick={() => setConfirmDeleteRecord(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingRecordId === confirmDeleteRecord.id}
                onClick={async () => {
                  if (!onDeleteCoaching) return;
                  setDeletingRecordId(confirmDeleteRecord.id);
                  try {
                    await onDeleteCoaching(confirmDeleteRecord.id);
                    if (editingRecordId === confirmDeleteRecord.id) {
                      resetFormFields();
                      setShowForm(false);
                    }
                    setConfirmDeleteRecord(null);
                  } finally {
                    setDeletingRecordId(null);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deletingRecordId === confirmDeleteRecord.id && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                ยืนยันลบข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Post-Supervision Reflection Modal */}
      {reflectionModalRecordId &&
        onSaveTeacherReflection &&
        (() => {
          const targetRec = state.coachingRecords.find((r) => r.id === reflectionModalRecordId);
          if (!targetRec) return null;
          return (
            <TeacherReflectionModal
              record={targetRec}
              goals={state.goals}
              onClose={() => setReflectionModalRecordId(null)}
              onSave={onSaveTeacherReflection}
              onLinkReflectionToGoal={onLinkReflectionToGoal}
            />
          );
        })()}

      {/* Supervisor Result Modal */}
      {resultModalRecordId &&
        onSaveSupervisionResult &&
        (() => {
          const targetRec = state.coachingRecords.find((r) => r.id === resultModalRecordId);
          if (!targetRec) return null;
          return (
            <SupervisorResultModal
              record={targetRec}
              onClose={() => setResultModalRecordId(null)}
              onSave={onSaveSupervisionResult}
            />
          );
        })()}

      {/* Evidence Image Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full rounded-2xl bg-slate-950 p-2 border border-slate-700 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="ปิดภาพขยาย"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-slate-900/80 text-white hover:bg-slate-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.alt}
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl"
            />
            <p className="text-center text-xs text-slate-300 py-2 px-3 truncate">
              {lightboxImage.alt}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
