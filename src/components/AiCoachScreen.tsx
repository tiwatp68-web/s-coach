import React, { useState } from 'react';
import {
  Bot,
  Send,
  FileText,
  Sparkles,
  Users,
  MessageSquareHeart,
  Copy,
  Check,
  FolderPlus,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { AiMode, ScoachState, PortfolioItem } from '../types';

interface AiCoachScreenProps {
  state: ScoachState;
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
  onAddAiMessages: (
    msgs: Array<{ id: string; sender: 'user' | 'ai'; mode?: AiMode; text: string; timestamp: string }>
  ) => void;
  onDeleteMessage?: (messageId: string) => void;
  onSaveToPortfolio: (item: Omit<PortfolioItem, 'id' | 'date'>) => void;
}

const AI_MODES: Array<{ id: AiMode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'lesson_plan', label: 'ออกแบบแผนการสอน', desc: 'โครงสร้างกระชับ 3 ขั้นตอน', icon: FileText },
  { id: 'worksheet', label: 'สร้างใบงาน', desc: 'ลดจด เน้นคำถามปลายเปิด', icon: Sparkles },
  { id: 'active_learning', label: 'คิดกิจกรรม Active Learning', desc: 'เพิ่มการมีส่วนร่วมในชั้น', icon: Users },
  { id: 'reflection', label: 'ช่วยสะท้อนผลหลังสอน', desc: 'ชวนคิดต่อยอดเชิงบวก', icon: MessageSquareHeart },
];

const SAMPLE_PROMPTS = [
  'ฉันอยากให้นักเรียนคิดวิเคราะห์มากขึ้น ควรจัดกิจกรรมอย่างไร?',
  'ช่วยออกแบบแผนการสอนวิทยาศาสตร์ ป.5 เรื่องแรงเสียดทาน แบบ Active Learning 1 หน้า',
  'สร้างใบงาน 1 แผ่นจบ เรื่องการอ่านจับใจความ ป.4 ที่ไม่เพิ่มภาระการตรวจ',
];

export const AiCoachScreen: React.FC<AiCoachScreenProps> = ({
  state,
  initialPrompt,
  onClearInitialPrompt,
  onAddAiMessages,
  onDeleteMessage,
  onSaveToPortfolio,
}) => {
  const [selectedMode, setSelectedMode] = useState<AiMode>('active_learning');
  const [input, setInput] = useState(initialPrompt || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  const nowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const handleSend = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    setErrorMsg(null);
    setLoading(true);

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user' as const,
      mode: selectedMode,
      text: query,
      timestamp: nowTime(),
    };

    if (!promptText) {
      setInput('');
    }

    try {
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: selectedMode,
          prompt: query,
          context: `โรงเรียน: ${state.schoolName}, เป้าหมายครู: ${state.goals[0]?.title || 'Active Learning'}`,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setErrorMsg(data.error || 'ไม่สามารถเชื่อมต่อ AI Teaching Coach ได้ในขณะนี้');
        onAddAiMessages([userMsg]);
        return;
      }

      const aiMsg = {
        id: `a-${Date.now()}`,
        sender: 'ai' as const,
        mode: selectedMode,
        text: data.reply,
        timestamp: nowTime(),
      };
      onAddAiMessages([userMsg, aiMsg]);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเครือข่าย กรุณาลองใหม่อีกครั้ง');
      onAddAiMessages([userMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSavePortfolio = (id: string, text: string) => {
    const firstLine = text.split('\n').find((l) => l.trim().length > 0) || 'ไอเดียจาก AI Teaching Coach';
    onSaveToPortfolio({
      title: firstLine.replace(/^#+\s*/, '').slice(0, 80),
      category: selectedMode === 'reflection' ? 'บันทึกสะท้อนคิด' : 'แผนการสอน',
      note: 'สร้างทางเลือกร่วมกับ AI Teaching Coach และครูคัดเลือกนำไปปรับใช้',
    });
    setSavedId(id);
    setTimeout(() => setSavedId(null), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-sky-700">AI Teaching Assistant</p>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">วันนี้ให้ AI ช่วยอะไรดี?</h1>
          </div>
          <span className="text-xs text-emerald-700 font-medium">
            AI ช่วยเสนอทางเลือก ครูเป็นผู้ตัดสินใจและปรับใช้
          </span>
        </div>

        {/* 4 Mode Buttons matching Example Screen 2 */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {AI_MODES.map((m) => {
            const Icon = m.icon;
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedMode(m.id)}
                className={`min-h-[76px] p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-sky-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-sky-600'}`} />
                <div className="mt-2">
                  <div className="text-xs sm:text-sm font-semibold">{m.label}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                    {m.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sample Prompts */}
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-2">ตัวอย่างคำถาม (แตะเพื่อทดลองถาม):</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => handleSend(sp)}
                disabled={loading}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 text-sky-800 text-xs font-medium hover:bg-sky-100 transition-colors text-left"
              >
                “{sp}”
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">ไม่สามารถเรียกใช้งาน AI ได้ในขณะนี้</p>
            <p className="text-xs mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Conversation Feed */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 space-y-4 max-h-[460px] overflow-y-auto bg-slate-50/50">
          {state.aiMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-4 ${
                  msg.sender === 'user'
                    ? 'bg-sky-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5 opacity-90">
                  <div className="flex items-center gap-2">
                    {msg.sender === 'ai' && <Bot className="w-3.5 h-3.5 text-sky-600" />}
                    <span className="font-semibold">
                      {msg.sender === 'user' ? 'คุณครู' : 'S-COACH AI'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{msg.timestamp}</span>
                  </div>
                  {onDeleteMessage && msg.id !== 'ai-welcome' && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMsgId(msg.id)}
                      aria-label="ลบข้อความนี้"
                      className={`p-1 rounded-lg transition-colors ${
                        msg.sender === 'user'
                          ? 'text-sky-100 hover:bg-sky-700 hover:text-white'
                          : 'text-slate-400 hover:bg-red-50 hover:text-red-600'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</div>

                {msg.sender === 'ai' && msg.id !== 'ai-welcome' && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 flex items-center gap-1.5"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          คัดลอกข้อความ
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleSavePortfolio(msg.id, msg.text)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100 flex items-center gap-1.5"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      {savedId === msg.id ? 'บันทึกเข้าแฟ้มแล้ว' : 'เก็บเข้าแฟ้มผลงาน'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white border border-slate-200 p-4 text-sm text-slate-600 flex items-center gap-2">
                <Bot className="w-4 h-4 text-sky-600 animate-spin" />
                กำลังช่วยคิดทางเลือกการสอนสำหรับห้องเรียนของคุณ...
              </div>
            </div>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์เรื่องที่สอน ระดับชั้น หรือโจทย์ที่อยากให้ AI ช่วยคิด..."
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">ส่งให้ AI ช่วยคิด</span>
          </button>
        </form>
      </div>

      {confirmDeleteMsgId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบข้อความสนทนา?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบข้อความนี้ออกจากประวัติการสนทนากับ AI Teaching Coach ใช่หรือไม่
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMsgId(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMessage?.(confirmDeleteMsgId);
                  setConfirmDeleteMsgId(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบข้อความ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
