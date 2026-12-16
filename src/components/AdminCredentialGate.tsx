import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

interface AdminCredentialGateProps {
  variant?: 'login-step' | 'portal-lock';
  onVerified: (token: string, username: string) => void;
}

export const AdminCredentialGate: React.FC<AdminCredentialGateProps> = ({
  variant = 'login-step',
  onVerified,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) throw new Error('status error');
        const data = (await res.json()) as { configured?: boolean };
        if (active) {
          setNeedsSetup(!data.configured);
        }
      } catch {
        if (active) {
          setNeedsSetup(false);
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('กรุณากรอก Username และรหัสผ่านให้ครบถ้วน');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });

      const data = (await res.json()) as {
        token?: string;
        username?: string;
        needsSetup?: boolean;
        error?: string;
      };

      if (res.status === 428 || data.needsSetup) {
        setNeedsSetup(true);
        setError('ยังไม่ได้ตั้งค่าบัญชีแอดมินบนเซิร์ฟเวอร์ กรุณากำหนด Username และรหัสผ่านด้านล่างเพื่อเริ่มต้นใช้งาน');
        return;
      }

      if (res.status === 409) {
        setNeedsSetup(false);
        setError(data.error || 'บัญชีแอดมินถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วยข้อมูลเดิม');
        return;
      }

      if (!res.ok || !data.token) {
        setError(data.error || 'Username หรือรหัสผ่านแอดมินไม่ถูกต้อง');
        return;
      }

      setPassword('');
      onVerified(data.token, data.username || cleanUser);
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตรวจสอบสิทธิ์แอดมินได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 flex items-center justify-center gap-2.5 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 text-sky-600 animate-spin" />
        <span>กำลังตรวจสอบสถานะระบบแอดมิน...</span>
      </div>
    );
  }

  const wrapperClass =
    variant === 'portal-lock'
      ? 'max-w-md mx-auto rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4'
      : 'rounded-2xl bg-slate-50 border border-slate-200 p-4 sm:p-5 space-y-4';

  return (
    <form onSubmit={handleSubmit} className={wrapperClass}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-900 text-sky-300 flex items-center justify-center shrink-0">
          {needsSetup ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            {needsSetup
              ? 'ตั้งค่าบัญชีแอดมินครั้งแรก (First-Run Setup)'
              : 'กรอก Username และรหัสผ่านผู้ดูแลระบบ (Admin)'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
            {needsSetup
              ? 'กำหนด Username และรหัสผ่านแอดมินสำหรับใช้งานในโหมดทดสอบนี้ (สำหรับการใช้งานจริงสามารถกำหนด ADMIN_USERNAME และ ADMIN_PASSWORD ใน Settings > Secrets)'
              : 'ระบบตรวจสอบข้อมูลบัญชีแอดมินบนเซิร์ฟเวอร์แบบเข้ารหัสก่อนอนุญาตเข้าสู่ศูนย์จัดการข้อมูล'}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label
            htmlFor={`admin-username-${variant}`}
            className="block text-xs font-semibold text-slate-800 mb-1"
          >
            Username แอดมิน
          </label>
          <div className="relative">
            <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={`admin-username-${variant}`}
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError(null);
              }}
              placeholder="กรอก Username แอดมิน"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`admin-password-${variant}`}
            className="block text-xs font-semibold text-slate-800 mb-1"
          >
            รหัสผ่าน (Password)
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={`admin-password-${variant}`}
              type={showPassword ? 'text' : 'password'}
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="กรอกรหัสผ่านแอดมิน"
              className="w-full min-h-[44px] pl-10 pr-11 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>กำลังตรวจสอบบนเซิร์ฟเวอร์...</span>
          </>
        ) : needsSetup ? (
          <>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>บันทึกบัญชีแอดมินและยืนยันตัวตน</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
            <span>ยืนยันเข้าสู่ระบบแอดมิน</span>
          </>
        )}
      </button>
    </form>
  );
};
