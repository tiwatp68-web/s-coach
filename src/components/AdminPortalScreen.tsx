import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Shield,
  Users,
  Database,
  MessageSquare,
  UserPlus,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  KeyRound,
  Lock,
  Mail,
  ArrowLeftRight,
} from 'lucide-react';
import {
  AdminEmailRecord,
  LoginPersona,
  PersonalRecordType,
  PRIMARY_ADMIN_EMAIL,
  StoredPersonalRecord,
  UserWorkspaceProfile,
  adminAddAdminEmail,
  adminBackfillSupervisorDirectory,
  adminDeleteAdminEmail,
  adminDeletePersonalRecord,
  adminDeletePlcPost,
  adminDeleteUserProfile,
  adminListAdminEmails,
  adminListAllPersonalRecords,
  adminListUsers,
  adminSaveUserProfile,
  adminUpdatePlcPost,
  adminUpdateUserPersona,
  createSharedPlcPost,
  loadSharedPlcPosts,
  saveUserPersonalRecord,
} from '../firebase';
import { PlcPost, SUBJECT_GROUPS, SUPERVISOR_ALL_SUBJECT_GROUP } from '../types';

type AdminTab = 'users' | 'records' | 'plc' | 'admins';

const PLC_GROUPS = [
  'ภาษาไทย',
  'คณิตศาสตร์',
  'วิทยาศาสตร์และเทคโนโลยี',
  'สังคมศึกษา ศาสนา และวัฒนธรรม',
  'สุขศึกษาและพลศึกษา',
  'ศิลปะ',
  'การงานอาชีพ',
  'ภาษาต่างประเทศ',
  'อื่นๆ',
];

const RECORD_TYPE_LABELS: Record<PersonalRecordType, string> = {
  goal: 'เป้าหมายพัฒนาครู',
  teaching_log: 'บันทึกการสอน',
  supervision_plan: 'แผนการนิเทศ',
  coaching_record: 'บันทึก Coaching',
  portfolio_item: 'ผลงานในแฟ้มดิจิทัล',
  certificate: 'เกียรติบัตรภายนอก',
  report_note: 'บันทึกสรุป',
  plc_bookmark: 'รายการที่บันทึกจาก PLC',
};

const PERSONA_LABELS: Record<LoginPersona, string> = {
  teacher: 'ครูผู้สอน',
  supervisor: 'ศึกษานิเทศก์',
  admin: 'ผู้ดูแลระบบ (Admin)',
};

function getRecordTitle(rec: StoredPersonalRecord): string {
  const p = rec.payload;
  return (
    (typeof p.title === 'string' && p.title) ||
    (typeof p.topic === 'string' && p.topic) ||
    (typeof p.teacherName === 'string' && `Coaching: ${p.teacherName}`) ||
    (Array.isArray(p.postIds) && `บันทึกโพสต์ PLC (${p.postIds.length} รายการ)`) ||
    rec.id
  );
}

function getRecordSubtitle(rec: StoredPersonalRecord): string {
  const p = rec.payload;
  if (rec.recordType === 'goal') {
    return `${String(p.subject || '')} · ${String(p.description || '')}`.trim();
  }
  if (rec.recordType === 'teaching_log') {
    return `${String(p.subject || '')} ${String(p.grade || '')} · ${String(p.whatWorked || '')}`.trim();
  }
  if (rec.recordType === 'supervision_plan') {
    return `${String(p.targetGroup || '')} · ${String(p.status || '')}`.trim();
  }
  if (rec.recordType === 'coaching_record') {
    return `${String(p.schoolName || '')} · ${String(p.format || '')} · ${String(p.sharedAgreement || '')}`.trim();
  }
  if (rec.recordType === 'portfolio_item') {
    return `${String(p.category || '')} · ${String(p.note || '')}`.trim();
  }
  if (rec.recordType === 'certificate') {
    return `${String(p.issuer || '')} · ${String(p.hours || 0)} ชั่วโมง · ${String(p.date || '')}`.trim();
  }
  return JSON.stringify(p).slice(0, 120);
}

interface AdminPortalScreenProps {
  currentAdminUid: string;
  currentAdminEmail: string;
  currentAdminName: string;
  onRefreshSharedPlc?: () => Promise<void> | void;
  onLockAdmin?: () => void;
}

export const AdminPortalScreen: React.FC<AdminPortalScreenProps> = ({
  currentAdminUid,
  currentAdminEmail,
  currentAdminName,
  onRefreshSharedPlc,
  onLockAdmin,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Data collections
  const [users, setUsers] = useState<UserWorkspaceProfile[]>([]);
  const [records, setRecords] = useState<StoredPersonalRecord[]>([]);
  const [plcPosts, setPlcPosts] = useState<PlcPost[]>([]);
  const [adminEmails, setAdminEmails] = useState<AdminEmailRecord[]>([]);

  // User form modal/panel & filter
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | LoginPersona>('all');
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);
  const [userUidInput, setUserUidInput] = useState('');
  const [userNameInput, setUserNameInput] = useState('');
  const [userEmailInput, setUserEmailInput] = useState('');
  const [userSchoolInput, setUserSchoolInput] = useState('');
  const [userSubjectInput, setUserSubjectInput] = useState('');
  const [userPersonaInput, setUserPersonaInput] = useState<LoginPersona>('teacher');
  const [switchingUid, setSwitchingUid] = useState<string | null>(null);

  // Record filter & add form
  const [recordTypeFilter, setRecordTypeFilter] = useState<string>('all');
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [recOwnerUid, setRecOwnerUid] = useState('');
  const [recType, setRecType] = useState<PersonalRecordType>('goal');
  const [recTitle, setRecTitle] = useState('');
  const [recDetail, setRecDetail] = useState('');
  const [recSubject, setRecSubject] = useState('');

  // PLC create/edit form
  const [showPlcForm, setShowPlcForm] = useState(false);
  const [editingPlcId, setEditingPlcId] = useState<string | null>(null);
  const [plcTitle, setPlcTitle] = useState('');
  const [plcGroup, setPlcGroup] = useState('วิทยาศาสตร์และเทคโนโลยี');
  const [plcCategory, setPlcCategory] = useState<PlcPost['category']>('แบ่งปันแผนการสอน');
  const [plcSummary, setPlcSummary] = useState('');
  const [plcSchool, setPlcSchool] = useState('ศูนย์บริหารจัดการระบบ S-COACH AI');

  // Admin email add form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');

  // Confirm delete inline state
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const [loadedUsers, loadedRecords, loadedPlc, loadedAdmins] = await Promise.all([
        adminListUsers(),
        adminListAllPersonalRecords(),
        loadSharedPlcPosts(),
        adminListAdminEmails(),
      ]);
      setUsers(loadedUsers);
      setRecords(loadedRecords);
      setPlcPosts(loadedPlc);
      setAdminEmails(loadedAdmins);
      adminBackfillSupervisorDirectory(loadedUsers).catch(() => undefined);
      if (loadedUsers.length > 0 && !recOwnerUid) {
        setRecOwnerUid(loadedUsers[0].uid);
      }
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text:
          err instanceof Error
            ? `ไม่สามารถโหลดข้อมูลแอดมินได้: ${err.message}`
            : 'ไม่สามารถโหลดข้อมูลแอดมินได้',
      });
    } finally {
      setLoading(false);
    }
  }, [recOwnerUid]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const userNameMap = useMemo(() => {
    const map = new Map<string, UserWorkspaceProfile>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  const userStats = useMemo(() => {
    let teachers = 0;
    let supervisors = 0;
    let admins = 0;
    for (const u of users) {
      if (u.persona === 'teacher') teachers += 1;
      else if (u.persona === 'supervisor') supervisors += 1;
      else if (u.persona === 'admin') admins += 1;
    }
    return {
      total: users.length,
      teachers,
      supervisors,
      admins,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.persona !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.schoolName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userRoleFilter, searchQuery]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (recordTypeFilter !== 'all' && r.recordType !== recordTypeFilter) return false;
      if (!q) return true;
      const owner = userNameMap.get(r.ownerUid);
      return (
        getRecordTitle(r).toLowerCase().includes(q) ||
        getRecordSubtitle(r).toLowerCase().includes(q) ||
        (owner?.displayName || '').toLowerCase().includes(q) ||
        r.ownerUid.toLowerCase().includes(q)
      );
    });
  }, [records, recordTypeFilter, searchQuery, userNameMap]);

  const filteredPlc = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return plcPosts;
    return plcPosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.school.toLowerCase().includes(q) ||
        p.group.toLowerCase().includes(q)
    );
  }, [plcPosts, searchQuery]);

  /* ---------------- Handlers: Users ---------------- */
  const openCreateUser = () => {
    setEditingUserUid(null);
    setUserUidInput(`usr_${Date.now()}`);
    setUserNameInput('');
    setUserEmailInput('');
    setUserSchoolInput('');
    setUserSubjectInput('');
    setUserPersonaInput('teacher');
    setShowUserForm(true);
  };

  const openEditUser = (u: UserWorkspaceProfile) => {
    setEditingUserUid(u.uid);
    setUserUidInput(u.uid);
    setUserNameInput(u.displayName);
    setUserEmailInput(u.email || '');
    setUserSchoolInput(u.schoolName);
    setUserSubjectInput(u.subjectGroup || '');
    setUserPersonaInput(u.persona);
    setShowUserForm(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUidInput.trim() || !userNameInput.trim() || !userSchoolInput.trim()) return;
    try {
      const targetProfile: UserWorkspaceProfile = {
        uid: userUidInput.trim(),
        displayName: userNameInput.trim(),
        schoolName: userSchoolInput.trim(),
        subjectGroup: userSubjectInput.trim(),
        persona: userPersonaInput,
        email: userEmailInput.trim().toLowerCase(),
        photoURL: editingUserUid ? userNameMap.get(editingUserUid)?.photoURL || '' : '',
      };
      await adminSaveUserProfile(targetProfile, !editingUserUid);
      setStatusMessage({
        type: 'ok',
        text: editingUserUid ? 'อัปเดตข้อมูลสมาชิกเรียบร้อยแล้ว' : 'เพิ่มบัญชีสมาชิกใหม่เรียบร้อยแล้ว',
      });
      setShowUserForm(false);
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'บันทึกข้อมูลผู้ใช้ไม่สำเร็จ',
      });
    }
  };

  const handleQuickSwitchPersona = async (
    u: UserWorkspaceProfile,
    nextPersona: LoginPersona
  ) => {
    setSwitchingUid(u.uid);
    try {
      await adminUpdateUserPersona(u.uid, nextPersona);
      setStatusMessage({
        type: 'ok',
        text: `เปลี่ยนหมวดบัญชีของ "${u.displayName}" เป็น ${PERSONA_LABELS[nextPersona]} เรียบร้อยแล้ว`,
      });
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'เปลี่ยนหมวดบัญชีผู้ใช้ไม่สำเร็จ',
      });
    } finally {
      setSwitchingUid(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    try {
      await adminDeleteUserProfile(uid);
      setConfirmDeleteKey(null);
      setStatusMessage({ type: 'ok', text: 'ลบข้อมูลผู้ใช้ออกจากระบบแล้ว' });
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ลบข้อมูลผู้ใช้ไม่สำเร็จ',
      });
    }
  };

  /* ---------------- Handlers: Personal Records ---------------- */
  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUid = recOwnerUid.trim() || currentAdminUid;
    if (!recTitle.trim()) return;
    const recordId = `adm_${Date.now()}`;
    const todayLabel = new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    let payload: Record<string, unknown> = {};
    if (recType === 'goal') {
      payload = {
        id: recordId,
        title: recTitle.trim(),
        description: recDetail.trim() || 'เพิ่มโดยผู้ดูแลระบบ',
        subject: recSubject.trim() || 'ทั่วไป',
        coCreatedWith: currentAdminName,
        milestones: [{ id: 'm1', label: 'เริ่มต้นดำเนินการตามเป้าหมาย', completed: false }],
        updatedAt: todayLabel,
      };
    } else if (recType === 'teaching_log') {
      payload = {
        id: recordId,
        date: todayLabel,
        subject: recSubject.trim() || 'ทั่วไป',
        grade: 'ทุกระดับชั้น',
        topic: recTitle.trim(),
        method: 'Active Learning',
        engagementNote: 'บันทึกผ่านระบบแอดมิน',
        whatWorked: recDetail.trim() || 'การจัดการเรียนรู้เป็นไปด้วยดี',
        nextAdjustment: 'พัฒนาต่อเนื่อง',
      };
    } else if (recType === 'supervision_plan') {
      payload = {
        id: recordId,
        title: recTitle.trim(),
        targetGroup: recSubject.trim() || 'ครูผู้สอน',
        needIdentified: recDetail.trim() || 'พัฒนาการสอน',
        sharedGoal: recTitle.trim(),
        methods: ['Coaching & กัลยาณมิตร'],
        tools: 'แบบบันทึกการนิเทศ',
        period: todayLabel,
        status: 'วางแผนร่วมกัน',
      };
    } else if (recType === 'coaching_record') {
      const ownerProfile = userNameMap.get(targetUid);
      payload = {
        id: recordId,
        date: todayLabel,
        teacherName: ownerProfile?.displayName || 'ครูผู้สอน',
        schoolName: ownerProfile?.schoolName || 'สถานศึกษา',
        supervisorName: currentAdminName,
        format: 'สนทนาสะท้อนคิด',
        topic: recTitle.trim(),
        sharedAgreement: recDetail.trim() || 'ร่วมติดตามความก้าวหน้า',
        encouragementNote: 'เป็นกำลังใจในการพัฒนาการสอน',
        status: 'บันทึกแล้ว',
      };
    } else {
      payload = {
        id: recordId,
        title: recTitle.trim(),
        category: 'สื่อและนวัตกรรม',
        date: todayLabel,
        note: recDetail.trim() || 'เพิ่มโดยผู้ดูแลระบบ',
      };
    }

    try {
      await saveUserPersonalRecord(targetUid, recType, recordId, payload, false);
      setStatusMessage({ type: 'ok', text: 'เพิ่มข้อมูลบันทึกให้ผู้ใช้งานเรียบร้อยแล้ว' });
      setRecTitle('');
      setRecDetail('');
      setRecSubject('');
      setShowRecordForm(false);
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'เพิ่มข้อมูลบันทึกไม่สำเร็จ',
      });
    }
  };

  const handleDeleteRecord = async (ownerUid: string, recordId: string) => {
    try {
      await adminDeletePersonalRecord(ownerUid, recordId);
      setConfirmDeleteKey(null);
      setStatusMessage({ type: 'ok', text: 'ลบบันทึกออกจากฐานข้อมูลแล้ว' });
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ลบบันทึกไม่สำเร็จ',
      });
    }
  };

  /* ---------------- Handlers: PLC Posts ---------------- */
  const openCreatePlc = () => {
    setEditingPlcId(null);
    setPlcTitle('');
    setPlcGroup('วิทยาศาสตร์และเทคโนโลยี');
    setPlcCategory('แบ่งปันแผนการสอน');
    setPlcSummary('');
    setPlcSchool('ศูนย์บริหารจัดการระบบ S-COACH AI');
    setShowPlcForm(true);
  };

  const openEditPlc = (p: PlcPost) => {
    setEditingPlcId(p.id);
    setPlcTitle(p.title);
    setPlcGroup(p.group);
    setPlcCategory(p.category);
    setPlcSummary(p.summary);
    setPlcSchool(p.school);
    setShowPlcForm(true);
  };

  const handleSavePlc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plcTitle.trim() || !plcSummary.trim()) return;
    try {
      if (editingPlcId) {
        const existing = plcPosts.find((p) => p.id === editingPlcId);
        await adminUpdatePlcPost(editingPlcId, {
          title: plcTitle,
          summary: plcSummary,
          group: plcGroup,
          category: plcCategory,
          images: existing?.images || [],
          pdpaConfirmed: true,
        });
        setStatusMessage({ type: 'ok', text: 'แก้ไขโพสต์ในชุมชน PLC เรียบร้อยแล้ว' });
      } else {
        await createSharedPlcPost(currentAdminUid, {
          id: `plc_${Date.now()}`,
          author: `${currentAdminName} (Admin)`,
          school: plcSchool.trim() || 'ศูนย์บริหารจัดการระบบ S-COACH AI',
          group: plcGroup,
          category: plcCategory,
          title: plcTitle.trim(),
          summary: plcSummary.trim(),
          images: [],
          pdpaConfirmed: true,
        });
        setStatusMessage({ type: 'ok', text: 'เพิ่มโพสต์ใหม่ลงชุมชน PLC เรียบร้อยแล้ว' });
      }
      setShowPlcForm(false);
      await loadAllAdminData();
      await onRefreshSharedPlc?.();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'จัดการโพสต์ PLC ไม่สำเร็จ',
      });
    }
  };

  const handleDeletePlc = async (postId: string) => {
    try {
      await adminDeletePlcPost(postId);
      setConfirmDeleteKey(null);
      setStatusMessage({ type: 'ok', text: 'ลบโพสต์ออกจากชุมชน PLC แล้ว' });
      await loadAllAdminData();
      await onRefreshSharedPlc?.();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ลบโพสต์ PLC ไม่สำเร็จ',
      });
    }
  };

  /* ---------------- Handlers: Admin Accounts ---------------- */
  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newAdminEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setStatusMessage({ type: 'err', text: 'กรุณากรอกอีเมล Google ให้ถูกต้อง' });
      return;
    }
    try {
      await adminAddAdminEmail(email, newAdminLabel.trim() || 'ผู้ดูแลระบบ', currentAdminEmail);
      setNewAdminEmail('');
      setNewAdminLabel('');
      setStatusMessage({
        type: 'ok',
        text: `เพิ่มสิทธิ์ผู้ดูแลระบบให้บัญชี ${email} เรียบร้อยแล้ว สามารถล็อกอินในฐานะ Admin ได้ทันที`,
      });
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'เพิ่มบัญชีแอดมินไม่สำเร็จ',
      });
    }
  };

  const handleDeleteAdmin = async (email: string) => {
    try {
      await adminDeleteAdminEmail(email);
      setConfirmDeleteKey(null);
      setStatusMessage({ type: 'ok', text: `เพิกถอนสิทธิ์แอดมินของ ${email} แล้ว` });
      await loadAllAdminData();
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ลบบัญชีแอดมินไม่สำเร็จ',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Hero Header */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-sky-900 p-5 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-sky-200">
                Admin Management Console · {currentAdminEmail}
              </p>
              <h1 className="mt-0.5 text-xl sm:text-2xl font-bold">
                ศูนย์บริหารจัดการข้อมูลระบบ (Admin)
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-200">
                ดูข้อมูล เพิ่ม แก้ไข และลบบัญชีผู้ใช้งาน เอกสารพัฒนาวิชาชีพ โพสต์ชุมชน PLC และสิทธิ์แอดมินทั้งหมด
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAllAdminData}
              disabled={loading}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรชข้อมูลล่าสุด
            </button>
            {onLockAdmin && (
              <button
                type="button"
                onClick={onLockAdmin}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-950/50 hover:bg-slate-950/75 border border-white/15 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Lock className="w-4 h-4 text-sky-300" />
                ล็อกหน้าจอแอดมิน
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-xs text-sky-200">ลงทะเบียนทั้งหมด</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{userStats.total}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-xs text-sky-200">บัญชีครูผู้สอน</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{userStats.teachers}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-xs text-emerald-200">บัญชีศึกษานิเทศก์</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{userStats.supervisors}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-xs text-sky-200">โพสต์ PLC / เอกสาร</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {plcPosts.length} / {records.length}
            </p>
          </div>
        </div>
      </section>

      {statusMessage && (
        <div
          className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Admin Sub-Navigation Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'users' as AdminTab, label: `ผู้ใช้งาน (${users.length})`, icon: Users },
            { id: 'records' as AdminTab, label: `ข้อมูลบันทึก (${records.length})`, icon: Database },
            { id: 'plc' as AdminTab, label: `ชุมชน PLC (${plcPosts.length})`, icon: MessageSquare },
            { id: 'admins' as AdminTab, label: 'บัญชีแอดมิน', icon: KeyRound },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab !== 'admins' && (
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ อีเมล โรงเรียน หัวข้อ..."
              className="w-full min-h-[42px] pl-9 pr-3.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        )}
      </div>

      {/* TAB 1: USERS */}
      {activeTab === 'users' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                สรุปยอดสมาชิกและจัดการบัญชีผู้ใช้งาน
              </h2>
              <p className="text-xs text-slate-500">
                ตรวจสอบจำนวนครู/ศึกษานิเทศก์ ดูอีเมลบัญชีที่สมัคร เปลี่ยนหมวดบทบาท แก้ไข เพิ่ม หรือลบบัญชีได้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateUser}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              เพิ่มบัญชีผู้ใช้งาน
            </button>
          </div>

          {/* Registered Account Summary & Interactive Role Filter Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                id: 'all' as const,
                label: 'บัญชีทั้งหมดที่ลงทะเบียน',
                count: userStats.total,
                activeStyle: 'bg-slate-900 text-white border-slate-900',
                idleStyle: 'bg-slate-50 text-slate-900 border-slate-200 hover:border-slate-300',
              },
              {
                id: 'teacher' as const,
                label: 'บัญชีครูผู้สอน',
                count: userStats.teachers,
                activeStyle: 'bg-sky-600 text-white border-sky-600',
                idleStyle: 'bg-sky-50/70 text-sky-900 border-sky-200 hover:border-sky-300',
              },
              {
                id: 'supervisor' as const,
                label: 'บัญชีศึกษานิเทศก์',
                count: userStats.supervisors,
                activeStyle: 'bg-emerald-600 text-white border-emerald-600',
                idleStyle: 'bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:border-emerald-300',
              },
              {
                id: 'admin' as const,
                label: 'บัญชีผู้ดูแลระบบ',
                count: userStats.admins,
                activeStyle: 'bg-slate-800 text-white border-slate-800',
                idleStyle: 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-300',
              },
            ].map((card) => {
              const isActive = userRoleFilter === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setUserRoleFilter(card.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    isActive ? card.activeStyle : card.idleStyle
                  }`}
                >
                  <p className={`text-xs font-medium ${isActive ? 'opacity-90' : 'text-slate-600'}`}>
                    {card.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">
                    {card.count}{' '}
                    <span className="text-xs font-normal opacity-80">บัญชี</span>
                  </p>
                </button>
              );
            })}
          </div>

          {showUserForm && (
            <form
              onSubmit={handleSaveUser}
              className="rounded-xl bg-slate-50 border border-sky-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">
                {editingUserUid ? 'แก้ไขข้อมูลและหมวดสมาชิก' : 'เพิ่มบัญชีสมาชิกผู้ใช้งานใหม่'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    รหัสผู้ใช้ (UID)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingUserUid)}
                    value={userUidInput}
                    onChange={(e) => setUserUidInput(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หมวด / บทบาทผู้ใช้งาน
                  </label>
                  <select
                    value={userPersonaInput}
                    onChange={(e) => setUserPersonaInput(e.target.value as LoginPersona)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="teacher">ครูผู้สอน</option>
                    <option value="supervisor">ศึกษานิเทศก์</option>
                    <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ชื่อ-นามสกุล *
                  </label>
                  <input
                    type="text"
                    required
                    value={userNameInput}
                    onChange={(e) => setUserNameInput(e.target.value)}
                    placeholder="เช่น ครูสมศรี ใจดี"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    อีเมลบัญชี Google ที่ใช้สมัคร
                  </label>
                  <input
                    type="email"
                    value={userEmailInput}
                    onChange={(e) => setUserEmailInput(e.target.value)}
                    placeholder="เช่น teacher@school.ac.th"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    โรงเรียน / หน่วยงาน *
                  </label>
                  <input
                    type="text"
                    required
                    value={userSchoolInput}
                    onChange={(e) => setUserSchoolInput(e.target.value)}
                    placeholder="เช่น โรงเรียนบ้านโนนสะอาด"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    กลุ่มสาระการเรียนรู้
                  </label>
                  <select
                    value={userSubjectInput}
                    onChange={(e) => setUserSubjectInput(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="">-- ยังไม่ระบุ --</option>
                    {userPersonaInput !== 'teacher' && (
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
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUserForm(false)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  บันทึกข้อมูลสมาชิก
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                ไม่พบข้อมูลบัญชีสมาชิกในหมวดหมู่ที่เลือก
              </p>
            ) : (
              filteredUsers.map((u) => {
                const delKey = `user:${u.uid}`;
                const nextQuickRole: LoginPersona | null =
                  u.persona === 'teacher'
                    ? 'supervisor'
                    : u.persona === 'supervisor'
                      ? 'teacher'
                      : null;

                return (
                  <div
                    key={u.uid}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {u.photoURL ? (
                        <img
                          src={u.photoURL}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 mt-0.5"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-sky-100 text-sky-700 font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                          {u.displayName.slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 truncate">{u.displayName}</p>
                          <span
                            className={`text-xs font-semibold ${
                              u.persona === 'supervisor'
                                ? 'text-emerald-700'
                                : u.persona === 'admin'
                                  ? 'text-slate-700'
                                  : 'text-sky-700'
                            }`}
                          >
                            {PERSONA_LABELS[u.persona]}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 flex items-center gap-1.5 truncate">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {u.email ? u.email : 'ยังไม่ได้บันทึกอีเมลบัญชี'}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {u.schoolName}
                          {u.subjectGroup ? ` · กลุ่มสาระฯ ${u.subjectGroup}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono truncate">UID: {u.uid}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {nextQuickRole && (
                        <button
                          type="button"
                          disabled={switchingUid === u.uid}
                          onClick={() => handleQuickSwitchPersona(u, nextQuickRole)}
                          className="min-h-[38px] px-3 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          {nextQuickRole === 'supervisor'
                            ? 'เปลี่ยนเป็น ศึกษานิเทศก์'
                            : 'เปลี่ยนเป็น ครูผู้สอน'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="min-h-[38px] px-3 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        แก้ไข
                      </button>

                      {u.uid !== currentAdminUid &&
                        (confirmDeleteKey === delKey ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.uid)}
                              className="min-h-[38px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(delKey)}
                            className="min-h-[38px] px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            ลบ
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: PERSONAL RECORDS */}
      {activeTab === 'records' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                เอกสารและบันทึกทั้งหมดของผู้ใช้งาน
              </h2>
              <p className="text-xs text-slate-500">
                ดู เพิ่ม และลบ เป้าหมาย บันทึกการสอน แผนนิเทศ Coaching และแฟ้มผลงานจากผู้ใช้ทุกคน
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRecordForm((v) => !v)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มข้อมูลบันทึกใหม่
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'goal', label: 'เป้าหมายพัฒนา' },
              { id: 'teaching_log', label: 'บันทึกการสอน' },
              { id: 'supervision_plan', label: 'แผนการนิเทศ' },
              { id: 'coaching_record', label: 'Coaching' },
              { id: 'portfolio_item', label: 'แฟ้มผลงาน' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRecordTypeFilter(f.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                  recordTypeFilter === f.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {showRecordForm && (
            <form
              onSubmit={handleCreateRecord}
              className="rounded-xl bg-slate-50 border border-sky-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">เพิ่มข้อมูลบันทึกให้ผู้ใช้งาน</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ผู้ใช้งานเจ้าของบันทึก
                  </label>
                  <select
                    value={recOwnerUid}
                    onChange={(e) => setRecOwnerUid(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    {users.length === 0 ? (
                      <option value={currentAdminUid}>{currentAdminName} (ตัวเอง)</option>
                    ) : (
                      users.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName} ({u.schoolName})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ประเภทข้อมูล</label>
                  <select
                    value={recType}
                    onChange={(e) => setRecType(e.target.value as PersonalRecordType)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="goal">เป้าหมายพัฒนาครู</option>
                    <option value="teaching_log">บันทึกการสอน</option>
                    <option value="supervision_plan">แผนการนิเทศ</option>
                    <option value="coaching_record">บันทึก Coaching</option>
                    <option value="portfolio_item">ผลงานในแฟ้มดิจิทัล</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    กลุ่มสาระ / กลุ่มเป้าหมาย
                  </label>
                  <input
                    type="text"
                    value={recSubject}
                    onChange={(e) => setRecSubject(e.target.value)}
                    placeholder="เช่น วิทยาศาสตร์ ป.5"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
              <input
                type="text"
                required
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="หัวข้อ / เรื่อง *"
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <textarea
                rows={2}
                value={recDetail}
                onChange={(e) => setRecDetail(e.target.value)}
                placeholder="รายละเอียดเพิ่มเติม..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecordForm(false)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  บันทึกเข้าระบบ
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {filteredRecords.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                ยังไม่มีบันทึกข้อมูลในหมวดหมู่นี้
              </p>
            ) : (
              filteredRecords.map((rec) => {
                const owner = userNameMap.get(rec.ownerUid);
                const delKey = `rec:${rec.ownerUid}:${rec.id}`;
                return (
                  <div
                    key={`${rec.ownerUid}-${rec.id}`}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-sky-700">
                          {RECORD_TYPE_LABELS[rec.recordType] || rec.recordType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600">
                          โดย {owner ? `${owner.displayName} (${owner.schoolName})` : rec.ownerUid}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{getRecordTitle(rec)}</p>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                        {getRecordSubtitle(rec)}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(rec.ownerUid, rec.id)}
                            className="min-h-[36px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                          >
                            ยืนยันลบ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="min-h-[36px] px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          ลบข้อมูล
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 3: PLC POSTS */}
      {activeTab === 'plc' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">จัดการโพสต์ในชุมชน PLC</h2>
              <p className="text-xs text-slate-500">
                สร้างโพสต์ประกาศ แก้ไขเนื้อหา กลุ่มสาระ หรือลบโพสต์ที่ไม่เหมาะสม/ผิดเงื่อนไข PDPA
              </p>
            </div>
            <button
              type="button"
              onClick={openCreatePlc}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มโพสต์ PLC
            </button>
          </div>

          {showPlcForm && (
            <form
              onSubmit={handleSavePlc}
              className="rounded-xl bg-slate-50 border border-sky-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">
                {editingPlcId ? 'แก้ไขโพสต์ PLC' : 'เพิ่มโพสต์ใหม่ในชุมชน PLC'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={plcGroup}
                  onChange={(e) => setPlcGroup(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  {PLC_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      กลุ่มสาระ: {g}
                    </option>
                  ))}
                </select>
                <select
                  value={plcCategory}
                  onChange={(e) => setPlcCategory(e.target.value as PlcPost['category'])}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <option value="แบ่งปันแผนการสอน">แบ่งปันแผนการสอน</option>
                  <option value="แลกเปลี่ยนนวัตกรรม">แลกเปลี่ยนนวัตกรรม</option>
                  <option value="ปรึกษาปัญหาการสอน">ปรึกษาปัญหาการสอน</option>
                  <option value="Best Practice">Best Practice</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={plcTitle}
                onChange={(e) => setPlcTitle(e.target.value)}
                placeholder="หัวข้อโพสต์ *"
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <textarea
                rows={3}
                required
                value={plcSummary}
                onChange={(e) => setPlcSummary(e.target.value)}
                placeholder="เนื้อหาโพสต์ *"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPlcForm(false)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  {editingPlcId ? 'บันทึกการแก้ไข' : 'เผยแพร่โพสต์'}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {filteredPlc.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                ยังไม่มีโพสต์ที่สร้างในฐานข้อมูล PLC
              </p>
            ) : (
              filteredPlc.map((post) => {
                const delKey = `plc:${post.id}`;
                return (
                  <div
                    key={post.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-sky-700">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600">{post.group}</span>
                        {post.images && post.images.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-medium">
                              แนบ {post.images.length} ภาพ (PDPA)
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{post.title}</p>
                      <p className="text-xs text-slate-500">
                        โดย {post.author} · {post.school}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{post.summary}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPlc(post)}
                        className="min-h-[36px] px-3 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        แก้ไข
                      </button>

                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeletePlc(post.id)}
                            className="min-h-[36px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                          >
                            ยืนยันลบ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="min-h-[36px] px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 4: ADMIN ACCOUNTS */}
      {activeTab === 'admins' && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">บัญชีผู้ดูแลระบบ (Admin Accounts)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ผู้ที่อยู่ในรายชื่อนี้สามารถเลือกเข้าสู่ระบบในฐานะ “ผู้ดูแลระบบ (Admin)” ด้วยบัญชี Google เพื่อจัดการข้อมูลทั้งหมดได้
            </p>
          </div>

          <form
            onSubmit={handleAddAdmin}
            className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
          >
            <p className="text-xs font-bold text-slate-800">เพิ่มบัญชี Google ให้เป็นผู้ดูแลระบบ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="อีเมลบัญชี Google เช่น admin@school.ac.th"
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={newAdminLabel}
                onChange={(e) => setNewAdminLabel(e.target.value)}
                placeholder="ชื่อ/ตำแหน่งผู้ดูแล เช่น ผู้ดูแลระบบเขตพื้นที่"
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                เพิ่มสิทธิ์แอดมิน
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100">
            {/* Primary bootstrapped admin always shown */}
            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">{PRIMARY_ADMIN_EMAIL}</p>
                <p className="text-xs text-sky-700 font-medium">
                  บัญชีผู้ดูแลระบบหลัก (Primary Admin · เชื่อมต่อสิทธิ์ถาวร)
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-700">เปิดใช้งานแล้ว</span>
            </div>

            {adminEmails
              .filter((a) => a.email !== PRIMARY_ADMIN_EMAIL)
              .map((admin) => {
                const delKey = `adm:${admin.email}`;
                return (
                  <div
                    key={admin.email}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{admin.email}</p>
                      <p className="text-xs text-slate-500">
                        {admin.label} · เพิ่มโดย {admin.addedBy}
                      </p>
                    </div>
                    <div>
                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmin(admin.email)}
                            className="min-h-[36px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                          >
                            ยืนยันเพิกถอน
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="min-h-[36px] px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          ถอนสิทธิ์
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
