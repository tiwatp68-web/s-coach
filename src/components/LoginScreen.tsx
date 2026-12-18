import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Building2,
  Shield,
  BookMarked,
} from 'lucide-react';
import { LoginPersona, signInWithGoogleForPersona, UserWorkspaceProfile } from '../firebase';
import { SUBJECT_GROUPS, SUPERVISOR_ALL_SUBJECT_GROUP } from '../types';
import { User } from 'firebase/auth';
import { AdminCredentialGate } from './AdminCredentialGate';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  onLoginSuccess: (
    user: User,
    profile: UserWorkspaceProfile,
    adminToken?: string | null
  ) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [selectedPersona, setSelectedPersona] = useState<LoginPersona>('teacher');
  const [schoolName, setSchoolName] = useState('');
  const [subjectGroup, setSubjectGroup] = useState('');
  const [verifiedAdminToken, setVerifiedAdminToken] = useState<string | null>(null);
  const [verifiedAdminUsername, setVerifiedAdminUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    const trimmedSchool = schoolName.trim();
    if (selectedPersona !== 'admin' && !trimmedSchool) {
      setError('กรุณากรอกชื่อโรงเรียน หรือหน่วยงานของคุณก่อนเข้าสู่ระบบด้วยบัญชี Google');
      return;
    }
    if (selectedPersona !== 'admin' && !subjectGroup.trim()) {
      setError('กรุณาเลือกกลุ่มสาระการเรียนรู้ของคุณก่อนเข้าสู่ระบบด้วยบัญชี Google');
      return;
    }
    if (selectedPersona === 'admin' && !verifiedAdminToken) {
      setError('กรุณายืนยัน Username และรหัสผ่านผู้ดูแลระบบก่อนเข้าสู่ระบบ');
      return;
    }

    setLoading(true);
    try {
      const { user, profile } = await signInWithGoogleForPersona(
        selectedPersona,
        trimmedSchool,
        subjectGroup
      );
      onLoginSuccess(user, profile, selectedPersona === 'admin' ? verifiedAdminToken : null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('SCHOOL_NAME_REQUIRED')) {
        setError('กรุณากรอกชื่อโรงเรียน หรือหน่วยงานของคุณก่อนเข้าสู่ระบบ');
      } else if (message.includes('SUBJECT_GROUP_REQUIRED')) {
        setError('กรุณาเลือกกลุ่มสาระการเรียนรู้ของคุณก่อนเข้าสู่ระบบ');
      } else if (message.includes('NOT_AUTHORIZED_ADMIN')) {
        setError(
          'บัญชี Google นี้ยังไม่ได้รับสิทธิ์เป็นผู้ดูแลระบบ (Admin) กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลหลัก หรือให้แอดมินเพิ่มอีเมลของคุณในระบบแอดมินก่อน'
        );
      } else if (message.includes('auth/popup-closed-by-user')) {
        setError('คุณได้ปิดหน้าต่างลงชื่อเข้าใช้ Google ก่อนทำรายการเสร็จ กรุณาลองใหม่อีกครั้ง');
      } else if (message.includes('auth/popup-blocked')) {
        setError('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วลองกดเข้าสู่ระบบอีกครั้ง');
      } else {
        setError('ไม่สามารถเข้าสู่ระบบด้วยบัญชี Google ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center p-4 sm:p-6 lg:p-10">
      <div className="max-w-5xl w-full mx-auto rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Brand & Safe Space Column */}
        <div className="lg:col-span-5 relative bg-sky-900 text-white p-6 sm:p-8 flex flex-col justify-between min-h-[240px] lg:min-h-[620px]">
          <img
            src="/assets/aistudio/f0f3c73c-3985-4f74-be1a-50551b489c54_a376ebe6.png"
            alt="การนิเทศการศึกษา ร่วมคิด ร่วมพัฒนา S-COACH AI"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-sky-950/70 to-sky-900/50" />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src="/app-logo.png"
              alt="S-COACH AI"
              referrerPolicy="no-referrer"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <p className="text-sm font-bold tracking-tight text-sky-200">S-COACH AI</p>
              <p className="text-xs text-sky-100/90 mt-0.5">
                Supervision & Coaching Intelligence Platform
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3">
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
              พื้นที่ปลอดภัย เพื่อการเติบโตของครูและศึกษานิเทศก์
            </h1>
            <p className="text-sm text-slate-100 leading-relaxed">
              ร่วมคิด ร่วมพัฒนา สู่คุณภาพการศึกษาอย่างยั่งยืน
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>แยกข้อมูลการพัฒนาออกจากการประเมินตามมาตรฐาน PDPA</span>
            </div>
          </div>
        </div>

        {/* Right Login Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div>
            <p className="text-xs font-semibold text-sky-700">เข้าสู่ระบบแพลตฟอร์ม</p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">
              กรอกโรงเรียน เลือกกลุ่มสาระฯ และบทบาทของคุณ
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              ระบุกลุ่มสาระการเรียนรู้ก่อนเข้าสู่ระบบ เพื่อช่วยจับคู่นัดหมาย Coaching ระหว่างครูและศึกษานิเทศก์ได้ตรงตามวิชา
            </p>
          </div>

          {/* School & Subject Group Inputs */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="login-school-name"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                ชื่อโรงเรียน / หน่วยงาน{' '}
                {selectedPersona === 'admin' ? (
                  <span className="text-slate-400 font-normal">(ไม่บังคับ)</span>
                ) : (
                  <span className="text-red-600">*</span>
                )}
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-school-name"
                  type="text"
                  required={selectedPersona !== 'admin'}
                  value={schoolName}
                  onChange={(e) => {
                    setSchoolName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={
                    selectedPersona === 'teacher'
                      ? 'เช่น โรงเรียนบ้านโนนสะอาด'
                      : selectedPersona === 'supervisor'
                        ? 'เช่น สพป. พิษณุโลก เขต 1'
                        : 'ศูนย์บริหารจัดการระบบ S-COACH AI'
                  }
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-subject-group"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                กลุ่มสาระการเรียนรู้{' '}
                {selectedPersona === 'admin' ? (
                  <span className="text-slate-400 font-normal">(ไม่บังคับ)</span>
                ) : (
                  <span className="text-red-600">*</span>
                )}
              </label>
              <div className="relative">
                <BookMarked className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="login-subject-group"
                  required={selectedPersona !== 'admin'}
                  value={subjectGroup}
                  onChange={(e) => {
                    setSubjectGroup(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full min-h-[48px] pl-10 pr-3 rounded-2xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                >
                  <option value="">-- เลือกกลุ่มสาระการเรียนรู้ --</option>
                  {selectedPersona !== 'teacher' && (
                    <option value={SUPERVISOR_ALL_SUBJECT_GROUP}>
                      {SUPERVISOR_ALL_SUBJECT_GROUP}
                    </option>
                  )}
                  {SUBJECT_GROUPS.map((sg) => (
                    <option key={sg} value={sg}>
                      {sg}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Role Selection Cards: ครู vs ศึกษานิเทศก์ */}
          <div className="mt-5 space-y-3" role="radiogroup" aria-label="เลือกบทบาทการเข้าสู่ระบบ">
            <p className="text-xs font-semibold text-slate-800">เลือกบทบาทการใช้งาน</p>
            <button
              type="button"
              role="radio"
              aria-checked={selectedPersona === 'teacher'}
              onClick={() => {
                setSelectedPersona('teacher');
                if (subjectGroup === SUPERVISOR_ALL_SUBJECT_GROUP) {
                  setSubjectGroup('');
                }
              }}
              className={`w-full min-h-[84px] p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
                selectedPersona === 'teacher'
                  ? 'bg-sky-50/80 border-sky-600 ring-2 ring-sky-600/15'
                  : 'bg-white border-slate-200 hover:border-sky-300'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedPersona === 'teacher'
                    ? 'bg-sky-600 text-white'
                    : 'bg-sky-50 text-sky-600'
                }`}
              >
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-900">
                    เข้าสู่ระบบในฐานะ ครูผู้สอน
                  </span>
                  {selectedPersona === 'teacher' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  ตั้งเป้าหมายพัฒนาตนเอง ใช้ AI ผู้ช่วยออกแบบการสอน บันทึกหลังสอน แฟ้มผลงาน และชุมชน PLC
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={selectedPersona === 'supervisor'}
              onClick={() => setSelectedPersona('supervisor')}
              className={`w-full min-h-[84px] p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
                selectedPersona === 'supervisor'
                  ? 'bg-emerald-50/80 border-emerald-600 ring-2 ring-emerald-600/15'
                  : 'bg-white border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedPersona === 'supervisor'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <ClipboardList className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-900">
                    เข้าสู่ระบบในฐานะ ศึกษานิเทศก์
                  </span>
                  {selectedPersona === 'supervisor' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  วางแผนการนิเทศกัลยาณมิตร นัดหมายและบันทึก Coaching และติดตามความก้าวหน้าของครูอย่างเป็นระบบ
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={selectedPersona === 'admin'}
              onClick={() => setSelectedPersona('admin')}
              className={`w-full min-h-[84px] p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
                selectedPersona === 'admin'
                  ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-slate-900/15'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedPersona === 'admin'
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Shield className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-base font-bold ${
                      selectedPersona === 'admin' ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    เข้าสู่ระบบในฐานะ ผู้ดูแลระบบ (Admin)
                  </span>
                  {selectedPersona === 'admin' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    selectedPersona === 'admin' ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  สำหรับบัญชีผู้ดูแลระบบ เพื่อดู จัดการ เพิ่ม และลบข้อมูลผู้ใช้ เอกสาร และโพสต์ PLC ทั้งหมดในแพลตฟอร์ม
                </p>
              </div>
            </button>
          </div>

          {/* Admin Username & Password Gate when Admin persona is selected */}
          {selectedPersona === 'admin' && (
            <div className="mt-5">
              {!verifiedAdminToken ? (
                <AdminCredentialGate
                  variant="login-step"
                  onVerified={(token, username) => {
                    setVerifiedAdminToken(token);
                    setVerifiedAdminUsername(username);
                    setError(null);
                  }}
                />
              ) : (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        ยืนยันบัญชีแอดมิน ({verifiedAdminUsername}) สำเร็จแล้ว
                      </p>
                      <p className="text-emerald-800 mt-0.5">
                        ขั้นตอนถัดไป: กดปุ่มเชื่อมต่อบัญชี Google ด้านล่างเพื่อเข้าสู่ศูนย์จัดการระบบ
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedAdminToken(null);
                      setVerifiedAdminUsername(null);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap shrink-0"
                  >
                    กรอกรหัสผ่านใหม่
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Google Sign-In Button (hidden for admin until Username & Password verified) */}
          {(selectedPersona !== 'admin' || verifiedAdminToken) && (
            <div className="mt-6">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-white border border-slate-300 hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99] text-slate-900 font-semibold text-sm shadow-sm transition-all flex items-center justify-center gap-3 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 text-sky-600 animate-spin" />
                    <span>กำลังเชื่อมต่อบัญชี Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      เข้าสู่ระบบด้วยบัญชี Google (
                      {selectedPersona === 'teacher'
                        ? 'ครูผู้สอน'
                        : selectedPersona === 'supervisor'
                          ? 'ศึกษานิเทศก์'
                          : 'ผู้ดูแลระบบ'}
                      )
                    </span>
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs text-slate-500">
                ระบบจะใช้ชื่อและรูปโปรไฟล์จากบัญชี Google เพื่อแสดงในพื้นที่เรียนรู้ของคุณเท่านั้น
              </p>
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100">
            <PWAInstallButton variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
};
