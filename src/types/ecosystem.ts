/**
 * UNIFIED ECOSYSTEM CONTRACT TYPES (v1.0.0)
 * ---------------------------------------------------------------------------
 * Zero-dependency canonical TypeScript schema shared across:
 *   1. Progress Path (Clinical EHR — Invite-Only)
 *   2. PUSH for Recovery (Client Recovery Companion)
 *   3. Hope Dealers (Community & Nonprofit)
 *
 * Copy this file verbatim into all three repositories to prevent schema drift.
 */

export const ECOSYSTEM_CONTRACT_VERSION = '1.0.0';

export const ECOSYSTEM_FIREBASE_IDENTITY = {
  projectId: 'gen-lang-client-0262683249',
  firestoreDatabaseId: 'ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846',
  superAdminEmail: 'rfannin25@gmail.com'
} as const;

export const ECOSYSTEM_COLLECTIONS = {
  // Layer 1: Canonical Identity
  users: 'users',

  // Layer 2: Progress Path Clinical EHR (Strict PHI — Clinician/Admin ONLY)
  progressPathUsers: 'progressPathUsers',
  clients: 'clients',
  sessions: 'sessions',
  assessments: 'assessments',
  progressPathTemplates: 'progressPathTemplates',
  clinicianProfiles: 'clinicianProfiles',

  // Layer 3: Shared Recovery Bridge (Owner + Assigned Clinician/Admin)
  clinicalHomework: 'clinicalHomework',
  clinicalMessages: 'clinicalMessages',
  curriculumProgress: 'curriculumProgress',
  curriculumModules: 'curriculumModules',
  videos: 'videos',

  // Layer 4: Hope Dealers Community (Zero PHI)
  hopeDealersEvents: 'hope_dealers_events',
  hopeDealersPosts: 'hope_dealers_posts',
  hopeDealersResources: 'hope_dealers_resources',
  hopeDealersVolunteers: 'hope_dealers_volunteers',
  hopeDealersWalks: 'hope_dealers_walks'
} as const;

export type ProgressPathAppRole = 'super_admin' | 'admin' | 'supervisor' | 'clinician' | 'none';
export type PushAppRole = 'admin' | 'counselor' | 'client' | 'peer_mentor' | 'none';
export type HopeDealersAppRole = 'admin' | 'coordinator' | 'volunteer' | 'member' | 'none';

export type LegacyPushRole = 'user' | 'counselor' | 'clinical_director' | 'admin' | 'super_admin';

export interface EcosystemAppRoles {
  progressPath: ProgressPathAppRole;
  pushForRecovery: PushAppRole;
  hopeDealers: HopeDealersAppRole;
}

export interface EcosystemUserDocument {
  /** Canonical Document ID — MUST equal Firebase Auth UID for all new accounts */
  uid: string;
  /** Normalized lowercase email */
  email: string;
  name: string;
  credentials?: string;
  status: 'active' | 'invited' | 'disabled';

  /** Unified per-app role matrix */
  appRoles: EcosystemAppRoles;

  /** Clinical & Recovery linkage */
  assignedClinicianEmail?: string;
  counselorKey?: string;
  programs?: string[];

  /** Historical non-canonical PUSH doc IDs consolidated into this canonical UID */
  legacyUids?: string[];
  /** Present only on archived legacy docs pointing to their canonical UID */
  archivedIntoUid?: string;
  isTestUser?: boolean;

  /** Backward-compatibility fields preserved for existing PUSH v1 code */
  role: LegacyPushRole;
  profile?: {
    name: string;
    soberDate?: string;
    counselorKey?: string;
  };

  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface RawEcosystemUserRecord {
  docId: string;
  uid?: string;
  email?: string;
  name?: string;
  credentials?: string;
  status?: string;
  role?: string;
  roles?: string[];
  securityGroup?: string;
  securityGroups?: string[];
  appRoles?: Partial<EcosystemAppRoles>;
  assignedClinicianEmail?: string;
  counselorKey?: string;
  programs?: string[];
  legacyUids?: string[];
  archivedIntoUid?: string;
  isTestUser?: boolean;
  isArchived?: boolean;
  isHidden?: boolean;
  profile?: {
    name?: string;
    soberDate?: string;
    counselorKey?: string;
    isTestUser?: boolean;
    securityGroup?: string;
    securityGroups?: string[];
  };
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface DuplicateUidCluster {
  clusterKey: string;
  email: string;
  displayName: string;
  canonicalDoc: RawEcosystemUserRecord;
  legacyDocs: RawEcosystemUserRecord[];
  allDocIds: string[];
  isAlreadyConsolidated: boolean;
}

export interface EcosystemIdentityAuditReport {
  totalDocs: number;
  activeCanonicalCount: number;
  archivedLegacyCount: number;
  testAccountCount: number;
  duplicateClusters: DuplicateUidCluster[];
}

export interface UnifiedClinicalHomeworkDoc {
  id: string;
  /** Canonical Firebase Auth UID of the client */
  userId: string;
  /** Backward-compatible alias for PUSH v1 queries */
  clientId: string;
  userEmail?: string;
  clientName: string;
  counselorId: string;
  counselorName: string;
  counselorEmail?: string;
  title: string;
  description: string;
  category: 'Coping Skill' | 'CBT Refutation' | 'Relapse Prevention' | 'Recovery Action' | string;
  /** Optional cognitive distortion metadata for closed-loop CBT exercises */
  distortionId?: string;
  distortionLabel?: string;
  cbtExerciseName?: string;
  sessionId?: string;
  sessionDate: string;
  dueDate?: string;
  assignedAt: string;
  status: 'assigned' | 'in_progress' | 'completed';
  completed?: boolean;
  completedAt?: string;
  clientReflection?: string;
  viewedByClient?: boolean;
}
