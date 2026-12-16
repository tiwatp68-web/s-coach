import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'card' | 'drawer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'toolbar',
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Hide when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const appOriginUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : '/';

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appOriginUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const buttonClass =
    variant === 'drawer'
      ? 'w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors'
      : variant === 'card'
        ? 'w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors'
        : 'min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors';

  return (
    <>
      <button type="button" onClick={handleAction} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>ติดตั้งลงมือถือ</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    วิธีติดตั้ง S-COACH AI ลงมือถือ
                  </h3>
                  <p className="text-xs text-slate-500">
                    เปิดใช้งานเต็มจอเหมือนแอปจริงจากหน้าจอโฮม
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="ปิดคำแนะนำการติดตั้ง"
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isInIframe && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5 text-xs text-amber-950">
                <p className="font-bold">
                  สำคัญ: ตอนนี้คุณเปิดผ่านหน้าต่างแสดงตัวอย่างของ AI Studio
                </p>
                <p className="leading-relaxed text-amber-900">
                  หากกด “ติดตั้ง/เพิ่มลงหน้าจอหลัก” จากหน้า AI Studio โดยตรง
                  โทรศัพท์จะจำลิงก์ของ AI Studio แทนตัวแอป กรุณาเปิดลิงก์แอปโดยตรงในแท็บ Chrome ใหม่ก่อน แล้วจึงกดติดตั้งครับ
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={appOriginUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    เปิดแอปในแท็บเต็มจอ
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="min-h-[38px] px-3 rounded-xl bg-white border border-amber-300 text-amber-900 font-semibold inline-flex items-center gap-1.5"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        คัดลอกลิงก์แล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        คัดลอกลิงก์แอป
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {isIOS ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
                <p className="font-bold text-slate-900">สำหรับ iPhone / iPad (Safari)</p>
                <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                  <li>เปิดลิงก์แอปโดยตรงด้วยเบราว์เซอร์ <strong>Safari</strong></li>
                  <li>
                    แตะปุ่ม <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> แชร์ (Share)</strong> ที่แถบด้านล่างหรือด้านบน
                  </li>
                  <li>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
                  <li>กด <strong>เพิ่ม (Add)</strong> เพื่อสร้างไอคอน S-COACH AI</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
                <p className="font-bold text-slate-900">สำหรับมือถือ Android (Google Chrome)</p>
                <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                  <li>
                    ใช้ลิงก์ <strong>Shared / Published URL</strong> ของแอปเปิดใน Google Chrome โดยตรง (ไม่ใช่หน้า aistudio.google.com)
                  </li>
                  <li>
                    แตะปุ่มเมนู <strong>จุด 3 จุด (⋮)</strong> มุมขวาบนของ Chrome
                  </li>
                  <li>
                    เลือก <strong>เพิ่มลงในหน้าจอหลัก (Add to Home screen)</strong> หรือ{' '}
                    <strong>ติดตั้งแอป (Install app)</strong>
                  </li>
                  <li>
                    กด <strong>ติดตั้ง (Install)</strong> เพื่อสร้างไอคอนแอป S-COACH AI บนมือถือ
                  </li>
                </ol>
              </div>
            )}

            {!isInIframe && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 px-3 py-2 text-[11px] text-slate-600">
                <span className="truncate font-mono">{appOriginUrl}</span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-semibold shrink-0 flex items-center gap-1"
                >
                  {copiedUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedUrl ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};
