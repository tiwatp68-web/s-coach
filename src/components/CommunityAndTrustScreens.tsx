import React, { useRef, useState } from 'react';
import {
  Users,
  Heart,
  Bookmark,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Lock,
  Eye,
  Download,
  RotateCcw,
  ImagePlus,
  Trash2,
  Sparkles,
  AlertCircle,
  X,
  Pencil,
  Loader2,
} from 'lucide-react';
import { ScoachState, PlcPost, PrivacyConsentSettings } from '../types';
import { MAX_PLC_IMAGES, processImageForPdpa } from '../utils/pdpaImage';
import { PdpaBlurModal } from './PdpaBlurModal';

/* =========================================================
   07. PLC Community Screen
   ========================================================= */
const EIGHT_LEARNING_AREAS = [
  'ภาษาไทย',
  'คณิตศาสตร์',
  'วิทยาศาสตร์และเทคโนโลยี',
  'สังคมศึกษา ศาสนา และวัฒนธรรม',
  'สุขศึกษาและพลศึกษา',
  'ศิลปะ',
  'การงานอาชีพ',
  'ภาษาต่างประเทศ',
];

const PLC_GROUPS = ['ทั้งหมด', ...EIGHT_LEARNING_AREAS, 'อื่นๆ'];

export const PlcCommunityScreen: React.FC<{
  state: ScoachState;
  currentUserName?: string;
  currentUserUid?: string;
  onAddPost: (
    post: Omit<PlcPost, 'id' | 'likes' | 'likedByMe' | 'savedByMe' | 'comments' | 'createdAt'>
  ) => void;
  onUpdatePost?: (
    postId: string,
    updates: {
      title: string;
      summary: string;
      group: string;
      category: PlcPost['category'];
      images: string[];
      pdpaConfirmed: boolean;
    }
  ) => Promise<void> | void;
  onDeletePost?: (postId: string) => Promise<void> | void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onUpdateComment?: (postId: string, commentId: string, newText: string) => void;
  onDeleteComment?: (postId: string, commentId: string) => void;
}> = ({
  state,
  currentUserName,
  currentUserUid,
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
}) => {
  const [selectedGroup, setSelectedGroup] = useState('ทั้งหมด');
  const [showComposer, setShowComposer] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState('วิทยาศาสตร์และเทคโนโลยี');
  const [category, setCategory] = useState<PlcPost['category']>('แบ่งปันแผนการสอน');
  const [summary, setSummary] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [pdpaConfirmed, setPdpaConfirmed] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingImageIndex, setEditingImageIndex] = useState<number | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [confirmDeletePost, setConfirmDeletePost] = useState<PlcPost | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [editingComment, setEditingComment] = useState<{
    postId: string;
    commentId: string;
    text: string;
  } | null>(null);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState<{
    postId: string;
    commentId: string;
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visiblePosts =
    selectedGroup === 'ทั้งหมด'
      ? state.plcPosts
      : state.plcPosts.filter((p) => {
          if (selectedGroup === 'วิทยาศาสตร์และเทคโนโลยี') {
            return p.group === 'วิทยาศาสตร์และเทคโนโลยี' || p.group === 'วิทยาศาสตร์ฯ';
          }
          if (selectedGroup === 'อื่นๆ') {
            return (
              p.group === 'อื่นๆ' ||
              (!EIGHT_LEARNING_AREAS.includes(p.group) && p.group !== 'วิทยาศาสตร์ฯ')
            );
          }
          return p.group === selectedGroup;
        });

  const handleSelectImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError(null);
    const remainingSlots = MAX_PLC_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setUploadError(`อัปโหลดรูปภาพได้สูงสุดไม่เกิน ${MAX_PLC_IMAGES} ภาพต่อโพสต์`);
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setUploadError(`เลือกได้อีก ${remainingSlots} ภาพ (ระบบจำกัดไม่เกิน ${MAX_PLC_IMAGES} ภาพต่อโพสต์)`);
    }

    setProcessingImages(true);
    try {
      const processed: string[] = [];
      for (const file of filesToProcess) {
        const sanitizedDataUrl = await processImageForPdpa(file);
        processed.push(sanitizedDataUrl);
      }
      setImages((prev) => [...prev, ...processed].slice(0, MAX_PLC_IMAGES));
      // Require fresh explicit confirmation whenever new images are attached
      setPdpaConfirmed(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปภาพได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setProcessingImages(false);
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setPdpaConfirmed(false);
      return next;
    });
    setUploadError(null);
  };

  const resetComposer = () => {
    setEditingPostId(null);
    setTitle('');
    setGroup('วิทยาศาสตร์และเทคโนโลยี');
    setCategory('แบ่งปันแผนการสอน');
    setSummary('');
    setImages([]);
    setPdpaConfirmed(false);
    setUploadError(null);
  };

  const handleStartEditPost = (post: PlcPost) => {
    setEditingPostId(post.id);
    setGroup(post.group || 'วิทยาศาสตร์และเทคโนโลยี');
    setCategory(post.category);
    setTitle(post.title);
    setSummary(post.summary);
    setImages(post.images ? [...post.images] : []);
    setPdpaConfirmed(post.images && post.images.length > 0 ? Boolean(post.pdpaConfirmed) : false);
    setUploadError(null);
    setShowComposer(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim() || savingPost) return;
    if (images.length > 0 && !pdpaConfirmed) {
      setUploadError(
        'กรุณาติ๊กยืนยันการปฏิบัติตามกฎหมาย PDPA ด้านล่างก่อนเผยแพร่รูปภาพในชุมชน PLC'
      );
      return;
    }

    if (editingPostId && onUpdatePost) {
      setSavingPost(true);
      try {
        await onUpdatePost(editingPostId, {
          title: title.trim(),
          summary: summary.trim(),
          group,
          category,
          images,
          pdpaConfirmed: images.length > 0 ? pdpaConfirmed : true,
        });
        resetComposer();
        setShowComposer(false);
      } finally {
        setSavingPost(false);
      }
      return;
    }

    onAddPost({
      author: currentUserName || (state.role === 'supervisor' ? 'ศึกษานิเทศก์' : 'ครูผู้สอน'),
      school: state.schoolName,
      group,
      category,
      title: title.trim(),
      summary: summary.trim(),
      images,
      pdpaConfirmed: images.length > 0 ? pdpaConfirmed : true,
    });
    resetComposer();
    setShowComposer(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            ชุมชนแห่งการเรียนรู้ทางวิชาชีพ (PLC Community)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            พื้นที่แบ่งปันแผนการสอน นวัตกรรม ปรึกษาปัญหา และสร้างเครือข่ายครูต้นแบบ
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showComposer) {
              resetComposer();
              setShowComposer(false);
            } else {
              resetComposer();
              setShowComposer(true);
            }
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          แบ่งปันในวง PLC
        </button>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap pb-1">
        {PLC_GROUPS.map((g) => (
          <button
            key={g}
            onClick={() => setSelectedGroup(g)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedGroup === g
                ? 'bg-sky-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {showComposer && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-sky-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            {editingPostId ? 'แก้ไขโพสต์ในชุมชน PLC' : 'แบ่งปันไอเดียหรือปรึกษาเพื่อนครู'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
            >
              {PLC_GROUPS.filter((g) => g !== 'ทั้งหมด').map((g) => (
                <option key={g} value={g}>
                  กลุ่มสาระ / ความสนใจ: {g}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PlcPost['category'])}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
            >
              <option value="แบ่งปันแผนการสอน">แบ่งปันแผนการสอน</option>
              <option value="แลกเปลี่ยนนวัตกรรม">แลกเปลี่ยนนวัตกรรม</option>
              <option value="ปรึกษาปัญหาการสอน">ปรึกษาปัญหาการสอน</option>
              <option value="Best Practice">นำเสนอแนวปฏิบัติที่ดี (Best Practice)</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="หัวข้อเรื่องที่แบ่งปัน..."
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="เล่าแนวคิด จุดเด่น หรือคำถามที่อยากชวนเพื่อนครูแลกเปลี่ยน..."
            className="w-full p-3.5 rounded-xl border border-slate-200 text-sm"
          />

          {/* PDPA-Compliant Photo Upload (Max 3 Images) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    แนบรูปภาพประกอบการสอน (ไม่เกิน {MAX_PLC_IMAGES} ภาพ · รองรับ PDPA)
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    ระบบตัดข้อมูลพิกัด (GPS/EXIF) อัตโนมัติ และมีเครื่องมือเบลอใบหน้า/ชื่อนักเรียนก่อนโพสต์
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-sky-700 whitespace-nowrap">
                อัปโหลดแล้ว {images.length}/{MAX_PLC_IMAGES} ภาพ
              </span>
            </div>

            <div className="rounded-xl bg-white border border-emerald-200 p-3 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-emerald-800">แนวปฏิบัติตามกฎหมาย PDPA (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล):</p>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                <li>หลีกเลี่ยงภาพที่เห็นใบหน้านักเรียนชัดเจน (หากมีใบหน้าหรือชื่อนักเรียน ให้กดปุ่ม “เบลอข้อมูล PDPA” ก่อนเผยแพร่)</li>
                <li>ห้ามเผยแพร่ชื่อ-นามสกุล เลขประจำตัว หรือข้อมูลส่วนบุคคลของนักเรียนบนใบงานหรือกระดาน</li>
                <li>แชร์เฉพาะภาพสื่อการสอน ชิ้นงานที่ไม่ระบุตัวตน หรือบรรยากาศการเรียนรู้เพื่อการพัฒนาวิชาชีพเท่านั้น</li>
              </ul>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleSelectImages}
              className="hidden"
            />

            {images.length < MAX_PLC_IMAGES && (
              <button
                type="button"
                disabled={processingImages}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-dashed border-sky-300 bg-white hover:bg-sky-50/70 text-sky-700 text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <ImagePlus className="w-4 h-4" />
                {processingImages
                  ? 'กำลังปรับขนาดและล้างข้อมูล EXIF/GPS...'
                  : `เลือกรูปภาพจากเครื่อง (JPG, PNG, WebP · เพิ่มได้อีก ${MAX_PLC_IMAGES - images.length} ภาพ)`}
              </button>
            )}

            {uploadError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {images.length > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {images.map((imgSrc, idx) => (
                    <div
                      key={`${idx}-${imgSrc.slice(-16)}`}
                      className="rounded-xl bg-white border border-slate-200 overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-slate-100">
                        <img
                          src={imgSrc}
                          alt={`ภาพประกอบ PLC ที่ ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-1.5 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setEditingImageIndex(idx)}
                          className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          เบลอข้อมูล PDPA
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          aria-label={`ลบรูปภาพที่ ${idx + 1}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pdpaConfirmed}
                    onChange={(e) => {
                      setPdpaConfirmed(e.target.checked);
                      if (e.target.checked) setUploadError(null);
                    }}
                    className="w-5 h-5 mt-0.5 rounded accent-emerald-600 shrink-0"
                  />
                  <span className="text-xs text-slate-800 leading-relaxed">
                    <strong className="font-semibold text-emerald-900">
                      ยืนยันความถูกต้องตามกฎหมาย PDPA:
                    </strong>{' '}
                    ข้าพเจ้ายืนยันว่าภาพประกอบทั้งหมดไม่เปิดเผยข้อมูลส่วนบุคคล ชื่อ-นามสกุล หรือใบหน้านักเรียนที่ระบุตัวตนได้โดยไม่ได้รับความยินยอม และยินดีให้นำไปใช้เพื่อการแลกเปลี่ยนเรียนรู้ทางวิชาชีพเท่านั้น
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={savingPost}
              onClick={() => {
                resetComposer();
                setShowComposer(false);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 disabled:opacity-60"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={processingImages || savingPost}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-2"
            >
              {savingPost && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingPostId ? 'บันทึกการแก้ไขโพสต์' : 'โพสต์ลงวง PLC'}
            </button>
          </div>
        </form>
      )}

      {/* PLC Feed */}
      <div className="space-y-4">
        {visiblePosts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            ยังไม่มีโพสต์ในกลุ่ม {selectedGroup} — กด “แบ่งปันในวง PLC” เพื่อเริ่มวงแลกเปลี่ยนได้เลย
          </div>
        ) : (
          visiblePosts.map((post) => {
            const isOwnPost = post.authorUid
              ? post.authorUid === currentUserUid
              : Boolean(currentUserName && post.author === currentUserName);

            return (
              <article key={post.id} className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-sky-700">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.group}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.createdAt}</span>
                  </div>
                  {isOwnPost && (onUpdatePost || onDeletePost) && (
                    <div className="flex items-center gap-1.5">
                      {onUpdatePost && (
                        <button
                          type="button"
                          onClick={() => handleStartEditPost(post)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          แก้ไข
                        </button>
                      )}
                      {onDeletePost && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePost(post)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          ลบ
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <h2 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900">{post.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  โดย <span className="font-medium text-slate-700">{post.author}</span> · {post.school}
                </p>
                <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{post.summary}</p>

                {post.images && post.images.length > 0 && (
                  <div className="mt-3.5 space-y-2">
                    <div
                      className={`grid gap-2.5 ${
                        post.images.length === 1
                          ? 'grid-cols-1 sm:max-w-md'
                          : post.images.length === 2
                            ? 'grid-cols-2'
                            : 'grid-cols-2 sm:grid-cols-3'
                      }`}
                    >
                      {post.images.map((imgSrc, imgIdx) => (
                        <button
                          key={`${post.id}-img-${imgIdx}`}
                          type="button"
                          onClick={() => setLightboxImage(imgSrc)}
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-left focus:outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          <img
                            src={imgSrc}
                            alt={`ภาพประกอบโพสต์ ${post.title} (${imgIdx + 1})`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                          />
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      ภาพประกอบผ่านการยืนยันตามกฎหมาย PDPA และตัดข้อมูลพิกัด/EXIF แล้ว
                    </p>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => onToggleLike(post.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      post.likedByMe
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${post.likedByMe ? 'fill-emerald-600' : ''}`} />
                    ให้กำลังใจ ({post.likes})
                  </button>
                  <button
                    onClick={() => onToggleSave(post.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      post.savedByMe
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${post.savedByMe ? 'fill-sky-600' : ''}`} />
                    {post.savedByMe ? 'บันทึกไว้แล้ว' : 'เก็บไว้นำไปใช้'}
                  </button>
                  <span className="text-xs text-slate-500 flex items-center gap-1.5 ml-auto">
                    <MessageCircle className="w-4 h-4" />
                    {post.comments.length} ความคิดเห็น
                  </span>
                </div>

                {/* Comments */}
                <div className="mt-3 space-y-2">
                  {post.comments.map((c) => {
                    const isOwnComment = c.authorUid
                      ? c.authorUid === currentUserUid
                      : Boolean(currentUserName && c.author === currentUserName);
                    const isEditingThisComment =
                      editingComment?.postId === post.id && editingComment?.commentId === c.id;

                    return (
                      <div key={c.id} className="p-3 rounded-xl bg-slate-50 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-500 min-w-0">
                            <span className="font-semibold text-slate-800 truncate">{c.author}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{c.roleLabel}</span>
                          </div>
                          {isOwnComment && (onUpdateComment || onDeleteComment) && !isEditingThisComment && (
                            <div className="flex items-center gap-1 shrink-0">
                              {onUpdateComment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingComment({
                                      postId: post.id,
                                      commentId: c.id,
                                      text: c.text,
                                    })
                                  }
                                  className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:text-sky-700 hover:border-sky-200 inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" />
                                  แก้ไข
                                </button>
                              )}
                              {onDeleteComment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteComment({
                                      postId: post.id,
                                      commentId: c.id,
                                      text: c.text,
                                    })
                                  }
                                  className="px-2 py-0.5 rounded-md border border-red-200 bg-red-50 text-[11px] font-medium text-red-700 hover:bg-red-100 inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  ลบ
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {isEditingThisComment ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!editingComment.text.trim()) return;
                              onUpdateComment?.(post.id, c.id, editingComment.text);
                              setEditingComment(null);
                            }}
                            className="flex flex-wrap items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={editingComment.text}
                              onChange={(e) =>
                                setEditingComment((prev) =>
                                  prev ? { ...prev, text: e.target.value } : null
                                )
                              }
                              className="flex-1 min-w-[180px] min-h-[36px] px-3 rounded-lg border border-sky-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingComment(null)}
                              className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              บันทึก
                            </button>
                          </form>
                        ) : (
                          <p className="mt-1 text-slate-700 text-sm">{c.text}</p>
                        )}
                      </div>
                    );
                  })}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = (commentInputs[post.id] || '').trim();
                    if (!val) return;
                    onAddComment(post.id, val);
                    setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={commentInputs[post.id] || ''}
                    onChange={(e) =>
                      setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder="ร่วมแลกเปลี่ยนมุมมองหรือให้กำลังใจ..."
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="submit"
                    aria-label="ส่งความคิดเห็น"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-sky-600 text-white flex items-center justify-center hover:bg-sky-700"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </article>
            );
          })
        )}
      </div>

      {/* Model Teacher Network */}
      <section className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-5">
        <div className="flex items-center gap-2 mb-2">
          <Users className="w-5 h-5 text-emerald-700" />
          <h2 className="text-base font-semibold text-slate-900">
            เครือข่ายครูต้นแบบและเพื่อนคู่คิด (ไม่จัดอันดับ)
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
          {[
            { name: 'ครูสุภาพร แสงทอง', topic: 'Active Learning ป.3', school: 'รร.ชุมชนทุ่งสว่าง' },
            { name: 'ครูสมชาย วิริยะ', topic: 'Realistic Math ป.6', school: 'รร.วัดศรีสุข' },
            { name: 'ครูอรุณี ใจดี', topic: 'Station Science ป.5', school: 'รร.บ้านโนนสะอาด' },
          ].map((m) => (
            <div key={m.name} className="rounded-xl bg-white border border-emerald-100 p-3.5">
              <p className="text-sm font-bold text-slate-900">{m.name}</p>
              <p className="text-xs text-sky-700 font-medium mt-0.5">{m.topic}</p>
              <p className="text-xs text-slate-500 mt-0.5">{m.school}</p>
            </div>
          ))}
        </div>
      </section>

      {editingImageIndex !== null && images[editingImageIndex] && (
        <PdpaBlurModal
          imageSrc={images[editingImageIndex]}
          onSave={(updatedDataUrl) => {
            setImages((prev) =>
              prev.map((item, idx) => (idx === editingImageIndex ? updatedDataUrl : item))
            );
            setEditingImageIndex(null);
          }}
          onClose={() => setEditingImageIndex(null)}
        />
      )}

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full rounded-2xl bg-white p-2 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="ปิดภาพขยาย"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-xl bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage}
              alt="ภาพประกอบ PLC ขยายเต็ม"
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}

      {confirmDeletePost && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบโพสต์ในชุมชน PLC?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบเรื่อง “{confirmDeletePost.title}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingPostId === confirmDeletePost.id}
                onClick={() => setConfirmDeletePost(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingPostId === confirmDeletePost.id}
                onClick={async () => {
                  if (!onDeletePost) return;
                  setDeletingPostId(confirmDeletePost.id);
                  try {
                    await onDeletePost(confirmDeletePost.id);
                    if (editingPostId === confirmDeletePost.id) {
                      resetComposer();
                      setShowComposer(false);
                    }
                    setConfirmDeletePost(null);
                  } finally {
                    setDeletingPostId(null);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deletingPostId === confirmDeletePost.id && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                ยืนยันลบโพสต์
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteComment && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบความคิดเห็นนี้?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                  “{confirmDeleteComment.text}”
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteComment(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteComment?.(confirmDeleteComment.postId, confirmDeleteComment.commentId);
                  setConfirmDeleteComment(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                ยืนยันลบความคิดเห็น
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================
   10. Administration & Data Trust Center (PDPA)
   ========================================================= */
export const DataTrustCenterScreen: React.FC<{
  state: ScoachState;
  onUpdatePrivacy: (key: keyof PrivacyConsentSettings, value: boolean) => void;
  onResetDemo: () => void;
}> = ({ state, onUpdatePrivacy, onResetDemo }) => {
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 's-coach-ai-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-sky-900 p-5 sm:p-6 text-white">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-sky-200">
              Administration & Data Trust Center · Safe Learning Space
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold">
              หลักประกันความปลอดภัย ความเป็นส่วนตัว และ PDPA
            </h1>
            <p className="mt-1 text-sm text-slate-200">
              ออกแบบตั้งแต่รุ่นแรกเพื่อคุ้มครองครูและนักเรียนอย่างโปร่งใส
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { title: 'แยกพื้นที่พัฒนา vs ประเมิน', desc: 'ข้อมูลสะท้อนคิดไม่เชื่อมโยงระบบให้คะแนน' },
            { title: 'ไม่มี GPS / ไม่มีจัดอันดับ', desc: 'ไม่ติดตามพิกัดครู และไม่เปรียบเทียบคะแนน' },
            { title: 'AI ไม่ตัดสินความสามารถ', desc: 'AI เป็นเพียงผู้ช่วยเสนอทางเลือก' },
            { title: 'ลดข้อมูลส่วนบุคคลนักเรียน', desc: 'เก็บเฉพาะหลักฐานภาพรวมไม่ระบุตัวตน' },
          ].map((g) => (
            <div key={g.title} className="rounded-xl bg-white/10 p-3.5">
              <p className="text-xs font-bold text-emerald-300">{g.title}</p>
              <p className="mt-1 text-xs text-slate-100">{g.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Consent & Visibility Controls */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-sky-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ครูรู้และควบคุมได้ว่าใครเข้าถึงข้อมูลของตนเอง
            </h2>
            <p className="text-xs text-slate-500">
              ปรับเปลี่ยนความยินยอมได้ตลอดเวลาตามหลักการจำกัดวัตถุประสงค์ (PDPA)
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {(
            [
              {
                key: 'shareGoalsWithSupervisor',
                title: 'อนุญาตให้ศึกษานิเทศก์คู่คิดดูเป้าหมายพัฒนาของฉัน',
                desc: 'เพื่อใช้ร่วมวางแผน Coaching แบบตรงความต้องการ',
              },
              {
                key: 'shareTeachingLogsWithSupervisor',
                title: 'อนุญาตให้ศึกษานิเทศก์ดูบันทึกสะท้อนคิดหลังสอน',
                desc: 'หากปิดไว้ ข้อมูลจะเห็นได้เฉพาะตัวครูเท่านั้น (พื้นที่ส่วนตัว)',
              },
              {
                key: 'allowAiSynthesisWithHumanReview',
                title: 'อนุญาตให้ AI ช่วยสรุปภาพรวมรายงาน (ต้องมีมนุษย์ตรวจรับรอง)',
                desc: 'AI จะไม่เก็บข้อมูลข้ามเซสชันและไม่ให้คะแนนตัดสิน',
              },
              {
                key: 'strictSeparateEvaluationData',
                title: 'ล็อกการแยกข้อมูลการพัฒนาออกจากการประเมินผลงาน/เลื่อนวิทยฐานะ',
                desc: 'รับประกันทางเทคนิคว่าข้อมูลดิบเพื่อการเรียนรู้ไม่ถูกนำไปใช้จับผิด',
              },
              {
                key: 'disableStudentPii',
                title: 'ปิดการเก็บชื่อ-นามสกุลและเลขประจำตัวนักเรียน (Data Minimization)',
                desc: 'จัดเก็บเฉพาะภาพรวมกิจกรรมและชิ้นงานที่ไม่ระบุตัวตน',
              },
            ] as Array<{ key: keyof PrivacyConsentSettings; title: string; desc: string }>
          ).map((item) => {
            const checked = state.privacy[item.key];
            return (
              <label
                key={item.key}
                className="py-3.5 flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onUpdatePrivacy(item.key, e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-600 shrink-0"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* Access Audit Log */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-sky-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ประวัติการเข้าถึงข้อมูล (Access Audit Log)
              </h2>
              <p className="text-xs text-slate-500">
                บันทึกอัตโนมัติทุกครั้งที่มีการเข้าดูหรือแก้ไขข้อมูลเพื่อความโปร่งใส
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportJson}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              สำรองข้อมูล (JSON)
            </button>
            <button
              onClick={onResetDemo}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              รีเซ็ตข้อมูลต้นแบบ
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto">
          {state.accessLogs.map((log) => (
            <div key={log.id} className="px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-semibold text-slate-900">{log.actorName}</span>{' '}
                <span className="text-slate-500">({log.actorRole})</span>
                <p className="text-slate-700 mt-0.5">{log.action}</p>
              </div>
              <div className="text-slate-500 sm:text-right shrink-0">
                <p>{log.purpose}</p>
                <p className="tabular-nums">{log.timestamp}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
