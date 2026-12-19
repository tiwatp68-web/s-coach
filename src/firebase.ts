import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  query,
  where,
  limit,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CoachingAttachmentSlot,
  CoachingRecord,
  GoalEvidenceItem,
  GoalLinkedRecordRef,
  GoalLinkedSourceType,
  GoalProgressEntry,
  GoalProgressEntryType,
  GoalSubActivity,
  GrowthGoal,
  GrowthMilestone,
  MILESTONE_WORK_STATUS_OPTIONS,
  MilestoneWorkStatus,
  PdcaPhase,
  PlcPost,
  SUPERVISOR_FOLLOW_UP_STATUS_OPTIONS,
  SupervisorDirectoryEntry,
  SupervisorFollowUpStatus,
  SupervisorResultRecord,
  TeacherDirectoryEntry,
  TeacherPostSupervisionReflection,
} from './types';
import { isSafePlcImageDataUrl, MAX_PLC_IMAGES } from './utils/pdpaImage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export const PRIMARY_ADMIN_EMAIL = 'tiwat.p68@psru.ac.th';

export type LoginPersona = 'teacher' | 'supervisor' | 'admin';

export interface UserWorkspaceProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  persona: LoginPersona;
  schoolName: string;
  subjectGroup?: string;
  email?: string;
}

export interface AdminEmailRecord {
  email: string;
  label: string;
  addedBy: string;
}

export type PersonalRecordType =
  | 'goal'
  | 'teaching_log'
  | 'supervision_plan'
  | 'coaching_record'
  | 'portfolio_item'
  | 'certificate'
  | 'report_note'
  | 'plc_bookmark';

export interface StoredPersonalRecord {
  id: string;
  ownerUid: string;
  recordType: PersonalRecordType;
  payload: Record<string, unknown>;
}

export async function checkIsAuthorizedAdmin(
  uid: string,
  email?: string | null
): Promise<boolean> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL) return true;

  try {
    const uidSnap = await getDoc(doc(db, 'admins', uid));
    if (uidSnap.exists()) return true;
  } catch {
    // ignore and check email allowlist
  }

  if (normalizedEmail) {
    try {
      const emailSnap = await getDoc(doc(db, 'adminEmails', normalizedEmail));
      if (emailSnap.exists()) return true;
    } catch {
      // ignore
    }
  }

  return false;
}

export async function signInWithGoogleForPersona(
  persona: LoginPersona,
  schoolName: string,
  subjectGroup?: string
): Promise<{ user: User; profile: UserWorkspaceProfile }> {
  const effectiveSchool =
    persona === 'admin' && !schoolName.trim()
      ? 'ศูนย์บริหารจัดการระบบ S-COACH AI'
      : schoolName.trim().slice(0, 150);

  if (!effectiveSchool) {
    throw new Error('SCHOOL_NAME_REQUIRED');
  }

  const cleanSubject = (subjectGroup || '').trim().slice(0, 100);
  if ((persona === 'teacher' || persona === 'supervisor') && !cleanSubject) {
    throw new Error('SUBJECT_GROUP_REQUIRED');
  }

  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  if (persona === 'admin') {
    const allowed = await checkIsAuthorizedAdmin(user.uid, user.email);
    if (!allowed) {
      await signOut(auth);
      throw new Error('NOT_AUTHORIZED_ADMIN');
    }

    // Bootstrap UID & email registry entries for the primary admin
    if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) {
      try {
        const uidRef = doc(db, 'admins', user.uid);
        const uidSnap = await getDoc(uidRef);
        if (!uidSnap.exists()) {
          await setDoc(uidRef, {
            uid: user.uid,
            email: PRIMARY_ADMIN_EMAIL,
            label: user.displayName || 'ผู้ดูแลระบบหลัก',
            createdAt: serverTimestamp(),
          });
        }
        const emailRef = doc(db, 'adminEmails', PRIMARY_ADMIN_EMAIL);
        const emailSnap = await getDoc(emailRef);
        if (!emailSnap.exists()) {
          await setDoc(emailRef, {
            email: PRIMARY_ADMIN_EMAIL,
            label: user.displayName || 'ผู้ดูแลระบบหลัก',
            addedBy: PRIMARY_ADMIN_EMAIL,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Primary admin still works via email rule fallback
      }
    }
  }

  const profilePath = `users/${user.uid}`;
  const contactPath = `users/${user.uid}/private/contact`;
  const userDocRef = doc(db, 'users', user.uid);
  const contactDocRef = doc(db, 'users', user.uid, 'private', 'contact');

  const safeDisplayName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    'ผู้ใช้งาน S-COACH'
  ).slice(0, 120);
  const safeGooglePhotoUrl = (user.photoURL || '').slice(0, 500);

  let existingSnap;
  try {
    existingSnap = await getDoc(userDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const existingDisplayName =
    existingSnap && existingSnap.exists() && typeof existingSnap.data().displayName === 'string'
      ? (existingSnap.data().displayName as string).trim()
      : '';
  const effectiveDisplayName = (existingDisplayName || safeDisplayName).slice(0, 120);

  const existingPhotoUrl =
    existingSnap && existingSnap.exists() && typeof existingSnap.data().photoURL === 'string'
      ? (existingSnap.data().photoURL as string)
      : '';
  const effectivePhotoUrl = existingPhotoUrl.startsWith('data:image/')
    ? existingPhotoUrl
    : safeGooglePhotoUrl;

  const existingSubjectGroup =
    existingSnap && existingSnap.exists() && typeof existingSnap.data().subjectGroup === 'string'
      ? (existingSnap.data().subjectGroup as string)
      : '';
  const effectiveSubjectGroup =
    cleanSubject ||
    existingSubjectGroup ||
    (persona === 'admin' ? 'ทุกกลุ่มสาระการเรียนรู้ (นิเทศภาพรวม)' : '');

  try {
    if (existingSnap && existingSnap.exists()) {
      await updateDoc(userDocRef, {
        displayName: effectiveDisplayName,
        photoURL: effectivePhotoUrl,
        persona,
        schoolName: effectiveSchool,
        subjectGroup: effectiveSubjectGroup,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userDocRef, {
        uid: user.uid,
        displayName: effectiveDisplayName,
        photoURL: effectivePhotoUrl,
        persona,
        schoolName: effectiveSchool,
        subjectGroup: effectiveSubjectGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  if (user.email) {
    try {
      await setDoc(
        contactDocRef,
        {
          uid: user.uid,
          email: user.email.slice(0, 254),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, contactPath);
    }
  }

  const syncedProfile: UserWorkspaceProfile = {
    uid: user.uid,
    displayName: effectiveDisplayName,
    photoURL: effectivePhotoUrl,
    persona,
    schoolName: effectiveSchool,
    subjectGroup: effectiveSubjectGroup,
  };

  // Keep registered supervisor/admin and teacher directories synchronized
  try {
    await Promise.all([
      syncSupervisorDirectoryEntry(syncedProfile),
      syncTeacherDirectoryEntry(syncedProfile),
    ]);
  } catch (err) {
    console.warn('Member directory sync skipped:', err);
  }

  return {
    user,
    profile: syncedProfile,
  };
}

function sanitizeProfilePhotoUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.length <= 500) return trimmed;
  if (isSafePlcImageDataUrl(trimmed)) return trimmed;
  return url.trim().slice(0, 500);
}

export async function updateUserProfilePhoto(
  uid: string,
  photoURL: string
): Promise<string> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  const safePhotoUrl = sanitizeProfilePhotoUrl(photoURL);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      photoURL: safePhotoUrl,
      updatedAt: serverTimestamp(),
    });
    return safePhotoUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserSubjectGroup(
  uid: string,
  subjectGroup: string
): Promise<string> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  const cleanSubject = subjectGroup.trim().slice(0, 100);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      subjectGroup: cleanSubject,
      updatedAt: serverTimestamp(),
    });
    const updatedProfile = await fetchUserWorkspaceProfile(safeUid).catch(() => null);
    if (updatedProfile) {
      await Promise.all([
        syncSupervisorDirectoryEntry({ ...updatedProfile, subjectGroup: cleanSubject }).catch(
          () => undefined
        ),
        syncTeacherDirectoryEntry({ ...updatedProfile, subjectGroup: cleanSubject }).catch(
          () => undefined
        ),
      ]);
    }
    return cleanSubject;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserDisplayName(
  uid: string,
  displayName: string
): Promise<string> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  const cleanName = displayName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('กรุณากรอกชื่อผู้ใช้งานอย่างน้อย 1 ตัวอักษร');
  }
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
    const updatedProfile = await fetchUserWorkspaceProfile(safeUid).catch(() => null);
    if (updatedProfile) {
      await Promise.all([
        syncSupervisorDirectoryEntry({ ...updatedProfile, displayName: cleanName }).catch(
          () => undefined
        ),
        syncTeacherDirectoryEntry({ ...updatedProfile, displayName: cleanName }).catch(
          () => undefined
        ),
      ]);
    }
    return cleanName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserWorkspaceProfile(
  uid: string
): Promise<UserWorkspaceProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawPersona = data.persona as string;
    const persona: LoginPersona =
      rawPersona === 'admin'
        ? 'admin'
        : rawPersona === 'supervisor'
          ? 'supervisor'
          : 'teacher';
    return {
      uid: data.uid as string,
      displayName: data.displayName as string,
      photoURL: (data.photoURL as string) || '',
      persona,
      schoolName: (data.schoolName as string) || '',
      subjectGroup: typeof data.subjectGroup === 'string' ? data.subjectGroup : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadUserPersonalRecords(
  uid: string
): Promise<StoredPersonalRecord[]> {
  const path = `users/${uid}/records`;
  try {
    const q = query(
      collection(db, 'users', uid, 'records'),
      where('ownerUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id as string,
        ownerUid: data.ownerUid as string,
        recordType: data.recordType as PersonalRecordType,
        payload: (data.payload as Record<string, unknown>) || {},
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserPersonalRecord(
  uid: string,
  recordType: PersonalRecordType,
  id: string,
  payload: Record<string, unknown>,
  isUpdate = false
): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/records/${safeId}`;
  const docRef = doc(db, 'users', uid, 'records', safeId);

  try {
    if (isUpdate) {
      await updateDoc(docRef, {
        payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: safeId,
        ownerUid: uid,
        recordType,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertUserPersonalRecord(
  uid: string,
  recordType: PersonalRecordType,
  id: string,
  payload: Record<string, unknown>
): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/records/${safeId}`;
  const docRef = doc(db, 'users', uid, 'records', safeId);

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: safeId,
        ownerUid: uid,
        recordType,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserFileChunks(
  uid: string,
  fileId: string
): Promise<void> {
  const safeFileId = fileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/fileChunks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'fileChunks'),
      where('ownerUid', '==', uid),
      where('fileId', '==', safeFileId),
      limit(45)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    await Promise.all(
      snap.docs.map((d) =>
        deleteDoc(doc(db, 'users', uid, 'fileChunks', d.id)).catch(() => undefined)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteUserPersonalRecord(
  uid: string,
  recordId: string,
  deleteAssociatedChunks = false
): Promise<void> {
  const safeId = recordId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'records', safeId));
    if (deleteAssociatedChunks) {
      await deleteUserFileChunks(uid, safeId).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const PORTFOLIO_CHUNK_RAW_BYTES = 696321; // divisible by 3, ~680 KB raw -> ~928 KB base64 (< 1 MiB Firestore limit)
export const MAX_PORTFOLIO_CHUNKED_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function saveUserFileChunks(
  uid: string,
  fileId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<number> {
  const safeFileId = fileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(bytes.length / PORTFOLIO_CHUNK_RAW_BYTES));

  for (let idx = 0; idx < totalChunks; idx += 3) {
    const batchIndices = [idx, idx + 1, idx + 2].filter((n) => n < totalChunks);
    await Promise.all(
      batchIndices.map(async (chunkIndex) => {
        const start = chunkIndex * PORTFOLIO_CHUNK_RAW_BYTES;
        const end = Math.min(bytes.length, start + PORTFOLIO_CHUNK_RAW_BYTES);
        const chunkData = uint8ArrayToBase64(bytes.subarray(start, end));
        const chunkId = `${safeFileId}_c${chunkIndex}`;
        const path = `users/${uid}/fileChunks/${chunkId}`;
        try {
          await setDoc(doc(db, 'users', uid, 'fileChunks', chunkId), {
            id: chunkId,
            ownerUid: uid,
            fileId: safeFileId,
            chunkIndex,
            data: chunkData,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })
    );
    const done = Math.min(totalChunks, idx + 3);
    onProgress?.(Math.round((done / totalChunks) * 100));
  }

  return totalChunks;
}

export async function loadUserFileAsBlobUrl(
  uid: string,
  fileId: string,
  mimeType = 'application/octet-stream'
): Promise<string> {
  const safeFileId = fileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/fileChunks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'fileChunks'),
      where('ownerUid', '==', uid),
      where('fileId', '==', safeFileId),
      limit(45)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('ไม่พบข้อมูลไฟล์ในระบบ');
    }
    const sorted = snap.docs
      .map((d) => d.data() as { chunkIndex: number; data: string })
      .sort((a, b) => a.chunkIndex - b.chunkIndex);

    const parts = sorted.map((c) => base64ToUint8Array(c.data));
    const blob = new Blob(parts, { type: mimeType });
    return URL.createObjectURL(blob);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSharedPlcPosts(): Promise<PlcPost[]> {
  const path = 'plcPosts';
  try {
    const q = query(
      collection(db, 'plcPosts'),
      where('visibility', '==', 'community'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawImages = Array.isArray(data.images) ? data.images : [];
      const safeImages = rawImages
        .filter((img): img is string => isSafePlcImageDataUrl(img))
        .slice(0, MAX_PLC_IMAGES);

      return {
        id: data.id as string,
        authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
        author: data.author as string,
        school: data.school as string,
        group: data.group as string,
        category: data.category as PlcPost['category'],
        title: data.title as string,
        summary: data.summary as string,
        images: safeImages,
        pdpaConfirmed: Boolean(data.pdpaConfirmed),
        likes: 1,
        likedByMe: false,
        savedByMe: false,
        comments: [],
        createdAt: 'แบ่งปันล่าสุด',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedPlcPost(
  authorUid: string,
  post: Omit<PlcPost, 'likes' | 'likedByMe' | 'savedByMe' | 'comments' | 'createdAt'>
): Promise<void> {
  const safeId = post.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `plcPosts/${safeId}`;
  const safeImages = (post.images || [])
    .filter((img) => isSafePlcImageDataUrl(img))
    .slice(0, MAX_PLC_IMAGES);
  const pdpaConfirmed = safeImages.length > 0 ? Boolean(post.pdpaConfirmed) : Boolean(post.pdpaConfirmed ?? true);

  if (safeImages.length > 0 && !pdpaConfirmed) {
    throw new Error('PDPA_CONFIRMATION_REQUIRED');
  }

  try {
    await setDoc(doc(db, 'plcPosts', safeId), {
      id: safeId,
      authorUid,
      author: post.author.slice(0, 120),
      school: post.school.slice(0, 150),
      group: post.group.slice(0, 80),
      category: post.category,
      title: post.title.slice(0, 200),
      summary: post.summary.slice(0, 3000),
      images: safeImages,
      pdpaConfirmed,
      visibility: 'community',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserPlcPost(
  postId: string,
  updates: {
    title: string;
    summary: string;
    group: string;
    category: PlcPost['category'];
    images: string[];
    pdpaConfirmed: boolean;
  }
): Promise<void> {
  const safeId = postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `plcPosts/${safeId}`;
  const safeImages = updates.images.filter((img) => isSafePlcImageDataUrl(img)).slice(0, MAX_PLC_IMAGES);
  const pdpaConfirmed = safeImages.length > 0 ? Boolean(updates.pdpaConfirmed) : true;
  if (safeImages.length > 0 && !pdpaConfirmed) {
    throw new Error('PDPA_CONFIRMATION_REQUIRED');
  }
  try {
    const snap = await getDoc(doc(db, 'plcPosts', safeId));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'plcPosts', safeId), {
      title: updates.title.trim().slice(0, 200),
      summary: updates.summary.trim().slice(0, 3000),
      group: updates.group.trim().slice(0, 80),
      category: updates.category,
      images: safeImages,
      pdpaConfirmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserPlcPost(postId: string): Promise<void> {
  const safeId = postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `plcPosts/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'plcPosts', safeId));
    if (!snap.exists()) return;
    await deleteDoc(doc(db, 'plcPosts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminListUsers(): Promise<UserWorkspaceProfile[]> {
  const path = 'users';
  try {
    const usersQuery = query(collection(db, 'users'), limit(200));
    const contactsQuery = query(collectionGroup(db, 'private'), limit(200));

    const [usersSnap, contactsResult] = await Promise.all([
      getDocs(usersQuery),
      getDocs(contactsQuery).catch(() => null),
    ]);

    const emailByUid = new Map<string, string>();
    if (contactsResult) {
      for (const cDoc of contactsResult.docs) {
        const cData = cDoc.data();
        const uidVal = typeof cData.uid === 'string' ? cData.uid : '';
        const emailVal = typeof cData.email === 'string' ? cData.email : '';
        if (uidVal && emailVal) {
          emailByUid.set(uidVal, emailVal);
        }
      }
    }

    return usersSnap.docs.map((d) => {
      const data = d.data();
      const rawPersona = data.persona as string;
      const persona: LoginPersona =
        rawPersona === 'admin'
          ? 'admin'
          : rawPersona === 'supervisor'
            ? 'supervisor'
            : 'teacher';
      const uid = data.uid as string;
      return {
        uid,
        displayName: data.displayName as string,
        photoURL: (data.photoURL as string) || '',
        persona,
        schoolName: (data.schoolName as string) || '',
        subjectGroup: typeof data.subjectGroup === 'string' ? data.subjectGroup : '',
        email: emailByUid.get(uid) || '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSaveUserProfile(
  profile: UserWorkspaceProfile,
  isNew: boolean
): Promise<void> {
  const safeUid = profile.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  const docRef = doc(db, 'users', safeUid);
  const safeAdminPhotoUrl = sanitizeProfilePhotoUrl(profile.photoURL);
  const cleanSubject = (profile.subjectGroup || '').trim().slice(0, 100);
  try {
    if (isNew) {
      await setDoc(docRef, {
        uid: safeUid,
        displayName: profile.displayName.trim().slice(0, 120),
        photoURL: safeAdminPhotoUrl,
        persona: profile.persona,
        schoolName: profile.schoolName.trim().slice(0, 150),
        subjectGroup: cleanSubject,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName: profile.displayName.trim().slice(0, 120),
        photoURL: safeAdminPhotoUrl,
        persona: profile.persona,
        schoolName: profile.schoolName.trim().slice(0, 150),
        subjectGroup: cleanSubject,
        updatedAt: serverTimestamp(),
      });
    }

    const cleanEmail = (profile.email || '').trim().toLowerCase().slice(0, 254);
    if (cleanEmail.length >= 3) {
      const contactRef = doc(db, 'users', safeUid, 'private', 'contact');
      await setDoc(
        contactRef,
        {
          uid: safeUid,
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    }

    const syncedProfile: UserWorkspaceProfile = {
      ...profile,
      uid: safeUid,
      displayName: profile.displayName.trim().slice(0, 120),
      schoolName: profile.schoolName.trim().slice(0, 150),
      subjectGroup: cleanSubject,
    };
    await Promise.all([
      syncSupervisorDirectoryEntry(syncedProfile).catch(() => undefined),
      syncTeacherDirectoryEntry(syncedProfile).catch(() => undefined),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateUserPersona(
  uid: string,
  persona: LoginPersona
): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      persona,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (snap.exists()) {
      const d = snap.data();
      const updatedProfile: UserWorkspaceProfile = {
        uid: safeUid,
        displayName: String(d.displayName || 'ผู้ใช้งาน S-COACH'),
        photoURL: String(d.photoURL || ''),
        persona,
        schoolName: String(d.schoolName || 'S-COACH AI'),
        subjectGroup: typeof d.subjectGroup === 'string' ? d.subjectGroup : '',
      };
      await Promise.all([
        syncSupervisorDirectoryEntry(updatedProfile).catch(() => undefined),
        syncTeacherDirectoryEntry(updatedProfile).catch(() => undefined),
      ]);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'supervisors', safeUid)).catch(() => undefined);
    await deleteDoc(doc(db, 'teachers', safeUid)).catch(() => undefined);
    await deleteDoc(doc(db, 'users', safeUid, 'private', 'contact')).catch(() => undefined);
    await deleteDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminListAdminEmails(): Promise<AdminEmailRecord[]> {
  const path = 'adminEmails';
  try {
    const q = query(collection(db, 'adminEmails'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        email: data.email as string,
        label: data.label as string,
        addedBy: data.addedBy as string,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAddAdminEmail(
  email: string,
  label: string,
  addedBy: string
): Promise<void> {
  const normalized = email.trim().toLowerCase().slice(0, 254);
  const path = `adminEmails/${normalized}`;
  try {
    await setDoc(doc(db, 'adminEmails', normalized), {
      email: normalized,
      label: label.trim().slice(0, 120) || 'ผู้ดูแลระบบ',
      addedBy: addedBy.trim().toLowerCase().slice(0, 254) || PRIMARY_ADMIN_EMAIL,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminDeleteAdminEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase().slice(0, 254);
  if (normalized === PRIMARY_ADMIN_EMAIL) return;
  const path = `adminEmails/${normalized}`;
  try {
    await deleteDoc(doc(db, 'adminEmails', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminListAllPersonalRecords(): Promise<StoredPersonalRecord[]> {
  const path = 'collectionGroup:records';
  try {
    const q = query(collectionGroup(db, 'records'), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id as string,
        ownerUid: data.ownerUid as string,
        recordType: data.recordType as PersonalRecordType,
        payload: (data.payload as Record<string, unknown>) || {},
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminDeletePersonalRecord(
  ownerUid: string,
  recordId: string
): Promise<void> {
  const safeUid = ownerUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeId = recordId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdatePlcPost(
  postId: string,
  updates: {
    title: string;
    summary: string;
    group: string;
    category: PlcPost['category'];
    images: string[];
    pdpaConfirmed: boolean;
  }
): Promise<void> {
  const safeId = postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `plcPosts/${safeId}`;
  const safeImages = updates.images.filter((img) => isSafePlcImageDataUrl(img)).slice(0, MAX_PLC_IMAGES);
  try {
    await updateDoc(doc(db, 'plcPosts', safeId), {
      title: updates.title.trim().slice(0, 200),
      summary: updates.summary.trim().slice(0, 3000),
      group: updates.group.trim().slice(0, 80),
      category: updates.category,
      images: safeImages,
      pdpaConfirmed: safeImages.length > 0 ? Boolean(updates.pdpaConfirmed) : true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeletePlcPost(postId: string): Promise<void> {
  const safeId = postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `plcPosts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'plcPosts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSupervisorDirectoryEntry(
  profile: UserWorkspaceProfile,
  options?: { keepIfTeacher?: boolean }
): Promise<void> {
  const safeUid = profile.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const supRef = doc(db, 'supervisors', safeUid);
  if (profile.persona === 'supervisor' || profile.persona === 'admin') {
    await setDoc(supRef, {
      uid: safeUid,
      displayName: (profile.displayName || 'ศึกษานิเทศก์').trim().slice(0, 120),
      schoolName: (profile.schoolName || 'S-COACH AI').trim().slice(0, 150),
      subjectGroup: (profile.subjectGroup || '').trim().slice(0, 100),
      role: profile.persona,
      updatedAt: serverTimestamp(),
    });
    return;
  }

  if (!options?.keepIfTeacher) {
    await deleteDoc(supRef).catch(() => undefined);
  }
}

export async function syncTeacherDirectoryEntry(
  profile: UserWorkspaceProfile,
  options?: { keepIfSupervisor?: boolean }
): Promise<void> {
  const safeUid = profile.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const teacherRef = doc(db, 'teachers', safeUid);
  if (profile.persona === 'teacher') {
    await setDoc(teacherRef, {
      uid: safeUid,
      displayName: (profile.displayName || 'ครูผู้สอน').trim().slice(0, 120),
      schoolName: (profile.schoolName || 'สถานศึกษา').trim().slice(0, 150),
      subjectGroup: (profile.subjectGroup || '').trim().slice(0, 100),
      role: 'teacher',
      updatedAt: serverTimestamp(),
    });
    return;
  }

  if (!options?.keepIfSupervisor) {
    await deleteDoc(teacherRef).catch(() => undefined);
  }
}

export async function listRegisteredSupervisors(): Promise<SupervisorDirectoryEntry[]> {
  const path = 'supervisors';
  try {
    const q = query(
      collection(db, 'supervisors'),
      where('role', 'in', ['supervisor', 'admin']),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || ''),
          schoolName: String(data.schoolName || ''),
          subjectGroup: typeof data.subjectGroup === 'string' ? data.subjectGroup : '',
          role: data.role === 'admin' ? ('admin' as const) : ('supervisor' as const),
        };
      })
      .filter((s) => s.uid && s.displayName)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listRegisteredTeachers(): Promise<TeacherDirectoryEntry[]> {
  const path = 'teachers';
  try {
    const q = query(
      collection(db, 'teachers'),
      where('role', '==', 'teacher'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || ''),
          schoolName: String(data.schoolName || ''),
          subjectGroup: typeof data.subjectGroup === 'string' ? data.subjectGroup : '',
        };
      })
      .filter((t) => t.uid && t.displayName)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminBackfillMemberDirectories(
  users: UserWorkspaceProfile[]
): Promise<void> {
  await Promise.all(
    users.map((u) => {
      if (u.persona === 'supervisor' || u.persona === 'admin') {
        return syncSupervisorDirectoryEntry(u).catch(() => undefined);
      }
      if (u.persona === 'teacher') {
        return syncTeacherDirectoryEntry(u).catch(() => undefined);
      }
      return Promise.resolve();
    })
  );
}

export async function adminBackfillSupervisorDirectory(
  users: UserWorkspaceProfile[]
): Promise<void> {
  return adminBackfillMemberDirectories(users);
}

function cleanMap(raw: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined) cleaned[k] = v;
  }
  return cleaned;
}

function sanitizeTeacherReflectionForPayload(
  ref?: TeacherPostSupervisionReflection
): Record<string, unknown> | undefined {
  if (!ref) return undefined;
  return cleanMap({
    receivedFromSupervision: (ref.receivedFromSupervision || '').slice(0, 2000),
    learnedFromCoaching: (ref.learnedFromCoaching || '').slice(0, 2000),
    plannedImprovements: (ref.plannedImprovements || '').slice(0, 2000),
    learningDevelopmentApproach: (ref.learningDevelopmentApproach || '').slice(0, 2000),
    supportNeededFromSupervisor: (ref.supportNeededFromSupervisor || '').slice(0, 2000),
    evidenceNote: ref.evidenceNote ? ref.evidenceNote.slice(0, 1500) : undefined,
    evidenceLink: ref.evidenceLink ? ref.evidenceLink.slice(0, 600) : undefined,
    evidenceDataUrl: ref.evidenceDataUrl,
    evidenceFileName: ref.evidenceFileName ? ref.evidenceFileName.slice(0, 240) : undefined,
    evidenceMimeType: ref.evidenceMimeType ? ref.evidenceMimeType.slice(0, 120) : undefined,
    evidenceSizeBytes:
      typeof ref.evidenceSizeBytes === 'number' ? ref.evidenceSizeBytes : undefined,
    evidenceChunkCount:
      typeof ref.evidenceChunkCount === 'number' ? ref.evidenceChunkCount : undefined,
    submittedByUid: ref.submittedByUid ? ref.submittedByUid.slice(0, 128) : undefined,
    submittedByName: ref.submittedByName ? ref.submittedByName.slice(0, 120) : undefined,
    updatedAt: ref.updatedAt ? ref.updatedAt.slice(0, 80) : undefined,
  });
}

function sanitizeSupervisionResultForPayload(
  res?: SupervisorResultRecord
): Record<string, unknown> | undefined {
  if (!res) return undefined;
  const safeImages = Array.isArray(res.evidenceImages)
    ? res.evidenceImages.filter((u) => isSafePlcImageDataUrl(u)).slice(0, MAX_PLC_IMAGES)
    : undefined;
  return cleanMap({
    supervisionTopicCovered: (res.supervisionTopicCovered || '').slice(0, 2000),
    classroomObservation: (res.classroomObservation || '').slice(0, 2000),
    teacherStrengths: (res.teacherStrengths || '').slice(0, 2000),
    areasForGrowth: (res.areasForGrowth || '').slice(0, 2000),
    coachingSuggestions: (res.coachingSuggestions || '').slice(0, 2000),
    sharedDevelopmentPlan: (res.sharedDevelopmentPlan || '').slice(0, 2000),
    evidenceImages: safeImages && safeImages.length > 0 ? safeImages : undefined,
    evidenceLink: res.evidenceLink ? res.evidenceLink.slice(0, 600) : undefined,
    evidenceFileDataUrl: res.evidenceFileDataUrl,
    evidenceFileName: res.evidenceFileName ? res.evidenceFileName.slice(0, 240) : undefined,
    evidenceFileMimeType: res.evidenceFileMimeType
      ? res.evidenceFileMimeType.slice(0, 120)
      : undefined,
    evidenceFileSizeBytes:
      typeof res.evidenceFileSizeBytes === 'number' ? res.evidenceFileSizeBytes : undefined,
    evidenceFileChunkCount:
      typeof res.evidenceFileChunkCount === 'number' ? res.evidenceFileChunkCount : undefined,
    submittedByUid: res.submittedByUid ? res.submittedByUid.slice(0, 128) : undefined,
    submittedByName: res.submittedByName ? res.submittedByName.slice(0, 120) : undefined,
    updatedAt: res.updatedAt ? res.updatedAt.slice(0, 80) : undefined,
  });
}

function parseTeacherReflection(raw: unknown): TeacherPostSupervisionReflection | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  return {
    receivedFromSupervision: String(r.receivedFromSupervision || ''),
    learnedFromCoaching: String(r.learnedFromCoaching || ''),
    plannedImprovements: String(r.plannedImprovements || ''),
    learningDevelopmentApproach: String(r.learningDevelopmentApproach || ''),
    supportNeededFromSupervisor: String(r.supportNeededFromSupervisor || ''),
    evidenceNote: typeof r.evidenceNote === 'string' ? r.evidenceNote : undefined,
    evidenceLink: typeof r.evidenceLink === 'string' ? r.evidenceLink : undefined,
    evidenceDataUrl: typeof r.evidenceDataUrl === 'string' ? r.evidenceDataUrl : undefined,
    evidenceFileName: typeof r.evidenceFileName === 'string' ? r.evidenceFileName : undefined,
    evidenceMimeType: typeof r.evidenceMimeType === 'string' ? r.evidenceMimeType : undefined,
    evidenceSizeBytes: typeof r.evidenceSizeBytes === 'number' ? r.evidenceSizeBytes : undefined,
    evidenceChunkCount:
      typeof r.evidenceChunkCount === 'number' ? r.evidenceChunkCount : undefined,
    submittedByUid: typeof r.submittedByUid === 'string' ? r.submittedByUid : undefined,
    submittedByName: typeof r.submittedByName === 'string' ? r.submittedByName : undefined,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
  };
}

function parseSupervisionResult(raw: unknown): SupervisorResultRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const evidenceImages = Array.isArray(r.evidenceImages)
    ? r.evidenceImages.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, MAX_PLC_IMAGES)
    : undefined;
  return {
    supervisionTopicCovered: String(r.supervisionTopicCovered || ''),
    classroomObservation: String(r.classroomObservation || ''),
    teacherStrengths: String(r.teacherStrengths || ''),
    areasForGrowth: String(r.areasForGrowth || ''),
    coachingSuggestions: String(r.coachingSuggestions || ''),
    sharedDevelopmentPlan: String(r.sharedDevelopmentPlan || ''),
    evidenceImages: evidenceImages && evidenceImages.length > 0 ? evidenceImages : undefined,
    evidenceLink: typeof r.evidenceLink === 'string' ? r.evidenceLink : undefined,
    evidenceFileDataUrl:
      typeof r.evidenceFileDataUrl === 'string' ? r.evidenceFileDataUrl : undefined,
    evidenceFileName: typeof r.evidenceFileName === 'string' ? r.evidenceFileName : undefined,
    evidenceFileMimeType:
      typeof r.evidenceFileMimeType === 'string' ? r.evidenceFileMimeType : undefined,
    evidenceFileSizeBytes:
      typeof r.evidenceFileSizeBytes === 'number' ? r.evidenceFileSizeBytes : undefined,
    evidenceFileChunkCount:
      typeof r.evidenceFileChunkCount === 'number' ? r.evidenceFileChunkCount : undefined,
    submittedByUid: typeof r.submittedByUid === 'string' ? r.submittedByUid : undefined,
    submittedByName: typeof r.submittedByName === 'string' ? r.submittedByName : undefined,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
  };
}

function buildCoachingPayloadMap(rec: CoachingRecord): Record<string, unknown> {
  return cleanMap({
    date: (rec.date || 'วันนี้').slice(0, 60),
    format: rec.format || 'สนทนาสะท้อนคิด',
    topic: (rec.topic || 'ประเด็นร่วมพัฒนา').slice(0, 300),
    subjectGroup: rec.subjectGroup,
    sharedAgreement: rec.sharedAgreement || '',
    encouragementNote: rec.encouragementNote || '',
    appointmentDateIso: rec.appointmentDateIso,
    appointmentTime: rec.appointmentTime,
    prepNote: rec.prepNote,
    locationOrClassroom: rec.locationOrClassroom,
    meetingLink: rec.meetingLink,
    prepLink: rec.prepLink,
    prepAttachmentDataUrl: rec.prepAttachmentDataUrl,
    prepAttachmentFileName: rec.prepAttachmentFileName,
    prepAttachmentMimeType: rec.prepAttachmentMimeType,
    prepAttachmentSizeBytes: rec.prepAttachmentSizeBytes,
    prepAttachmentChunkCount: rec.prepAttachmentChunkCount,
    followUpOutcome: rec.followUpOutcome,
    followUpNote: rec.followUpNote,
    followUpDate: rec.followUpDate,
    rejectionReason: rec.rejectionReason,
    teacherReflection: sanitizeTeacherReflectionForPayload(rec.teacherReflection),
    supervisionResult: sanitizeSupervisionResultForPayload(rec.supervisionResult),
  });
}

function docToCoachingRecord(data: Record<string, unknown>): CoachingRecord {
  const p = (data.payload as Record<string, unknown>) || {};
  const rawConfirm = data.appointmentConfirmation;
  const appointmentConfirmation: CoachingRecord['appointmentConfirmation'] =
    rawConfirm === 'ยืนยันแล้ว'
      ? 'ยืนยันแล้ว'
      : rawConfirm === 'ปฏิเสธนัดหมาย'
        ? 'ปฏิเสธนัดหมาย'
        : 'รอ ศน. ยืนยัน';

  return {
    id: String(data.id || ''),
    createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : undefined,
    supervisorUid: typeof data.supervisorUid === 'string' ? data.supervisorUid : undefined,
    supervisorName: String(data.supervisorName || ''),
    supervisorRole: data.supervisorRole === 'admin' ? 'admin' : 'supervisor',
    teacherUid:
      typeof data.teacherUid === 'string' && data.teacherUid ? data.teacherUid : undefined,
    teacherName: String(data.teacherName || ''),
    schoolName: String(data.schoolName || ''),
    subjectGroup:
      typeof p.subjectGroup === 'string' && p.subjectGroup ? p.subjectGroup : undefined,
    status: (data.status as CoachingRecord['status']) || 'นัดหมายล่วงหน้า',
    appointmentConfirmation,
    confirmedByUid:
      typeof data.confirmedByUid === 'string' && data.confirmedByUid
        ? data.confirmedByUid
        : undefined,
    confirmedByName:
      typeof data.confirmedByName === 'string' && data.confirmedByName
        ? data.confirmedByName
        : undefined,
    rejectionReason:
      typeof p.rejectionReason === 'string' && p.rejectionReason ? p.rejectionReason : undefined,
    date: String(p.date || 'วันนี้'),
    format: (p.format as CoachingRecord['format']) || 'สนทนาสะท้อนคิด',
    topic: String(p.topic || ''),
    sharedAgreement: String(p.sharedAgreement || ''),
    encouragementNote: String(p.encouragementNote || ''),
    appointmentDateIso:
      typeof p.appointmentDateIso === 'string' ? p.appointmentDateIso : undefined,
    appointmentTime: typeof p.appointmentTime === 'string' ? p.appointmentTime : undefined,
    prepNote: typeof p.prepNote === 'string' ? p.prepNote : undefined,
    locationOrClassroom:
      typeof p.locationOrClassroom === 'string' ? p.locationOrClassroom : undefined,
    meetingLink: typeof p.meetingLink === 'string' ? p.meetingLink : undefined,
    prepLink: typeof p.prepLink === 'string' ? p.prepLink : undefined,
    prepAttachmentDataUrl:
      typeof p.prepAttachmentDataUrl === 'string' ? p.prepAttachmentDataUrl : undefined,
    prepAttachmentFileName:
      typeof p.prepAttachmentFileName === 'string' ? p.prepAttachmentFileName : undefined,
    prepAttachmentMimeType:
      typeof p.prepAttachmentMimeType === 'string' ? p.prepAttachmentMimeType : undefined,
    prepAttachmentSizeBytes:
      typeof p.prepAttachmentSizeBytes === 'number' ? p.prepAttachmentSizeBytes : undefined,
    prepAttachmentChunkCount:
      typeof p.prepAttachmentChunkCount === 'number' ? p.prepAttachmentChunkCount : undefined,
    followUpOutcome: p.followUpOutcome as CoachingRecord['followUpOutcome'],
    followUpNote: typeof p.followUpNote === 'string' ? p.followUpNote : undefined,
    followUpDate: typeof p.followUpDate === 'string' ? p.followUpDate : undefined,
    teacherReflection: parseTeacherReflection(p.teacherReflection),
    supervisionResult: parseSupervisionResult(p.supervisionResult),
  };
}

export function subscribeUserCoachingAppointments(
  uid: string,
  options: { isSupervisor?: boolean; isAdmin?: boolean },
  onUpdate: (records: CoachingRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const createdMap = new Map<string, CoachingRecord>();
  const assignedSupMap = new Map<string, CoachingRecord>();
  const assignedTeacherMap = new Map<string, CoachingRecord>();
  const adminMap = new Map<string, CoachingRecord>();

  const emitMerged = () => {
    const merged = new Map<string, CoachingRecord>();
    for (const [k, v] of adminMap) merged.set(k, v);
    for (const [k, v] of assignedTeacherMap) merged.set(k, v);
    for (const [k, v] of assignedSupMap) merged.set(k, v);
    for (const [k, v] of createdMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.id.localeCompare(a.id));
    onUpdate(list);
  };

  const unsubs: Array<() => void> = [];

  if (options.isAdmin) {
    const adminQ = query(collection(db, 'coachingAppointments'), limit(100));
    unsubs.push(
      onSnapshot(
        adminQ,
        (snap) => {
          adminMap.clear();
          snap.docs.forEach((d) => {
            const rec = docToCoachingRecord(d.data() as Record<string, unknown>);
            if (rec.id) adminMap.set(rec.id, rec);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );
  } else {
    const createdQ = query(
      collection(db, 'coachingAppointments'),
      where('createdByUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        createdQ,
        (snap) => {
          createdMap.clear();
          snap.docs.forEach((d) => {
            const rec = docToCoachingRecord(d.data() as Record<string, unknown>);
            if (rec.id) createdMap.set(rec.id, rec);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );

    const assignedTeacherQ = query(
      collection(db, 'coachingAppointments'),
      where('teacherUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        assignedTeacherQ,
        (snap) => {
          assignedTeacherMap.clear();
          snap.docs.forEach((d) => {
            const rec = docToCoachingRecord(d.data() as Record<string, unknown>);
            if (rec.id) assignedTeacherMap.set(rec.id, rec);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );

    if (options.isSupervisor) {
      const assignedQ = query(
        collection(db, 'coachingAppointments'),
        where('supervisorUid', '==', uid),
        limit(100)
      );
      unsubs.push(
        onSnapshot(
          assignedQ,
          (snap) => {
            assignedSupMap.clear();
            snap.docs.forEach((d) => {
              const rec = docToCoachingRecord(d.data() as Record<string, unknown>);
              if (rec.id) assignedSupMap.set(rec.id, rec);
            });
            emitMerged();
          },
          (err) => onError?.(err)
        )
      );
    }
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function saveSharedCoachingAppointment(
  record: CoachingRecord,
  createdByUid: string,
  isCreate: boolean
): Promise<void> {
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!record.supervisorUid) {
    throw new Error('SUPERVISOR_SELECTION_REQUIRED');
  }
  const safeSupUid = record.supervisorUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeTeacherUid = record.teacherUid
    ? record.teacherUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128)
    : '';
  const path = `coachingAppointments/${safeId}`;
  const docRef = doc(db, 'coachingAppointments', safeId);

  const confirmation: CoachingRecord['appointmentConfirmation'] =
    record.appointmentConfirmation === 'ยืนยันแล้ว'
      ? 'ยืนยันแล้ว'
      : record.appointmentConfirmation === 'ปฏิเสธนัดหมาย'
        ? 'ปฏิเสธนัดหมาย'
        : 'รอ ศน. ยืนยัน';

  const hasRespondent = confirmation === 'ยืนยันแล้ว' || confirmation === 'ปฏิเสธนัดหมาย';

  const fields = {
    supervisorUid: safeSupUid,
    supervisorName: (record.supervisorName || 'ศึกษานิเทศก์').trim().slice(0, 120),
    supervisorRole: record.supervisorRole === 'admin' ? 'admin' : 'supervisor',
    teacherUid: safeTeacherUid,
    teacherName: (record.teacherName || 'ครูผู้สอน').trim().slice(0, 120),
    schoolName: (record.schoolName || 'โรงเรียนในเครือข่าย').trim().slice(0, 150),
    status: record.status,
    appointmentConfirmation: confirmation,
    confirmedByUid: hasRespondent ? (record.confirmedByUid || '').slice(0, 128) : '',
    confirmedByName: hasRespondent ? (record.confirmedByName || '').slice(0, 120) : '',
    payload: buildCoachingPayloadMap(record),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isCreate) {
      await setDoc(docRef, {
        id: safeId,
        createdByUid: (record.createdByUid || createdByUid).slice(0, 128),
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        const existingPayload = (existing.data().payload as Record<string, unknown>) || {};
        const nextPayload = { ...fields.payload };
        if (
          nextPayload.teacherReflection === undefined &&
          existingPayload.teacherReflection !== undefined
        ) {
          nextPayload.teacherReflection = existingPayload.teacherReflection;
        }
        if (
          nextPayload.supervisionResult === undefined &&
          existingPayload.supervisionResult !== undefined
        ) {
          nextPayload.supervisionResult = existingPayload.supervisionResult;
        }
        await updateDoc(docRef, {
          ...fields,
          payload: nextPayload,
        });
      } else {
        await setDoc(docRef, {
          id: safeId,
          createdByUid: (record.createdByUid || createdByUid).slice(0, 128),
          ...fields,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSharedCoachingPayloadSection(
  appointmentId: string,
  section: 'teacherReflection' | 'supervisionResult',
  value: TeacherPostSupervisionReflection | SupervisorResultRecord
): Promise<CoachingRecord | null> {
  const safeId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeId}`;
  const docRef = doc(db, 'coachingAppointments', safeId);
  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      return null;
    }
    const existingData = existing.data() as Record<string, unknown>;
    const existingPayload = (existingData.payload as Record<string, unknown>) || {};
    const sanitized =
      section === 'teacherReflection'
        ? sanitizeTeacherReflectionForPayload(value as TeacherPostSupervisionReflection)
        : sanitizeSupervisionResultForPayload(value as SupervisorResultRecord);
    const nextPayload: Record<string, unknown> = {
      ...existingPayload,
      ...(sanitized ? { [section]: sanitized } : {}),
    };
    await updateDoc(docRef, {
      payload: nextPayload,
      updatedAt: serverTimestamp(),
    });
    return docToCoachingRecord({
      ...existingData,
      payload: nextPayload,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getSlotChunkPrefix(safeApptId: string, slot: CoachingAttachmentSlot): string {
  return slot === 'prep' ? `${safeApptId}_prep_c` : `${safeApptId}_${slot}_c`;
}

function doesChunkDocMatchSlot(
  docId: string,
  safeApptId: string,
  slot: CoachingAttachmentSlot
): boolean {
  if (slot === 'prep') {
    return (
      docId.startsWith(`${safeApptId}_prep_c`) ||
      new RegExp(`^${safeApptId}_c\\d+$`).test(docId)
    );
  }
  return docId.startsWith(`${safeApptId}_${slot}_c`);
}

export async function saveAppointmentFileChunks(
  appointmentId: string,
  ownerUid: string,
  file: File,
  onProgress?: (percent: number) => void,
  slot: CoachingAttachmentSlot = 'prep'
): Promise<number> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(bytes.length / PORTFOLIO_CHUNK_RAW_BYTES));
  const prefix = getSlotChunkPrefix(safeApptId, slot);

  for (let idx = 0; idx < totalChunks; idx += 3) {
    const batchIndices = [idx, idx + 1, idx + 2].filter((n) => n < totalChunks);
    await Promise.all(
      batchIndices.map(async (chunkIndex) => {
        const start = chunkIndex * PORTFOLIO_CHUNK_RAW_BYTES;
        const end = Math.min(bytes.length, start + PORTFOLIO_CHUNK_RAW_BYTES);
        const chunkData = uint8ArrayToBase64(bytes.subarray(start, end));
        const chunkId = `${prefix}${chunkIndex}`;
        const path = `coachingAppointments/${safeApptId}/chunks/${chunkId}`;
        try {
          await setDoc(doc(db, 'coachingAppointments', safeApptId, 'chunks', chunkId), {
            id: chunkId,
            appointmentId: safeApptId,
            ownerUid,
            chunkIndex,
            data: chunkData,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })
    );
    const done = Math.min(totalChunks, idx + 3);
    onProgress?.(Math.round((done / totalChunks) * 100));
  }

  return totalChunks;
}

export async function loadAppointmentFileAsBlobUrl(
  appointmentId: string,
  mimeType = 'application/octet-stream',
  slot: CoachingAttachmentSlot = 'prep'
): Promise<string> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeApptId}/chunks`;
  try {
    const q = query(collection(db, 'coachingAppointments', safeApptId, 'chunks'), limit(140));
    const snap = await getDocs(q);
    const matchedDocs = snap.docs.filter((d) => doesChunkDocMatchSlot(d.id, safeApptId, slot));
    if (matchedDocs.length === 0) {
      throw new Error('ไม่พบข้อมูลไฟล์ในระบบ');
    }
    const sorted = matchedDocs
      .map((d) => d.data() as { chunkIndex: number; data: string })
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
    const parts = sorted.map((c) => base64ToUint8Array(c.data));
    const blob = new Blob(parts, { type: mimeType });
    return URL.createObjectURL(blob);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAppointmentFileChunks(
  appointmentId: string,
  slot?: CoachingAttachmentSlot
): Promise<void> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeApptId}/chunks`;
  try {
    const q = query(collection(db, 'coachingAppointments', safeApptId, 'chunks'), limit(140));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const docsToDelete = slot
      ? snap.docs.filter((d) => doesChunkDocMatchSlot(d.id, safeApptId, slot))
      : snap.docs;
    if (docsToDelete.length === 0) return;
    await Promise.all(
      docsToDelete.map((d) =>
        deleteDoc(doc(db, 'coachingAppointments', safeApptId, 'chunks', d.id)).catch(
          () => undefined
        )
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSharedCoachingAppointment(appointmentId: string): Promise<void> {
  const safeId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'coachingAppointments', safeId));
    if (!snap.exists()) return;
    await deleteAppointmentFileChunks(safeId).catch(() => undefined);
    await deleteDoc(doc(db, 'coachingAppointments', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const VALID_PDCA_PHASES = new Set<string>(['P', 'D', 'C', 'A']);
const VALID_WORK_STATUSES = new Set<string>(MILESTONE_WORK_STATUS_OPTIONS);
const VALID_FOLLOW_UP_STATUSES = new Set<string>(SUPERVISOR_FOLLOW_UP_STATUS_OPTIONS);
const VALID_ENTRY_TYPES = new Set<string>([
  'activity',
  'reflection',
  'adjustment',
  'supervisor_feedback',
  'teacher_reply',
]);
const VALID_LINKED_SOURCE_TYPES = new Set<string>([
  'supervision_result',
  'teacher_reflection',
  'supervisor_feedback',
  'teaching_log',
  'coaching_appointment',
]);
const VALID_EVIDENCE_KINDS = new Set<string>(['image', 'file', 'video', 'link']);

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 1000);
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function sanitizeMilestoneForFirestore(m: GrowthMilestone, idx: number): Record<string, unknown> {
  const phase = typeof m.phase === 'string' && VALID_PDCA_PHASES.has(m.phase) ? m.phase : undefined;
  const workStatus =
    typeof m.workStatus === 'string' && VALID_WORK_STATUSES.has(m.workStatus)
      ? m.workStatus
      : m.completed
        ? 'ดำเนินการแล้ว'
        : 'ยังไม่เริ่ม';
  const supervisorFollowUpStatus =
    typeof m.supervisorFollowUpStatus === 'string' &&
    VALID_FOLLOW_UP_STATUSES.has(m.supervisorFollowUpStatus)
      ? m.supervisorFollowUpStatus
      : 'ยังไม่ได้ให้ข้อเสนอแนะ';

  const subActivities = (Array.isArray(m.subActivities) ? m.subActivities : [])
    .slice(0, 30)
    .map((sa, saIdx) =>
      cleanMap({
        id: String(sa.id || `sa-${idx + 1}-${saIdx + 1}`).slice(0, 80),
        label: String(sa.label || '').trim().slice(0, 300),
        completed: Boolean(sa.completed || sa.workStatus === 'ดำเนินการแล้ว'),
        workStatus:
          typeof sa.workStatus === 'string' && VALID_WORK_STATUSES.has(sa.workStatus)
            ? sa.workStatus
            : sa.completed
              ? 'ดำเนินการแล้ว'
              : 'ยังไม่เริ่ม',
      })
    )
    .filter((sa) => String(sa.label || '').length > 0);

  const progressEntries = (Array.isArray(m.progressEntries) ? m.progressEntries : [])
    .slice(-80)
    .map((entry, eIdx) =>
      cleanMap({
        id: String(entry.id || `pe-${idx + 1}-${eIdx + 1}`).slice(0, 80),
        dateLabel: String(entry.dateLabel || 'วันนี้').slice(0, 60),
        createdAtMs: typeof entry.createdAtMs === 'number' ? entry.createdAtMs : undefined,
        authorUid: entry.authorUid ? String(entry.authorUid).slice(0, 128) : undefined,
        authorName: String(entry.authorName || 'ผู้ใช้งาน').slice(0, 120),
        authorRole:
          entry.authorRole === 'supervisor' || entry.authorRole === 'admin'
            ? entry.authorRole
            : 'teacher',
        entryType:
          typeof entry.entryType === 'string' && VALID_ENTRY_TYPES.has(entry.entryType)
            ? entry.entryType
            : 'activity',
        summary: String(entry.summary || '').trim().slice(0, 2000),
        outcome: entry.outcome ? String(entry.outcome).trim().slice(0, 1500) : undefined,
        issues: entry.issues ? String(entry.issues).trim().slice(0, 1500) : undefined,
        replyToEntryId: entry.replyToEntryId ? String(entry.replyToEntryId).slice(0, 80) : undefined,
      })
    )
    .filter((entry) => String(entry.summary || '').length > 0);

  const linkedRecords = (Array.isArray(m.linkedRecords) ? m.linkedRecords : [])
    .slice(0, 40)
    .map((lr, lIdx) =>
      cleanMap({
        id: String(lr.id || `lr-${idx + 1}-${lIdx + 1}`).slice(0, 80),
        sourceType:
          typeof lr.sourceType === 'string' && VALID_LINKED_SOURCE_TYPES.has(lr.sourceType)
            ? lr.sourceType
            : 'coaching_appointment',
        sourceId: String(lr.sourceId || '').slice(0, 128),
        label: String(lr.label || 'ข้อมูลที่เชื่อมโยง').slice(0, 240),
        sourceDateLabel: lr.sourceDateLabel ? String(lr.sourceDateLabel).slice(0, 60) : undefined,
        linkedAt: String(lr.linkedAt || 'วันนี้').slice(0, 60),
        linkedByUid: lr.linkedByUid ? String(lr.linkedByUid).slice(0, 128) : undefined,
        linkedByName: lr.linkedByName ? String(lr.linkedByName).slice(0, 120) : undefined,
      })
    )
    .filter((lr) => String(lr.sourceId || '').length > 0);

  const evidences = (Array.isArray(m.evidences) ? m.evidences : [])
    .slice(0, 25)
    .map((ev, vIdx) => {
      const safeDataUrl =
        typeof ev.dataUrl === 'string' &&
        ev.dataUrl.length <= 180000 &&
        isSafePlcImageDataUrl(ev.dataUrl)
          ? ev.dataUrl
          : undefined;
      return cleanMap({
        id: String(ev.id || `ev-${idx + 1}-${vIdx + 1}`).slice(0, 80),
        kind:
          typeof ev.kind === 'string' && VALID_EVIDENCE_KINDS.has(ev.kind) ? ev.kind : 'link',
        title: String(ev.title || ev.fileName || 'หลักฐานประกอบ').trim().slice(0, 240),
        url: sanitizeHttpUrl(ev.url),
        fileName: ev.fileName ? String(ev.fileName).slice(0, 200) : undefined,
        mimeType: ev.mimeType ? String(ev.mimeType).slice(0, 120) : undefined,
        sizeBytes:
          typeof ev.sizeBytes === 'number' && Number.isFinite(ev.sizeBytes)
            ? Math.max(0, Math.round(ev.sizeBytes))
            : undefined,
        chunkCount:
          typeof ev.chunkCount === 'number' && Number.isFinite(ev.chunkCount)
            ? Math.max(0, Math.round(ev.chunkCount))
            : undefined,
        chunkKey: ev.chunkKey
          ? String(ev.chunkKey).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
          : undefined,
        dataUrl: safeDataUrl,
        addedAt: String(ev.addedAt || 'วันนี้').slice(0, 60),
        addedByUid: ev.addedByUid ? String(ev.addedByUid).slice(0, 128) : undefined,
        addedByName: ev.addedByName ? String(ev.addedByName).slice(0, 120) : undefined,
      });
    });

  return cleanMap({
    id: String(m.id || `m-${idx + 1}`).slice(0, 80),
    label: String(m.label || '').slice(0, 300),
    completed: workStatus === 'ดำเนินการแล้ว',
    phase,
    detail: typeof m.detail === 'string' && m.detail.trim() ? m.detail.trim().slice(0, 1500) : undefined,
    workStatus,
    supervisorFollowUpStatus,
    subActivities: subActivities.length > 0 ? subActivities : undefined,
    progressEntries: progressEntries.length > 0 ? progressEntries : undefined,
    linkedRecords: linkedRecords.length > 0 ? linkedRecords : undefined,
    evidences: evidences.length > 0 ? evidences : undefined,
  });
}

function buildSharedGoalPayloadMap(goal: GrowthGoal): Record<string, unknown> {
  const safeMilestones = (Array.isArray(goal.milestones) ? goal.milestones : [])
    .slice(0, 30)
    .map((m, idx) => sanitizeMilestoneForFirestore(m, idx))
    .filter((m) => String(m.label || '').length > 0);
  return cleanMap({
    title: (goal.title || 'เป้าหมายพัฒนาตนเอง').slice(0, 300),
    subject: (goal.subject || 'กลุ่มสาระการเรียนรู้').slice(0, 150),
    description: (goal.description || '').slice(0, 2000),
    subjectGroup: goal.subjectGroup ? goal.subjectGroup.slice(0, 100) : undefined,
    milestones:
      safeMilestones.length > 0
        ? safeMilestones
        : [
            {
              id: 'm-1',
              label: 'ก้าวที่ 1 (P) การวางแผนและกำหนดแนวทางการพัฒนา',
              phase: 'P',
              completed: false,
              workStatus: 'ยังไม่เริ่ม',
              supervisorFollowUpStatus: 'ยังไม่ได้ให้ข้อเสนอแนะ',
            },
          ],
    rejectionReason: goal.rejectionReason ? goal.rejectionReason.slice(0, 1000) : undefined,
    updatedAt: (goal.updatedAt || 'วันนี้').slice(0, 60),
  });
}

function parseMilestoneFromDoc(raw: unknown, idx: number): GrowthMilestone {
  const item = (raw as Record<string, unknown>) || {};
  const completed = Boolean(item.completed);
  const workStatus: MilestoneWorkStatus =
    typeof item.workStatus === 'string' && VALID_WORK_STATUSES.has(item.workStatus)
      ? (item.workStatus as MilestoneWorkStatus)
      : completed
        ? 'ดำเนินการแล้ว'
        : 'ยังไม่เริ่ม';
  const supervisorFollowUpStatus: SupervisorFollowUpStatus =
    typeof item.supervisorFollowUpStatus === 'string' &&
    VALID_FOLLOW_UP_STATUSES.has(item.supervisorFollowUpStatus)
      ? (item.supervisorFollowUpStatus as SupervisorFollowUpStatus)
      : 'ยังไม่ได้ให้ข้อเสนอแนะ';
  const phase: PdcaPhase | undefined =
    typeof item.phase === 'string' && VALID_PDCA_PHASES.has(item.phase)
      ? (item.phase as PdcaPhase)
      : undefined;

  const subActivities: GoalSubActivity[] = Array.isArray(item.subActivities)
    ? item.subActivities.map((sa, saIdx) => {
        const s = (sa as Record<string, unknown>) || {};
        const saCompleted = Boolean(s.completed);
        const saWorkStatus: MilestoneWorkStatus =
          typeof s.workStatus === 'string' && VALID_WORK_STATUSES.has(s.workStatus)
            ? (s.workStatus as MilestoneWorkStatus)
            : saCompleted
              ? 'ดำเนินการแล้ว'
              : 'ยังไม่เริ่ม';
        return {
          id: String(s.id || `sa-${idx + 1}-${saIdx + 1}`),
          label: String(s.label || ''),
          completed: saWorkStatus === 'ดำเนินการแล้ว',
          workStatus: saWorkStatus,
        };
      })
    : [];

  const progressEntries: GoalProgressEntry[] = Array.isArray(item.progressEntries)
    ? item.progressEntries.map((pe, eIdx) => {
        const e = (pe as Record<string, unknown>) || {};
        return {
          id: String(e.id || `pe-${idx + 1}-${eIdx + 1}`),
          dateLabel: String(e.dateLabel || 'วันนี้'),
          createdAtMs: typeof e.createdAtMs === 'number' ? e.createdAtMs : undefined,
          authorUid: typeof e.authorUid === 'string' ? e.authorUid : undefined,
          authorName: String(e.authorName || 'ผู้ใช้งาน'),
          authorRole:
            e.authorRole === 'supervisor' || e.authorRole === 'admin' ? e.authorRole : 'teacher',
          entryType:
            typeof e.entryType === 'string' && VALID_ENTRY_TYPES.has(e.entryType)
              ? (e.entryType as GoalProgressEntryType)
              : 'activity',
          summary: String(e.summary || ''),
          outcome: typeof e.outcome === 'string' && e.outcome ? e.outcome : undefined,
          issues: typeof e.issues === 'string' && e.issues ? e.issues : undefined,
          replyToEntryId:
            typeof e.replyToEntryId === 'string' && e.replyToEntryId
              ? e.replyToEntryId
              : undefined,
        };
      })
    : [];

  const linkedRecords: GoalLinkedRecordRef[] = Array.isArray(item.linkedRecords)
    ? item.linkedRecords
        .map((lr, lIdx) => {
          const r = (lr as Record<string, unknown>) || {};
          return {
            id: String(r.id || `lr-${idx + 1}-${lIdx + 1}`),
            sourceType:
              typeof r.sourceType === 'string' && VALID_LINKED_SOURCE_TYPES.has(r.sourceType)
                ? (r.sourceType as GoalLinkedSourceType)
                : 'coaching_appointment',
            sourceId: String(r.sourceId || ''),
            label: String(r.label || 'ข้อมูลที่เชื่อมโยง'),
            sourceDateLabel:
              typeof r.sourceDateLabel === 'string' && r.sourceDateLabel
                ? r.sourceDateLabel
                : undefined,
            linkedAt: String(r.linkedAt || 'วันนี้'),
            linkedByUid: typeof r.linkedByUid === 'string' ? r.linkedByUid : undefined,
            linkedByName: typeof r.linkedByName === 'string' ? r.linkedByName : undefined,
          };
        })
        .filter((r) => Boolean(r.sourceId))
    : [];

  const evidences: GoalEvidenceItem[] = Array.isArray(item.evidences)
    ? item.evidences.map((ev, vIdx) => {
        const v = (ev as Record<string, unknown>) || {};
        return {
          id: String(v.id || `ev-${idx + 1}-${vIdx + 1}`),
          kind:
            typeof v.kind === 'string' && VALID_EVIDENCE_KINDS.has(v.kind)
              ? (v.kind as GoalEvidenceItem['kind'])
              : 'link',
          title: String(v.title || v.fileName || 'หลักฐานประกอบ'),
          url: sanitizeHttpUrl(v.url),
          fileName: typeof v.fileName === 'string' ? v.fileName : undefined,
          mimeType: typeof v.mimeType === 'string' ? v.mimeType : undefined,
          sizeBytes: typeof v.sizeBytes === 'number' ? v.sizeBytes : undefined,
          chunkCount: typeof v.chunkCount === 'number' ? v.chunkCount : undefined,
          chunkKey: typeof v.chunkKey === 'string' && v.chunkKey ? v.chunkKey : undefined,
          dataUrl:
            typeof v.dataUrl === 'string' && isSafePlcImageDataUrl(v.dataUrl)
              ? v.dataUrl
              : undefined,
          addedAt: String(v.addedAt || 'วันนี้'),
          addedByUid: typeof v.addedByUid === 'string' ? v.addedByUid : undefined,
          addedByName: typeof v.addedByName === 'string' ? v.addedByName : undefined,
        };
      })
    : [];

  return {
    id: String(item.id || `m-${idx + 1}`),
    label: String(item.label || ''),
    completed: workStatus === 'ดำเนินการแล้ว',
    phase,
    detail: typeof item.detail === 'string' && item.detail ? item.detail : undefined,
    workStatus,
    supervisorFollowUpStatus,
    subActivities,
    progressEntries,
    linkedRecords,
    evidences,
  };
}

function docToSharedGoal(data: Record<string, unknown>): GrowthGoal {
  const p = (data.payload as Record<string, unknown>) || {};
  const rawConfirm = data.goalConfirmation;
  const goalConfirmation: GrowthGoal['goalConfirmation'] =
    rawConfirm === 'ยืนยันแล้ว'
      ? 'ยืนยันแล้ว'
      : rawConfirm === 'ปฏิเสธ'
        ? 'ปฏิเสธ'
        : 'รอ ศน. ยืนยัน';

  const rawMilestones = Array.isArray(p.milestones) ? p.milestones : [];
  const milestones = rawMilestones.map((m, idx) => parseMilestoneFromDoc(m, idx));

  return {
    id: String(data.id || ''),
    createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : undefined,
    supervisorUid: typeof data.supervisorUid === 'string' ? data.supervisorUid : undefined,
    coCreatedWith: String(data.supervisorName || ''),
    supervisorRole: data.supervisorRole === 'admin' ? 'admin' : 'supervisor',
    teacherUid:
      typeof data.teacherUid === 'string' && data.teacherUid ? data.teacherUid : undefined,
    teacherName: typeof data.teacherName === 'string' ? data.teacherName : undefined,
    schoolName: typeof data.schoolName === 'string' ? data.schoolName : undefined,
    subjectGroup:
      typeof p.subjectGroup === 'string' && p.subjectGroup ? p.subjectGroup : undefined,
    title: String(p.title || ''),
    subject: String(p.subject || ''),
    description: String(p.description || ''),
    milestones,
    goalConfirmation,
    confirmedByUid:
      typeof data.confirmedByUid === 'string' && data.confirmedByUid
        ? data.confirmedByUid
        : undefined,
    confirmedByName:
      typeof data.confirmedByName === 'string' && data.confirmedByName
        ? data.confirmedByName
        : undefined,
    rejectionReason:
      typeof p.rejectionReason === 'string' && p.rejectionReason ? p.rejectionReason : undefined,
    updatedAt: String(p.updatedAt || 'วันนี้'),
  };
}

export function subscribeUserSharedGoals(
  uid: string,
  options: { isSupervisor?: boolean; isAdmin?: boolean },
  onUpdate: (goals: GrowthGoal[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const createdMap = new Map<string, GrowthGoal>();
  const assignedSupMap = new Map<string, GrowthGoal>();
  const assignedTeacherMap = new Map<string, GrowthGoal>();
  const adminMap = new Map<string, GrowthGoal>();

  const emitMerged = () => {
    const merged = new Map<string, GrowthGoal>();
    for (const [k, v] of adminMap) merged.set(k, v);
    for (const [k, v] of assignedTeacherMap) merged.set(k, v);
    for (const [k, v] of assignedSupMap) merged.set(k, v);
    for (const [k, v] of createdMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.id.localeCompare(a.id));
    onUpdate(list);
  };

  const unsubs: Array<() => void> = [];

  if (options.isAdmin) {
    const adminQ = query(collection(db, 'sharedGoals'), limit(100));
    unsubs.push(
      onSnapshot(
        adminQ,
        (snap) => {
          adminMap.clear();
          snap.docs.forEach((d) => {
            const g = docToSharedGoal(d.data() as Record<string, unknown>);
            if (g.id) adminMap.set(g.id, g);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );
  } else {
    const createdQ = query(
      collection(db, 'sharedGoals'),
      where('createdByUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        createdQ,
        (snap) => {
          createdMap.clear();
          snap.docs.forEach((d) => {
            const g = docToSharedGoal(d.data() as Record<string, unknown>);
            if (g.id) createdMap.set(g.id, g);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );

    const assignedTeacherQ = query(
      collection(db, 'sharedGoals'),
      where('teacherUid', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        assignedTeacherQ,
        (snap) => {
          assignedTeacherMap.clear();
          snap.docs.forEach((d) => {
            const g = docToSharedGoal(d.data() as Record<string, unknown>);
            if (g.id) assignedTeacherMap.set(g.id, g);
          });
          emitMerged();
        },
        (err) => onError?.(err)
      )
    );

    if (options.isSupervisor) {
      const assignedSupQ = query(
        collection(db, 'sharedGoals'),
        where('supervisorUid', '==', uid),
        limit(100)
      );
      unsubs.push(
        onSnapshot(
          assignedSupQ,
          (snap) => {
            assignedSupMap.clear();
            snap.docs.forEach((d) => {
              const g = docToSharedGoal(d.data() as Record<string, unknown>);
              if (g.id) assignedSupMap.set(g.id, g);
            });
            emitMerged();
          },
          (err) => onError?.(err)
        )
      );
    }
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function saveSharedGoal(
  goal: GrowthGoal,
  createdByUid: string,
  isCreate: boolean
): Promise<void> {
  const safeId = goal.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!goal.supervisorUid) {
    throw new Error('SUPERVISOR_SELECTION_REQUIRED');
  }
  const safeSupUid = goal.supervisorUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeTeacherUid = goal.teacherUid
    ? goal.teacherUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128)
    : '';
  const path = `sharedGoals/${safeId}`;
  const docRef = doc(db, 'sharedGoals', safeId);

  const confirmation: GrowthGoal['goalConfirmation'] =
    goal.goalConfirmation === 'ยืนยันแล้ว'
      ? 'ยืนยันแล้ว'
      : goal.goalConfirmation === 'ปฏิเสธ'
        ? 'ปฏิเสธ'
        : 'รอ ศน. ยืนยัน';

  const hasRespondent = confirmation === 'ยืนยันแล้ว' || confirmation === 'ปฏิเสธ';

  const fields = {
    supervisorUid: safeSupUid,
    supervisorName: (goal.coCreatedWith || 'ศึกษานิเทศก์').trim().slice(0, 120),
    supervisorRole: goal.supervisorRole === 'admin' ? 'admin' : 'supervisor',
    teacherUid: safeTeacherUid,
    teacherName: (goal.teacherName || 'ครูผู้สอน').trim().slice(0, 120),
    schoolName: (goal.schoolName || 'โรงเรียนในเครือข่าย').trim().slice(0, 150),
    goalConfirmation: confirmation,
    confirmedByUid: hasRespondent ? (goal.confirmedByUid || '').slice(0, 128) : '',
    confirmedByName: hasRespondent ? (goal.confirmedByName || '').slice(0, 120) : '',
    payload: buildSharedGoalPayloadMap(goal),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isCreate) {
      await setDoc(docRef, {
        id: safeId,
        createdByUid: (goal.createdByUid || createdByUid).slice(0, 128),
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        await updateDoc(docRef, fields);
      } else {
        await setDoc(docRef, {
          id: safeId,
          createdByUid: (goal.createdByUid || createdByUid).slice(0, 128),
          ...fields,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateSharedGoalPayload(goal: GrowthGoal): Promise<void> {
  const safeId = goal.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sharedGoals/${safeId}`;
  const docRef = doc(db, 'sharedGoals', safeId);
  try {
    await updateDoc(docRef, {
      payload: buildSharedGoalPayloadMap(goal),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function mutateSharedGoalMilestones(
  goalId: string,
  updatedAtLabel: string,
  updater: (currentMilestones: GrowthMilestone[]) => GrowthMilestone[]
): Promise<GrowthGoal | null> {
  const safeId = goalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sharedGoals/${safeId}`;
  const docRef = doc(db, 'sharedGoals', safeId);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const latest = docToSharedGoal(snap.data() as Record<string, unknown>);
    const nextMilestones = updater(latest.milestones);
    const updated: GrowthGoal = {
      ...latest,
      milestones: nextMilestones,
      updatedAt: updatedAtLabel,
    };
    await updateDoc(docRef, {
      payload: buildSharedGoalPayloadMap(updated),
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return null;
  }
}

function getGoalEvidenceChunkPrefix(safeGoalId: string, safeChunkKey: string): string {
  return `${safeGoalId.slice(0, 48)}_ev_${safeChunkKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}_c`;
}

export async function saveSharedGoalEvidenceChunks(
  goalId: string,
  ownerUid: string,
  chunkKey: string,
  fileOrBlob: Blob,
  onProgress?: (percent: number) => void
): Promise<number> {
  const safeGoalId = goalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const prefix = getGoalEvidenceChunkPrefix(safeGoalId, chunkKey);
  const buffer = await fileOrBlob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(bytes.length / PORTFOLIO_CHUNK_RAW_BYTES));

  for (let idx = 0; idx < totalChunks; idx += 3) {
    const batchIndices = [idx, idx + 1, idx + 2].filter((n) => n < totalChunks);
    await Promise.all(
      batchIndices.map(async (chunkIndex) => {
        const start = chunkIndex * PORTFOLIO_CHUNK_RAW_BYTES;
        const end = Math.min(bytes.length, start + PORTFOLIO_CHUNK_RAW_BYTES);
        const chunkData = uint8ArrayToBase64(bytes.subarray(start, end));
        const chunkId = `${prefix}${chunkIndex}`.slice(0, 128);
        const path = `sharedGoals/${safeGoalId}/chunks/${chunkId}`;
        try {
          await setDoc(doc(db, 'sharedGoals', safeGoalId, 'chunks', chunkId), {
            id: chunkId,
            goalId: safeGoalId,
            ownerUid,
            chunkIndex,
            data: chunkData,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })
    );
    const done = Math.min(totalChunks, idx + 3);
    onProgress?.(Math.round((done / totalChunks) * 100));
  }

  return totalChunks;
}

export async function loadSharedGoalEvidenceBlobUrl(
  goalId: string,
  chunkKey: string,
  mimeType = 'application/octet-stream'
): Promise<string> {
  const safeGoalId = goalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const prefix = getGoalEvidenceChunkPrefix(safeGoalId, chunkKey);
  const path = `sharedGoals/${safeGoalId}/chunks`;
  try {
    const q = query(collection(db, 'sharedGoals', safeGoalId, 'chunks'), limit(200));
    const snap = await getDocs(q);
    const matchedDocs = snap.docs.filter((d) => d.id.startsWith(prefix));
    if (matchedDocs.length === 0) {
      throw new Error('ไม่พบข้อมูลไฟล์หลักฐานในระบบ');
    }
    const sorted = matchedDocs
      .map((d) => d.data() as { chunkIndex: number; data: string })
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
    const parts = sorted.map((c) => base64ToUint8Array(c.data));
    const blob = new Blob(parts, { type: mimeType });
    return URL.createObjectURL(blob);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSharedGoalEvidenceChunks(
  goalId: string,
  chunkKey?: string
): Promise<void> {
  const safeGoalId = goalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sharedGoals/${safeGoalId}/chunks`;
  const prefix = chunkKey ? getGoalEvidenceChunkPrefix(safeGoalId, chunkKey) : undefined;
  try {
    const q = query(collection(db, 'sharedGoals', safeGoalId, 'chunks'), limit(200));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const docsToDelete = prefix
      ? snap.docs.filter((d) => d.id.startsWith(prefix))
      : snap.docs;
    if (docsToDelete.length === 0) return;
    await Promise.all(
      docsToDelete.map((d) =>
        deleteDoc(doc(db, 'sharedGoals', safeGoalId, 'chunks', d.id)).catch(() => undefined)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSharedGoal(goalId: string): Promise<void> {
  const safeId = goalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sharedGoals/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'sharedGoals', safeId));
    if (!snap.exists()) return;
    await deleteSharedGoalEvidenceChunks(safeId).catch(() => undefined);
    await deleteDoc(doc(db, 'sharedGoals', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}
