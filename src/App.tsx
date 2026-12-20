import React, { Component, ErrorInfo, ReactNode, useCallback, useEffect, useState, useMemo } from 'react';
import {
  Home,
  BookOpen,
  Bot,
  Users,
  UserCircle2,
  ClipboardList,
  Target,
  CalendarClock,
  Award,
  ShieldCheck,
  Smartphone,
  Monitor,
  Menu,
  X,
  LogOut,
  Loader2,
  AlertTriangle,
  Shield,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  checkIsAuthorizedAdmin,
  fetchUserWorkspaceProfile,
  PRIMARY_ADMIN_EMAIL,
  signOutGoogle,
  updateUserDisplayName,
  updateUserProfilePhoto,
  updateUserSubjectGroup,
  UserWorkspaceProfile,
} from './firebase';
import { processImageForPdpa } from './utils/pdpaImage';
import { ScreenId, UserRole, TeachingLog, CoachingRecord, PdcaPhase } from './types';
import { ROLE_PROFILES } from './data/initialState';
import { useCoachStore } from './store/useCoachStore';
import { LoginScreen } from './components/LoginScreen';
import { DashboardScreen } from './components/DashboardScreen';
import {
  GrowthGoalsScreen,
  TeachingLogScreen,
  GrowthPassportScreen,
} from './components/TeacherToolsScreens';
import { AiCoachScreen } from './components/AiCoachScreen';
import {
  SupervisionPlanScreen,
  CoachingRecordScreen,
} from './components/SupervisorScreens';
import {
  PlcCommunityScreen,
  DataTrustCenterScreen,
} from './components/CommunityAndTrustScreens';
import { ProfileScreen } from './components/ProfileScreen';
import { AdminPortalScreen } from './components/AdminPortalScreen';
import { AdminCredentialGate } from './components/AdminCredentialGate';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-red-200 p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">เกิดข้อผิดพลาดในการเชื่อมต่อข้อมูล</h1>
            <p className="text-xs text-slate-600 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ALL_MAIN_MENUS: Array<{
  id: ScreenId;
  num: string;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', num: '01', label: 'หน้าหลัก', group: 'ภาพรวม', icon: Home },
  { id: 'supervision_plan', num: '02', label: 'แผนการนิเทศ', group: 'ระบบศึกษานิเทศก์', icon: ClipboardList },
  { id: 'growth_goals', num: '03', label: 'เป้าหมายพัฒนาครู', group: 'ระบบครู', icon: Target },
  { id: 'teaching_log', num: '04', label: 'บันทึกการสอน', group: 'ระบบครู', icon: BookOpen },
  { id: 'ai_coach', num: '05', label: 'AI Teaching Coach', group: 'ระบบครู', icon: Bot },
  { id: 'coaching_record', num: '06', label: 'Coaching Record', group: 'ระบบศึกษานิเทศก์', icon: CalendarClock },
  { id: 'plc', num: '07', label: 'PLC Community', group: 'ชุมชนเรียนรู้', icon: Users },
  { id: 'passport', num: '08', label: 'Growth Passport', group: 'ระบบครู', icon: Award },
  { id: 'trust_center', num: '09', label: 'Privacy & PDPA', group: 'ธรรมาภิบาลข้อมูล', icon: ShieldCheck },
  { id: 'profile', num: '10', label: 'โปรไฟล์ผู้ใช้งาน', group: 'บัญชีของฉัน', icon: UserCircle2 },
  { id: 'admin_portal', num: '11', label: 'จัดการระบบ (Admin)', group: 'ผู้ดูแลระบบ', icon: Shield },
];

interface AuthenticatedWorkspaceProps {
  authUser: User;
  userProfile: UserWorkspaceProfile;
  adminSessionToken: string | null;
  onAdminTokenVerified: (token: string) => void;
  onClearAdminToken: () => void;
  onProfileDisplayNameUpdated: (displayName: string) => void;
  onProfilePhotoUpdated: (photoURL: string) => void;
  onProfileSubjectGroupUpdated: (subjectGroup: string) => void;
  onSignOut: () => Promise<void>;
}

const AuthenticatedWorkspace: React.FC<AuthenticatedWorkspaceProps> = ({
  authUser,
  userProfile,
  adminSessionToken,
  onAdminTokenVerified,
  onClearAdminToken,
  onProfileDisplayNameUpdated,
  onProfilePhotoUpdated,
  onProfileSubjectGroupUpdated,
  onSignOut,
}) => {
  const displayName = userProfile.displayName || authUser.displayName || 'ผู้ใช้งาน S-COACH AI';
  const displayAvatar =
    userProfile.photoURL || authUser.photoURL || ROLE_PROFILES[userProfile.persona].avatar;
  const displaySchool = userProfile.schoolName || ROLE_PROFILES[userProfile.persona].school;

  const [isAdminUser, setIsAdminUser] = useState(
    userProfile.persona === 'admin' ||
      (authUser.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL
  );

  useEffect(() => {
    let active = true;
    checkIsAuthorizedAdmin(authUser.uid, authUser.email).then((allowed) => {
      if (active) setIsAdminUser(allowed);
    });
    return () => {
      active = false;
    };
  }, [authUser.uid, authUser.email]);

  const storeContext = useMemo(
    () => ({
      uid: authUser.uid,
      displayName,
      schoolName: displaySchool,
      subjectGroup: userProfile.subjectGroup,
      role: userProfile.persona as UserRole,
      isAdmin: isAdminUser,
    }),
    [
      authUser.uid,
      displayName,
      displaySchool,
      userProfile.subjectGroup,
      userProfile.persona,
      isAdminUser,
    ]
  );

  const {
    state,
    loadingRecords,
    supervisors,
    loadingSupervisors,
    refreshSupervisors,
    teachers,
    loadingTeachers,
    refreshTeachers,
    toggleMilestone,
    mutateGoalMilestones,
    uploadGoalMilestoneEvidence,
    loadGoalEvidenceBlobUrl,
    removeGoalMilestoneEvidence,
    addGoal,
    updateGoal,
    deleteGoal,
    addTeachingLog,
    updateTeachingLog,
    deleteTeachingLog,
    addSupervisionPlan,
    updateSupervisionPlan,
    deleteSupervisionPlan,
    addCoachingRecord,
    updateCoachingRecord,
    deleteCoachingRecord,
    loadCoachingAttachmentBlobUrl,
    loadCoachingSlotAttachmentBlobUrl,
    saveTeacherReflection,
    saveSupervisionResult,
    updateCoachingFollowUp,
    addPlcPost,
    updatePlcPost,
    deletePlcPost,
    toggleLikePlcPost,
    toggleSavePlcPost,
    addPlcComment,
    updatePlcComment,
    deletePlcComment,
    addPortfolioItem,
    updatePortfolioItem,
    deletePortfolioItem,
    loadPortfolioAttachmentBlobUrl,
    addCertificate,
    updateCertificate,
    deleteCertificate,
    addAiMessages,
    deleteAiMessage,
    updatePrivacySetting,
    resetDemoData,
    refreshSharedPlc,
  } = useCoachStore(storeContext);

  const [signingOut, setSigningOut] = useState(false);
  const [activeScreen, setActiveScreen] = useState<ScreenId>(
    userProfile.persona === 'admin' ? 'admin_portal' : 'dashboard'
  );
  const [aiPresetPrompt, setAiPresetPrompt] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePreviewFrame, setMobilePreviewFrame] = useState(false);

  const [adminSessionChecking, setAdminSessionChecking] = useState(false);
  const [adminSessionValid, setAdminSessionValid] = useState(false);

  useEffect(() => {
    if (!isAdminUser || activeScreen !== 'admin_portal') {
      return;
    }
    if (!adminSessionToken) {
      setAdminSessionValid(false);
      setAdminSessionChecking(false);
      return;
    }

    let active = true;
    setAdminSessionChecking(true);
    fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${adminSessionToken}` },
    })
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setAdminSessionValid(true);
        } else {
          setAdminSessionValid(false);
          onClearAdminToken();
        }
      })
      .catch(() => {
        if (active) setAdminSessionValid(false);
      })
      .finally(() => {
        if (active) setAdminSessionChecking(false);
      });

    return () => {
      active = false;
    };
  }, [isAdminUser, activeScreen, adminSessionToken, onClearAdminToken]);

  const pendingIncomingCoachingCount = useMemo(() => {
    if (state.role !== 'supervisor' && !isAdminUser) return 0;
    return state.coachingRecords.filter(
      (r) =>
        r.status === 'นัดหมายล่วงหน้า' &&
        (r.appointmentConfirmation || 'รอ ศน. ยืนยัน') === 'รอ ศน. ยืนยัน' &&
        (isAdminUser || r.supervisorUid === authUser.uid)
    ).length;
  }, [authUser.uid, isAdminUser, state.coachingRecords, state.role]);

  const pendingIncomingGoalsCount = useMemo(() => {
    if (state.role !== 'supervisor' && !isAdminUser) return 0;
    return state.goals.filter(
      (g) =>
        Boolean(g.supervisorUid) &&
        (g.goalConfirmation || 'รอ ศน. ยืนยัน') === 'รอ ศน. ยืนยัน' &&
        (isAdminUser || g.supervisorUid === authUser.uid)
    ).length;
  }, [authUser.uid, isAdminUser, state.goals, state.role]);

  const visibleMenus = useMemo(() => {
    const filtered = ALL_MAIN_MENUS.filter((m) => {
      if (m.id === 'admin_portal' && !isAdminUser) return false;
      if (m.id === 'supervision_plan' && state.role === 'teacher') {
        return false;
      }
      return true;
    }).map((item) => {
      if (item.id === 'coaching_record' && state.role === 'teacher') {
        return {
          ...item,
          label: 'นัดหมาย Coaching / ศน.',
          group: 'ระบบครูและ ศน.',
        };
      }
      return item;
    });
    return filtered.map((item, idx) => ({
      ...item,
      num: String(idx + 1).padStart(2, '0'),
    }));
  }, [isAdminUser, state.role]);

  const handleSignOutClick = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleUploadProfilePhoto = async (file: File) => {
    const compressedDataUrl = await processImageForPdpa(file);
    const savedUrl = await updateUserProfilePhoto(authUser.uid, compressedDataUrl);
    onProfilePhotoUpdated(savedUrl);
  };

  const handleResetProfilePhoto = async () => {
    const googleUrl = (authUser.photoURL || '').slice(0, 500);
    const savedUrl = await updateUserProfilePhoto(authUser.uid, googleUrl);
    onProfilePhotoUpdated(savedUrl);
  };

  const handleUpdateDisplayName = async (nextDisplayName: string) => {
    const savedName = await updateUserDisplayName(authUser.uid, nextDisplayName);
    onProfileDisplayNameUpdated(savedName);
  };

  const handleUpdateSubjectGroup = async (nextSubjectGroup: string) => {
    const savedSubject = await updateUserSubjectGroup(authUser.uid, nextSubjectGroup);
    onProfileSubjectGroupUpdated(savedSubject);
  };

  const fallbackProfile = ROLE_PROFILES[state.role];

  const handleNavigate = (screen: ScreenId) => {
    setActiveScreen(screen);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAskAiPreset = (prompt: string) => {
    setAiPresetPrompt(prompt);
    setActiveScreen('ai_coach');
    setMobileMenuOpen(false);
  };

  const handleReflectWithAi = (log: TeachingLog) => {
    setAiPresetPrompt(
      `ฉันเพิ่งสอนเรื่อง "${log.topic}" (${log.subject} ${log.grade}) โดยใช้กิจกรรม "${log.method}" สิ่งที่ได้ผลดีคือ "${log.whatWorked}" อยากขอคำแนะนำเชิงบวกเพื่อต่อยอดในคาบถัดไปครับ`
    );
    setActiveScreen('ai_coach');
  };

  const handleLinkReflectionToGoal = useCallback(
    async (goalId: string, phase: PdcaPhase, record: CoachingRecord) => {
      const linkedAt = new Date().toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
      });
      await mutateGoalMilestones(
        goalId,
        (current) => {
          if (current.length === 0) return current;
          const alreadyLinkedAnywhere = current.some((m) =>
            (m.linkedRecords || []).some(
              (lr) => lr.sourceType === 'teacher_reflection' && lr.sourceId === record.id
            )
          );
          if (alreadyLinkedAnywhere) return current;
          const targetIdx = Math.max(
            0,
            current.findIndex((m) => m.phase === phase)
          );
          return current.map((m, idx) =>
            idx === targetIdx
              ? {
                  ...m,
                  linkedRecords: [
                    ...(m.linkedRecords || []),
                    {
                      id: `lr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      sourceType: 'teacher_reflection',
                      sourceId: record.id,
                      label: `สะท้อนคิดหลังนิเทศ: ${record.topic}`,
                      sourceDateLabel: record.teacherReflection?.updatedAt || record.date,
                      sourceOwnerName: record.teacherName || displayName,
                      sourceMenuLabel: 'นัดหมายและไทม์ไลน์นิเทศ',
                      stage: m.phase || phase,
                      relationshipType: 'หลักฐานการสะท้อนคิด',
                      linkedAt,
                      linkedByUid: authUser.uid,
                      linkedByName: displayName,
                    },
                  ],
                }
              : m
          );
        },
        `เชื่อมโยงสะท้อนคิดหลังนิเทศ "${record.topic}" เข้าสู่เป้าหมายพัฒนาครู`
      );
    },
    [authUser.uid, displayName, mutateGoalMilestones]
  );

  const renderScreenContent = () => {
    if (loadingRecords) {
      return (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
          <p className="text-sm text-slate-600">กำลังโหลดข้อมูลของคุณ...</p>
        </div>
      );
    }

    switch (activeScreen) {
      case 'dashboard':
        return (
          <DashboardScreen
            state={state}
            onNavigate={handleNavigate}
            onAskAiPreset={handleAskAiPreset}
            authenticatedUser={{
              uid: authUser.uid,
              displayName,
              photoURL: displayAvatar,
              schoolName: displaySchool,
            }}
          />
        );
      case 'supervision_plan':
        return state.role === 'teacher' ? (
          <DashboardScreen
            state={state}
            onNavigate={handleNavigate}
            onAskAiPreset={handleAskAiPreset}
            authenticatedUser={{
              uid: authUser.uid,
              displayName,
              photoURL: displayAvatar,
              schoolName: displaySchool,
            }}
          />
        ) : (
          <SupervisionPlanScreen
            state={state}
            onAddPlan={addSupervisionPlan}
            onUpdatePlan={updateSupervisionPlan}
            onDeletePlan={deleteSupervisionPlan}
          />
        );
      case 'growth_goals':
        return (
          <GrowthGoalsScreen
            state={state}
            currentUserName={displayName}
            currentUserUid={authUser.uid}
            currentUserSubjectGroup={userProfile.subjectGroup}
            isAdminUser={isAdminUser}
            supervisors={supervisors}
            loadingSupervisors={loadingSupervisors}
            onRefreshSupervisors={refreshSupervisors}
            teachers={teachers}
            loadingTeachers={loadingTeachers}
            onRefreshTeachers={refreshTeachers}
            onToggleMilestone={toggleMilestone}
            onMutateGoalMilestones={mutateGoalMilestones}
            onUploadGoalEvidence={uploadGoalMilestoneEvidence}
            onLoadGoalEvidenceBlobUrl={loadGoalEvidenceBlobUrl}
            onRemoveGoalEvidence={removeGoalMilestoneEvidence}
            onAddGoal={addGoal}
            onUpdateGoal={updateGoal}
            onDeleteGoal={deleteGoal}
            onNavigate={handleNavigate}
          />
        );
      case 'teaching_log':
        return (
          <TeachingLogScreen
            state={state}
            onAddLog={addTeachingLog}
            onUpdateLog={updateTeachingLog}
            onDeleteLog={deleteTeachingLog}
            onReflectWithAi={handleReflectWithAi}
            onOpenCoachingRecords={() => setActiveScreen('coaching_record')}
          />
        );
      case 'ai_coach':
        return (
          <AiCoachScreen
            state={state}
            initialPrompt={aiPresetPrompt}
            onClearInitialPrompt={() => setAiPresetPrompt('')}
            onAddAiMessages={addAiMessages}
            onDeleteMessage={deleteAiMessage}
            onSaveToPortfolio={addPortfolioItem}
          />
        );
      case 'coaching_record':
        return (
          <CoachingRecordScreen
            state={state}
            currentUserName={displayName}
            currentUserUid={authUser.uid}
            currentUserSubjectGroup={userProfile.subjectGroup}
            isAdminUser={isAdminUser}
            supervisors={supervisors}
            loadingSupervisors={loadingSupervisors}
            onRefreshSupervisors={refreshSupervisors}
            teachers={teachers}
            loadingTeachers={loadingTeachers}
            onRefreshTeachers={refreshTeachers}
            onAddCoaching={addCoachingRecord}
            onUpdateCoaching={updateCoachingRecord}
            onDeleteCoaching={deleteCoachingRecord}
            onLoadCoachingAttachment={loadCoachingAttachmentBlobUrl}
            onLoadCoachingSlotAttachment={loadCoachingSlotAttachmentBlobUrl}
            onSaveTeacherReflection={saveTeacherReflection}
            onLinkReflectionToGoal={handleLinkReflectionToGoal}
            onSaveSupervisionResult={saveSupervisionResult}
            onUpdateFollowUp={updateCoachingFollowUp}
          />
        );
      case 'plc':
        return (
          <PlcCommunityScreen
            state={state}
            currentUserName={displayName}
            currentUserUid={authUser.uid}
            onAddPost={addPlcPost}
            onUpdatePost={updatePlcPost}
            onDeletePost={deletePlcPost}
            onToggleLike={toggleLikePlcPost}
            onToggleSave={toggleSavePlcPost}
            onAddComment={addPlcComment}
            onUpdateComment={updatePlcComment}
            onDeleteComment={deletePlcComment}
          />
        );
      case 'passport':
        return (
          <GrowthPassportScreen
            state={state}
            currentUserName={displayName}
            onAddPortfolio={addPortfolioItem}
            onUpdatePortfolio={updatePortfolioItem}
            onDeletePortfolio={deletePortfolioItem}
            onLoadPortfolioAttachment={loadPortfolioAttachmentBlobUrl}
            onAddCertificate={addCertificate}
            onUpdateCertificate={updateCertificate}
            onDeleteCertificate={deleteCertificate}
          />
        );
      case 'trust_center':
        return (
          <DataTrustCenterScreen
            state={state}
            onUpdatePrivacy={updatePrivacySetting}
            onResetDemo={resetDemoData}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            state={state}
            currentUserUid={authUser.uid}
            userInfo={{
              displayName,
              email: authUser.email || '',
              photoURL: displayAvatar,
              schoolName: displaySchool,
              subjectGroup: userProfile.subjectGroup,
              roleLabel: fallbackProfile.title,
            }}
            hasCustomPhoto={Boolean(userProfile.photoURL?.startsWith('data:image/'))}
            onUpdateDisplayName={handleUpdateDisplayName}
            onUploadProfilePhoto={handleUploadProfilePhoto}
            onResetProfilePhoto={authUser.photoURL ? handleResetProfilePhoto : undefined}
            onUpdateSubjectGroup={handleUpdateSubjectGroup}
            onNavigate={handleNavigate}
            onToggleSavePlc={toggleSavePlcPost}
            onDeletePlcPost={deletePlcPost}
            onSignOut={handleSignOutClick}
            signingOut={signingOut}
          />
        );
      case 'admin_portal':
        if (!isAdminUser) {
          return (
            <DashboardScreen
              state={state}
              onNavigate={handleNavigate}
              onAskAiPreset={handleAskAiPreset}
              authenticatedUser={{
                uid: authUser.uid,
                displayName,
                photoURL: displayAvatar,
                schoolName: displaySchool,
              }}
            />
          );
        }
        if (adminSessionChecking) {
          return (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
              <p className="text-sm text-slate-600">กำลังตรวจสอบสิทธิ์เซสชันแอดมิน...</p>
            </div>
          );
        }
        if (!adminSessionToken || !adminSessionValid) {
          return (
            <div className="py-6">
              <AdminCredentialGate
                variant="portal-lock"
                onVerified={(token) => {
                  onAdminTokenVerified(token);
                  setAdminSessionValid(true);
                }}
              />
            </div>
          );
        }
        return (
          <AdminPortalScreen
            currentAdminUid={authUser.uid}
            currentAdminEmail={authUser.email || PRIMARY_ADMIN_EMAIL}
            currentAdminName={displayName}
            onRefreshSharedPlc={refreshSharedPlc}
            onLockAdmin={() => {
              setAdminSessionValid(false);
              onClearAdminToken();
            }}
          />
        );
    }
  };

  const bottomTabs: Array<{
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'หน้าหลัก', icon: Home },
    {
      id: state.role === 'supervisor' ? 'coaching_record' : 'teaching_log',
      label: state.role === 'supervisor' ? 'นิเทศ' : 'การสอน',
      icon: state.role === 'supervisor' ? CalendarClock : BookOpen,
    },
    { id: 'ai_coach', label: 'AI โค้ช', icon: Bot },
    { id: 'plc', label: 'PLC', icon: Users },
    { id: 'profile', label: 'โปรไฟล์', icon: UserCircle2 },
  ];

  const activeMenuMeta = ALL_MAIN_MENUS.find((m) => m.id === activeScreen);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-sky-700 whitespace-nowrap shrink-0"
          >
            <img
              src="/app-logo.png"
              alt="S-COACH AI"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span>S-COACH AI</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              onClick={() => handleNavigate('dashboard')}
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'dashboard' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              หน้าหลัก
            </button>
            <button
              onClick={() =>
                handleNavigate(state.role === 'supervisor' ? 'supervision_plan' : 'teaching_log')
              }
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'teaching_log' || activeScreen === 'supervision_plan'
                  ? 'text-sky-700 font-semibold'
                  : ''
              }`}
            >
              {state.role === 'supervisor' ? 'แผนนิเทศ' : 'บันทึกการสอน'}
            </button>
            <button
              onClick={() => handleNavigate('ai_coach')}
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'ai_coach' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              AI ผู้ช่วยครู
            </button>
            <button
              onClick={() => handleNavigate('plc')}
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'plc' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              ชุมชน PLC
            </button>
            <button
              onClick={() => handleNavigate('trust_center')}
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'trust_center' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              PDPA Trust
            </button>
            <button
              onClick={() => handleNavigate('profile')}
              className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'profile' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              โปรไฟล์
            </button>
            {isAdminUser && (
              <button
                onClick={() => handleNavigate('admin_portal')}
                className={`hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  activeScreen === 'admin_portal' ? 'text-sky-700 font-semibold' : ''
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                แอดมิน
              </button>
            )}
          </nav>

          <button
            onClick={() => setMobileMenuOpen(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Menu className="w-4 h-4 md:hidden" />
            <span>{fallbackProfile.badgeLabel}</span>
          </button>
        </div>
      </header>

      {/* Workspace Control Toolbar: Active School/Role Status + Mobile Frame Preview + Sign Out */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
            <span className="font-semibold text-sky-700 whitespace-nowrap">
              {fallbackProfile.badgeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{displaySchool}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden lg:flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                onClick={() => setMobilePreviewFrame(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  !mobilePreviewFrame
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                มุมมองเต็มจอ
              </button>
              <button
                onClick={() => setMobilePreviewFrame(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  mobilePreviewFrame
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                จำลองแอปมือถือ
              </button>
            </div>

            <PWAInstallButton variant="toolbar" />

            <button
              onClick={handleSignOutClick}
              disabled={signingOut}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {mobilePreviewFrame ? (
        <main className="flex-1 py-6 px-4 flex flex-col items-center justify-center bg-slate-100">
          <div className="w-[390px] max-w-full h-[760px] rounded-[40px] border-[8px] border-slate-800 bg-slate-50 shadow-xl overflow-hidden flex flex-col relative">
            <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={displayAvatar}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-sky-100 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-sky-700 truncate">
                    {activeMenuMeta?.label || 'S-COACH AI'} · {displaySchool}
                  </p>
                  <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label={`เปิดเมนูทั้งหมด ${visibleMenus.length} หน้า`}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-20">{renderScreenContent()}</div>

            <nav className="bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 shrink-0">
              {bottomTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeScreen === tab.id;
                return (
                  <button
                    key={tab.label}
                    onClick={() => handleNavigate(tab.id)}
                    className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                      isActive ? 'text-sky-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </main>
      ) : (
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 lg:py-6 flex gap-6">
          <aside className="no-print hidden lg:block w-64 shrink-0">
            <div className="sticky top-20 rounded-2xl bg-white border border-slate-200 p-3 space-y-4">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                className="w-full text-left p-2.5 rounded-xl bg-sky-50/70 hover:bg-sky-100/70 border border-sky-100 flex items-center gap-3 transition-colors"
              >
                <img
                  src={displayAvatar}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                  <p className="text-[11px] text-sky-700 font-medium truncate">{displaySchool}</p>
                  <p className="text-[10px] text-slate-500 truncate">{authUser.email}</p>
                </div>
              </button>

              <div className="space-y-1">
                <p className="px-2.5 pb-1 text-xs font-semibold text-slate-400">
                  เมนูหลักระบบ ({visibleMenus.length} เมนู)
                </p>
                {visibleMenus.map((item) => {
                  const Icon = item.icon;
                  const active = activeScreen === item.id;
                  const badgeCount =
                    item.id === 'coaching_record'
                      ? pendingIncomingCoachingCount
                      : item.id === 'growth_goals'
                        ? pendingIncomingGoalsCount
                        : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-sky-600'}`} />
                        <span className="truncate">
                          {item.num}. {item.label}
                        </span>
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                            active ? 'bg-white text-sky-700' : 'bg-amber-500 text-white'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          <main className="flex-1 min-w-0 pb-24 lg:pb-8">{renderScreenContent()}</main>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      {!mobilePreviewFrame && (
        <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 pb-safe">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeScreen === tab.id;
            return (
              <button
                key={tab.label}
                onClick={() => handleNavigate(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-sky-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Full Menu & Profile Drawer Sheet */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                className="flex items-center gap-3 min-w-0 text-left hover:opacity-80 transition-opacity"
              >
                <img
                  src={displayAvatar}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                  <p className="text-xs text-sky-700 truncate">{displaySchool}</p>
                  <p className="text-[11px] text-slate-500 truncate">{authUser.email}</p>
                </div>
              </button>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="ปิดเมนู"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              <p className="text-xs font-semibold text-slate-400 px-1">
                เข้าถึงทุกหน้าจอใน S-COACH AI ({visibleMenus.length} เมนูหลัก)
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {visibleMenus.map((item) => {
                  const Icon = item.icon;
                  const active = activeScreen === item.id;
                  const badgeCount =
                    item.id === 'coaching_record' ? pendingIncomingCoachingCount : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id)}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-left transition-colors ${
                        active
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'bg-slate-50 text-slate-800 hover:bg-sky-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-sky-600'}`} />
                        <span className="text-sm">
                          {item.num}. {item.label}
                        </span>
                        {badgeCount > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                              active ? 'bg-white text-sky-700' : 'bg-amber-500 text-white'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] ${
                          active ? 'text-sky-100' : 'text-slate-400'
                        }`}
                      >
                        {item.group}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-2.5">
              <PWAInstallButton variant="drawer" />
              <button
                onClick={handleSignOutClick}
                disabled={signingOut}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-100 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4 text-slate-600" />
                ออกจากระบบบัญชี Google
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function ScoachAuthGate() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserWorkspaceProfile | null>(null);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthUser(firebaseUser);
      if (firebaseUser) {
        try {
          const loaded = await fetchUserWorkspaceProfile(firebaseUser.uid);
          if (loaded) {
            setUserProfile(loaded);
          }
        } catch (err) {
          console.error('Failed to fetch workspace profile:', err);
        }
      } else {
        setUserProfile(null);
        setAdminSessionToken(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleLoginSuccess = (
    user: User,
    profile: UserWorkspaceProfile,
    adminToken?: string | null
  ) => {
    setAuthUser(user);
    setUserProfile(profile);
    if (adminToken) {
      setAdminSessionToken(adminToken);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setAuthUser(null);
    setUserProfile(null);
    setAdminSessionToken(null);
  };

  const handleClearAdminToken = useCallback(() => {
    setAdminSessionToken(null);
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 p-4">
        <img
          src="/app-logo.png"
          alt="S-COACH AI"
          referrerPolicy="no-referrer"
          className="w-16 h-16 object-contain"
        />
        <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">กำลังเชื่อมต่อระบบ S-COACH AI...</p>
      </div>
    );
  }

  // Require LoginScreen if not signed in OR if schoolName hasn't been entered yet
  if (!authUser || !userProfile || !userProfile.schoolName) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <AuthenticatedWorkspace
      authUser={authUser}
      userProfile={userProfile}
      adminSessionToken={adminSessionToken}
      onAdminTokenVerified={setAdminSessionToken}
      onClearAdminToken={handleClearAdminToken}
      onProfileDisplayNameUpdated={(nextDisplayName) =>
        setUserProfile((prev) => (prev ? { ...prev, displayName: nextDisplayName } : prev))
      }
      onProfilePhotoUpdated={(nextPhotoUrl) =>
        setUserProfile((prev) => (prev ? { ...prev, photoURL: nextPhotoUrl } : prev))
      }
      onProfileSubjectGroupUpdated={(nextSubjectGroup) =>
        setUserProfile((prev) => (prev ? { ...prev, subjectGroup: nextSubjectGroup } : prev))
      }
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ScoachAuthGate />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
