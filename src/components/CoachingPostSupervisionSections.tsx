import React, { useState } from 'react';
import {
  BookOpenCheck,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  Pencil,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  CoachingAttachmentSlot,
  CoachingRecord,
  GrowthGoal,
  PdcaPhase,
  SupervisorResultRecord,
  TeacherPostSupervisionReflection,
} from '../types';
import { MAX_PLC_IMAGES, processImageForPdpa } from '../utils/pdpaImage';
import { MAX_PORTFOLIO_CHUNKED_FILE_BYTES } from '../firebase';

const MAX_INLINE_EVIDENCE_BYTES = 180 * 1024;

export interface PreparedEvidenceFile {
  dataUrl?: string;
  rawFile?: File;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export async function readCoachingEvidenceFile(file: File): Promise<PreparedEvidenceFile> {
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
  if (file.size <= MAX_INLINE_EVIDENCE_BYTES) {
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

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toSafeUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

/* =========================================================
   Teacher Reflection Modal ("สะท้อนคิดหลังรับการนิเทศ")
   ========================================================= */
interface TeacherReflectionModalProps {
  record: CoachingRecord;
  goals?: GrowthGoal[];
  onClose: () => void;
  onSave: (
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
}

export const TeacherReflectionModal: React.FC<TeacherReflectionModalProps> = ({
  record,
  goals = [],
  onClose,
  onSave,
  onLinkReflectionToGoal,
}) => {
  const existing = record.teacherReflection;
  const [receivedFromSupervision, setReceivedFromSupervision] = useState(
    existing?.receivedFromSupervision || ''
  );
  const [learnedFromCoaching, setLearnedFromCoaching] = useState(
    existing?.learnedFromCoaching || ''
  );
  const [plannedImprovements, setPlannedImprovements] = useState(
    existing?.plannedImprovements || ''
  );
  const [learningDevelopmentApproach, setLearningDevelopmentApproach] = useState(
    existing?.learningDevelopmentApproach || ''
  );
  const [supportNeededFromSupervisor, setSupportNeededFromSupervisor] = useState(
    existing?.supportNeededFromSupervisor || ''
  );
  const [evidenceNote, setEvidenceNote] = useState(existing?.evidenceNote || '');
  const [evidenceLink, setEvidenceLink] = useState(existing?.evidenceLink || '');
  const [evidenceFile, setEvidenceFile] = useState<PreparedEvidenceFile | null>(null);
  const [removeExistingEvidence, setRemoveExistingEvidence] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [linkGoalId, setLinkGoalId] = useState('');
  const [linkPhase, setLinkPhase] = useState<PdcaPhase>('C');

  const hasExistingFile = Boolean(
    existing?.evidenceDataUrl || (existing?.evidenceChunkCount && existing.evidenceChunkCount > 0)
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setReadingFile(true);
    try {
      const prepared = await readCoachingEvidenceFile(file);
      setEvidenceFile(prepared);
      setRemoveExistingEvidence(false);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'ไม่สามารถแนบไฟล์ได้');
    } finally {
      setReadingFile(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || readingFile) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onSave(
        record.id,
        {
          receivedFromSupervision,
          learnedFromCoaching,
          plannedImprovements,
          learningDevelopmentApproach,
          supportNeededFromSupervisor,
          evidenceNote,
          evidenceLink,
          ...(evidenceFile
            ? {
                ...(evidenceFile.dataUrl ? { evidenceDataUrl: evidenceFile.dataUrl } : {}),
                evidenceFileName: evidenceFile.fileName,
                evidenceMimeType: evidenceFile.mimeType,
                evidenceSizeBytes: evidenceFile.sizeBytes,
              }
            : {}),
        },
        {
          chunkedFile: evidenceFile?.rawFile,
          removeEvidence: removeExistingEvidence && !evidenceFile,
        }
      );
      if (linkGoalId && onLinkReflectionToGoal) {
        await onLinkReflectionToGoal(linkGoalId, linkPhase, record);
      }
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสะท้อนคิดได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-sky-50/70 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">
                สะท้อนคิดหลังรับการนิเทศ
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 truncate">
                เรื่อง: {record.topic} · ศน. {record.supervisorName}
              </p>
              <p className="text-[11px] text-sky-800 mt-1 flex items-center gap-1">
                <Lock className="w-3 h-3 shrink-0" />
                บันทึกสิ่งที่ได้เรียนรู้และการนำไปใช้ (มองเห็นร่วมกันเฉพาะครูและ ศน. ประจำนัดหมายนี้)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              1. สิ่งที่ได้รับจากการนิเทศครั้งนี้ *
            </label>
            <textarea
              required
              rows={2}
              value={receivedFromSupervision}
              onChange={(e) => setReceivedFromSupervision(e.target.value)}
              placeholder="สรุปมุมมอง คำแนะนำ หรือแนวคิดสำคัญที่ได้รับ..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              2. สิ่งที่ได้เรียนรู้จากการ Coaching *
            </label>
            <textarea
              required
              rows={2}
              value={learnedFromCoaching}
              onChange={(e) => setLearnedFromCoaching(e.target.value)}
              placeholder="ข้อค้นพบหรือทักษะใหม่จากการสนทนาแลกเปลี่ยนร่วมกับ ศน...."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              3. สิ่งที่ตนเองจะนำไปปรับปรุง *
            </label>
            <textarea
              required
              rows={2}
              value={plannedImprovements}
              onChange={(e) => setPlannedImprovements(e.target.value)}
              placeholder="จุดที่ตั้งใจปรับปรุงในแผนการสอน กิจกรรม หรือการสื่อสารกับผู้เรียน..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              4. แนวทางการพัฒนาการจัดการเรียนรู้ *
            </label>
            <textarea
              required
              rows={2}
              value={learningDevelopmentApproach}
              onChange={(e) => setLearningDevelopmentApproach(e.target.value)}
              placeholder="ขั้นตอนหรือวิธีการที่จะนำไปออกแบบการจัดการเรียนรู้ในคาบถัดไป..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              5. สิ่งที่ต้องการให้ศึกษานิเทศก์ช่วยเหลือเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={supportNeededFromSupervisor}
              onChange={(e) => setSupportNeededFromSupervisor(e.target.value)}
              placeholder="เช่น ขอตัวอย่างสื่อ แนวทางวัดผล หรือช่วยสังเกตชั้นเรียนรอบถัดไป..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-800">
              6. หลักฐานการนำข้อเสนอแนะไปใช้จริง (ไม่บังคับ)
            </p>
            <textarea
              rows={2}
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              placeholder="อธิบายสั้นๆ เกี่ยวกับหลักฐานหรือผลลัพธ์หลังนำข้อเสนอแนะไปทดลองใช้..."
              className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={evidenceLink}
                  onChange={(e) => setEvidenceLink(e.target.value)}
                  placeholder="ลิงก์หลักฐาน / Google Drive (ถ้ามี)"
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-sky-200 bg-white hover:bg-sky-50 text-xs font-semibold text-sky-700 inline-flex items-center gap-1.5 cursor-pointer">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>{readingFile ? 'กำลังเตรียมไฟล์...' : 'แนบไฟล์ / รูปหลักฐาน'}</span>
                  <input
                    type="file"
                    onChange={handleFileChange}
                    disabled={readingFile || submitting}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {evidenceFile ? (
              <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-sky-200 text-xs">
                {evidenceFile.dataUrl?.startsWith('data:image/') ? (
                  <img
                    src={evidenceFile.dataUrl}
                    alt={evidenceFile.fileName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <FileText className="w-4 h-4 text-sky-600 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-800 truncate">{evidenceFile.fileName}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatFileSize(evidenceFile.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEvidenceFile(null)}
                  className="text-red-600 font-semibold hover:underline px-1.5"
                >
                  ลบ
                </button>
              </div>
            ) : (
              hasExistingFile &&
              !removeExistingEvidence && (
                <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-emerald-200 text-xs">
                  {existing?.evidenceDataUrl?.startsWith('data:image/') ? (
                    <img
                      src={existing.evidenceDataUrl}
                      alt={existing.evidenceFileName || 'หลักฐาน'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800 truncate">
                      ไฟล์เดิม: {existing?.evidenceFileName || 'หลักฐานประกอบ'}
                    </p>
                    {existing?.evidenceSizeBytes && (
                      <p className="text-[11px] text-slate-500">
                        {formatFileSize(existing.evidenceSizeBytes)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRemoveExistingEvidence(true)}
                    className="text-red-600 font-semibold hover:underline px-1.5"
                  >
                    ลบไฟล์เดิม
                  </button>
                </div>
              )
            )}
            {fileError && <p className="text-xs text-red-600">{fileError}</p>}
          </div>

          {goals.length > 0 && onLinkReflectionToGoal && (
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
              <div className="flex items-start gap-2">
                <Target className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-emerald-950">
                    เชื่อมโยงเข้ากับเป้าหมายการพัฒนา (ไม่บังคับ)
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    ระบบจะเชื่อมโยงแบบอ้างอิงสดโดยไม่คัดลอกข้อความซ้ำ และไม่สร้างรายการซ้ำหากเชื่อมโยงแล้ว
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  aria-label="เลือกเป้าหมายที่ต้องการเชื่อมโยง"
                  value={linkGoalId}
                  onChange={(e) => setLinkGoalId(e.target.value)}
                  className="sm:col-span-2 min-h-[38px] px-3 rounded-xl border border-emerald-200 bg-white text-xs sm:text-sm"
                >
                  <option value="">-- ไม่ต้องเชื่อมโยงในตอนนี้ --</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.subject})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="เลือกขั้น PDCA ที่เชื่อมโยง"
                  value={linkPhase}
                  disabled={!linkGoalId}
                  onChange={(e) => setLinkPhase(e.target.value as PdcaPhase)}
                  className="min-h-[38px] px-3 rounded-xl border border-emerald-200 bg-white text-xs sm:text-sm disabled:opacity-50"
                >
                  <option value="P">ขั้น P · วางแผน</option>
                  <option value="D">ขั้น D · ปฏิบัติ</option>
                  <option value="C">ขั้น C · ตรวจสอบ</option>
                  <option value="A">ขั้น A · ปรับปรุง</option>
                </select>
              </div>
            </div>
          )}

          {submitError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting || readingFile}
              className="min-h-[42px] px-5 rounded-xl bg-sky-600 text-white text-xs sm:text-sm font-semibold hover:bg-sky-700 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              บันทึกสะท้อนคิดหลังรับการนิเทศ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* =========================================================
   Supervisor Result Modal ("บันทึกผลการนิเทศ")
   ========================================================= */
interface SupervisorResultModalProps {
  record: CoachingRecord;
  onClose: () => void;
  onSave: (
    recordId: string,
    result: Omit<SupervisorResultRecord, 'submittedByUid' | 'submittedByName' | 'updatedAt'>,
    options?: { chunkedFile?: File; removeEvidenceFile?: boolean }
  ) => Promise<void>;
}

export const SupervisorResultModal: React.FC<SupervisorResultModalProps> = ({
  record,
  onClose,
  onSave,
}) => {
  const existing = record.supervisionResult;
  const [supervisionTopicCovered, setSupervisionTopicCovered] = useState(
    existing?.supervisionTopicCovered || record.topic || ''
  );
  const [classroomObservation, setClassroomObservation] = useState(
    existing?.classroomObservation || ''
  );
  const [teacherStrengths, setTeacherStrengths] = useState(existing?.teacherStrengths || '');
  const [areasForGrowth, setAreasForGrowth] = useState(existing?.areasForGrowth || '');
  const [coachingSuggestions, setCoachingSuggestions] = useState(
    existing?.coachingSuggestions || ''
  );
  const [sharedDevelopmentPlan, setSharedDevelopmentPlan] = useState(
    existing?.sharedDevelopmentPlan || ''
  );
  const [evidenceImages, setEvidenceImages] = useState<string[]>(existing?.evidenceImages || []);
  const [evidenceLink, setEvidenceLink] = useState(existing?.evidenceLink || '');
  const [evidenceFile, setEvidenceFile] = useState<PreparedEvidenceFile | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [readingMedia, setReadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const hasExistingFile = Boolean(
    existing?.evidenceFileDataUrl ||
      (existing?.evidenceFileChunkCount && existing.evidenceFileChunkCount > 0)
  );

  const handleImagesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = MAX_PLC_IMAGES - evidenceImages.length;
    if (remaining <= 0) {
      setMediaError(`แนบภาพถ่ายประกอบได้สูงสุด ${MAX_PLC_IMAGES} ภาพ`);
      e.target.value = '';
      return;
    }
    setMediaError(null);
    setReadingMedia(true);
    try {
      const processed: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const dataUrl = await processImageForPdpa(file);
        processed.push(dataUrl);
      }
      setEvidenceImages((prev) => [...prev, ...processed].slice(0, MAX_PLC_IMAGES));
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มรูปภาพได้');
    } finally {
      setReadingMedia(false);
      e.target.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    setReadingMedia(true);
    try {
      const prepared = await readCoachingEvidenceFile(file);
      setEvidenceFile(prepared);
      setRemoveExistingFile(false);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'ไม่สามารถแนบไฟล์ได้');
    } finally {
      setReadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || readingMedia) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onSave(
        record.id,
        {
          supervisionTopicCovered,
          classroomObservation,
          teacherStrengths,
          areasForGrowth,
          coachingSuggestions,
          sharedDevelopmentPlan,
          evidenceImages: evidenceImages.length > 0 ? evidenceImages : undefined,
          evidenceLink,
          ...(evidenceFile
            ? {
                ...(evidenceFile.dataUrl ? { evidenceFileDataUrl: evidenceFile.dataUrl } : {}),
                evidenceFileName: evidenceFile.fileName,
                evidenceFileMimeType: evidenceFile.mimeType,
                evidenceFileSizeBytes: evidenceFile.sizeBytes,
              }
            : {}),
        },
        {
          chunkedFile: evidenceFile?.rawFile,
          removeEvidenceFile: removeExistingFile && !evidenceFile,
        }
      );
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการนิเทศได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-emerald-50/70 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">บันทึกผลการนิเทศ</h2>
              <p className="text-xs text-slate-600 mt-0.5 truncate">
                เรื่อง: {record.topic} · ครู {record.teacherName}
              </p>
              <p className="text-[11px] text-emerald-800 mt-1 flex items-center gap-1">
                <Lock className="w-3 h-3 shrink-0" />
                บันทึกสิ่งที่พบและข้อเสนอแนะ (มองเห็นร่วมกันเฉพาะ ศน. และครูผู้รับการนิเทศนี้)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              1. ประเด็นที่ได้ดำเนินการนิเทศ *
            </label>
            <textarea
              required
              rows={2}
              value={supervisionTopicCovered}
              onChange={(e) => setSupervisionTopicCovered(e.target.value)}
              placeholder="ระบุประเด็นหลักที่ได้นิเทศและติดตามในครั้งนี้..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              2. สิ่งที่พบจากการสังเกตการจัดการเรียนรู้ *
            </label>
            <textarea
              required
              rows={2}
              value={classroomObservation}
              onChange={(e) => setClassroomObservation(e.target.value)}
              placeholder="บรรยากาศการเรียนรู้ พฤติกรรมผู้เรียน การใช้สื่อและกิจกรรมที่สังเกตเห็น..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                3. จุดเด่นของครู *
              </label>
              <textarea
                required
                rows={3}
                value={teacherStrengths}
                onChange={(e) => setTeacherStrengths(e.target.value)}
                placeholder="สิ่งที่ครูทำได้ดีและน่าชื่นชม..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                4. ประเด็นที่ควรพัฒนา *
              </label>
              <textarea
                required
                rows={3}
                value={areasForGrowth}
                onChange={(e) => setAreasForGrowth(e.target.value)}
                placeholder="โอกาสในการปรับปรุงหรือต่อยอดเพิ่มเติม..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              5. ข้อเสนอแนะจากการ Coaching *
            </label>
            <textarea
              required
              rows={2}
              value={coachingSuggestions}
              onChange={(e) => setCoachingSuggestions(e.target.value)}
              placeholder="คำแนะนำเชิงกัลยาณมิตร เทคนิค หรือเครื่องมือที่เสนอแนะ..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              6. แนวทางการพัฒนาร่วมกัน *
            </label>
            <textarea
              required
              rows={2}
              value={sharedDevelopmentPlan}
              onChange={(e) => setSharedDevelopmentPlan(e.target.value)}
              placeholder="ก้าวถัดไปที่ครูและ ศน. จะร่วมกันติดตามและพัฒนาต่อ..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                7. ภาพถ่ายหรือหลักฐานประกอบการนิเทศ (ไม่บังคับ)
              </p>
              <span className="text-[11px] text-slate-500">
                ภาพถ่ายสูงสุด {MAX_PLC_IMAGES} ภาพ (ตัด EXIF เพื่อ PDPA อัตโนมัติ)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {evidenceImages.length < MAX_PLC_IMAGES && (
                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>{readingMedia ? 'กำลังประมวลผล...' : 'เพิ่มภาพถ่ายการนิเทศ'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleImagesChange}
                    disabled={readingMedia || submitting}
                    className="hidden"
                  />
                </label>
              )}
              <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                <Paperclip className="w-3.5 h-3.5 text-sky-600" />
                <span>แนบเอกสารหลักฐาน (PDF / ไฟล์)</span>
                <input
                  type="file"
                  onChange={handleFileChange}
                  disabled={readingMedia || submitting}
                  className="hidden"
                />
              </label>
            </div>

            {evidenceImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {evidenceImages.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 24)}`}
                    className="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-[4/3]"
                  >
                    <img
                      src={src}
                      alt={`ภาพถ่ายประกอบการนิเทศ ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEvidenceImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="ลบรูปภาพ"
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-slate-900/70 text-white hover:bg-red-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={evidenceLink}
                onChange={(e) => setEvidenceLink(e.target.value)}
                placeholder="ลิงก์หลักฐาน / โฟลเดอร์ภาพถ่ายเพิ่มเติม (ถ้ามี)"
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
              />
            </div>

            {evidenceFile ? (
              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-sky-200 text-xs">
                <FileText className="w-4 h-4 text-sky-600 shrink-0" />
                <span className="truncate flex-1 text-slate-800">{evidenceFile.fileName}</span>
                <span className="text-[11px] text-slate-500">
                  {formatFileSize(evidenceFile.sizeBytes)}
                </span>
                <button
                  type="button"
                  onClick={() => setEvidenceFile(null)}
                  className="text-red-600 font-semibold hover:underline"
                >
                  ลบ
                </button>
              </div>
            ) : (
              hasExistingFile &&
              !removeExistingFile && (
                <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-200 text-xs">
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate flex-1 text-slate-800">
                    ไฟล์เดิม: {existing?.evidenceFileName || 'เอกสารหลักฐาน'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRemoveExistingFile(true)}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    ลบไฟล์เดิม
                  </button>
                </div>
              )
            )}

            {mediaError && <p className="text-xs text-red-600">{mediaError}</p>}
          </div>

          {submitError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting || readingMedia}
              className="min-h-[42px] px-5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              บันทึกผลการนิเทศ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* =========================================================
   Shared Read/Edit Summary Cards (Visible to BOTH Teacher & Supervisor)
   ========================================================= */
interface SharedPostSupervisionSummariesProps {
  record: CoachingRecord;
  canEditTeacherReflection: boolean;
  canEditSupervisionResult: boolean;
  onEditTeacherReflection: () => void;
  onEditSupervisionResult: () => void;
  onDownloadSlotFile?: (
    record: CoachingRecord,
    slot: CoachingAttachmentSlot,
    fileName: string
  ) => void;
  downloadingKey?: string | null;
  onPreviewImage: (url: string, alt: string) => void;
}

export const SharedPostSupervisionSummaries: React.FC<SharedPostSupervisionSummariesProps> = ({
  record,
  canEditTeacherReflection,
  canEditSupervisionResult,
  onEditTeacherReflection,
  onEditSupervisionResult,
  onDownloadSlotFile,
  downloadingKey,
  onPreviewImage,
}) => {
  const supRes = record.supervisionResult;
  const teacherRef = record.teacherReflection;
  if (!supRes && !teacherRef) return null;

  const supSafeLink = toSafeUrl(supRes?.evidenceLink);
  const supHasFile = Boolean(
    supRes?.evidenceFileDataUrl ||
      (supRes?.evidenceFileChunkCount && supRes.evidenceFileChunkCount > 0)
  );
  const refSafeLink = toSafeUrl(teacherRef?.evidenceLink);
  const refHasFile = Boolean(
    teacherRef?.evidenceDataUrl ||
      (teacherRef?.evidenceChunkCount && teacherRef.evidenceChunkCount > 0)
  );
  const refIsInlineImage = Boolean(teacherRef?.evidenceDataUrl?.startsWith('data:image/'));

  return (
    <div className="space-y-3 pt-1">
      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
        มองเห็นร่วมกันได้เฉพาะครูผู้รับการนิเทศและศึกษานิเทศก์ประจำนัดหมายนี้
      </p>

      {/* Supervisor Supervision Result Card */}
      {supRes && (
        <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-emerald-950">
                ผลการนิเทศจาก ศน.
              </h4>
              {supRes.submittedByName && (
                <span className="text-[11px] text-emerald-800">
                  · {supRes.submittedByName}
                </span>
              )}
              {supRes.updatedAt && (
                <span className="text-[11px] text-slate-500">· {supRes.updatedAt}</span>
              )}
            </div>
            {canEditSupervisionResult && (
              <button
                type="button"
                onClick={onEditSupervisionResult}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-100 text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" />
                แก้ไข
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-emerald-800">ประเด็นที่ได้ดำเนินการนิเทศ</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.supervisionTopicCovered}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-emerald-800">สิ่งที่พบจากการสังเกตการจัดการเรียนรู้</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.classroomObservation}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-emerald-800">จุดเด่นของครู</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.teacherStrengths}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-amber-800">ประเด็นที่ควรพัฒนา</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.areasForGrowth}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-sky-800">ข้อเสนอแนะจากการ Coaching</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.coachingSuggestions}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-emerald-100 p-2.5">
              <p className="font-semibold text-sky-800">แนวทางการพัฒนาร่วมกัน</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {supRes.sharedDevelopmentPlan}
              </p>
            </div>
          </div>

          {(supRes.evidenceImages?.length || supSafeLink || supRes.evidenceLink || supHasFile) && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold text-emerald-900">
                ภาพถ่ายหรือหลักฐานประกอบการนิเทศ
              </p>
              {supRes.evidenceImages && supRes.evidenceImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {supRes.evidenceImages.map((src, idx) => (
                    <button
                      key={`${idx}-${src.slice(0, 20)}`}
                      type="button"
                      onClick={() =>
                        onPreviewImage(src, `ภาพถ่ายประกอบการนิเทศ ${idx + 1} - ${record.topic}`)
                      }
                      className="rounded-lg overflow-hidden border border-emerald-200 bg-white aspect-[4/3] hover:opacity-90 transition-opacity"
                    >
                      <img
                        src={src}
                        alt={`ภาพถ่ายประกอบการนิเทศ ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {supSafeLink ? (
                  <a
                    href={supSafeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-sky-700 font-semibold hover:bg-sky-50"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    เปิดลิงก์หลักฐานการนิเทศ
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : supRes.evidenceLink ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                    <Link2 className="w-3.5 h-3.5 text-slate-500" />
                    {supRes.evidenceLink}
                  </span>
                ) : null}

                {supHasFile && onDownloadSlotFile && (
                  <button
                    type="button"
                    disabled={downloadingKey === `${record.id}:supres`}
                    onClick={() =>
                      onDownloadSlotFile(
                        record,
                        'supres',
                        supRes.evidenceFileName || `supervision-evidence-${record.id}.bin`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 font-semibold hover:bg-emerald-50 disabled:opacity-60"
                  >
                    {downloadingKey === `${record.id}:supres` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {supRes.evidenceFileName || 'ดาวน์โหลดหลักฐานการนิเทศ'}
                      {supRes.evidenceFileSizeBytes
                        ? ` (${formatFileSize(supRes.evidenceFileSizeBytes)})`
                        : ''}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Teacher Reflection Card */}
      {teacherRef && (
        <div className="rounded-xl bg-sky-50/60 border border-sky-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-sky-700 shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-sky-950">
                สะท้อนคิดหลังรับการนิเทศจากครู
              </h4>
              {teacherRef.submittedByName && (
                <span className="text-[11px] text-sky-800">
                  · {teacherRef.submittedByName}
                </span>
              )}
              {teacherRef.updatedAt && (
                <span className="text-[11px] text-slate-500">· {teacherRef.updatedAt}</span>
              )}
            </div>
            {canEditTeacherReflection && (
              <button
                type="button"
                onClick={onEditTeacherReflection}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-sky-200 bg-white hover:bg-sky-100 text-[11px] font-semibold text-sky-800 inline-flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" />
                แก้ไข
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-white border border-sky-100 p-2.5">
              <p className="font-semibold text-sky-800">สิ่งที่ได้รับจากการนิเทศครั้งนี้</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {teacherRef.receivedFromSupervision}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-sky-100 p-2.5">
              <p className="font-semibold text-sky-800">สิ่งที่ได้เรียนรู้จากการ Coaching</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {teacherRef.learnedFromCoaching}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-sky-100 p-2.5">
              <p className="font-semibold text-emerald-800">สิ่งที่ตนเองจะนำไปปรับปรุง</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {teacherRef.plannedImprovements}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-sky-100 p-2.5">
              <p className="font-semibold text-emerald-800">แนวทางการพัฒนาการจัดการเรียนรู้</p>
              <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                {teacherRef.learningDevelopmentApproach}
              </p>
            </div>
            {teacherRef.supportNeededFromSupervisor && (
              <div className="sm:col-span-2 rounded-lg bg-white border border-sky-100 p-2.5">
                <p className="font-semibold text-amber-800">
                  สิ่งที่ต้องการให้ศึกษานิเทศก์ช่วยเหลือเพิ่มเติม
                </p>
                <p className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {teacherRef.supportNeededFromSupervisor}
                </p>
              </div>
            )}
          </div>

          {(teacherRef.evidenceNote || refSafeLink || teacherRef.evidenceLink || refHasFile) && (
            <div className="rounded-lg bg-white border border-sky-100 p-3 space-y-2 text-xs">
              <p className="font-semibold text-sky-900">หลักฐานการนำข้อเสนอแนะไปใช้จริง</p>
              {teacherRef.evidenceNote && (
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {teacherRef.evidenceNote}
                </p>
              )}
              {refIsInlineImage && teacherRef.evidenceDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onPreviewImage(
                      teacherRef.evidenceDataUrl!,
                      teacherRef.evidenceFileName || 'หลักฐานการนำข้อเสนอแนะไปใช้จริง'
                    )
                  }
                  className="rounded-lg overflow-hidden border border-sky-200 max-w-[240px] block hover:opacity-90"
                >
                  <img
                    src={teacherRef.evidenceDataUrl}
                    alt={teacherRef.evidenceFileName || 'หลักฐานการนำข้อเสนอแนะไปใช้จริง'}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                </button>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {refSafeLink ? (
                  <a
                    href={refSafeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-semibold hover:bg-sky-100"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    เปิดลิงก์หลักฐานของครู
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : teacherRef.evidenceLink ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                    <Link2 className="w-3.5 h-3.5 text-slate-500" />
                    {teacherRef.evidenceLink}
                  </span>
                ) : null}

                {refHasFile && onDownloadSlotFile && (
                  <button
                    type="button"
                    disabled={downloadingKey === `${record.id}:tref`}
                    onClick={() =>
                      onDownloadSlotFile(
                        record,
                        'tref',
                        teacherRef.evidenceFileName || `teacher-evidence-${record.id}.bin`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-semibold hover:bg-sky-100 disabled:opacity-60"
                  >
                    {downloadingKey === `${record.id}:tref` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {teacherRef.evidenceFileName || 'ดาวน์โหลดหลักฐานของครู'}
                      {teacherRef.evidenceSizeBytes
                        ? ` (${formatFileSize(teacherRef.evidenceSizeBytes)})`
                        : ''}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
