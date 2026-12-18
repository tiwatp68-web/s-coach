import React from 'react';
import {
  BookOpen,
  Bot,
  MessageSquareHeart,
  Users,
  FolderKanban,
  Award,
  ClipboardList,
  CalendarClock,
  TrendingUp,
  ShieldCheck,
  ChevronRight,
  ArrowUpRight,
  Bell,
} from 'lucide-react';
import { ScoachState, ScreenId } from '../types';
import { ROLE_PROFILES } from '../data/initialState';

interface DashboardScreenProps {
  state: ScoachState;
  onNavigate: (screen: ScreenId) => void;
  onAskAiPreset: (prompt: string) => void;
  authenticatedUser?: {
    displayName: string;
    photoURL: string;
    schoolName: string;
  } | null;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  state,
  onNavigate,
  onAskAiPreset,
  authenticatedUser,
}) => {
  const primaryGoal = state.goals[0];
  const completedCount = primaryGoal
    ? primaryGoal.milestones.filter((m) => m.completed).length
    : 0;
  const totalMilestones = primaryGoal ? primaryGoal.milestones.length : 1;
  const goalProgress = Math.round((completedCount / Math.max(totalMilestones, 1)) * 100);

  if (state.role === 'supervisor' || state.role === 'director') {
    const teacherCount = state.supervisedTeachers.length;
    const coachingTotal = state.coachingRecords.length;
    const planCount = state.supervisionPlans.length;
    const innovationTotal = state.plcPosts.length;
    const supName = authenticatedUser?.displayName || ROLE_PROFILES.supervisor.name;
    const supSchool = authenticatedUser?.schoolName || state.schoolName;
    const pendingAppointments = state.coachingRecords.filter(
      (r) => r.status === 'นัดหมายล่วงหน้า' && (r.appointmentConfirmation || 'รอ ศน. ยืนยัน') === 'รอ ศน. ยืนยัน'
    );

    return (
      <div className="space-y-6">
        {pendingAppointments.length > 0 && (
          <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-950">
                  แจ้งเตือน: มีคำขอนัดหมาย Coaching จากครู {pendingAppointments.length} รายการ รอคุณตอบรับหรือปฏิเสธ
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  ข้อมูลนัดหมายนี้ส่งตรงถึงคุณเท่านั้น กรุณาตรวจสอบวัน-เวลาและกดตอบรับหรือปฏิเสธนัดหมาย
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('coaching_record')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              ตรวจสอบและตอบรับนัดหมาย
            </button>
          </section>
        )}

        <section className="rounded-2xl bg-gradient-to-br from-sky-600 to-sky-700 p-5 sm:p-6 text-white shadow-sm">
          <div>
            <p className="text-xs font-medium text-sky-100">
              {supSchool} ·{' '}
              {state.role === 'supervisor'
                ? `พื้นที่ศึกษานิเทศก์ (${supName})`
                : `ภาพรวมสถานศึกษา (${supName})`}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-balance">
              ภาพรวมการพัฒนาครูและวงเรียนรู้ PLC
            </h1>
            <p className="mt-1 text-sm text-sky-100">
              ข้อมูลเพื่อการสนับสนุนและร่วมเรียนรู้ ไม่มีการจัดอันดับหรือตัดสินผลรายบุคคล
            </p>
          </div>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-slate-500">ครูที่ร่วมพัฒนา</p>
            <p className="mt-1 text-3xl font-bold text-sky-700 tabular-nums">
              {String(teacherCount).padStart(2, '0')}
            </p>
            <p className="mt-1 text-xs text-emerald-700">บันทึกจากการนิเทศของคุณ</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-slate-500">กิจกรรม Coaching</p>
            <p className="mt-1 text-3xl font-bold text-emerald-600 tabular-nums">
              {String(coachingTotal).padStart(2, '0')}
            </p>
            <p className="mt-1 text-xs text-slate-500">เยี่ยมชั้นเรียน & สนทนาคู่คิด</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-slate-500">แผนการนิเทศ</p>
            <p className="mt-1 text-3xl font-bold text-sky-700 tabular-nums">
              {String(planCount).padStart(2, '0')}
            </p>
            <p className="mt-1 text-xs text-slate-500">แผนที่สร้างไว้ในระบบ</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-slate-500">นวัตกรรมในชุมชน PLC</p>
            <p className="mt-1 text-3xl font-bold text-emerald-600 tabular-nums">
              {String(innovationTotal).padStart(2, '0')}
            </p>
            <p className="mt-1 text-xs text-slate-500">แผนการสอน & สื่อที่แบ่งปัน</p>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            เมนูงานนิเทศและสนับสนุนครู
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { id: 'supervision_plan' as ScreenId, label: 'แผนการนิเทศ', sub: 'วิเคราะห์ความต้องการ', icon: ClipboardList, tone: 'sky' },
              { id: 'coaching_record' as ScreenId, label: 'นัดหมาย Coaching', sub: 'บันทึกคู่คิดกัลยาณมิตร', icon: CalendarClock, tone: 'emerald' },
              { id: 'growth_goals' as ScreenId, label: 'ติดตามการพัฒนา', sub: 'ดูเป้าหมายร่วมกับครู', icon: TrendingUp, tone: 'sky' },
              { id: 'plc' as ScreenId, label: 'ชุมชน PLC', sub: 'ต่อยอด Best Practice', icon: Users, tone: 'emerald' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className="min-h-[92px] text-left rounded-2xl bg-white border border-slate-200 p-4 hover:border-sky-300 hover:bg-sky-50/40 active:scale-[0.99] transition-all flex flex-col justify-between"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      item.tone === 'emerald'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="mt-3">
                    <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ความก้าวหน้าและประเด็นสนับสนุนครู (เชิงกัลยาณมิตร)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                แสดงเฉพาะข้อมูลที่ครูยินยอมแบ่งปันเพื่อรับการโค้ช ไม่ใช้เพื่อจัดอันดับ
              </p>
            </div>
            <button
              onClick={() => onNavigate('coaching_record')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
            >
              บันทึก Coaching ใหม่
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {state.supervisedTeachers.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm font-medium text-slate-700">
                  ยังไม่มีรายการบันทึกการนิเทศของคุณในระบบ
                </p>
                <p className="text-xs text-slate-500">
                  เริ่มต้นโดยกด “บันทึก Coaching ใหม่” หรือสร้าง “แผนการนิเทศ” เพื่อเริ่มบันทึกการทำงาน
                </p>
              </div>
            ) : (
              state.supervisedTeachers.map((teacher) => (
                <div
                  key={teacher.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{teacher.name}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500">{teacher.school}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs text-sky-700 font-medium">{teacher.subject}</span>
                    </div>
                    <p className="text-sm text-slate-700 mt-1">
                      เป้าหมายร่วม: <span className="font-medium">{teacher.focusGoal}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      สิ่งที่ครูอยากได้คำปรึกษา: {teacher.supportNeed}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="w-28">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-500">ความคืบหน้า</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">
                          {teacher.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${teacher.progressPercent}%` }}
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => onNavigate('coaching_record')}
                      aria-label={`นัด Coaching ${teacher.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:text-sky-700 hover:border-sky-300 transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    );
  }

  if (state.role === 'admin') {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-sky-700">
                Administration & Data Trust Center
              </p>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 text-balance">
                ศูนย์ธรรมาภิบาลข้อมูลและความเป็นส่วนตัว (PDPA)
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                ยืนยันการแยกพื้นที่พัฒนาวิชาชีพออกจากระบบประเมินอย่างสมบูรณ์
              </p>
            </div>
            <button
              onClick={() => onNavigate('trust_center')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              เปิดศูนย์ควบคุม PDPA
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-xs text-slate-500">การแยกฐานข้อมูลพัฒนา / ประเมิน</p>
            <p className="mt-1 text-lg font-bold text-emerald-700">แยกข้อมูลสมบูรณ์ 100%</p>
            <p className="mt-1 text-xs text-slate-600">
              บันทึกสะท้อนคิดและ AI Coach ไม่ถูกส่งเข้าระบบให้คะแนน
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-xs text-slate-500">ประวัติการเข้าถึงล่าสุด</p>
            <p className="mt-1 text-lg font-bold text-sky-700 tabular-nums">
              {state.accessLogs.length} รายการ
            </p>
            <p className="mt-1 text-xs text-slate-600">ตรวจสอบย้อนหลังได้ทุกบทบาท</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-xs text-slate-500">การเก็บข้อมูลส่วนบุคคลนักเรียน</p>
            <p className="mt-1 text-lg font-bold text-emerald-700">ปิดการจัดเก็บ (Zero PII)</p>
            <p className="mt-1 text-xs text-slate-600">
              ยึดหลัก Data Minimization ตามมาตรฐาน PDPA
            </p>
          </div>
        </section>
      </div>
    );
  }

  // Default: Teacher Dashboard (Inspired directly by User's Screen 1 Mockup)
  const profile = ROLE_PROFILES.teacher;
  const displayTeacherName = authenticatedUser?.displayName || profile.name;
  const displayTeacherAvatar = authenticatedUser?.photoURL || profile.avatar;
  const displaySchoolName = authenticatedUser?.schoolName || state.schoolName;

  return (
    <div className="space-y-5">
      {/* Top School & Goal Hero Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Main Teacher Goal Card */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={displayTeacherAvatar}
                  alt={displayTeacherName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-sky-100 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-sky-700 truncate">
                    {displaySchoolName} · พื้นที่พัฒนาครู
                  </p>
                  <h1 className="text-lg font-bold text-slate-900 truncate">{displayTeacherName}</h1>
                </div>
              </div>
              <button
                onClick={() => onNavigate('growth_goals')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
              >
                {primaryGoal ? 'ปรับเป้าหมาย' : 'ตั้งเป้าหมายแรก'}
              </button>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-500">เป้าหมายการพัฒนาของฉัน</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 text-balance">
                {primaryGoal ? primaryGoal.title : 'ยังไม่ได้ตั้งเป้าหมายการพัฒนา'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {primaryGoal
                  ? primaryGoal.description
                  : 'กด “ตั้งเป้าหมายแรก” ด้านบนเพื่อเลือกสิ่งที่คุณอยากพัฒนาในห้องเรียน'}
              </p>

              <div className="mt-5">
                <div className="flex items-end justify-between mb-2">
                  <span className="text-xs font-medium text-slate-500">
                    ความก้าวหน้าที่บันทึก ({completedCount}/{primaryGoal ? totalMilestones : 0} ขั้นตอน)
                  </span>
                  <span className="text-3xl font-bold text-emerald-600 tabular-nums leading-none">
                    {primaryGoal ? goalProgress : 0}%
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${primaryGoal ? goalProgress : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              คู่คิดนิเทศ:{' '}
              <span className="font-medium text-slate-800">
                {primaryGoal?.coCreatedWith || 'ยังไม่ระบุ (เริ่มต้นด้วยตนเองได้ทันที)'}
              </span>
            </span>
            <button
              onClick={() => onNavigate('trust_center')}
              className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0"
            >
              สิทธิ์ข้อมูล PDPA
            </button>
          </div>
        </section>

        {/* Classroom Visual + AI Coach Daily Card */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 min-h-[168px] flex-1 bg-sky-900">
            <img
              src="/assets/aistudio/f0f3c73c-3985-4f74-be1a-50551b489c54_a376ebe6.png"
              alt="การนิเทศการศึกษา ร่วมคิด ร่วมพัฒนา"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/45 to-transparent" />
            <div className="relative h-full p-5 flex flex-col justify-end text-white">
              <p className="text-xs font-medium text-sky-200">พื้นที่ปลอดภัย · Safe Learning Space</p>
              <p className="mt-1 text-base font-semibold leading-snug text-balance">
                ร่วมคิด ร่วมเรียนรู้ และเติบโตไปด้วยกัน
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-sky-800">ข้อความจาก AI Coach</p>
                <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                  “วันนี้คุณอยากพัฒนาการสอนเรื่องใดเป็นพิเศษไหม? เรามาช่วยกันคิดกันครับ”
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      onAskAiPreset('ฉันอยากให้นักเรียนคิดวิเคราะห์มากขึ้น ควรจัดกิจกรรมอย่างไร?')
                    }
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors flex items-center gap-1.5"
                  >
                    ถาม AI Coach ทันที
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigate('ai_coach')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-sky-800 text-xs font-semibold hover:bg-sky-100/60 transition-colors"
                  >
                    เลือกเครื่องมือช่วยสอน
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Main 6 Quick Actions Grid (Thumb-Friendly Big Buttons) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">เมนูการทำงานของครู</h2>
          <span className="text-xs text-slate-500">ลดภาระการกรอก · แตะใช้งานได้ทันที</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              id: 'teaching_log' as ScreenId,
              title: 'บันทึกการสอน',
              sub: 'บันทึกกิจกรรม',
              icon: BookOpen,
              tone: 'sky',
            },
            {
              id: 'ai_coach' as ScreenId,
              title: 'AI ผู้ช่วยครู',
              sub: 'ช่วยคิดและออกแบบ',
              icon: Bot,
              tone: 'emerald',
            },
            {
              id: 'teaching_log' as ScreenId,
              title: 'สะท้อนคิด',
              sub: 'บันทึกหลังสอน',
              icon: MessageSquareHeart,
              tone: 'sky',
            },
            {
              id: 'plc' as ScreenId,
              title: 'ชุมชน PLC',
              sub: 'แลกเปลี่ยนเรียนรู้',
              icon: Users,
              tone: 'emerald',
            },
            {
              id: 'passport' as ScreenId,
              title: 'แฟ้มผลงาน',
              sub: 'เก็บผลงานของฉัน',
              icon: FolderKanban,
              tone: 'sky',
            },
            {
              id: 'passport' as ScreenId,
              title: 'รางวัลของฉัน',
              sub: 'เส้นทางการเติบโต',
              icon: Award,
              tone: 'emerald',
            },
          ].map((btn, idx) => {
            const Icon = btn.icon;
            return (
              <button
                key={`${btn.title}-${idx}`}
                onClick={() => onNavigate(btn.id)}
                className="min-h-[104px] rounded-2xl bg-white border border-slate-200 p-4 text-left hover:border-sky-300 hover:bg-sky-50/40 active:scale-[0.98] transition-all flex flex-col justify-between"
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                    btn.tone === 'emerald'
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-sky-50 text-sky-600'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="mt-3">
                  <div className="text-sm font-semibold text-slate-900">{btn.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{btn.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Teaching Logs & Upcoming Coaching Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">บันทึกหลังสอนล่าสุด</h3>
            <button
              onClick={() => onNavigate('teaching_log')}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              ดูทั้งหมด / บันทึกเพิ่ม
            </button>
          </div>
          <div className="space-y-3">
            {state.teachingLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                ยังไม่มีบันทึกหลังสอน — เริ่มบันทึกคาบสอนแรกของคุณได้เลย
              </p>
            ) : (
              state.teachingLogs.slice(0, 2).map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{log.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-700 font-medium">{log.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{log.grade}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{log.topic}</p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{log.whatWorked}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">การนิเทศและ Coaching คู่คิด</h3>
            <button
              onClick={() => onNavigate('coaching_record')}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              ดูบันทึกทั้งหมด
            </button>
          </div>
          <div className="space-y-3">
            {state.coachingRecords.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                ยังไม่มีบันทึกหรือนัดหมาย Coaching ในระบบ
              </p>
            ) : (
              state.coachingRecords.slice(0, 2).map((rec) => {
                const confirmState = rec.appointmentConfirmation || 'รอ ศน. ยืนยัน';
                return (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {rec.date} · {rec.format}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {rec.status === 'นัดหมายล่วงหน้า' && (
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                              confirmState === 'ยืนยันแล้ว'
                                ? 'bg-emerald-100 text-emerald-800'
                                : confirmState === 'ปฏิเสธนัดหมาย'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {confirmState}
                          </span>
                        )}
                        <span
                          className={`font-semibold ${
                            rec.status === 'นัดหมายล่วงหน้า' ? 'text-sky-700' : 'text-emerald-700'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{rec.topic}</p>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      ศน. ผู้รับนัด: {rec.supervisorName} · {rec.sharedAgreement || rec.prepNote || ''}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
