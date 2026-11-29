import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  ECOSYSTEM_COLLECTIONS,
  ECOSYSTEM_FIREBASE_IDENTITY,
  type EcosystemAppRoles,
  type HopeDealersAppRole,
} from '../types/ecosystem';
import type { UserAccount, WalkSession } from '../types/hopeDealers';

// Shared Unified Ecosystem Firebase Project (gen-lang-client-0262683249)
// Strictly isolated to Layer 1 (users/{uid} own profile) and Layer 4 (hope_dealers_* zero-PHI collections).
const firebaseConfig = {
  projectId: ECOSYSTEM_FIREBASE_IDENTITY.projectId,
  appId: '1:63873202408:web:5caae2bc3237db1f67315d',
  apiKey: 'AIzaSyB1k6AXdXMpH6O7ohmSIURm6ql1r8ud21I',
  authDomain: 'gen-lang-client-0262683249.firebaseapp.com',
  firestoreDatabaseId: ECOSYSTEM_FIREBASE_IDENTITY.firestoreDatabaseId,
  storageBucket: 'gen-lang-client-0262683249.firebasestorage.app',
  messagingSenderId: '63873202408',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const ecosystemDb: Firestore = getFirestore(
  app,
  firebaseConfig.firestoreDatabaseId
);
export const ecosystemAuth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function isSuperAdminEmail(email?: string | null): boolean {
  return (
    String(email || '')
      .trim()
      .toLowerCase() === ECOSYSTEM_FIREBASE_IDENTITY.superAdminEmail
  );
}

function mapHopeDealersRoleToPortalRole(
  hdRole: HopeDealersAppRole
): 'superuser' | 'volunteer' {
  return hdRole === 'admin' || hdRole === 'coordinator'
    ? 'superuser'
    : 'volunteer';
}

/**
 * Resolves (or safely provisions) the signed-in user's canonical `users/{uid}` document
 * and maps their `appRoles.hopeDealers` into a Hope Dealers `UserAccount`.
 * Never touches clinical EHR or PUSH recovery collections.
 */
export async function resolveEcosystemUserAccount(
  fbUser: FirebaseUser
): Promise<UserAccount> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').trim().toLowerCase();
  const displayName =
    fbUser.displayName || (email ? email.split('@')[0] : 'Hope Dealer');
  const isSuper = isSuperAdminEmail(email);
  const nowIso = new Date().toISOString();

  let hopeDealersRole: HopeDealersAppRole = isSuper ? 'admin' : 'member';
  let resolvedName = displayName;

  try {
    const userRef = doc(ecosystemDb, ECOSYSTEM_COLLECTIONS.users, uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() || {};
      resolvedName = data.name || data.profile?.name || displayName;
      const existingHd = data.appRoles?.hopeDealers as
        | HopeDealersAppRole
        | undefined;
      if (isSuper) {
        hopeDealersRole = 'admin';
      } else if (existingHd && existingHd !== 'none') {
        hopeDealersRole = existingHd;
      } else {
        hopeDealersRole = 'member';
      }

      // If `appRoles` wasn't initialized on this legacy doc yet, attach non-escalating defaults
      if (!data.appRoles && !isSuper) {
        const defaultRoles: EcosystemAppRoles = {
          progressPath: 'none',
          pushForRecovery: 'none',
          hopeDealers: 'member',
        };
        await setDoc(
          userRef,
          {
            uid,
            email,
            name: resolvedName,
            role: data.role || 'user',
            status: 'active',
            appRoles: defaultRoles,
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => {});
      }
    } else {
      // First-time sign-in across the unified ecosystem: create canonical users/{uid}
      const newAppRoles: EcosystemAppRoles = isSuper
        ? {
            progressPath: 'super_admin',
            pushForRecovery: 'admin',
            hopeDealers: 'admin',
          }
        : {
            progressPath: 'none',
            pushForRecovery: 'none',
            hopeDealers: 'member',
          };

      await setDoc(
        userRef,
        {
          uid,
          email,
          name: resolvedName,
          role: isSuper ? 'super_admin' : 'user',
          status: 'active',
          appRoles: newAppRoles,
          profile: { name: resolvedName },
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      ).catch(() => {});
    }

    // Mirror volunteer directory entry strictly in isolated Layer 4 (hope_dealers_volunteers)
    await setDoc(
      doc(ecosystemDb, ECOSYSTEM_COLLECTIONS.hopeDealersVolunteers, uid),
      {
        uid,
        email,
        name: resolvedName,
        hopeDealersRole,
        lastActiveAt: nowIso,
      },
      { merge: true }
    ).catch(() => {});
  } catch (err) {
    console.warn('[Hope Dealers Ecosystem] Profile resolution notice:', err);
  }

  return {
    id: uid,
    firebaseUid: uid,
    name: resolvedName,
    email,
    role: mapHopeDealersRoleToPortalRole(hopeDealersRole),
    ecosystemRole: hopeDealersRole,
    createdAt: nowIso,
    active: true,
  };
}

export async function signInWithGoogleEcosystem(): Promise<UserAccount> {
  const result = await signInWithPopup(ecosystemAuth, googleProvider);
  return resolveEcosystemUserAccount(result.user);
}

export async function signInWithEmailEcosystem(
  email: string,
  password: string
): Promise<UserAccount> {
  const result = await signInWithEmailAndPassword(
    ecosystemAuth,
    email.trim().toLowerCase(),
    password
  );
  return resolveEcosystemUserAccount(result.user);
}

export async function registerWithEmailEcosystem(
  email: string,
  password: string,
  displayName?: string
): Promise<UserAccount> {
  const result = await createUserWithEmailAndPassword(
    ecosystemAuth,
    email.trim().toLowerCase(),
    password
  );
  if (displayName && displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim() }).catch(
      () => {}
    );
  }
  return resolveEcosystemUserAccount(result.user);
}

export async function getEcosystemIdToken(
  forceRefresh = false
): Promise<string | null> {
  const user = ecosystemAuth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signOutEcosystem(): Promise<void> {
  try {
    await signOut(ecosystemAuth);
  } catch {
    // ignore
  }
}

export function subscribeToEcosystemAuth(
  onUser: (account: UserAccount | null) => void
): () => void {
  return onAuthStateChanged(ecosystemAuth, async (fbUser) => {
    if (!fbUser) {
      onUser(null);
      return;
    }
    const account = await resolveEcosystemUserAccount(fbUser);
    onUser(account);
  });
}

/**
 * Mirrors a completed street outreach walk strictly into Layer 4 (`hope_dealers_walks`)
 * when the user is signed in via Firebase Auth SSO. Zero clinical PHI.
 */
export async function syncWalkToEcosystemFirestore(
  walk: WalkSession
): Promise<void> {
  const currentFbUser = ecosystemAuth.currentUser;
  if (!currentFbUser || !walk?.id) return;

  try {
    await setDoc(
      doc(ecosystemDb, ECOSYSTEM_COLLECTIONS.hopeDealersWalks, walk.id),
      {
        ...walk,
        uid: currentFbUser.uid,
        syncedViaEcosystemAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[Hope Dealers Ecosystem] Walk mirror notice:', err);
  }
}
