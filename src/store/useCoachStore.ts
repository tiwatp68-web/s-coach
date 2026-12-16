import { useState, useEffect, useCallback } from 'react';
import {
  ScoachState,
  UserRole,
  GrowthGoal,
  TeachingLog,
  SupervisionPlan,
  CoachingRecord,
  PlcPost,
  PortfolioItem,
  AiChatMessage,
  PrivacyConsentSettings,
  TeacherSummaryForSupervisor,
} from '../types';
import {
  SHARED_PLC_POSTS,
  createCleanUserState,
  ROLE_PROFILES,
} from '../data/initialState';
import {
  loadUserPersonalRecords,
  saveUserPersonalRecord,
  upsertUserPersonalRecord,
  loadSharedPlcPosts,
  createSharedPlcPost,
} from '../firebase';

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
  role: UserRole;
}

export function useCoachStore(userContext: StoreUserContext | null) {
  const [state, setState] = useState<ScoachState>(() =>
    createCleanUserState('teacher', 'โรงเรียนของคุณ', 'ผู้ใช้งาน')
  );
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Sync user context & load clean-slate personal records + shared PLC posts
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

    Promise.all([
      loadUserPersonalRecords(userContext.uid),
      loadSharedPlcPosts(),
    ])
      .then(([records, remotePlcPosts]) => {
        if (!active) return;

        const goals: GrowthGoal[] = [];
        const teachingLogs: TeachingLog[] = [];
        const supervisionPlans: SupervisionPlan[] = [];
        const coachingRecords: CoachingRecord[] = [];
        const portfolioItems: PortfolioItem[] = [];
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
            coachingRecords.push(p as unknown as CoachingRecord);
          } else if (rec.recordType === 'portfolio_item') {
            portfolioItems.push(p as unknown as PortfolioItem);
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

        // Build supervised teachers dynamically from the supervisor's saved coaching records
        const teacherMap = new Map<string, TeacherSummaryForSupervisor>();
        for (const cr of coachingRecords) {
          if (!teacherMap.has(cr.teacherName)) {
            teacherMap.set(cr.teacherName, {
              id: `sup-${cr.teacherName}`,
              name: cr.teacherName,
              school: cr.schoolName,
              subject: 'ร่วมพัฒนาการจัดการเรียนรู้',
              focusGoal: cr.topic,
              progressPercent: cr.status === 'บันทึกแล้ว' ? 50 : 25,
              lastCoachingDate: cr.date,
              supportNeed: cr.sharedAgreement,
            });
          }
        }

        // Merge shared local PLC posts + Firestore remote PLC posts (deduped by id)
        const localPlc = loadSharedLocalPlc();
        const mergedMap = new Map<string, PlcPost>();
        for (const rp of remotePlcPosts) mergedMap.set(rp.id, rp);
        for (const lp of localPlc) {
          if (!mergedMap.has(lp.id)) {
            mergedMap.set(lp.id, lp);
          } else {
            // Preserve local likes/comments on shared posts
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
          goals,
          teachingLogs,
          supervisionPlans,
          coachingRecords,
          portfolioItems,
          supervisedTeachers: Array.from(teacherMap.values()),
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
    };
  }, [userContext?.uid, userContext?.schoolName, userContext?.displayName]);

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

  const toggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      setState((prev) => {
        let updatedGoal: GrowthGoal | null = null;
        const goals = prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          updatedGoal = {
            ...g,
            updatedAt: formatThaiDate(),
            milestones: g.milestones.map((m) =>
              m.id === milestoneId ? { ...m, completed: !m.completed } : m
            ),
          };
          return updatedGoal;
        });

        if (updatedGoal && userContext?.uid) {
          saveUserPersonalRecord(
            userContext.uid,
            'goal',
            goalId,
            updatedGoal as unknown as Record<string, unknown>,
            true
          ).catch((e) => console.error(e));
        }

        return {
          ...prev,
          goals,
          accessLogs: appendAccessLog(
            prev,
            'อัปเดตความก้าวหน้าเป้าหมายพัฒนาตนเอง',
            'ติดตามการเติบโตของครู (Growth Space)'
          ),
        };
      });
    },
    [appendAccessLog, userContext?.uid]
  );

  const addGoal = useCallback(
    (goal: Omit<GrowthGoal, 'id' | 'updatedAt'>) => {
      const newGoal: GrowthGoal = {
        ...goal,
        id: `goal_${Date.now()}`,
        updatedAt: formatThaiDate(),
      };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'goal',
          newGoal.id,
          newGoal as unknown as Record<string, unknown>,
          false
        ).catch((e) => console.error(e));
      }
      setState((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals],
        accessLogs: appendAccessLog(
          prev,
          `ตั้งเป้าหมายการพัฒนาใหม่: ${goal.title}`,
          'วางแผนพัฒนาตนเองร่วมกับ ศน.'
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
          newLog as unknown as Record<string, unknown>,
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

  const addSupervisionPlan = useCallback(
    (plan: Omit<SupervisionPlan, 'id'>) => {
      const newPlan: SupervisionPlan = { ...plan, id: `plan_${Date.now()}` };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'supervision_plan',
          newPlan.id,
          newPlan as unknown as Record<string, unknown>,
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

  const addCoachingRecord = useCallback(
    (record: Omit<CoachingRecord, 'id'>) => {
      const newRecord: CoachingRecord = { ...record, id: `coach_${Date.now()}` };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'coaching_record',
          newRecord.id,
          newRecord as unknown as Record<string, unknown>,
          false
        ).catch((e) => console.error(e));
      }
      setState((prev) => {
        const existingIdx = prev.supervisedTeachers.findIndex(
          (t) => t.name === newRecord.teacherName
        );
        const teacherEntry: TeacherSummaryForSupervisor = {
          id: `sup-${newRecord.teacherName}`,
          name: newRecord.teacherName,
          school: newRecord.schoolName,
          subject: 'ร่วมพัฒนาการจัดการเรียนรู้',
          focusGoal: newRecord.topic,
          progressPercent: newRecord.status === 'บันทึกแล้ว' ? 50 : 25,
          lastCoachingDate: newRecord.date,
          supportNeed: newRecord.sharedAgreement,
        };
        const updatedTeachers =
          existingIdx >= 0
            ? prev.supervisedTeachers.map((t, i) => (i === existingIdx ? teacherEntry : t))
            : [teacherEntry, ...prev.supervisedTeachers];

        return {
          ...prev,
          coachingRecords: [newRecord, ...prev.coachingRecords],
          supervisedTeachers: updatedTeachers,
          accessLogs: appendAccessLog(
            prev,
            `บันทึกกิจกรรม Coaching: ${record.topic}`,
            'สนับสนุนและสะท้อนคิดร่วมกับครู'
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
    [userContext?.displayName]
  );

  const addPortfolioItem = useCallback(
    (item: Omit<PortfolioItem, 'id' | 'date'>) => {
      const newItem: PortfolioItem = {
        ...item,
        id: `port_${Date.now()}`,
        date: formatThaiDate(),
      };
      if (userContext?.uid) {
        saveUserPersonalRecord(
          userContext.uid,
          'portfolio_item',
          newItem.id,
          newItem as unknown as Record<string, unknown>,
          false
        ).catch((e) => console.error(e));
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

  const addAiMessages = useCallback((messages: AiChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      aiMessages: [...prev.aiMessages, ...messages],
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
    setRole,
    toggleMilestone,
    addGoal,
    addTeachingLog,
    addSupervisionPlan,
    addCoachingRecord,
    addPlcPost,
    toggleLikePlcPost,
    toggleSavePlcPost,
    addPlcComment,
    addPortfolioItem,
    addAiMessages,
    updatePrivacySetting,
    updateSynthesizedReport,
    resetDemoData,
    refreshSharedPlc,
  };
}
