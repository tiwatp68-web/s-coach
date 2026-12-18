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
  CoachingRecord,
  PlcPost,
  SupervisorDirectoryEntry,
  TeacherDirectoryEntry,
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
        displayName: safeDisplayName,
        photoURL: effectivePhotoUrl,
        persona,
        schoolName: effectiveSchool,
        subjectGroup: effectiveSubjectGroup,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userDocRef, {
        uid: user.uid,
        displayName: safeDisplayName,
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
    displayName: safeDisplayName,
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

function buildCoachingPayloadMap(rec: CoachingRecord): Record<string, unknown> {
  const raw: Record<string, unknown> = {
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
  };
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined) cleaned[k] = v;
  }
  return cleaned;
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
        await updateDoc(docRef, fields);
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

export async function saveAppointmentFileChunks(
  appointmentId: string,
  ownerUid: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<number> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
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
        const chunkId = `${safeApptId}_c${chunkIndex}`;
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
  mimeType = 'application/octet-stream'
): Promise<string> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeApptId}/chunks`;
  try {
    const q = query(collection(db, 'coachingAppointments', safeApptId, 'chunks'), limit(45));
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

export async function deleteAppointmentFileChunks(appointmentId: string): Promise<void> {
  const safeApptId = appointmentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `coachingAppointments/${safeApptId}/chunks`;
  try {
    const q = query(collection(db, 'coachingAppointments', safeApptId, 'chunks'), limit(45));
    const snap = await getDocs(q);
    if (snap.empty) return;
    await Promise.all(
      snap.docs.map((d) =>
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

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}
