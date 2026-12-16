import React, { useState } from 'react';
import {
  ClipboardList,
  Plus,
  CalendarClock,
} from 'lucide-react';
import { ScoachState, SupervisionPlan, CoachingRecord } from '../types';

/* =========================================================
   02. Supervision Plan & Needs Analysis Screen
   ========================================================= */
export const SupervisionPlanScreen: React.FC<{
  state: ScoachState;
  onAddPlan: (plan: Omit<SupervisionPlan, 'id'>) => void;
}> = ({ state, onAddPlan }) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [targetGroup, setTargetGroup] = useState('ครูกลุ่มสาระการเรียนรู้ (12 คน)');
  const [needIdentified, setNeedIdentified] = useState('');
  const [sharedGoal, setSharedGoal] = useState('');
  const [tools, setTools] = useState('AI Teaching Assistant · แบบสะท้อนคิด 1 นาที');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !needIdentified.trim()) return;
    onAddPlan({
      title: title.trim(),
      targetGroup: targetGroup.trim(),
      needIdentified: needIdentified.trim(),
      sharedGoal: sharedGoal.trim() || 'ร่วมออกแบบและทดลองใช้ในห้องเรียนอย่างมั่นใจ',
      methods: ['Coaching แบบคู่คิด', 'วง PLC แลกเปลี่ยนเรียนรู้'],
      tools: tools.trim(),
      period: 'ภาคเรียนที่ 2 / 2569',
      status: 'วางแผนร่วมกัน',
    });
    setTitle('');
    setNeedIdentified('');
    setSharedGoal('');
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
          onClick={() => setShowForm((v) => !v)}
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
          <h2 className="text-base font-semibold text-slate-900">สร้างแผนการนิเทศกัลยาณมิตรใหม่</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <label className="block text-xs font-medium text-slate-700 mb-1">วิธีการและเครื่องมือ</label>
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
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              บันทึกแผนการนิเทศ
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
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ClipboardList className="w-4 h-4 text-sky-600" />
                  <span>{plan.period}</span>
                  <span aria-hidden="true">·</span>
                  <span>{plan.targetGroup}</span>
                </div>
                <span className="text-xs font-semibold text-emerald-700">{plan.status}</span>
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
    </div>
  );
};

/* =========================================================
   06. Coaching Record Screen
   ========================================================= */
export const CoachingRecordScreen: React.FC<{
  state: ScoachState;
  currentUserName?: string;
  onAddCoaching: (record: Omit<CoachingRecord, 'id'>) => void;
}> = ({ state, currentUserName, onAddCoaching }) => {
  const [showForm, setShowForm] = useState(false);
  const [teacherName, setTeacherName] = useState('');
  const [format, setFormat] = useState<CoachingRecord['format']>('สนทนาสะท้อนคิด');
  const [date, setDate] = useState('วันนี้');
  const [topic, setTopic] = useState('');
  const [sharedAgreement, setSharedAgreement] = useState('');
  const [encouragementNote, setEncouragementNote] = useState('');
  const [status, setStatus] = useState<CoachingRecord['status']>('บันทึกแล้ว');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !teacherName.trim()) return;
    onAddCoaching({
      date: date.trim(),
      teacherName: teacherName.trim(),
      schoolName: state.schoolName,
      supervisorName: currentUserName || 'ศึกษานิเทศก์คู่คิด',
      format,
      topic: topic.trim(),
      sharedAgreement: sharedAgreement.trim() || 'ร่วมทดลองกิจกรรมตามบริบทห้องเรียน',
      encouragementNote: encouragementNote.trim() || 'พร้อมสนับสนุนสื่อและแนวทางเพิ่มเติมเสมอครับ',
      status,
    });
    setTeacherName('');
    setTopic('');
    setSharedAgreement('');
    setEncouragementNote('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            บันทึกการนิเทศและ Coaching (Coaching Record)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            บันทึกข้อตกลงร่วมกันและกำลังใจจากการสนทนาคู่คิด ไม่ใช่แบบประเมินคะแนน
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <CalendarClock className="w-4 h-4" />
          บันทึก / นัดหมาย Coaching
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            บันทึกกิจกรรม Coaching หรือนัดหมายล่วงหน้า
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ชื่อครูผู้ร่วมพัฒนา *</label>
              <input
                type="text"
                required
                list="supervised-teacher-suggestions"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="เช่น ครูอรุณี ใจดี"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <datalist id="supervised-teacher-suggestions">
                {state.supervisedTeachers.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันที่ / สถานะ</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-1/2 min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CoachingRecord['status'])}
                  className="w-1/2 min-h-[44px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="บันทึกแล้ว">บันทึกแล้ว</option>
                  <option value="นัดหมายล่วงหน้า">นัดหมายล่วงหน้า</option>
                </select>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ประเด็นที่ร่วมคิดร่วมเรียนรู้ *</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="เช่น ออกแบบคำถามกระตุ้นคิดขั้นนำ 5 นาที"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ข้อตกลงร่วมเพื่อทดลองใช้</label>
              <textarea
                rows={2}
                value={sharedAgreement}
                onChange={(e) => setSharedAgreement(e.target.value)}
                placeholder="สิ่งที่จะลองปรับใช้ในคาบเรียนถัดไป..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ข้อความเสริมพลังใจจาก ศน.</label>
              <textarea
                rows={2}
                value={encouragementNote}
                onChange={(e) => setEncouragementNote(e.target.value)}
                placeholder="สิ่งที่ประทับใจและกำลังใจถึงครู..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
            >
              บันทึก Coaching
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {state.coachingRecords.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            ยังไม่มีบันทึกหรือนัดหมาย Coaching — กดปุ่ม “บันทึก / นัดหมาย Coaching” ด้านบนเพื่อเริ่มต้น
          </div>
        ) : (
          state.coachingRecords.map((rec) => (
            <div key={rec.id} className="rounded-2xl bg-white border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">{rec.date}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-700 font-medium">{rec.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{rec.teacherName}</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    rec.status === 'นัดหมายล่วงหน้า' ? 'text-sky-700' : 'text-emerald-700'
                  }`}
                >
                  {rec.status}
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{rec.topic}</h3>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-100">
                  <p className="text-xs font-semibold text-sky-800">ข้อตกลงร่วมกัน</p>
                  <p className="mt-1 text-slate-700">{rec.sharedAgreement}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-xs font-semibold text-emerald-800">พลังใจจากกัลยาณมิตร</p>
                  <p className="mt-1 text-slate-700">{rec.encouragementNote}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
