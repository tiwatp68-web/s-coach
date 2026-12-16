import React, { useState } from 'react';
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
} from 'lucide-react';
import { ScoachState, GrowthGoal, TeachingLog, PortfolioItem, CertificateItem } from '../types';

/* =========================================================
   03. Teacher Growth Goals Screen
   ========================================================= */
export const GrowthGoalsScreen: React.FC<{
  state: ScoachState;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onAddGoal: (goal: Omit<GrowthGoal, 'id' | 'updatedAt'>) => void;
}> = ({ state, onToggleMilestone, onAddGoal }) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('วิทยาศาสตร์ ป.5');
  const [description, setDescription] = useState('');
  const [step1, setStep1] = useState('ออกแบบกิจกรรมนำเข้าสู่บทเรียนที่กระตุ้นความสงสัย');
  const [step2, setStep2] = useState('ทดลองสอนและบันทึกสะท้อนคิดสั้นๆ 1 ครั้ง');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddGoal({
      title: title.trim(),
      subject: subject.trim() || 'กลุ่มสาระการเรียนรู้',
      description: description.trim() || 'พัฒนาการจัดการเรียนรู้ที่สอดคล้องกับผู้เรียน',
      coCreatedWith: 'ศน.ดร.ธนากร รักษ์พัฒนา (ร่วมคิด)',
      milestones: [
        { id: `m-${Date.now()}-1`, label: step1.trim() || 'วางแผนกิจกรรมร่วมกับ AI Coach', completed: false },
        { id: `m-${Date.now()}-2`, label: step2.trim() || 'ทดลองสอนและสะท้อนคิดหลังสอน', completed: false },
      ],
    });
    setTitle('');
    setDescription('');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">เป้าหมายพัฒนาครู (Co-Created Goals)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            ครูและศึกษานิเทศก์ร่วมกันเลือกสิ่งที่อยากพัฒนา ไม่ใช่ตัวชี้วัดบังคับ
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          ตั้งเป้าหมายใหม่
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-sky-200 p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">ร่วมตั้งเป้าหมายการพัฒนาใหม่</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อเป้าหมายที่อยากพัฒนา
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ก้าวที่ 1</label>
              <input
                type="text"
                value={step1}
                onChange={(e) => setStep1(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ก้าวที่ 2</label>
              <input
                type="text"
                value={step2}
                onChange={(e) => setStep2(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              บันทึกเป้าหมาย
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {state.goals.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              ยังไม่มีเป้าหมายการพัฒนาที่บันทึกไว้
            </p>
            <p className="text-xs text-slate-500">
              กดปุ่ม “ตั้งเป้าหมายใหม่” ด้านบนเพื่อเริ่มต้นกำหนดเป้าหมายการสอนของคุณ
            </p>
          </div>
        ) : (
          state.goals.map((goal) => {
            const done = goal.milestones.filter((m) => m.completed).length;
            const pct = Math.round((done / Math.max(goal.milestones.length, 1)) * 100);
            return (
              <div key={goal.id} className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{goal.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>คู่คิด: {goal.coCreatedWith}</span>
                      <span aria-hidden="true">·</span>
                      <span>อัปเดต {goal.updatedAt}</span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{goal.title}</h2>
                    <p className="mt-1 text-sm text-slate-600">{goal.description}</p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <span className="text-2xl font-bold text-emerald-600 tabular-nums">{pct}%</span>
                    <p className="text-xs text-slate-500">
                      สำเร็จ {done}/{goal.milestones.length} ก้าว
                    </p>
                  </div>
                </div>

                <div className="mt-4 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-4 divide-y divide-slate-100">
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
              </div>
            );
          })
        )}
      </div>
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
  onReflectWithAi: (log: TeachingLog) => void;
}> = ({ state, onAddLog, onReflectWithAi }) => {
  const [subject, setSubject] = useState('วิทยาศาสตร์ ป.5');
  const [grade, setGrade] = useState('ป.5/1');
  const [topic, setTopic] = useState('');
  const [method, setMethod] = useState(QUICK_METHODS[0]);
  const [engagementNote, setEngagementNote] = useState('นักเรียนมีส่วนร่วมและกล้าถามตอบมากขึ้น');
  const [whatWorked, setWhatWorked] = useState('');
  const [nextAdjustment, setNextAdjustment] = useState('');
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !whatWorked.trim()) return;
    onAddLog({
      subject: subject.trim(),
      grade: grade.trim(),
      topic: topic.trim(),
      method,
      engagementNote: engagementNote.trim(),
      whatWorked: whatWorked.trim(),
      nextAdjustment: nextAdjustment.trim() || 'คงรูปแบบกิจกรรมนี้และเพิ่มคำถามท้าทายความคิด',
      evidenceTitle: evidenceTitle.trim() || undefined,
    });
    setTopic('');
    setWhatWorked('');
    setNextAdjustment('');
    setEvidenceTitle('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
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

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            บันทึกคาบสอนใหม่ (ใช้เวลาไม่เกิน 1 นาที)
          </h2>
          {savedNotice && (
            <span className="text-xs font-semibold text-emerald-700">
              บันทึกสำเร็จและอัปเดต Growth Passport แล้ว
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            บันทึกการสอนและสะท้อนคิด
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          ประวัติการจัดการเรียนรู้ ({state.teachingLogs.length} รายการ)
        </h2>
        {state.teachingLogs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            ยังไม่มีประวัติการสอนที่บันทึกไว้ — กรอกแบบฟอร์มด้านบนเพื่อบันทึกคาบสอนแรกของคุณ
          </div>
        ) : (
          state.teachingLogs.map((log) => (
            <div key={log.id} className="rounded-2xl bg-white border border-slate-200 p-5">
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
                <button
                  onClick={() => onReflectWithAi(log)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Bot className="w-4 h-4" />
                  ให้ AI Coach ช่วยต่อยอด
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-xs font-semibold text-emerald-800">จุดเด่นที่เกิดขึ้น</p>
                  <p className="mt-1 text-slate-700">{log.whatWorked}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-semibold text-slate-700">แนวทางปรับครั้งถัดไป</p>
                  <p className="mt-1 text-slate-700">{log.nextAdjustment}</p>
                </div>
              </div>
              {log.evidenceTitle && (
                <p className="mt-2.5 text-xs text-slate-500">
                  หลักฐานที่แนบ: <span className="font-medium text-slate-700">{log.evidenceTitle}</span>
                </p>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
};

/* =========================================================
   08. Teacher Growth Passport & Portfolio Screen
   ========================================================= */
export const GrowthPassportScreen: React.FC<{
  state: ScoachState;
  currentUserName?: string;
  onAddPortfolio: (item: Omit<PortfolioItem, 'id' | 'date'>) => void;
}> = ({ state, currentUserName, onAddPortfolio }) => {
  const [showAddPort, setShowAddPort] = useState(false);
  const [portTitle, setPortTitle] = useState('');
  const [portCat, setPortCat] = useState<PortfolioItem['category']>('แผนการสอน');
  const [portNote, setPortNote] = useState('');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);

  const learningActivitiesCount = state.teachingLogs.length + state.coachingRecords.length;
  const portfolioCount = state.portfolioItems.length;
  const certCount = state.certificates.length;

  const handleAddPortfolio = (e: React.FormEvent) => {
    e.preventDefault();
    if (!portTitle.trim()) return;
    onAddPortfolio({
      title: portTitle.trim(),
      category: portCat,
      note: portNote.trim() || 'จัดเก็บเพื่อต่อยอดการเรียนรู้ของตนเอง',
    });
    setPortTitle('');
    setPortNote('');
    setShowAddPort(false);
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
            onClick={() => setShowAddPort((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            เพิ่มผลงาน
          </button>
        </div>

        {showAddPort && (
          <form onSubmit={handleAddPortfolio} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            </div>
            <input
              type="text"
              value={portNote}
              onChange={(e) => setPortNote(e.target.value)}
              placeholder="คำอธิบายสั้นๆ เกี่ยวกับคุณค่าของผลงานนี้"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddPort(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                บันทึกเข้าแฟ้ม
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
            state.portfolioItems.map((item) => (
              <div key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-sky-700">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.date}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-0.5 text-xs text-slate-600">{item.note}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Certificates */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-3">
          <FileCheck2 className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">
            เกียรติบัตรและการยกย่องการพัฒนา
          </h2>
        </div>
        {state.certificates.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            ยังไม่มีเกียรติบัตรในระบบ — เกียรติบัตรจะสะสมเมื่อคุณร่วมกิจกรรมพัฒนาและวง PLC
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.certificates.map((cert) => (
              <button
                key={cert.id}
                onClick={() => setSelectedCert(cert)}
                className="text-left rounded-2xl border border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{cert.date}</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {cert.hours} ชั่วโมงพัฒนา
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-slate-900">{cert.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{cert.issuer}</p>
                <p className="mt-2 text-xs font-semibold text-sky-700">แตะเพื่อดูเกียรติบัตร</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Certificate Modal */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 relative text-center">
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
              เกียรติบัตรรับรองการพัฒนาวิชาชีพเชิงบวก
            </p>
            <h3 className="mt-2 text-lg font-bold text-slate-900 text-balance">
              {selectedCert.title}
            </h3>
            <p className="mt-2 text-sm text-slate-600">{selectedCert.description}</p>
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
    </div>
  );
};
