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
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { PlcPost } from './types';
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
  schoolName: string
): Promise<{ user: User; profile: UserWorkspaceProfile }> {
  const effectiveSchool =
    persona === 'admin' && !schoolName.trim()
      ? 'ศูนย์บริหารจัดการระบบ S-COACH AI'
      : schoolName.trim().slice(0, 150);

  if (!effectiveSchool) {
    throw new Error('SCHOOL_NAME_REQUIRED');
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
  const safePhotoUrl = (user.photoURL || '').slice(0, 500);

  let existingSnap;
  try {
    existingSnap = await getDoc(userDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  try {
    if (existingSnap && existingSnap.exists()) {
      await updateDoc(userDocRef, {
        displayName: safeDisplayName,
        photoURL: safePhotoUrl,
        persona,
        schoolName: effectiveSchool,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userDocRef, {
        uid: user.uid,
        displayName: safeDisplayName,
        photoURL: safePhotoUrl,
        persona,
        schoolName: effectiveSchool,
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

  return {
    user,
    profile: {
      uid: user.uid,
      displayName: safeDisplayName,
      photoURL: safePhotoUrl,
      persona,
      schoolName: effectiveSchool,
    },
  };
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
  try {
    if (isNew) {
      await setDoc(docRef, {
        uid: safeUid,
        displayName: profile.displayName.trim().slice(0, 120),
        photoURL: profile.photoURL.trim().slice(0, 500),
        persona: profile.persona,
        schoolName: profile.schoolName.trim().slice(0, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName: profile.displayName.trim().slice(0, 120),
        photoURL: profile.photoURL.trim().slice(0, 500),
        persona: profile.persona,
        schoolName: profile.schoolName.trim().slice(0, 150),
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${safeUid}`;
  try {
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

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}
