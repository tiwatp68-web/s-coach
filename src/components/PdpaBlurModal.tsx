import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Undo2, RotateCcw, Check, X } from 'lucide-react';
import { applyPixelateBrush, MAX_PLC_IMAGE_DATA_URL_LENGTH } from '../utils/pdpaImage';

interface PdpaBlurModalProps {
  imageSrc: string;
  onSave: (updatedDataUrl: string) => void;
  onClose: () => void;
}

export const PdpaBlurModal: React.FC<PdpaBlurModalProps> = ({ imageSrc, onSave, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImageDataRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const [brushRadius, setBrushRadius] = useState(26);
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const initial = ctx.getImageData(0, 0, canvas.width, canvas.height);
      originalImageDataRef.current = initial;
      historyRef.current = [];
      setCanUndo(false);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Save undo snapshot before stroke
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [...historyRef.current.slice(-14), snap];
    setCanUndo(true);

    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCanvasCoords(e);
    applyPixelateBrush(ctx, x, y, brushRadius, Math.max(10, Math.round(brushRadius * 0.45)));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCanvasCoords(e);
    applyPixelateBrush(ctx, x, y, brushRadius, Math.max(10, Math.round(brushRadius * 0.45)));
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length === 0) return;
    const prev = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 0);
  };

  const handleReset = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !originalImageDataRef.current) return;
    ctx.putImageData(originalImageDataRef.current, 0, 0);
    historyRef.current = [];
    setCanUndo(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const qualities = [0.76, 0.64, 0.5, 0.38];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= MAX_PLC_IMAGE_DATA_URL_LENGTH) {
        onSave(dataUrl);
        return;
      }
    }
    onSave(canvas.toDataURL('image/jpeg', 0.35));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                เครื่องมือเบลอจุดระบุตัวตน (PDPA)
              </h3>
              <p className="text-xs text-slate-500 truncate">
                แตะหรือลากนิ้วทับใบหน้านักเรียน ชื่อ-นามสกุล หรือข้อมูลส่วนบุคคลก่อนเผยแพร่
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเบลอภาพ"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="max-w-full max-h-[54vh] rounded-xl border border-slate-300 bg-white touch-none cursor-crosshair shadow-sm"
          />
        </div>

        <div className="p-4 border-t border-slate-200 bg-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <span className="font-semibold">ขนาดหัวแปรงเบลอ:</span>
              {[
                { label: 'เล็ก', size: 16 },
                { label: 'กลาง', size: 26 },
                { label: 'ใหญ่', size: 40 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => setBrushRadius(b.size)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    brushRadius === b.size
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5"
              >
                <Undo2 className="w-4 h-4" />
                ย้อนกลับ
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={!canUndo}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                คืนค่าเดิม
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              บันทึกภาพนี้
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
