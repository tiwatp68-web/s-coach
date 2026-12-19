import React from 'react';
import {
  BookOpen,
  Bot,
  Users,
  FolderKanban,
  ClipboardList,
  CalendarClock,
  TrendingUp,
  ShieldCheck,
  ChevronRight,
  Bell,
  CheckCircle2,
  Clock,
  MapPin,
  ExternalLink,
  X,
} from 'lucide-react';
import { ScoachState, ScreenId, getMilestoneWorkStatus } from '../types';
import { ROLE_PROFILES } from '../data/initialState';

interface DashboardScreenProps {
  state: ScoachState;
  onNavigate: (screen: ScreenId) => void;
  onAskAiPreset: (prompt: string) => void;
  authenticatedUser?: {
    uid?: string;
    displayName: string;
    photoURL: string;
    schoolName: string;
  } | null;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  state,
  onNavigate,
  authenticatedUser,
}) => {
  const [showSupervisionTimeline, setShowSupervisionTimeline] = React.useState(false);
  const [timelineFilter, setTimelineFilter] = React.useState<'all' | 'upcoming' | 'history'>('all');
  const totalGoalsCount = state.goals.length;
  const totalMilestonesAll = state.goals.reduce((sum, g) => sum + g.milestones.length, 0);
  const completedMilestonesAll = state.goals.reduce(
    (sum, g) => sum + g.milestones.filter((m) => getMilestoneWorkStatus(m) === 'ดำเนินการแล้ว').length,
    0
  );
  const overallProgress =
    totalMilestonesAll > 0
      ? Math.round((completedMilestonesAll / totalMilestonesAll) * 100)
      : 0;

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
      {/* Main Teacher Goal Card */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
        <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={displayTeacherAvatar}
              alt={displayTeacherName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border-2 border-sky-100 ring-2 ring-sky-50 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-sky-700 truncate">
                {displaySchoolName} · พื้นที่พัฒนาครู
              </p>
              <h1 className="text-lg font-bold text-slate-900 truncate leading-snug">
                {displayTeacherName}
              </h1>
            </div>
          </div>
          <button
            onClick={() => onNavigate('growth_goals')}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 border border-sky-100 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
          >
            {totalGoalsCount > 0 ? 'จัดการเป้าหมาย' : 'ตั้งเป้าหมายแรก'}
          </button>
        </div>

        <div className="px-4 pb-4 sm:px-6 sm:pb-5">
          <div className="relative rounded-2xl bg-gradient-to-br from-sky-600 to-emerald-600 text-white p-5 sm:p-6 space-y-5 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-sky-100 tracking-wide">
                  Teacher Growth Goals
                </p>
                <h2 className="mt-0.5 text-xl sm:text-2xl font-bold tracking-tight text-white">
                  เป้าหมายการพัฒนาของฉัน
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-sky-50">
                  {totalGoalsCount > 0
                    ? `ทั้งหมด ${totalGoalsCount} เป้าหมาย · ดำเนินการแล้ว ${completedMilestonesAll}/${totalMilestonesAll} ขั้นตอน`
                    : 'ยังไม่ได้ตั้งเป้าหมายการพัฒนา'}
                </p>
              </div>
              {totalGoalsCount > 0 && (
                <div className="rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 px-4 py-3 text-center shrink-0 min-w-[96px]">
                  <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums leading-none block">
                    {overallProgress}%
                  </span>
                  <span className="text-[11px] text-sky-50 mt-1 block whitespace-nowrap">
                    ความก้าวหน้ารวม
                  </span>
                </div>
              )}
            </div>

            {totalGoalsCount === 0 ? (
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 p-5 text-center space-y-1.5">
                <p className="text-sm font-semibold text-white">
                  กด “ตั้งเป้าหมายแรก” ด้านบนเพื่อเลือกสิ่งที่คุณอยากพัฒนาในห้องเรียน
                </p>
                <p className="text-xs text-sky-50">
                  เมื่อตั้งเป้าหมายแล้ว รายการทั้งหมดและความก้าวหน้าจะแสดงที่หน้านี้ทันที
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {state.goals.map((goal) => {
                  const gTotal = goal.milestones.length;
                  const gDone = goal.milestones.filter(
                    (m) => getMilestoneWorkStatus(m) === 'ดำเนินการแล้ว'
                  ).length;
                  const gPct = gTotal > 0 ? Math.round((gDone / gTotal) * 100) : 0;

                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => onNavigate('growth_goals')}
                      className="group w-full text-left rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 hover:bg-white/25 hover:border-white/35 active:scale-[0.995] transition-all p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm sm:text-base font-bold text-white leading-snug min-w-0 truncate">
                          {goal.title}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span className="text-lg sm:text-xl font-bold text-white tabular-nums leading-none">
                            {gPct}%
                          </span>
                          <ChevronRight className="w-4 h-4 text-sky-100 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/25 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-white transition-all duration-300"
                          style={{ width: `${gPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600">
            แสดงครบทุกเป้าหมายพัฒนาครู ({totalGoalsCount} รายการ)
          </span>
          <button
            onClick={() => onNavigate('trust_center')}
            className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0"
          >
            สิทธิ์ข้อมูล PDPA
          </button>
        </div>
      </section>

      {/* Main 6 Quick Actions Grid (Thumb-Friendly Big Buttons) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">เมนูการทำงานของครู</h2>
          <span className="text-xs text-slate-500">ลดภาระการกรอก · แตะใช้งานได้ทันที</span>
        </div>
        {(() => {
          const teacherUid = authenticatedUser?.uid;
          const upcomingAppointments = state.coachingRecords.filter(
            (r) =>
              r.status === 'นัดหมายล่วงหน้า' &&
              r.appointmentConfirmation !== 'ปฏิเสธนัดหมาย'
          );
          const supervisorInitiatedAppointments = upcomingAppointments.filter((r) =>
            Boolean(
              r.createdByUid &&
                ((teacherUid && r.createdByUid !== teacherUid) ||
                  (r.supervisorUid && r.createdByUid === r.supervisorUid))
            )
          );
          const confirmedUpcomingAppointments = upcomingAppointments.filter(
            (r) => (r.appointmentConfirmation || 'รอ ศน. ยืนยัน') === 'ยืนยันแล้ว'
          );
          const activeAlertMap = new Map<string, (typeof state.coachingRecords)[number]>();
          for (const r of supervisorInitiatedAppointments) activeAlertMap.set(r.id, r);
          for (const r of confirmedUpcomingAppointments) activeAlertMap.set(r.id, r);
          const activeAlertCount = activeAlertMap.size;
          const hasGreenAlert = activeAlertCount > 0;
          const nextAlertRec = Array.from(activeAlertMap.values())[0];

          const regularButtons = [
            {
              id: 'teaching_log' as ScreenId,
              title: 'บันทึกการสอน และสะท้อนคิด',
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
              id: 'plc' as ScreenId,
              title: 'ชุมชน PLC',
              sub: 'แลกเปลี่ยนเรียนรู้',
              icon: Users,
              tone: 'emerald',
            },
            {
              id: 'passport' as ScreenId,
              title: 'แฟ้มผลงาน และรางวัลของฉัน',
              sub: 'เก็บผลงานของฉัน',
              icon: FolderKanban,
              tone: 'sky',
            },
          ];

          return (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setTimelineFilter(hasGreenAlert ? 'upcoming' : 'all');
                  setShowSupervisionTimeline(true);
                }}
                className={`w-full rounded-2xl border p-4 text-left active:scale-[0.99] transition-all flex items-center justify-between gap-3 ${
                  hasGreenAlert
                    ? 'bg-emerald-50 border-emerald-400 hover:bg-emerald-100/70 shadow-sm ring-1 ring-emerald-300/60'
                    : 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      hasGreenAlert
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm sm:text-base font-semibold leading-snug ${
                        hasGreenAlert ? 'text-emerald-950' : 'text-slate-900'
                      }`}
                    >
                      นัดหมายและไทม์ไลน์นิเทศ
                    </div>
                    <div
                      className={`text-xs mt-0.5 truncate ${
                        hasGreenAlert ? 'text-emerald-800 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {hasGreenAlert
                        ? nextAlertRec
                          ? supervisorInitiatedAppointments.some((r) => r.id === nextAlertRec.id) &&
                            nextAlertRec.appointmentConfirmation !== 'ยืนยันแล้ว'
                            ? `ศน. ${nextAlertRec.supervisorName} นัดนิเทศวันที่ ${nextAlertRec.date}`
                            : `ยืนยันนัดหมายแล้ว · วันที่ ${nextAlertRec.date} (${nextAlertRec.supervisorName})`
                          : `มีการนัดหมาย ${activeAlertCount} รายการ`
                        : state.coachingRecords.length > 0
                          ? `ดูประวัติไทม์ไลน์การนิเทศทั้งหมด ${state.coachingRecords.length} ครั้ง`
                          : 'ยังไม่มีนัดหมายจากศึกษานิเทศก์'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {hasGreenAlert ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      {activeAlertCount} นัด
                    </span>
                  ) : state.coachingRecords.length > 0 ? (
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
                      {state.coachingRecords.length} ครั้ง
                    </span>
                  ) : null}
                  <ChevronRight
                    className={`w-5 h-5 ${
                      hasGreenAlert ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                </div>
              </button>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {regularButtons.map((btn, idx) => {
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
            </div>
          );
        })()}
      </section>

      {/* Upcoming Coaching Preview */}
      <section>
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

      {showSupervisionTimeline &&
        (() => {
          const teacherUid = authenticatedUser?.uid;
          const allRecords = state.coachingRecords;
          const isUpcomingRec = (r: (typeof allRecords)[number]) =>
            r.status === 'นัดหมายล่วงหน้า' && r.appointmentConfirmation !== 'ปฏิเสธนัดหมาย';
          const isSupervisorInitiated = (r: (typeof allRecords)[number]) =>
            Boolean(
              r.createdByUid &&
                ((teacherUid && r.createdByUid !== teacherUid) ||
                  (r.supervisorUid && r.createdByUid === r.supervisorUid))
            );
          const upcomingList = allRecords.filter(isUpcomingRec);
          const historyList = allRecords.filter((r) => !isUpcomingRec(r));
          const activeAlerts = upcomingList.filter(
            (r) =>
              isSupervisorInitiated(r) ||
              (r.appointmentConfirmation || 'รอ ศน. ยืนยัน') === 'ยืนยันแล้ว'
          );
          const displayedTimeline =
            timelineFilter === 'upcoming'
              ? upcomingList
              : timelineFilter === 'history'
                ? historyList
                : allRecords;

          return (
            <div
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setShowSupervisionTimeline(false)}
            >
              <div
                className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-4 sm:p-5 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CalendarClock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        นัดหมายและไทม์ไลน์การนิเทศ
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ติดตามนัดหมายจากศึกษานิเทศก์ การยืนยันนัด และประวัติการนิเทศย้อนหลังทั้งหมด
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSupervisionTimeline(false)}
                    aria-label="ปิดหน้าต่าง"
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {activeAlerts.length > 0 && (
                  <div className="px-4 sm:px-5 pt-3">
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2.5">
                      <Bell className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="text-xs text-emerald-950 space-y-0.5">
                        <p className="font-bold">
                          แจ้งเตือน: มีนัดหมายนิเทศที่ต้องติดตาม {activeAlerts.length} รายการ
                        </p>
                        <p className="text-emerald-800">
                          {isSupervisorInitiated(activeAlerts[0]) &&
                          activeAlerts[0].appointmentConfirmation !== 'ยืนยันแล้ว'
                            ? `ศน. ${activeAlerts[0].supervisorName} นัดหมายเข้ามาดูการสอนเรื่อง “${activeAlerts[0].topic}” วันที่ ${activeAlerts[0].date}`
                            : `ศน. ${activeAlerts[0].supervisorName} ยืนยันนัดหมายเรื่อง “${activeAlerts[0].topic}” วันที่ ${activeAlerts[0].date}`}
                          {activeAlerts[0].appointmentTime ? ` เวลา ${activeAlerts[0].appointmentTime}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-100 flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: `ทั้งหมด (${allRecords.length})` },
                    { id: 'upcoming' as const, label: `นัดหมายที่จะมาถึง (${upcomingList.length})` },
                    { id: 'history' as const, label: `ประวัติย้อนหลัง (${historyList.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTimelineFilter(tab.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                        timelineFilter === tab.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                  {displayedTimeline.length === 0 ? (
                    <div className="text-center py-10 space-y-1.5">
                      <p className="text-sm font-semibold text-slate-700">
                        ยังไม่มีรายการในหมวดนี้
                      </p>
                      <p className="text-xs text-slate-500">
                        เมื่อมีการนัดหมายจากศึกษานิเทศก์หรือบันทึก Coaching ระบบจะแสดงไทม์ไลน์ที่นี่ทันที
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200 pl-7">
                      {displayedTimeline.map((rec) => {
                        const confirmState = rec.appointmentConfirmation || 'รอ ศน. ยืนยัน';
                        const supStarted = isSupervisorInitiated(rec);
                        const isConfirmedUpcoming =
                          rec.status === 'นัดหมายล่วงหน้า' && confirmState === 'ยืนยันแล้ว';
                        const isPendingUpcoming =
                          rec.status === 'นัดหมายล่วงหน้า' && confirmState === 'รอ ศน. ยืนยัน';
                        const isRejected = confirmState === 'ปฏิเสธนัดหมาย';

                        const dotColor = isConfirmedUpcoming
                          ? 'bg-emerald-500 ring-4 ring-emerald-100'
                          : isPendingUpcoming
                            ? supStarted
                              ? 'bg-emerald-500 ring-4 ring-emerald-100'
                              : 'bg-amber-400'
                            : isRejected
                              ? 'bg-red-500'
                              : 'bg-sky-500';

                        return (
                          <div
                            key={rec.id}
                            className={`relative rounded-xl border p-3.5 space-y-2 ${
                              isConfirmedUpcoming || (isPendingUpcoming && supStarted)
                                ? 'bg-emerald-50/50 border-emerald-200'
                                : isRejected
                                  ? 'bg-red-50/40 border-red-200'
                                  : 'bg-slate-50/70 border-slate-200'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute -left-[22px] top-4 w-3 h-3 rounded-full border-2 border-white ${dotColor}`}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                                <span className="font-bold text-slate-800">{rec.date}</span>
                                {rec.appointmentTime && (
                                  <span className="inline-flex items-center gap-0.5 text-slate-600">
                                    <Clock className="w-3 h-3" />
                                    {rec.appointmentTime}
                                  </span>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{rec.format}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                {supStarted && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold text-[10px]">
                                    ศน. นัดเข้ามา
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-md border font-semibold text-[10px] ${
                                    confirmState === 'ยืนยันแล้ว'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : confirmState === 'ปฏิเสธนัดหมาย'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {confirmState}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[10px]">
                                  {rec.status}
                                </span>
                              </div>
                            </div>

                            <div>
                              <p className="text-sm font-bold text-slate-900">{rec.topic}</p>
                              <p className="text-xs text-slate-600 mt-0.5">
                                ศึกษานิเทศก์: <span className="font-medium text-slate-800">{rec.supervisorName}</span>
                              </p>
                            </div>

                            {(rec.locationOrClassroom || rec.meetingLink) && (
                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                {rec.locationOrClassroom && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                                    {rec.locationOrClassroom}
                                  </span>
                                )}
                                {rec.meetingLink && /^https?:\/\//i.test(rec.meetingLink) && (
                                  <a
                                    href={rec.meetingLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-sky-700 font-medium hover:underline"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    ลิงก์ประชุมออนไลน์
                                  </a>
                                )}
                              </div>
                            )}

                            {(rec.sharedAgreement || rec.prepNote) && (
                              <p className="text-xs text-slate-700 bg-white border border-slate-100 rounded-lg p-2.5 leading-relaxed">
                                {rec.sharedAgreement || rec.prepNote}
                              </p>
                            )}

                            {(rec.supervisionResult || rec.teacherReflection || rec.followUpOutcome) && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                {rec.supervisionResult && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    ศน. บันทึกผลการนิเทศแล้ว
                                  </span>
                                )}
                                {rec.teacherReflection && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-teal-800 font-semibold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    ครูสะท้อนคิดหลังนิเทศแล้ว
                                  </span>
                                )}
                                {rec.followUpOutcome && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                                    ติดตามผล: {rec.followUpOutcome}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSupervisionTimeline(false)}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    ปิด
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSupervisionTimeline(false);
                      onNavigate('coaching_record');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    เปิดหน้าจัดการ Coaching Record
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
