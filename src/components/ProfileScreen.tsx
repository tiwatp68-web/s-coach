import React, { useState } from 'react';
import {
  Bookmark,
  Building2,
  Mail,
  ShieldCheck,
  Users,
  Award,
  LogOut,
  ArrowUpRight,
  Trash2,
  BookOpen,
  Target,
  Heart,
  MessageCircle,
  X,
  Camera,
  Loader2,
  RotateCcw,
  Check,
  BookMarked,
  Pencil,
} from 'lucide-react';
import {
  ScoachState,
  ScreenId,
  SUBJECT_GROUPS,
  SUPERVISOR_ALL_SUBJECT_GROUP,
} from '../types';

interface ProfileScreenProps {
  state: ScoachState;
  currentUserUid?: string;
  userInfo: {
    displayName: string;
    email: string;
    photoURL: string;
    schoolName: string;
    subjectGroup?: string;
    roleLabel: string;
  };
  hasCustomPhoto?: boolean;
  onUpdateDisplayName?: (displayName: string) => Promise<void>;
  onUploadProfilePhoto: (file: File) => Promise<void>;
  onResetProfilePhoto?: () => Promise<void>;
  onUpdateSubjectGroup?: (subjectGroup: string) => Promise<void>;
  onNavigate: (screen: ScreenId) => void;
  onToggleSavePlc: (postId: string) => void;
  onDeletePlcPost?: (postId: string) => Promise<void> | void;
  onSignOut: () => Promise<void>;
  signingOut: boolean;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  state,
  currentUserUid,
  userInfo,
  hasCustomPhoto = false,
  onUpdateDisplayName,
  onUploadProfilePhoto,
  onResetProfilePhoto,
  onUpdateSubjectGroup,
  onNavigate,
  onToggleSavePlc,
  onDeletePlcPost,
  onSignOut,
  signingOut,
}) => {
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSaved, setPhotoSaved] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState(userInfo.subjectGroup || '');
  const [savingSubject, setSavingSubject] = useState(false);
  const [subjectSaved, setSubjectSaved] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userInfo.displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeletePostTitle, setConfirmDeletePostTitle] = useState<string>('');
  const [deletingPost, setDeletingPost] = useState(false);

  const handleStartEditName = () => {
    setNameDraft(userInfo.displayName);
    setNameError(null);
    setNameSaved(false);
    setEditingName(true);
  };

  const handleCancelEditName = () => {
    setNameDraft(userInfo.displayName);
    setNameError(null);
    setEditingName(false);
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateDisplayName || savingName) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError('กรุณากรอกชื่อผู้ใช้งาน');
      return;
    }
    if (trimmed === userInfo.displayName) {
      setEditingName(false);
      return;
    }
    setNameError(null);
    setNameSaved(false);
    setSavingName(true);
    try {
      await onUpdateDisplayName(trimmed);
      setEditingName(false);
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 3000);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกชื่อผู้ใช้งานได้');
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveSubjectGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSubjectGroup || !subjectDraft.trim() || savingSubject) return;
    setSubjectError(null);
    setSubjectSaved(false);
    setSavingSubject(true);
    try {
      await onUpdateSubjectGroup(subjectDraft.trim());
      setSubjectSaved(true);
      setTimeout(() => setSubjectSaved(false), 3000);
    } catch (err) {
      setSubjectError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกกลุ่มสาระฯ ได้');
    } finally {
      setSavingSubject(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    setPhotoSaved(false);
    setUploadingPhoto(true);
    try {
      await onUploadProfilePhoto(file);
      setPhotoSaved(true);
      setTimeout(() => setPhotoSaved(false), 3000);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปโปรไฟล์ได้');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleResetPhotoClick = async () => {
    if (!onResetProfilePhoto || uploadingPhoto) return;
    setPhotoError(null);
    setPhotoSaved(false);
    setUploadingPhoto(true);
    try {
      await onResetProfilePhoto();
      setPhotoSaved(true);
      setTimeout(() => setPhotoSaved(false), 3000);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตรูปโปรไฟล์ได้');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const savedPlcPosts = state.plcPosts.filter((p) => p.savedByMe);
  const mySharedPlcPosts = state.plcPosts.filter((p) =>
    p.authorUid ? p.authorUid === currentUserUid : p.author === userInfo.displayName
  );

  const activityCount =
    state.role === 'supervisor'
      ? state.coachingRecords.length + state.supervisionPlans.length
      : state.teachingLogs.length + state.goals.length;

  return (
    <div className="space-y-6">
      {/* User Identity Card */}
      <section className="rounded-2xl bg-gradient-to-br from-sky-600 to-sky-700 p-5 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => userInfo.photoURL && setLightboxImage(userInfo.photoURL)}
                title="คลิกเพื่อดูรูปโปรไฟล์"
                className="block rounded-2xl focus:outline-none focus:ring-2 focus:ring-white/80"
              >
                <img
                  src={userInfo.photoURL}
                  alt={userInfo.displayName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white/80 bg-white"
                />
              </button>
              <label
                title="อัปโหลดรูปโปรไฟล์"
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-white text-sky-700 shadow-md hover:bg-sky-50 flex items-center justify-center cursor-pointer transition-colors border border-sky-100"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoFileChange}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-sky-100">{userInfo.roleLabel}</p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                {userInfo.displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sky-100">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{userInfo.schoolName}</span>
                </span>
                {userInfo.subjectGroup && (
                  <span className="flex items-center gap-1.5 min-w-0">
                    <BookMarked className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{userInfo.subjectGroup}</span>
                  </span>
                )}
                {userInfo.email && (
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{userInfo.email}</span>
                  </span>
                )}
              </div>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <label className="min-h-[34px] px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingPhoto ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปโปรไฟล์'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoFileChange}
                    disabled={uploadingPhoto}
                    className="hidden"
                  />
                </label>
                {hasCustomPhoto && onResetProfilePhoto && (
                  <button
                    type="button"
                    onClick={handleResetPhotoClick}
                    disabled={uploadingPhoto}
                    className="min-h-[34px] px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-sky-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    ใช้รูปบัญชี Google
                  </button>
                )}
                {photoSaved && (
                  <span className="text-xs text-emerald-200 font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    อัปเดตรูปโปรไฟล์แล้ว
                  </span>
                )}
              </div>
              {photoError && (
                <p className="text-xs text-red-100 bg-red-900/40 border border-red-300/40 rounded-lg px-2.5 py-1 mt-1">
                  {photoError}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            ออกจากระบบ
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-xs text-sky-100">บันทึกส่วนตัว</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {String(activityCount).padStart(2, '0')}
            </p>
          </div>
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-xs text-sky-100">บันทึกจาก PLC</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {String(savedPlcPosts.length).padStart(2, '0')}
            </p>
          </div>
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-xs text-sky-100">โพสต์ที่ฉันแบ่งปัน</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {String(mySharedPlcPosts.length).padStart(2, '0')}
            </p>
          </div>
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-xs text-sky-100">ผลงานในแฟ้ม</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {String(state.portfolioItems.length).padStart(2, '0')}
            </p>
          </div>
        </div>
      </section>

      {/* Account & Quick Workspace Links */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">ข้อมูลบัญชีและการจัดการพื้นที่ส่วนตัว</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500">ชื่อผู้ใช้งาน</p>
              <div className="flex items-center gap-2 shrink-0">
                {nameSaved && !editingName && (
                  <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    บันทึกแล้ว
                  </span>
                )}
                {onUpdateDisplayName && !editingName && (
                  <button
                    type="button"
                    onClick={handleStartEditName}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 hover:underline"
                  >
                    <Pencil className="w-3 h-3" />
                    แก้ไข
                  </button>
                )}
              </div>
            </div>
            {editingName && onUpdateDisplayName ? (
              <form onSubmit={handleSaveDisplayName} className="mt-2 space-y-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  maxLength={120}
                  autoFocus
                  placeholder="กรอกชื่อผู้ใช้งาน"
                  disabled={savingName}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                {nameError && <p className="text-xs text-red-600">{nameError}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingName || !nameDraft.trim()}
                    className="min-h-[36px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {savingName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    บันทึกชื่อ
                  </button>
                  <button
                    type="button"
                    disabled={savingName}
                    onClick={handleCancelEditName}
                    className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    ยกเลิก
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-0.5 font-semibold text-slate-900 break-words">{userInfo.displayName}</p>
            )}
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500">บทบาทในการเข้าใช้งาน</p>
            <p className="mt-0.5 font-semibold text-sky-700">{userInfo.roleLabel}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500">โรงเรียน / หน่วยงาน</p>
            <p className="mt-0.5 font-semibold text-slate-900">{userInfo.schoolName}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500">อีเมลที่เชื่อมต่อ</p>
            <p className="mt-0.5 font-semibold text-slate-900 truncate">
              {userInfo.email || 'ยืนยันผ่านบัญชี Google'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 sm:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-sky-800 flex items-center gap-1.5">
                  <BookMarked className="w-3.5 h-3.5 text-sky-600" />
                  กลุ่มสาระการเรียนรู้ (ใช้จับคู่นัดหมาย Coaching)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  ช่วยให้ครูเลือกศึกษานิเทศก์ได้ตรงตามกลุ่มสาระฯ และช่วยให้ ศน. เห็นความเชี่ยวชาญของครู
                </p>
              </div>
              {subjectSaved && (
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  บันทึกกลุ่มสาระฯ แล้ว
                </span>
              )}
            </div>
            {onUpdateSubjectGroup ? (
              <form onSubmit={handleSaveSubjectGroup} className="mt-2.5 flex flex-col sm:flex-row gap-2">
                <select
                  required
                  value={subjectDraft}
                  onChange={(e) => setSubjectDraft(e.target.value)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900"
                >
                  <option value="">-- เลือกกลุ่มสาระการเรียนรู้ --</option>
                  {state.role !== 'teacher' && (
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
                <button
                  type="submit"
                  disabled={!subjectDraft || savingSubject}
                  className="min-h-[42px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                >
                  {savingSubject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  บันทึกกลุ่มสาระฯ
                </button>
              </form>
            ) : (
              <p className="mt-1 font-semibold text-slate-900">
                {userInfo.subjectGroup || 'ยังไม่ระบุกลุ่มสาระการเรียนรู้'}
              </p>
            )}
            {subjectError && <p className="mt-1.5 text-xs text-red-600">{subjectError}</p>}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('passport')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-50 text-sky-800 hover:bg-sky-100 text-xs font-semibold flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-600" />
              Growth Passport & แฟ้มผลงาน
            </span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('growth_goals')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-600" />
              เป้าหมายพัฒนาตนเอง
            </span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('trust_center')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-xs font-semibold flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-slate-600" />
              ตั้งค่าความเป็นส่วนตัว PDPA
            </span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Saved Items from PLC Community */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สิ่งที่บันทึกไว้จากชุมชน PLC ({savedPlcPosts.length} รายการ)
              </h2>
              <p className="text-xs text-slate-500">
                แผนการสอน นวัตกรรม และแนวปฏิบัติที่ดีที่คุณกด “เก็บไว้นำไปใช้” จากชุมชน PLC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plc')}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center"
          >
            <Users className="w-4 h-4" />
            ไปที่ชุมชน PLC
          </button>
        </div>

        {savedPlcPosts.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2.5">
            <BookOpen className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              ยังไม่มีรายการที่บันทึกไว้จากชุมชน PLC
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              เมื่อพบแผนการสอนหรือไอเดียที่น่าสนใจในชุมชน PLC สามารถกดปุ่ม “เก็บไว้นำไปใช้” เพื่อนำมาแสดงรวมไว้ในหน้าโปรไฟล์ของคุณได้ทันที
            </p>
            <button
              type="button"
              onClick={() => onNavigate('plc')}
              className="mt-1 min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors"
            >
              สำรวจไอเดียในชุมชน PLC
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {savedPlcPosts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 p-4 hover:border-sky-200 transition-colors space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.group}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.createdAt}</span>
                    </div>
                    <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-900">
                      {post.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      โดย <span className="font-medium text-slate-700">{post.author}</span> ·{' '}
                      {post.school}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSavePlc(post.id)}
                    title="นำออกจากรายการที่บันทึก"
                    className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    นำออก
                  </button>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{post.summary}</p>

                {post.images && post.images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    {post.images.map((imgSrc, idx) => (
                      <button
                        key={`${post.id}-saved-img-${idx}`}
                        type="button"
                        onClick={() => setLightboxImage(imgSrc)}
                        className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <img
                          src={imgSrc}
                          alt={`ภาพประกอบ ${post.title} (${idx + 1})`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-emerald-600" />
                      {post.likes} กำลังใจ
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5 text-sky-600" />
                      {post.comments.length} ความคิดเห็น
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('plc')}
                    className="font-semibold text-sky-700 hover:underline flex items-center gap-1"
                  >
                    เปิดดูใน PLC
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* My Shared Posts in PLC */}
      {mySharedPlcPosts.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              เรื่องที่คุณแบ่งปันในชุมชน PLC ({mySharedPlcPosts.length} เรื่อง)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('plc')}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              ดูทั้งหมด
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {mySharedPlcPosts.map((post) => (
              <div key={post.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-emerald-700">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.group}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.createdAt}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">{post.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{post.summary}</p>
                </div>
                {onDeletePlcPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeletePostId(post.id);
                      setConfirmDeletePostTitle(post.title);
                    }}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ลบ
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {confirmDeletePostId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ยืนยันลบโพสต์ในชุมชน PLC?</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  คุณต้องการลบเรื่อง “{confirmDeletePostTitle}” ใช่หรือไม่ ข้อมูลที่ลบจะไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingPost}
                onClick={() => setConfirmDeletePostId(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingPost}
                onClick={async () => {
                  if (!onDeletePlcPost) return;
                  setDeletingPost(true);
                  try {
                    await onDeletePlcPost(confirmDeletePostId);
                    setConfirmDeletePostId(null);
                  } finally {
                    setDeletingPost(false);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deletingPost && <Loader2 className="w-4 h-4 animate-spin" />}
                ยืนยันลบโพสต์
              </button>
            </div>
          </div>
        </div>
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
              alt="รูปภาพขยายเต็ม"
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
