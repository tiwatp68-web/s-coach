import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ScoachState,
  UserRole,
  GrowthGoal,
  TeachingLog,
  SupervisionPlan,
  CoachingRecord,
  GoalEvidenceItem,
  GrowthMilestone,
  MilestoneWorkStatus,
  PlcPost,
  PortfolioItem,
  CertificateItem,
  AiChatMessage,
  PrivacyConsentSettings,
  TeacherSummaryForSupervisor,
  SupervisorDirectoryEntry,
  TeacherDirectoryEntry,
  TeacherPostSupervisionReflection,
  SupervisorResultRecord,
  CoachingAttachmentSlot,
} from '../types';
import {
  SHARED_PLC_POSTS,
  createCleanUserState,
  ROLE_PROFILES,
} from '../data/initialState';
import {
  PORTFOLIO_CHUNK_RAW_BYTES,
  loadUserPersonalRecords,
  saveUserPersonalRecord,
  upsertUserPersonalRecord,
  deleteUserPersonalRecord,
  deleteUserFileChunks,
  loadSharedPlcPosts,
  createSharedPlcPost,
  updateUserPlcPost,
  deleteUserPlcPost,
  saveUserFileChunks,
  loadUserFileAsBlobUrl,
  syncSupervisorDirectoryEntry,
  syncTeacherDirectoryEntry,
  listRegisteredSupervisors,
  listRegisteredTeachers,
  subscribeUserCoachingAppointments,
  saveSharedCoachingAppointment,
  saveSharedCoachingPayloadSection,
  saveAppointmentFileChunks,
  loadAppointmentFileAsBlobUrl,
  deleteAppointmentFileChunks,
  deleteSharedCoachingAppointment,
  subscribeUserSharedGoals,
  saveSharedGoal,
  mutateSharedGoalMilestones,
  saveSharedGoalEvidenceChunks,
  loadSharedGoalEvidenceBlobUrl,
  deleteSharedGoalEvidenceChunks,
  deleteSharedGoal,
} from '../firebase';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function deriveSupervisedTeachers(coachingRecords: CoachingRecord[]): TeacherSummaryForSupervisor[] {
  const teacherMap = new Map<string, TeacherSummaryForSupervisor>();
  for (const cr of coachingRecords) {
    if (!teacherMap.has(cr.teacherName)) {
      const progressPercent =
        cr.status === 'ติดตามผลแล้ว'
          ? 85
          : cr.status === 'บันทึกแล้ว' || cr.status === 'ดำเนินการแล้ว'
            ? 50
            : 25;
      teacherMap.set(cr.teacherName, {
        id: `sup-${cr.teacherName}`,
        name: cr.teacherName,
        school: cr.schoolName,
        subject: 'ร่วมพัฒนาการจัดการเรียนรู้',
        focusGoal: cr.topic,
        progressPercent,
        lastCoachingDate: cr.date,
        supportNeed: cr.sharedAgreement || cr.prepNote || '',
      });
    }
  }
  return Array.from(teacherMap.values());
}

const SHARED_PLC_STORAGE_KEY = 'scoach_shared_plc_v1';

function formatThaiNow(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `วันนี้ · ${hh}:${mm}`;
}

function formatThaiDate(): string {
  const months = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  const d = new Date();
  const thaiYear = d.getFullYear() + 543;
  return `${d.getDate()} ${months[d.getMonth()]} ${thaiYear}`;
}

function loadSharedLocalPlc(): PlcPost[] {
  try {
    const raw = localStorage.getItem(SHARED_PLC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlcPost[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return SHARED_PLC_POSTS;
}

function saveSharedLocalPlc(posts: PlcPost[]) {
  try {
    localStorage.setItem(SHARED_PLC_STORAGE_KEY, JSON.stringify(posts));
  } catch {
    // ignore
  }
}

export interface StoreUserContext {
  uid: string;
  displayName: string;
  schoolName: string;
  subjectGroup?: string;
  role: UserRole;
  isAdmin?: boolean;
}

export function useCoachStore(userContext: StoreUserContext | null) {
  const [state, setState] = useState<ScoachState>(() =>
    createCleanUserState('teacher', 'โรงเรียนของคุณ', 'ผู้ใช้งาน')
  );
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [supervisors, setSupervisors] = useState<SupervisorDirectoryEntry[]>([]);
  const [loadingSupervisors, setLoadingSupervisors] = useState(false);
  const [teachers, setTeachers] = useState<TeacherDirectoryEntry[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const latestStateRef = useRef<ScoachState>(state);
  latestStateRef.current = state;
  const legacyCoachingRef = useRef<CoachingRecord[]>([]);
  const routedCoachingRef = useRef<CoachingRecord[]>([]);
  const legacyGoalsRef = useRef<GrowthGoal[]>([]);
  const routedGoalsRef = useRef<GrowthGoal[]>([]);

  const refreshSupervisors = useCallback(async () => {
    setLoadingSupervisors(true);
    try {
      const list = await listRegisteredSupervisors();
      setSupervisors(list);
    } catch (err) {
      console.error('Failed to load supervisors directory:', err);
    } finally {
      setLoadingSupervisors(false);
    }
  }, []);

  const refreshTeachers = useCallback(async () => {
    setLoadingTeachers(true);
    try {
      const list = await listRegisteredTeachers();
      setTeachers(list);
    } catch (err) {
      console.error('Failed to load teachers directory:', err);
    } finally {
      setLoadingTeachers(false);
    }
  }, []);

  // Sync user context, load personal records + supervisor/teacher directories, and subscribe to routed coaching appointments
  useEffect(() => {
    if (!userContext) return;
    let active = true;

    const cleanBase = createCleanUserState(
      userContext.role,
      userContext.schoolName,
      userContext.displayName
    );
    cleanBase.plcPosts = loadSharedLocalPlc();
    setState(cleanBase);
    setLoadingRecords(true);
    legacyCoachingRef.current = [];
    routedCoachingRef.current = [];
    legacyGoalsRef.current = [];
    routedGoalsRef.current = [];

    const syncPromises: Array<Promise<unknown>> = [];
    if (userContext.role === 'supervisor' || userContext.role === 'admin' || userContext.isAdmin) {
      syncPromises.push(
        syncSupervisorDirectoryEntry(
          {
            uid: userContext.uid,
            displayName: userContext.displayName,
            photoURL: '',
            persona: userContext.isAdmin ? 'admin' : 'supervisor',
            schoolName: userContext.schoolName,
            subjectGroup: userContext.subjectGroup || '',
          },
          { keepIfTeacher: true }
        ).catch(() => undefined)
      );
    }
    if (userContext.role === 'teacher') {
      syncPromises.push(
        syncTeacherDirectoryEntry(
          {
            uid: userContext.uid,
            displayName: userContext.displayName,
            photoURL: '',
            persona: 'teacher',
            schoolName: userContext.schoolName,
            subjectGroup: userContext.subjectGroup || '',
          },
          { keepIfSupervisor: true }
        ).catch(() => undefined)
      );
    }

    Promise.all(syncPromises).then(() => {
      if (active) {
        refreshSupervisors();
        refreshTeachers();
      }
    });

    const mergeCoachingLists = (
      routed: CoachingRecord[],
      legacy: CoachingRecord[]
    ): CoachingRecord[] => {
      const map = new Map<string, CoachingRecord>();
      for (const r of routed) map.set(r.id, r);
      for (const l of legacy) {
        if (!map.has(l.id)) map.set(l.id, l);
      }
      return Array.from(map.values()).sort((a, b) => b.id.localeCompare(a.id));
    };

    const unsubscribeAppointments = subscribeUserCoachingAppointments(
      userContext.uid,
      {
        isSupervisor: userContext.role === 'supervisor',
        isAdmin: Boolean(userContext.isAdmin),
      },
      (routedList) => {
        if (!active) return;
        routedCoachingRef.current = routedList;
        setState((prev) => {
          const merged = mergeCoachingLists(routedList, legacyCoachingRef.current);
          return {
            ...prev,
            coachingRecords: merged,
            supervisedTeachers: deriveSupervisedTeachers(merged),
          };
        });
      },
      (err) => {
        console.error('Error subscribing coaching appointments:', err);
      }
    );

    const mergeGoalLists = (routed: GrowthGoal[], legacy: GrowthGoal[]): GrowthGoal[] => {
      const map = new Map<string, GrowthGoal>();
      for (const r of routed) map.set(r.id, r);
      for (const l of legacy) {
        if (!map.has(l.id)) map.set(l.id, l);
      }
      return Array.from(map.values()).sort((a, b) => b.id.localeCompare(a.id));
    };

    const unsubscribeGoals = subscribeUserSharedGoals(
      userContext.uid,
      {
        isSupervisor: userContext.role === 'supervisor',
        isAdmin: Boolean(userContext.isAdmin),
      },
      (routedList) => {
        if (!active) return;
        routedGoalsRef.current = routedList;
        setState((prev) => ({
          ...prev,
          goals: mergeGoalLists(routedList, legacyGoalsRef.current),
        }));
      },
      (err) => {
        console.error('Error subscribing shared goals:', err);
      }
    );

    Promise.all([
      loadUserPersonalRecords(userContext.uid),
      loadSharedPlcPosts(),
    ])
      .then(([records, remotePlcPosts]) => {
        if (!active) return;

        const goals: GrowthGoal[] = [];
        const teachingLogs: TeachingLog[] = [];
        const supervisionPlans: SupervisionPlan[] = [];
        const legacyCoachingRecords: CoachingRecord[] = [];
        const portfolioItems: PortfolioItem[] = [];
        const certificates: CertificateItem[] = [];
        let synthesizedReportNote = '';
        let hasRemoteBookmarkRecord = false;
        const remoteSavedIds = new Set<string>();

        for (const rec of records) {
          const p = rec.payload;
          if (rec.recordType === 'goal') {
            goals.push(p as unknown as GrowthGoal);
          } else if (rec.recordType === 'teaching_log') {
            teachingLogs.push(p as unknown as TeachingLog);
          } else if (rec.recordType === 'supervision_plan') {
            supervisionPlans.push(p as unknown as SupervisionPlan);
          } else if (rec.recordType === 'coaching_record') {
            legacyCoachingRecords.push(p as unknown as CoachingRecord);
          } else if (rec.recordType === 'portfolio_item') {
            portfolioItems.push(p as unknown as PortfolioItem);
          } else if (rec.recordType === 'certificate') {
            certificates.push(p as unknown as CertificateItem);
          } else if (rec.recordType === 'report_note') {
            synthesizedReportNote = String(p.note || '');
          } else if (rec.recordType === 'plc_bookmark') {
            hasRemoteBookmarkRecord = true;
            const ids = Array.isArray(p.postIds) ? p.postIds : [];
            for (const id of ids) {
              if (typeof id === 'string') remoteSavedIds.add(id);
            }
          }
        }

        legacyGoalsRef.current = goals;
        const combinedGoals = mergeGoalLists(routedGoalsRef.current, goals);
        legacyCoachingRef.current = legacyCoachingRecords;
        const combinedCoaching = mergeCoachingLists(
          routedCoachingRef.current,
          legacyCoachingRecords
        );

        // Merge shared local PLC posts + Firestore remote PLC posts (deduped by id)
        const localPlc = loadSharedLocalPlc();
        const mergedMap = new Map<string, PlcPost>();
        for (const rp of remotePlcPosts) mergedMap.set(rp.id, rp);
        for (const lp of localPlc) {
          if (!mergedMap.has(lp.id)) {
            mergedMap.set(lp.id, lp);
          } else {
            const existing = mergedMap.get(lp.id)!;
            mergedMap.set(lp.id, {
              ...existing,
              images: existing.images && existing.images.length > 0 ? existing.images : lp.images,
              pdpaConfirmed: existing.pdpaConfirmed || lp.pdpaConfirmed,
              likes: Math.max(existing.likes, lp.likes),
              likedByMe: lp.likedByMe,
              savedByMe: hasRemoteBookmarkRecord ? remoteSavedIds.has(lp.id) : lp.savedByMe,
              comments: lp.comments.length > 0 ? lp.comments : existing.comments,
            });
          }
        }

        const finalPlcPosts = Array.from(mergedMap.values()).map((post) => ({
          ...post,
          savedByMe: hasRemoteBookmarkRecord ? remoteSavedIds.has(post.id) : post.savedByMe,
        }));

        setState((prev) => ({
          ...prev,
          role: userContext.role,
          schoolName: userContext.schoolName,
          goals: combinedGoals,
          teachingLogs,
          supervisionPlans,
          coachingRecords: combinedCoaching,
          portfolioItems,
          certificates,
          supervisedTeachers: deriveSupervisedTeachers(combinedCoaching),
          synthesizedReportNote,
          plcPosts: finalPlcPosts,
        }));
      })
      .catch((err) => {
        console.error('Error loading user workspace:', err);
      })
      .finally(() => {
        if (active) setLoadingRecords(false);
      });

    return () => {
      active = false;
      unsubscribeAppointments();
      unsubscribeGoals();
    };
  }, [
    userContext?.uid,
    userContext?.schoolName,
    userContext?.displayName,
    userContext?.subjectGroup,
    userContext?.role,
    userContext?.isAdmin,
    refreshSupervisors,
    refreshTeachers,
  ]);

  const appendAccessLog = useCallback(
    (prev: ScoachState, action: string, purpose: string, overrideRole?: UserRole): ScoachState['accessLogs'] => {
      const activeRole = overrideRole ?? prev.role;
      const profile = ROLE_PROFILES[activeRole];
      const entry = {
        id: `acc-${Date.now()}`,
        timestamp: formatThaiNow(),
        actorName: userContext?.displayName || profile.name,
        actorRole: profile.badgeLabel,
        action,
        purpose,
      };
      return [entry, ...prev.accessLogs].slice(0, 25);
    },
    [userContext?.displayName]
  );

  const setRole = useCallback(
    (newRole: UserRole) => {
      setState((prev) => ({
        ...prev,
        role: newRole,
        accessLogs: appendAccessLog(
          prev,
          `สลับมุมมองเข้าใช้งานในบทบาท ${ROLE_PROFILES[newRole].badgeLabel}`,
          'ตรวจสอบสิทธิ์และบทบาท',
          newRole
        ),
      }));
    },
    [appendAccessLog]
  );

  const mutateGoalMilestones = useCallback(
    async (
      goalId: string,
      updater: (currentMilestones: GrowthMilestone[]) => GrowthMilestone[],
      logAction?: string
    ): Promise<GrowthGoal | null> => {
      const target = latestStateRef.current.goals.find((g) => g.id === goalId);
      if (!target) return null;
      const nowLabel = formatThaiDate();
      const optimisticMilestones = updater(target.milestones);
      const optimisticGoal: GrowthGoal = {
        ...target,
        milestones: optimisticMilestones,
        updatedAt: nowLabel,
      };

      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === goalId ? optimisticGoal : g)),
        accessLogs: logAction
          ? appendAccessLog(prev, logAction, 'แฟ้มพัฒนาวิชาชีพรายเป้าหมาย (PDCA)')
          : prev.accessLogs,
      }));

      if (userContext?.uid) {
        if (target.supervisorUid) {
          const persisted = await mutateSharedGoalMilestones(goalId, nowLabel, updater);
          if (persisted) {
            setState((prev) => ({
              ...prev,
              goals: prev.goals.map((g) => (g.id === goalId ? persisted : g)),
            }));
          }
          return persisted || optimisticGoal;
        }
        await saveUserPersonalRecord(
          userContext.uid,
          'goal',
          goalId,
          stripUndefined(optimisticGoal as unknown as Record<string, unknown>),
          true
        ).catch((e) => console.error(e));
      }
      return optimisticGoal;
    },
    [appendAccessLog, userContext?.uid]
  );

  const toggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      void mutateGoalMilestones(
        goalId,
        (current) =>
          current.map((m) => {
            if (m.id !== milestoneId) return m;
            const nextDone = !(m.workStatus === 'ดำเนินการแล้ว' || (!m.workStatus && m.completed));
            const nextStatus: MilestoneWorkStatus = nextDone ? 'ดำเนินการแล้ว' : 'กำลังดำเนินการ';
            return { ...m, completed: nextDone, workStatus: nextStatus };
          }),
        'อัปเดตความก้าวหน้าเป้าหมายพัฒนาตนเอง'
      );
    },
    [mutateGoalMilestones]
  );

  const uploadGoalMilestoneEvidence = useCallback(
    async (
      goalId: string,
      milestoneId: string,
      fileOrBlob: Blob,
      meta: {
        kind: 'image' | 'file';
        title: string;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
      },
      onProgress?: (percent: number) => void
    ): Promise<GoalEvidenceItem> => {
      const target = latestStateRef.current.goals.find((g) => g.id === goalId);
      if (!target) {
        throw new Error('ไม่พบเป้าหมายที่ต้องการแนบหลักฐาน');
      }
      const chunkKey = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      let chunkCount: number | undefined;

      if (userContext?.uid && target.supervisorUid) {
        chunkCount = await saveSharedGoalEvidenceChunks(
          goalId,
          userContext.uid,
          chunkKey,
          fileOrBlob,
          onProgress
        );
      } else {
        throw new Error(
          'กรุณาเชื่อมโยงเป้าหมายกับ ศน. ในระบบก่อน เพื่ออัปโหลดไฟล์หลักฐานแบบแบ่งปันได้อย่างปลอดภัย'
        );
      }

      const newEvidence: GoalEvidenceItem = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: meta.kind,
        title: meta.title.trim() || meta.fileName,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        chunkCount,
        chunkKey,
        addedAt: formatThaiDate(),
        addedByUid: userContext?.uid,
        addedByName: userContext?.displayName || 'ผู้ใช้งาน',
      };

      await mutateGoalMilestones(
        goalId,
        (current) =>
          current.map((m) =>
            m.id === milestoneId
              ? { ...m, evidences: [...(m.evidences || []), newEvidence] }
              : m
          ),
        `แนบหลักฐานประกอบในเป้าหมายพัฒนาครู: ${newEvidence.title}`
      );

      return newEvidence;
    },
    [mutateGoalMilestones, userContext?.displayName, userContext?.uid]
  );

  const loadGoalEvidenceBlobUrl = useCallback(
    async (goalId: string, evidence: GoalEvidenceItem): Promise<string> => {
      if (evidence.dataUrl) return evidence.dataUrl;
      if (!evidence.chunkKey) {
        throw new Error('ไม่พบข้อมูลไฟล์หลักฐาน');
      }
      return loadSharedGoalEvidenceBlobUrl(
        goalId,
        evidence.chunkKey,
        evidence.mimeType || 'application/octet-stream',
        evidence.chunkCount
      );
    },
    []
  );

  const removeGoalMilestoneEvidence = useCallback(
    async (goalId: string, milestoneId: string, evidence: GoalEvidenceItem): Promise<void> => {
      const target = latestStateRef.current.goals.find((g) => g.id === goalId);
      if (userContext?.uid && target?.supervisorUid && evidence.chunkKey) {
        await deleteSharedGoalEvidenceChunks(
          goalId,
          evidence.chunkKey,
          evidence.chunkCount
        ).catch(() => undefined);
      }
      await mutateGoalMilestones(
        goalId,
        (current) =>
          current.map((m) =>
            m.id === milestoneId
              ? {
                  ...m,
                  evidences: (m.evidences || []).filter((item) => item.id !== evidence.id),
                }
              : m
          ),
        `ลบหลักฐานประกอบในเป้าหมายพัฒนาครู: ${evidence.title}`
      );
    },
    [mutateGoalMilestones, userContext?.uid]
  );

  const addGoal = useCallback(
    async (goal: Omit<GrowthGoal, 'id' | 'updatedAt'>): Promise<void> => {
      const selectedSup = goal.supervisorUid
        ? supervisors.find((s) => s.uid === goal.supervisorUid)
        : undefined;
      if (userContext?.uid && !selectedSup) {
        throw new Error('กรุณาเลือกคู่คิด / ศึกษานิเทศก์ที่มีรายชื่อในระบบ S-COACH เท่านั้น');
      }

      const selectedTeacher = goal.teacherUid
        ? teachers.find((t) => t.uid === goal.teacherUid)
        : undefined;

      const canSelfConfirm = Boolean(
        selectedSup &&
          (userContext?.isAdmin ||
            (selectedSup.uid === userContext?.uid &&
              (userContext?.role === 'supervisor' ||
                supervisors.some((s) => s.uid === userContext?.uid))))
      );

      const newGoal: GrowthGoal = {
        ...goal,
        id: `goal_${Date.now()}`,
        createdByUid: userContext?.uid,
        supervisorUid: selectedSup?.uid,
        coCreatedWith: selectedSup?.displayName || goal.coCreatedWith,
        supervisorRole: selectedSup?.role,
        teacherUid:
          selectedTeacher?.uid ||
          (userContext?.role === 'teacher' ? userContext?.uid : goal.teacherUid),
        teacherName:
          selectedTeacher?.displayName || goal.teacherName || userContext?.displayName || 'ครูผู้สอน',
        schoolName:
          selectedTeacher?.schoolName || goal.schoolName || userContext?.schoolName || 'โรงเรียนในเครือข่าย',
        subjectGroup:
          goal.subjectGroup ||
          selectedTeacher?.subjectGroup ||
          selectedSup?.subjectGroup ||
          userContext?.subjectGroup ||
          undefined,
        goalConfirmation: canSelfConfirm ? 'ยืนยันแล้ว' : 'รอ ศน. ยืนยัน',
        ...(canSelfConfirm
          ? {
              confirmedByUid: userContext?.uid,
              confirmedByName: userContext?.displayName,
            }
          : {}),
        updatedAt: formatThaiDate(),
      };

      if (userContext?.uid) {
        if (newGoal.supervisorUid) {
          await saveSharedGoal(newGoal, userContext.uid, true);
        } else {
          await saveUserPersonalRecord(
            userContext.uid,
            'goal',
            newGoal.id,
            stripUndefined(newGoal as unknown as Record<string, unknown>),
            false
          );
        }
      }

      setState((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals.filter((g) => g.id !== newGoal.id)],
        accessLogs: appendAccessLog(
          prev,
          `ตั้งเป้าหมายการพัฒนาใหม่: ${newGoal.title} (คู่คิด: ${newGoal.coCreatedWith})`,
          'วางแผนพัฒนาตนเองร่วมกับ ศน.'
        ),
      }));
    },
    [
      appendAccessLog,
      supervisors,
      teachers,
      userContext?.displayName,
      userContext?.isAdmin,
      userContext?.role,
      userContext?.schoolName,
      userContext?.subjectGroup,
      userContext?.uid,
    ]
  );

  const updateGoal = useCallback(
    async (
      goalId: string,
      updates: Partial<Omit<GrowthGoal, 'id'>>,
      logAction?: string
    ): Promise<void> => {
      const existingGoal = latestStateRef.current.goals.find((g) => g.id === goalId);
      if (!existingGoal) return;

      const targetSupUid = updates.supervisorUid ?? existingGoal.supervisorUid;
      const selectedSup = targetSupUid
        ? supervisors.find((s) => s.uid === targetSupUid)
        : undefined;
      const targetTeacherUid = updates.teacherUid ?? existingGoal.teacherUid;
      const selectedTeacher = targetTeacherUid
        ? teachers.find((t) => t.uid === targetTeacherUid)
        : undefined;

      const isChangingSupervisor = Boolean(
        updates.supervisorUid && updates.supervisorUid !== existingGoal.supervisorUid
      );
      const canConfirm = Boolean(
        userContext?.isAdmin ||
          (targetSupUid &&
            targetSupUid === userContext?.uid &&
            (userContext?.role === 'supervisor' ||
              supervisors.some((s) => s.uid === userContext?.uid)))
      );

      let nextConfirmation = updates.goalConfirmation ?? existingGoal.goalConfirmation;
      let nextConfirmedByUid = existingGoal.confirmedByUid;
      let nextConfirmedByName = existingGoal.confirmedByName;
      let nextRejectionReason =
        updates.rejectionReason !== undefined
          ? updates.rejectionReason
          : existingGoal.rejectionReason;

      if (isChangingSupervisor && !userContext?.isAdmin) {
        nextConfirmation = 'รอ ศน. ยืนยัน';
        nextConfirmedByUid = undefined;
        nextConfirmedByName = undefined;
        nextRejectionReason = undefined;
      } else if (
        updates.goalConfirmation === 'ยืนยันแล้ว' ||
        updates.goalConfirmation === 'ปฏิเสธ'
      ) {
        if (canConfirm) {
          nextConfirmation = updates.goalConfirmation;
          nextConfirmedByUid = userContext?.uid;
          nextConfirmedByName = userContext?.displayName;
          if (updates.goalConfirmation === 'ยืนยันแล้ว') {
            nextRejectionReason = undefined;
          }
        } else {
          nextConfirmation = existingGoal.goalConfirmation || 'รอ ศน. ยืนยัน';
          nextRejectionReason = existingGoal.rejectionReason;
        }
      } else if (updates.goalConfirmation === 'รอ ศน. ยืนยัน') {
        if (canConfirm || isChangingSupervisor || existingGoal.createdByUid === userContext?.uid) {
          nextConfirmation = 'รอ ศน. ยืนยัน';
          nextConfirmedByUid = undefined;
          nextConfirmedByName = undefined;
          nextRejectionReason = undefined;
        }
      }

      const updatedGoal: GrowthGoal = {
        ...existingGoal,
        ...updates,
        ...(selectedTeacher
          ? {
              teacherUid: selectedTeacher.uid,
              teacherName: selectedTeacher.displayName,
              schoolName: selectedTeacher.schoolName,
            }
          : {}),
        ...(selectedSup
          ? {
              supervisorUid: selectedSup.uid,
              coCreatedWith: selectedSup.displayName,
              supervisorRole: selectedSup.role,
            }
          : {}),
        goalConfirmation: nextConfirmation,
        confirmedByUid: nextConfirmedByUid,
        confirmedByName: nextConfirmedByName,
        rejectionReason: nextRejectionReason,
        updatedAt: formatThaiDate(),
      };

      if (userContext?.uid) {
        if (updatedGoal.supervisorUid) {
          const isLegacyUpgrade = !existingGoal.supervisorUid;
          await saveSharedGoal(
            updatedGoal,
            updatedGoal.createdByUid || userContext.uid,
            isLegacyUpgrade
          );
          if (isLegacyUpgrade) {
            legacyGoalsRef.current = legacyGoalsRef.current.filter((g) => g.id !== goalId);
            await deleteUserPersonalRecord(userContext.uid, goalId).catch(() => undefined);
          }
        } else {
          await upsertUserPersonalRecord(
            userContext.uid,
            'goal',
            goalId,
            stripUndefined(updatedGoal as unknown as Record<string, unknown>)
          );
        }
      }

      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === goalId ? updatedGoal : g)),
        accessLogs: appendAccessLog(
          prev,
          `${logAction || 'แก้ไขเป้าหมายพัฒนาครู'}: ${updatedGoal.title}`,
          'ปรับปรุงเป้าหมายการพัฒนาตนเอง'
        ),
      }));
    },
    [
      appendAccessLog,
      supervisors,
      teachers,
      userContext?.displayName,
      userContext?.isAdmin,
      userContext?.role,
      userContext?.uid,
    ]
  );

  const deleteGoal = useCallback(
    async (goalId: string): Promise<void> => {
      const target = latestStateRef.current.goals.find((g) => g.id === goalId);
      if (userContext?.uid) {
        if (target?.supervisorUid) {
          await deleteSharedGoal(goalId);
        }
        await deleteUserPersonalRecord(userContext.uid, goalId).catch(() => undefined);
      }
      legacyGoalsRef.current = legacyGoalsRef.current.filter((g) => g.id !== goalId);
      setState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
        accessLogs: appendAccessLog(
          prev,
          `ลบเป้าหมายพัฒนาครู: ${target?.title || goalId}`,
          'จัดการรายการเป้าหมายร่วมพัฒนา'
        ),
      }));
    },
    [appendAccessLog, userContext?.uid]
  );

  const addTeachingLog = useCallback(
    (log: Omit<TeachingLog, 'id' | 'date'>) => {
      const newLog: TeachingLog = {
        ...log,
        id: `log_${Date.now()}`,
        date: formatThaiDate(),
      };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'teaching_log',
          newLog.id,
          stripUndefined(newLog as unknown as Record<string, unknown>),
          false
        ).catch((e) => console.error(e));
      }
      setState((prev) => ({
        ...prev,
        teachingLogs: [newLog, ...prev.teachingLogs],
        accessLogs: appendAccessLog(
          prev,
          `บันทึกกิจกรรมการสอนและสะท้อนคิด: ${log.topic}`,
          'เก็บหลักฐานและทบทวนการจัดการเรียนรู้'
        ),
      }));
    },
    [appendAccessLog, userContext?.uid]
  );

  const updateTeachingLog = useCallback(
    (logId: string, updates: Partial<Omit<TeachingLog, 'id'>>) => {
      setState((prev) => {
        let updatedLog: TeachingLog | null = null;
        const teachingLogs = prev.teachingLogs.map((l) => {
          if (l.id !== logId) return l;
          updatedLog = { ...l, ...updates };
          return updatedLog;
        });

        if (updatedLog && userContext?.uid) {
          upsertUserPersonalRecord(
            userContext.uid,
            'teaching_log',
            logId,
            stripUndefined(updatedLog as unknown as Record<string, unknown>)
          ).catch((e) => console.error(e));
        }

        return {
          ...prev,
          teachingLogs,
          accessLogs: appendAccessLog(
            prev,
            `แก้ไขบันทึกการสอน: ${updatedLog ? (updatedLog as TeachingLog).topic : logId}`,
            'ปรับปรุงบันทึกการจัดการเรียนรู้และสะท้อนคิด'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const deleteTeachingLog = useCallback(
    (logId: string) => {
      setState((prev) => {
        const target = prev.teachingLogs.find((l) => l.id === logId);
        const teachingLogs = prev.teachingLogs.filter((l) => l.id !== logId);
        if (userContext?.uid) {
          deleteUserPersonalRecord(userContext.uid, logId).catch((e) => console.error(e));
        }
        return {
          ...prev,
          teachingLogs,
          accessLogs: appendAccessLog(
            prev,
            `ลบบันทึกการสอน: ${target?.topic || logId}`,
            'จัดการประวัติบันทึกการสอนในพื้นที่ส่วนตัว'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addSupervisionPlan = useCallback(
    (plan: Omit<SupervisionPlan, 'id'>) => {
      const newPlan: SupervisionPlan = { ...plan, id: `plan_${Date.now()}` };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'supervision_plan',
          newPlan.id,
          stripUndefined(newPlan as unknown as Record<string, unknown>),
          false
        ).catch((e) => console.error(e));
      }
      setState((prev) => ({
        ...prev,
        supervisionPlans: [newPlan, ...prev.supervisionPlans],
        accessLogs: appendAccessLog(
          prev,
          `สร้างแผนการนิเทศ: ${plan.title}`,
          'วางแผนการนิเทศกัลยาณมิตร'
        ),
      }));
    },
    [appendAccessLog, userContext?.uid]
  );

  const updateSupervisionPlan = useCallback(
    (planId: string, updates: Partial<Omit<SupervisionPlan, 'id'>>) => {
      setState((prev) => {
        let updatedPlan: SupervisionPlan | null = null;
        const supervisionPlans = prev.supervisionPlans.map((p) => {
          if (p.id !== planId) return p;
          updatedPlan = { ...p, ...updates };
          return updatedPlan;
        });

        if (updatedPlan && userContext?.uid) {
          upsertUserPersonalRecord(
            userContext.uid,
            'supervision_plan',
            planId,
            stripUndefined(updatedPlan as unknown as Record<string, unknown>)
          ).catch((e) => console.error(e));
        }

        return {
          ...prev,
          supervisionPlans,
          accessLogs: appendAccessLog(
            prev,
            `แก้ไขแผนการนิเทศ: ${updatedPlan ? (updatedPlan as SupervisionPlan).title : planId}`,
            'ปรับปรุงแผนการนิเทศกัลยาณมิตร'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const deleteSupervisionPlan = useCallback(
    (planId: string) => {
      setState((prev) => {
        const target = prev.supervisionPlans.find((p) => p.id === planId);
        const supervisionPlans = prev.supervisionPlans.filter((p) => p.id !== planId);
        if (userContext?.uid) {
          deleteUserPersonalRecord(userContext.uid, planId).catch((e) => console.error(e));
        }
        return {
          ...prev,
          supervisionPlans,
          accessLogs: appendAccessLog(
            prev,
            `ลบแผนการนิเทศ: ${target?.title || planId}`,
            'จัดการรายการแผนการนิเทศ'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addCoachingRecord = useCallback(
    async (record: Omit<CoachingRecord, 'id'>, chunkedFile?: File): Promise<void> => {
      const coachId = `coach_${Date.now()}`;
      const selectedSup = supervisors.find((s) => s.uid === record.supervisorUid);
      const selectedTeacher = teachers.find((t) => t.uid === record.teacherUid);
      const isSupOrAdmin = Boolean(
        userContext?.isAdmin ||
          (selectedSup &&
            selectedSup.uid === userContext?.uid &&
            userContext?.role === 'supervisor')
      );
      const canSelfConfirm = isSupOrAdmin && record.appointmentConfirmation === 'ยืนยันแล้ว';

      const chunkCount =
        chunkedFile && userContext?.uid
          ? Math.max(1, Math.ceil(chunkedFile.size / PORTFOLIO_CHUNK_RAW_BYTES))
          : undefined;

      const resolvedTeacherUid =
        selectedTeacher?.uid ||
        record.teacherUid ||
        (userContext?.role === 'teacher' ? userContext.uid : undefined);

      const newRecord: CoachingRecord = {
        ...record,
        id: coachId,
        createdByUid: userContext?.uid,
        teacherUid: resolvedTeacherUid,
        teacherName: selectedTeacher?.displayName || record.teacherName,
        schoolName: selectedTeacher?.schoolName || record.schoolName,
        subjectGroup:
          record.subjectGroup ||
          selectedTeacher?.subjectGroup ||
          selectedSup?.subjectGroup ||
          userContext?.subjectGroup,
        supervisorUid: selectedSup?.uid || record.supervisorUid,
        supervisorName: selectedSup?.displayName || record.supervisorName,
        supervisorRole: selectedSup?.role || record.supervisorRole || 'supervisor',
        appointmentConfirmation: canSelfConfirm ? 'ยืนยันแล้ว' : 'รอ ศน. ยืนยัน',
        ...(canSelfConfirm
          ? {
              confirmedByUid: userContext?.uid,
              confirmedByName: userContext?.displayName,
            }
          : {}),
        ...(chunkCount ? { prepAttachmentChunkCount: chunkCount } : {}),
      };

      if (userContext?.uid) {
        if (newRecord.supervisorUid) {
          await saveSharedCoachingAppointment(newRecord, userContext.uid, true);
          if (chunkedFile) {
            await saveAppointmentFileChunks(coachId, userContext.uid, chunkedFile);
          }
        } else {
          if (chunkedFile) {
            await saveUserFileChunks(userContext.uid, coachId, chunkedFile);
          }
          await saveUserPersonalRecord(
            userContext.uid,
            'coaching_record',
            newRecord.id,
            stripUndefined(newRecord as unknown as Record<string, unknown>),
            false
          );
        }
      }

      setState((prev) => {
        const coachingRecords = [
          newRecord,
          ...prev.coachingRecords.filter((r) => r.id !== newRecord.id),
        ];
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: appendAccessLog(
            prev,
            `${record.status === 'นัดหมายล่วงหน้า' ? 'นัดหมายล่วงหน้า Coaching' : 'บันทึกกิจกรรม Coaching'}: ${record.topic} (ครู: ${newRecord.teacherName} · ศน.: ${newRecord.supervisorName})`,
            'สนับสนุนและสะท้อนคิดร่วมกับครู'
          ),
        };
      });
    },
    [
      appendAccessLog,
      supervisors,
      teachers,
      userContext?.displayName,
      userContext?.isAdmin,
      userContext?.role,
      userContext?.subjectGroup,
      userContext?.uid,
    ]
  );

  const updateCoachingRecord = useCallback(
    async (
      recordId: string,
      updates: Partial<CoachingRecord>,
      logAction?: string,
      options?: { chunkedFile?: File; removePrepAttachment?: boolean }
    ): Promise<void> => {
      const existingRec = latestStateRef.current.coachingRecords.find((r) => r.id === recordId);
      if (!existingRec) return;

      const targetSupUid = updates.supervisorUid ?? existingRec.supervisorUid;
      const selectedSup = supervisors.find((s) => s.uid === targetSupUid);
      const targetTeacherUid = updates.teacherUid ?? existingRec.teacherUid;
      const selectedTeacher = teachers.find((t) => t.uid === targetTeacherUid);
      const isChangingSupervisor = Boolean(
        updates.supervisorUid && updates.supervisorUid !== existingRec.supervisorUid
      );
      const canConfirm = Boolean(
        userContext?.isAdmin ||
          (targetSupUid &&
            targetSupUid === userContext?.uid &&
            (userContext?.role === 'supervisor' ||
              supervisors.some((s) => s.uid === userContext?.uid)))
      );

      let nextConfirmation = updates.appointmentConfirmation ?? existingRec.appointmentConfirmation;
      let nextConfirmedByUid = existingRec.confirmedByUid;
      let nextConfirmedByName = existingRec.confirmedByName;
      let nextRejectionReason =
        updates.rejectionReason !== undefined
          ? updates.rejectionReason
          : existingRec.rejectionReason;

      if (isChangingSupervisor && !userContext?.isAdmin) {
        nextConfirmation = 'รอ ศน. ยืนยัน';
        nextConfirmedByUid = undefined;
        nextConfirmedByName = undefined;
        nextRejectionReason = undefined;
      } else if (
        updates.appointmentConfirmation === 'ยืนยันแล้ว' ||
        updates.appointmentConfirmation === 'ปฏิเสธนัดหมาย'
      ) {
        if (canConfirm) {
          nextConfirmation = updates.appointmentConfirmation;
          nextConfirmedByUid = userContext?.uid;
          nextConfirmedByName = userContext?.displayName;
          if (updates.appointmentConfirmation === 'ยืนยันแล้ว') {
            nextRejectionReason = undefined;
          }
        } else {
          nextConfirmation = existingRec.appointmentConfirmation || 'รอ ศน. ยืนยัน';
          nextRejectionReason = existingRec.rejectionReason;
        }
      } else if (updates.appointmentConfirmation === 'รอ ศน. ยืนยัน') {
        if (canConfirm || isChangingSupervisor || existingRec.createdByUid === userContext?.uid) {
          nextConfirmation = 'รอ ศน. ยืนยัน';
          nextConfirmedByUid = undefined;
          nextConfirmedByName = undefined;
          nextRejectionReason = undefined;
        }
      }

      const merged: CoachingRecord = {
        ...existingRec,
        ...updates,
        ...(selectedTeacher
          ? {
              teacherUid: selectedTeacher.uid,
              teacherName: selectedTeacher.displayName,
              schoolName: selectedTeacher.schoolName,
            }
          : {}),
        ...(selectedSup
          ? {
              supervisorUid: selectedSup.uid,
              supervisorName: selectedSup.displayName,
              supervisorRole: selectedSup.role,
            }
          : {}),
        appointmentConfirmation: nextConfirmation,
        confirmedByUid: nextConfirmedByUid,
        confirmedByName: nextConfirmedByName,
        rejectionReason: nextRejectionReason,
      };

      const isSharedAppointment = Boolean(merged.supervisorUid);
      const newChunkCount =
        options?.chunkedFile && userContext?.uid
          ? Math.max(1, Math.ceil(options.chunkedFile.size / PORTFOLIO_CHUNK_RAW_BYTES))
          : undefined;

      if (newChunkCount !== undefined) {
        merged.prepAttachmentChunkCount = newChunkCount;
        delete merged.prepAttachmentDataUrl;
      } else if (options?.removePrepAttachment) {
        delete merged.prepAttachmentDataUrl;
        delete merged.prepAttachmentFileName;
        delete merged.prepAttachmentMimeType;
        delete merged.prepAttachmentSizeBytes;
        delete merged.prepAttachmentChunkCount;
      } else if (updates.prepAttachmentDataUrl) {
        delete merged.prepAttachmentChunkCount;
      }

      if (userContext?.uid) {
        if (isSharedAppointment) {
          await saveSharedCoachingAppointment(
            merged,
            merged.createdByUid || userContext.uid,
            false
          );
          if (options?.chunkedFile) {
            await deleteAppointmentFileChunks(recordId, 'prep').catch(() => undefined);
            await deleteUserFileChunks(userContext.uid, recordId).catch(() => undefined);
            await saveAppointmentFileChunks(recordId, userContext.uid, options.chunkedFile, undefined, 'prep');
          } else if (options?.removePrepAttachment || updates.prepAttachmentDataUrl) {
            await deleteAppointmentFileChunks(recordId, 'prep').catch(() => undefined);
            await deleteUserFileChunks(userContext.uid, recordId).catch(() => undefined);
          }
        } else {
          if (options?.chunkedFile) {
            await deleteUserFileChunks(userContext.uid, recordId).catch(() => undefined);
            await saveUserFileChunks(userContext.uid, recordId, options.chunkedFile);
          } else if (options?.removePrepAttachment || updates.prepAttachmentDataUrl) {
            await deleteUserFileChunks(userContext.uid, recordId).catch(() => undefined);
          }
          await upsertUserPersonalRecord(
            userContext.uid,
            'coaching_record',
            recordId,
            stripUndefined(merged as unknown as Record<string, unknown>)
          );
        }
      }

      setState((prev) => {
        const coachingRecords = prev.coachingRecords.map((rec) =>
          rec.id === recordId ? merged : rec
        );
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: logAction
            ? appendAccessLog(
                prev,
                `${logAction}: ${merged.topic}`,
                'อัปเดตสถานะและบันทึกการนิเทศแบบคู่คิด'
              )
            : prev.accessLogs,
        };
      });
    },
    [appendAccessLog, supervisors, teachers, userContext?.displayName, userContext?.isAdmin, userContext?.role, userContext?.uid]
  );

  const deleteCoachingRecord = useCallback(
    async (recordId: string): Promise<void> => {
      const target = latestStateRef.current.coachingRecords.find((r) => r.id === recordId);
      if (userContext?.uid) {
        if (target?.supervisorUid) {
          await deleteSharedCoachingAppointment(recordId);
        }
        await deleteUserPersonalRecord(userContext.uid, recordId, true).catch(() => undefined);
      }
      legacyCoachingRef.current = legacyCoachingRef.current.filter((r) => r.id !== recordId);
      setState((prev) => {
        const coachingRecords = prev.coachingRecords.filter((r) => r.id !== recordId);
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: appendAccessLog(
            prev,
            `ลบบันทึก Coaching: ${target?.topic || recordId}`,
            'จัดการบันทึกการนิเทศและการนัดหมาย'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const loadCoachingSlotAttachmentBlobUrl = useCallback(
    async (rec: CoachingRecord, slot: CoachingAttachmentSlot): Promise<string | null> => {
      let dataUrl: string | undefined;
      let chunkCount: number | undefined;
      let fileName: string | undefined;
      let mimeType: string | undefined;

      if (slot === 'prep') {
        dataUrl = rec.prepAttachmentDataUrl;
        chunkCount = rec.prepAttachmentChunkCount;
        fileName = rec.prepAttachmentFileName;
        mimeType = rec.prepAttachmentMimeType;
      } else if (slot === 'tref') {
        dataUrl = rec.teacherReflection?.evidenceDataUrl;
        chunkCount = rec.teacherReflection?.evidenceChunkCount;
        fileName = rec.teacherReflection?.evidenceFileName;
        mimeType = rec.teacherReflection?.evidenceMimeType;
      } else {
        dataUrl = rec.supervisionResult?.evidenceFileDataUrl;
        chunkCount = rec.supervisionResult?.evidenceFileChunkCount;
        fileName = rec.supervisionResult?.evidenceFileName;
        mimeType = rec.supervisionResult?.evidenceFileMimeType;
      }

      if (dataUrl) return dataUrl;
      if (chunkCount && chunkCount > 0 && userContext?.uid) {
        const inferredMime =
          fileName?.toLowerCase().endsWith('.pdf') &&
          (!mimeType || mimeType === 'application/octet-stream')
            ? 'application/pdf'
            : mimeType || 'application/octet-stream';
        const fallbackFileId = slot === 'prep' ? rec.id : `${rec.id}_${slot}`;
        if (rec.supervisorUid) {
          try {
            return await loadAppointmentFileAsBlobUrl(rec.id, inferredMime, slot);
          } catch {
            return loadUserFileAsBlobUrl(userContext.uid, fallbackFileId, inferredMime);
          }
        }
        return loadUserFileAsBlobUrl(userContext.uid, fallbackFileId, inferredMime);
      }
      return null;
    },
    [userContext?.uid]
  );

  const loadCoachingAttachmentBlobUrl = useCallback(
    async (rec: CoachingRecord): Promise<string | null> =>
      loadCoachingSlotAttachmentBlobUrl(rec, 'prep'),
    [loadCoachingSlotAttachmentBlobUrl]
  );

  const saveTeacherReflection = useCallback(
    async (
      recordId: string,
      reflection: Omit<TeacherPostSupervisionReflection, 'submittedByUid' | 'submittedByName' | 'updatedAt'>,
      options?: { chunkedFile?: File; removeEvidence?: boolean }
    ): Promise<void> => {
      const existingRec = latestStateRef.current.coachingRecords.find((r) => r.id === recordId);
      if (!existingRec) return;

      const prevRef = existingRec.teacherReflection;
      const newChunkCount =
        options?.chunkedFile && userContext?.uid
          ? Math.max(1, Math.ceil(options.chunkedFile.size / PORTFOLIO_CHUNK_RAW_BYTES))
          : undefined;

      const nextReflection: TeacherPostSupervisionReflection = {
        receivedFromSupervision: reflection.receivedFromSupervision.trim(),
        learnedFromCoaching: reflection.learnedFromCoaching.trim(),
        plannedImprovements: reflection.plannedImprovements.trim(),
        learningDevelopmentApproach: reflection.learningDevelopmentApproach.trim(),
        supportNeededFromSupervisor: reflection.supportNeededFromSupervisor.trim(),
        evidenceNote: reflection.evidenceNote?.trim() || undefined,
        evidenceLink: reflection.evidenceLink?.trim() || undefined,
        evidenceDataUrl: options?.removeEvidence
          ? undefined
          : newChunkCount !== undefined
            ? undefined
            : reflection.evidenceDataUrl ?? prevRef?.evidenceDataUrl,
        evidenceFileName: options?.removeEvidence
          ? undefined
          : reflection.evidenceFileName ?? prevRef?.evidenceFileName,
        evidenceMimeType: options?.removeEvidence
          ? undefined
          : reflection.evidenceMimeType ?? prevRef?.evidenceMimeType,
        evidenceSizeBytes: options?.removeEvidence
          ? undefined
          : reflection.evidenceSizeBytes ?? prevRef?.evidenceSizeBytes,
        evidenceChunkCount: options?.removeEvidence
          ? undefined
          : newChunkCount !== undefined
            ? newChunkCount
            : reflection.evidenceDataUrl
              ? undefined
              : prevRef?.evidenceChunkCount,
        submittedByUid: userContext?.uid,
        submittedByName: userContext?.displayName || existingRec.teacherName,
        updatedAt: formatThaiDate(),
      };

      const cleanedRef = stripUndefined(
        nextReflection as unknown as Record<string, unknown>
      ) as unknown as TeacherPostSupervisionReflection;

      let mergedRecord: CoachingRecord = {
        ...existingRec,
        teacherReflection: cleanedRef,
      };

      if (userContext?.uid) {
        if (existingRec.supervisorUid) {
          if (options?.chunkedFile) {
            await deleteAppointmentFileChunks(recordId, 'tref').catch(() => undefined);
            await saveAppointmentFileChunks(
              recordId,
              userContext.uid,
              options.chunkedFile,
              undefined,
              'tref'
            );
          } else if (options?.removeEvidence || reflection.evidenceDataUrl) {
            await deleteAppointmentFileChunks(recordId, 'tref').catch(() => undefined);
          }
          const serverUpdated = await saveSharedCoachingPayloadSection(
            recordId,
            'teacherReflection',
            cleanedRef
          );
          if (serverUpdated) mergedRecord = serverUpdated;
        } else {
          const fallbackFileId = `${recordId}_tref`;
          if (options?.chunkedFile) {
            await deleteUserFileChunks(userContext.uid, fallbackFileId).catch(() => undefined);
            await saveUserFileChunks(userContext.uid, fallbackFileId, options.chunkedFile);
          } else if (options?.removeEvidence || reflection.evidenceDataUrl) {
            await deleteUserFileChunks(userContext.uid, fallbackFileId).catch(() => undefined);
          }
          await upsertUserPersonalRecord(
            userContext.uid,
            'coaching_record',
            recordId,
            stripUndefined(mergedRecord as unknown as Record<string, unknown>)
          );
        }
      }

      setState((prev) => {
        const coachingRecords = prev.coachingRecords.map((rec) =>
          rec.id === recordId ? mergedRecord : rec
        );
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: appendAccessLog(
            prev,
            `บันทึกสะท้อนคิดหลังรับการนิเทศ: ${existingRec.topic}`,
            'บันทึกสิ่งที่ได้เรียนรู้และการนำไปใช้จริงร่วมกับ ศน.'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.displayName, userContext?.uid]
  );

  const saveSupervisionResult = useCallback(
    async (
      recordId: string,
      result: Omit<SupervisorResultRecord, 'submittedByUid' | 'submittedByName' | 'updatedAt'>,
      options?: { chunkedFile?: File; removeEvidenceFile?: boolean }
    ): Promise<void> => {
      const existingRec = latestStateRef.current.coachingRecords.find((r) => r.id === recordId);
      if (!existingRec) return;

      const prevRes = existingRec.supervisionResult;
      const newChunkCount =
        options?.chunkedFile && userContext?.uid
          ? Math.max(1, Math.ceil(options.chunkedFile.size / PORTFOLIO_CHUNK_RAW_BYTES))
          : undefined;

      const nextResult: SupervisorResultRecord = {
        supervisionTopicCovered: result.supervisionTopicCovered.trim(),
        classroomObservation: result.classroomObservation.trim(),
        teacherStrengths: result.teacherStrengths.trim(),
        areasForGrowth: result.areasForGrowth.trim(),
        coachingSuggestions: result.coachingSuggestions.trim(),
        sharedDevelopmentPlan: result.sharedDevelopmentPlan.trim(),
        evidenceImages:
          result.evidenceImages && result.evidenceImages.length > 0
            ? result.evidenceImages.slice(0, 3)
            : undefined,
        evidenceLink: result.evidenceLink?.trim() || undefined,
        evidenceFileDataUrl: options?.removeEvidenceFile
          ? undefined
          : newChunkCount !== undefined
            ? undefined
            : result.evidenceFileDataUrl ?? prevRes?.evidenceFileDataUrl,
        evidenceFileName: options?.removeEvidenceFile
          ? undefined
          : result.evidenceFileName ?? prevRes?.evidenceFileName,
        evidenceFileMimeType: options?.removeEvidenceFile
          ? undefined
          : result.evidenceFileMimeType ?? prevRes?.evidenceFileMimeType,
        evidenceFileSizeBytes: options?.removeEvidenceFile
          ? undefined
          : result.evidenceFileSizeBytes ?? prevRes?.evidenceFileSizeBytes,
        evidenceFileChunkCount: options?.removeEvidenceFile
          ? undefined
          : newChunkCount !== undefined
            ? newChunkCount
            : result.evidenceFileDataUrl
              ? undefined
              : prevRes?.evidenceFileChunkCount,
        submittedByUid: userContext?.uid,
        submittedByName: userContext?.displayName || existingRec.supervisorName,
        updatedAt: formatThaiDate(),
      };

      const cleanedRes = stripUndefined(
        nextResult as unknown as Record<string, unknown>
      ) as unknown as SupervisorResultRecord;

      let mergedRecord: CoachingRecord = {
        ...existingRec,
        supervisionResult: cleanedRes,
      };

      if (userContext?.uid) {
        if (existingRec.supervisorUid) {
          if (options?.chunkedFile) {
            await deleteAppointmentFileChunks(recordId, 'supres').catch(() => undefined);
            await saveAppointmentFileChunks(
              recordId,
              userContext.uid,
              options.chunkedFile,
              undefined,
              'supres'
            );
          } else if (options?.removeEvidenceFile || result.evidenceFileDataUrl) {
            await deleteAppointmentFileChunks(recordId, 'supres').catch(() => undefined);
          }
          const serverUpdated = await saveSharedCoachingPayloadSection(
            recordId,
            'supervisionResult',
            cleanedRes
          );
          if (serverUpdated) mergedRecord = serverUpdated;
        } else {
          const fallbackFileId = `${recordId}_supres`;
          if (options?.chunkedFile) {
            await deleteUserFileChunks(userContext.uid, fallbackFileId).catch(() => undefined);
            await saveUserFileChunks(userContext.uid, fallbackFileId, options.chunkedFile);
          } else if (options?.removeEvidenceFile || result.evidenceFileDataUrl) {
            await deleteUserFileChunks(userContext.uid, fallbackFileId).catch(() => undefined);
          }
          await upsertUserPersonalRecord(
            userContext.uid,
            'coaching_record',
            recordId,
            stripUndefined(mergedRecord as unknown as Record<string, unknown>)
          );
        }
      }

      setState((prev) => {
        const coachingRecords = prev.coachingRecords.map((rec) =>
          rec.id === recordId ? mergedRecord : rec
        );
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: appendAccessLog(
            prev,
            `บันทึกผลการนิเทศของ ศน.: ${existingRec.topic}`,
            'บันทึกสิ่งที่พบและข้อเสนอแนะเชิงกัลยาณมิตรให้ครูรับทราบ'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.displayName, userContext?.uid]
  );

  const updateCoachingFollowUp = useCallback(
    async (
      recordId: string,
      followUp: {
        status: CoachingRecord['status'];
        followUpOutcome: NonNullable<CoachingRecord['followUpOutcome']>;
        followUpNote: string;
      }
    ) => {
      const followUpDate = formatThaiDate();
      const existingRec = latestStateRef.current.coachingRecords.find((r) => r.id === recordId);
      if (!existingRec) return;

      const updatedRecord: CoachingRecord = {
        ...existingRec,
        status: followUp.status,
        followUpOutcome: followUp.followUpOutcome,
        followUpNote: followUp.followUpNote.trim(),
        followUpDate,
      };

      if (userContext?.uid) {
        if (updatedRecord.supervisorUid) {
          await saveSharedCoachingAppointment(
            updatedRecord,
            updatedRecord.createdByUid || userContext.uid,
            false
          ).catch((e) => console.error(e));
        } else {
          await upsertUserPersonalRecord(
            userContext.uid,
            'coaching_record',
            recordId,
            stripUndefined(updatedRecord as unknown as Record<string, unknown>)
          ).catch((e) => console.error(e));
        }
      }

      setState((prev) => {
        const coachingRecords = prev.coachingRecords.map((rec) =>
          rec.id === recordId ? updatedRecord : rec
        );
        return {
          ...prev,
          coachingRecords,
          supervisedTeachers: deriveSupervisedTeachers(coachingRecords),
          accessLogs: appendAccessLog(
            prev,
            `อัปเดตผลหลังทดลองใช้ (${followUp.status}): ${updatedRecord.topic}`,
            'ติดตามผลและสะท้อนคิดหลังนำข้อตกลงไปใช้ในชั้นเรียน'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addPlcPost = useCallback(
    (post: Omit<PlcPost, 'id' | 'likes' | 'likedByMe' | 'savedByMe' | 'comments' | 'createdAt'>) => {
      const newPost: PlcPost = {
        ...post,
        id: `plc_${Date.now()}`,
        authorUid: userContext?.uid,
        likes: 1,
        likedByMe: true,
        savedByMe: false,
        comments: [],
        createdAt: 'เมื่อสักครู่',
      };
      if (userContext?.uid) {
        createSharedPlcPost(userContext.uid, newPost).catch((e) => console.error(e));
      }
      setState((prev) => {
        const nextPosts = [newPost, ...prev.plcPosts];
        saveSharedLocalPlc(nextPosts);
        return {
          ...prev,
          plcPosts: nextPosts,
          accessLogs: appendAccessLog(
            prev,
            `แบ่งปันในชุมชน PLC: ${post.title}`,
            'แลกเปลี่ยนเรียนรู้ในเครือข่ายวิชาชีพ'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const updatePlcPost = useCallback(
    async (
      postId: string,
      updates: {
        title: string;
        summary: string;
        group: string;
        category: PlcPost['category'];
        images: string[];
        pdpaConfirmed: boolean;
      }
    ): Promise<void> => {
      if (userContext?.uid) {
        await updateUserPlcPost(postId, updates).catch((e) => {
          console.error('Failed to update PLC post remotely:', e);
        });
      }
      setState((prev) => {
        const nextPosts = prev.plcPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                title: updates.title.trim(),
                summary: updates.summary.trim(),
                group: updates.group,
                category: updates.category,
                images: updates.images,
                pdpaConfirmed: updates.pdpaConfirmed,
              }
            : p
        );
        saveSharedLocalPlc(nextPosts);
        return {
          ...prev,
          plcPosts: nextPosts,
          accessLogs: appendAccessLog(
            prev,
            `แก้ไขโพสต์ในชุมชน PLC: ${updates.title}`,
            'ปรับปรุงเนื้อหาหรือภาพประกอบตามหลัก PDPA'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const deletePlcPost = useCallback(
    async (postId: string): Promise<void> => {
      if (userContext?.uid) {
        await deleteUserPlcPost(postId).catch((e) => {
          console.error('Failed to delete PLC post remotely:', e);
        });
      }
      setState((prev) => {
        const target = prev.plcPosts.find((p) => p.id === postId);
        const nextPosts = prev.plcPosts.filter((p) => p.id !== postId);
        saveSharedLocalPlc(nextPosts);
        return {
          ...prev,
          plcPosts: nextPosts,
          accessLogs: appendAccessLog(
            prev,
            `ลบโพสต์ในชุมชน PLC: ${target?.title || postId}`,
            'จัดการโพสต์ที่แบ่งปันในชุมชน PLC'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const toggleLikePlcPost = useCallback((postId: string) => {
    setState((prev) => {
      const nextPosts = prev.plcPosts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likes: nextLiked ? p.likes + 1 : Math.max(0, p.likes - 1),
        };
      });
      saveSharedLocalPlc(nextPosts);
      return { ...prev, plcPosts: nextPosts };
    });
  }, []);

  const toggleSavePlcPost = useCallback(
    (postId: string) => {
      setState((prev) => {
        const nextPosts = prev.plcPosts.map((p) =>
          p.id === postId ? { ...p, savedByMe: !p.savedByMe } : p
        );
        saveSharedLocalPlc(nextPosts);

        if (userContext?.uid) {
          const savedIds = nextPosts.filter((p) => p.savedByMe).map((p) => p.id);
          upsertUserPersonalRecord(userContext.uid, 'plc_bookmark', 'saved_plc_posts', {
            postIds: savedIds,
          }).catch((e) => console.error(e));
        }

        return {
          ...prev,
          plcPosts: nextPosts,
          accessLogs: appendAccessLog(
            prev,
            'อัปเดตรายการโพสต์ PLC ที่บันทึกไว้ในโปรไฟล์',
            'จัดเก็บบทเรียนและแนวปฏิบัติที่ดีสำหรับนำไปประยุกต์ใช้'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addPlcComment = useCallback(
    (postId: string, text: string) => {
      setState((prev) => {
        const profile = ROLE_PROFILES[prev.role];
        const nextPosts = prev.plcPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: `c-${Date.now()}`,
                    authorUid: userContext?.uid,
                    author: userContext?.displayName || profile.name,
                    roleLabel: `${profile.title} · ${prev.schoolName}`,
                    text,
                    createdAt: 'เมื่อสักครู่',
                  },
                ],
              }
            : p
        );
        saveSharedLocalPlc(nextPosts);
        return { ...prev, plcPosts: nextPosts };
      });
    },
    [userContext?.displayName, userContext?.uid]
  );

  const updatePlcComment = useCallback((postId: string, commentId: string, newText: string) => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    setState((prev) => {
      const nextPosts = prev.plcPosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === commentId ? { ...c, text: trimmed } : c
              ),
            }
          : p
      );
      saveSharedLocalPlc(nextPosts);
      return { ...prev, plcPosts: nextPosts };
    });
  }, []);

  const deletePlcComment = useCallback((postId: string, commentId: string) => {
    setState((prev) => {
      const nextPosts = prev.plcPosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: p.comments.filter((c) => c.id !== commentId),
            }
          : p
      );
      saveSharedLocalPlc(nextPosts);
      return { ...prev, plcPosts: nextPosts };
    });
  }, []);

  const addPortfolioItem = useCallback(
    async (
      item: Omit<PortfolioItem, 'id' | 'date'>,
      chunkedFile?: File,
      onProgress?: (percent: number) => void
    ): Promise<void> => {
      const portId = `port_${Date.now()}`;
      let attachmentChunkCount: number | undefined;

      if (chunkedFile && userContext?.uid) {
        attachmentChunkCount = await saveUserFileChunks(
          userContext.uid,
          portId,
          chunkedFile,
          onProgress
        );
      }

      const newItem: PortfolioItem = {
        ...item,
        id: portId,
        date: formatThaiDate(),
        ...(attachmentChunkCount ? { attachmentChunkCount } : {}),
      };

      if (userContext?.uid) {
        await saveUserPersonalRecord(
          userContext.uid,
          'portfolio_item',
          newItem.id,
          stripUndefined(newItem as unknown as Record<string, unknown>),
          false
        );
      }

      setState((prev) => ({
        ...prev,
        portfolioItems: [newItem, ...prev.portfolioItems],
        accessLogs: appendAccessLog(
          prev,
          `เพิ่มผลงานลงแฟ้มสะสมผลงานดิจิทัล: ${item.title}`,
          'จัดเก็บผลงานและหลักฐานพัฒนาตนเอง'
        ),
      }));
    },
    [appendAccessLog, userContext?.uid]
  );

  const updatePortfolioItem = useCallback(
    async (
      itemId: string,
      updates: Partial<Omit<PortfolioItem, 'id'>>,
      options?: {
        chunkedFile?: File;
        onProgress?: (percent: number) => void;
        removeAttachment?: boolean;
      }
    ): Promise<void> => {
      let newChunkCount: number | undefined;
      if (userContext?.uid) {
        if (options?.chunkedFile) {
          await deleteUserFileChunks(userContext.uid, itemId).catch(() => undefined);
          newChunkCount = await saveUserFileChunks(
            userContext.uid,
            itemId,
            options.chunkedFile,
            options.onProgress
          );
        } else if (options?.removeAttachment || updates.attachmentDataUrl) {
          await deleteUserFileChunks(userContext.uid, itemId).catch(() => undefined);
        }
      }

      let persistedItem: PortfolioItem | null = null;
      setState((prev) => {
        const portfolioItems = prev.portfolioItems.map((it) => {
          if (it.id !== itemId) return it;
          const merged: PortfolioItem = { ...it, ...updates };
          if (newChunkCount !== undefined) {
            merged.attachmentChunkCount = newChunkCount;
            delete merged.attachmentDataUrl;
          } else if (options?.removeAttachment) {
            delete merged.attachmentDataUrl;
            delete merged.attachmentFileName;
            delete merged.attachmentMimeType;
            delete merged.attachmentSizeBytes;
            delete merged.attachmentChunkCount;
          } else if (updates.attachmentDataUrl) {
            delete merged.attachmentChunkCount;
          }
          persistedItem = merged;
          return merged;
        });

        return {
          ...prev,
          portfolioItems,
          accessLogs: appendAccessLog(
            prev,
            `แก้ไขผลงานในแฟ้มดิจิทัล: ${persistedItem ? persistedItem.title : itemId}`,
            'ปรับปรุงรายละเอียดหรือไฟล์ผลงาน'
          ),
        };
      });

      if (persistedItem && userContext?.uid) {
        await upsertUserPersonalRecord(
          userContext.uid,
          'portfolio_item',
          itemId,
          stripUndefined(persistedItem as unknown as Record<string, unknown>)
        );
      }
    },
    [appendAccessLog, userContext?.uid]
  );

  const deletePortfolioItem = useCallback(
    async (itemId: string): Promise<void> => {
      if (userContext?.uid) {
        await deleteUserPersonalRecord(userContext.uid, itemId, true);
      }
      setState((prev) => {
        const target = prev.portfolioItems.find((it) => it.id === itemId);
        return {
          ...prev,
          portfolioItems: prev.portfolioItems.filter((it) => it.id !== itemId),
          accessLogs: appendAccessLog(
            prev,
            `ลบผลงานจากแฟ้มดิจิทัล: ${target?.title || itemId}`,
            'จัดการรายการผลงานในแฟ้มสะสมผลงาน'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const loadPortfolioAttachmentBlobUrl = useCallback(
    async (item: PortfolioItem): Promise<string | null> => {
      if (item.attachmentDataUrl) {
        return item.attachmentDataUrl;
      }
      if (item.attachmentChunkCount && item.attachmentChunkCount > 0 && userContext?.uid) {
        const inferredMime =
          item.attachmentFileName?.toLowerCase().endsWith('.pdf') &&
          (!item.attachmentMimeType || item.attachmentMimeType === 'application/octet-stream')
            ? 'application/pdf'
            : item.attachmentMimeType || 'application/octet-stream';
        return loadUserFileAsBlobUrl(userContext.uid, item.id, inferredMime);
      }
      return null;
    },
    [userContext?.uid]
  );

  const addCertificate = useCallback(
    (cert: Omit<CertificateItem, 'id'>) => {
      const newCert: CertificateItem = {
        ...cert,
        id: `cert_${Date.now()}`,
        date: cert.date.trim() || formatThaiDate(),
      };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'certificate',
          newCert.id,
          stripUndefined(newCert as unknown as Record<string, unknown>),
          false
        ).catch((e) => console.error(e));
      }
      setState((prev) => ({
        ...prev,
        certificates: [newCert, ...prev.certificates],
        accessLogs: appendAccessLog(
          prev,
          `เพิ่มเกียรติบัตรภายนอก: ${cert.title}`,
          'จัดเก็บหลักฐานการอบรมและพัฒนาตนเองใน Growth Passport'
        ),
      }));
    },
    [appendAccessLog, userContext?.uid]
  );

  const updateCertificate = useCallback(
    (certId: string, updates: Partial<Omit<CertificateItem, 'id'>>) => {
      setState((prev) => {
        let updatedCert: CertificateItem | null = null;
        const certificates = prev.certificates.map((c) => {
          if (c.id !== certId) return c;
          const merged: CertificateItem = { ...c, ...updates };
          if (updates.imageDataUrl === undefined && 'imageDataUrl' in updates) {
            delete merged.imageDataUrl;
          }
          if (updates.pdfDataUrl === undefined && 'pdfDataUrl' in updates) {
            delete merged.pdfDataUrl;
            delete merged.pdfFileName;
          }
          updatedCert = merged;
          return merged;
        });

        if (updatedCert && userContext?.uid) {
          upsertUserPersonalRecord(
            userContext.uid,
            'certificate',
            certId,
            stripUndefined(updatedCert as unknown as Record<string, unknown>)
          ).catch((e) => console.error(e));
        }

        return {
          ...prev,
          certificates,
          accessLogs: appendAccessLog(
            prev,
            `แก้ไขเกียรติบัตร: ${updatedCert ? (updatedCert as CertificateItem).title : certId}`,
            'ปรับปรุงข้อมูลเกียรติบัตรใน Growth Passport'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const deleteCertificate = useCallback(
    (certId: string) => {
      setState((prev) => {
        const target = prev.certificates.find((c) => c.id === certId);
        if (userContext?.uid) {
          deleteUserPersonalRecord(userContext.uid, certId).catch((e) => console.error(e));
        }
        return {
          ...prev,
          certificates: prev.certificates.filter((c) => c.id !== certId),
          accessLogs: appendAccessLog(
            prev,
            `ลบเกียรติบัตร: ${target?.title || certId}`,
            'จัดการรายการเกียรติบัตรใน Growth Passport'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addAiMessages = useCallback((messages: AiChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      aiMessages: [...prev.aiMessages, ...messages],
    }));
  }, []);

  const deleteAiMessage = useCallback((messageId: string) => {
    setState((prev) => ({
      ...prev,
      aiMessages: prev.aiMessages.filter((m) => m.id !== messageId),
    }));
  }, []);

  const updatePrivacySetting = useCallback(
    (key: keyof PrivacyConsentSettings, value: boolean) => {
      setState((prev) => ({
        ...prev,
        privacy: {
          ...prev.privacy,
          [key]: value,
        },
        accessLogs: appendAccessLog(
          prev,
          `ปรับการตั้งค่าความเป็นส่วนตัว PDPA (${key})`,
          'จัดการความยินยอมและสิทธิ์การเข้าถึงข้อมูล'
        ),
      }));
    },
    [appendAccessLog]
  );

  const updateSynthesizedReport = useCallback(
    (note: string) => {
      setState((prev) => ({
        ...prev,
        synthesizedReportNote: note,
      }));
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'report_note',
          'report_main',
          { note },
          false
        ).catch((e) => console.error(e));
      }
    },
    [userContext?.uid]
  );

  const resetDemoData = useCallback(() => {
    if (!userContext) return;
    const clean = createCleanUserState(
      userContext.role,
      userContext.schoolName,
      userContext.displayName
    );
    clean.plcPosts = loadSharedLocalPlc();
    setState(clean);
  }, [userContext]);

  const refreshSharedPlc = useCallback(async () => {
    try {
      const remotePlcPosts = await loadSharedPlcPosts();
      setState((prev) => {
        const remoteMap = new Map(remotePlcPosts.map((p) => [p.id, p]));
        const localSeed = SHARED_PLC_POSTS.filter((sp) => !remoteMap.has(sp.id));
        const combined = [...remotePlcPosts, ...localSeed].map((post) => {
          const existing = prev.plcPosts.find((ep) => ep.id === post.id);
          return existing
            ? {
                ...post,
                likes: Math.max(post.likes, existing.likes),
                likedByMe: existing.likedByMe,
                savedByMe: existing.savedByMe,
                comments: existing.comments.length > 0 ? existing.comments : post.comments,
              }
            : post;
        });
        saveSharedLocalPlc(combined);
        return { ...prev, plcPosts: combined };
      });
    } catch (err) {
      console.error('Failed to refresh shared PLC posts:', err);
    }
  }, []);

  return {
    state,
    loadingRecords,
    supervisors,
    loadingSupervisors,
    refreshSupervisors,
    teachers,
    loadingTeachers,
    refreshTeachers,
    setRole,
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
    updateSynthesizedReport,
    resetDemoData,
    refreshSharedPlc,
  };
}
