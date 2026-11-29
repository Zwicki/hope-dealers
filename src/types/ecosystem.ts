/**
 * UNIFIED ECOSYSTEM CONTRACT TYPES (v1.1.0)
 * ---------------------------------------------------------------------------
 * Zero-dependency canonical TypeScript schema shared across the 5-project
 * Unified Recovery Ecosystem:
 *   1. Progress Path (Clinical EHR — Invite-Only, Layer 2 Strict PHI)
 *   2. PUSH for Recovery (Client Recovery Bridge, Layers 1 & 3)
 *   3. Hope Dealers (Community Outreach & Nonprofit, Layer 4 Zero PHI)
 *   4. Life Recovery Society (Nonprofit Hub & Impact Aggregator, Layer 4 Zero PHI)
 *   5. Chillicothe Community Resources (Directory, Meetings & Events, Layer 4 Zero PHI)
 *
 * Copy this file verbatim (byte-identical) across Firebase-linked repositories
 * (`Progress Path/src/types/ecosystem.ts`, `PUSH/types/ecosystem.ts`,
 * `Hope Dealers/src/types/ecosystem.ts`) to prevent schema drift.
 */

export const ECOSYSTEM_CONTRACT_VERSION = '1.0.0';
export const ECOSYSTEM_MANIFEST_SCHEMA_VERSION = '2.0.0';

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
  rviSnapshots: 'rviSnapshots',
  outcomeEvents: 'outcomeEvents',
  drugCourtComplianceSummaries: 'drugCourtComplianceSummaries',

  // Layer 3: Shared Recovery Bridge (Owner + Assigned Clinician/Admin)
  clinicalHomework: 'clinicalHomework',
  clinicalMessages: 'clinicalMessages',
  curriculumProgress: 'curriculumProgress',
  curriculumModules: 'curriculumModules',
  userRecoveryData: 'user_recovery_data',
  videos: 'videos',

  // Layer 4: Hope Dealers & Public Ecosystem Feeds (Zero PHI)
  hopeDealersEvents: 'hope_dealers_events',
  hopeDealersPosts: 'hope_dealers_posts',
  hopeDealersResources: 'hope_dealers_resources',
  hopeDealersVolunteers: 'hope_dealers_volunteers',
  hopeDealersWalks: 'hope_dealers_walks',
  ecosystemManifest: 'ecosystem_manifest',
  ecosystemPunchlist: 'ecosystem_punchlist'
} as const;

export type ProgressPathAppRole = 'super_admin' | 'admin' | 'supervisor' | 'clinician' | 'none';
export type PushAppRole = 'admin' | 'counselor' | 'client' | 'peer_mentor' | 'none';
export type HopeDealersAppRole = 'admin' | 'coordinator' | 'volunteer' | 'member' | 'none';

export type LegacyPushRole = 'user' | 'counselor' | 'clinical_director' | 'admin' | 'super_admin';

export type PushExtendedRole =
  | PushAppRole
  | LegacyPushRole
  | 'recovery_user'
  | 'recovery_resident'
  | 'resident'
  | 'house_manager'
  | 'recovery_house_manager'
  | 'board_member'
  | 'recovery_coach_sponsor'
  | 'content_contributor'
  | 'user_administrator'
  | 'super_user'
  | 'test_user';

export const PUSH_NON_PRIVILEGED_SELF_ROLES = [
  'client',
  'recovery_user',
  'resident',
  'none'
] as const;

export type PushNonPrivilegedSelfRole = (typeof PUSH_NON_PRIVILEGED_SELF_ROLES)[number];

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

/** Alias preserving contract terminology across documentation and services */
export type CanonicalUserDoc = EcosystemUserDocument;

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

// =============================================================================
// 5-PROJECT ECOSYSTEM MANIFEST, HEALTHCHECK & OWNER PUNCHLIST CONTRACTS
// =============================================================================

export type EcosystemProjectId =
  | 'progress_path'
  | 'push_for_recovery'
  | 'hope_dealers'
  | 'life_recovery_society'
  | 'chillicothe_resources'
  | 'cross_ecosystem';

export interface EcosystemProjectFeatureSummary {
  id: string;
  title: string;
  description: string;
  status?: 'live' | 'in_progress' | 'planned' | 'blocked';
  privacyLayer?: 1 | 2 | 3 | 4;
}

export interface EcosystemProjectSummary {
  id: EcosystemProjectId;
  number?: number;
  name: string;
  shortName: string;
  tagline: string;
  description?: string;
  primaryLayer?: 1 | 2 | 3 | 4;
  layersTouched?: Array<1 | 2 | 3 | 4>;
  privacyLayer?: string;
  phiBoundary?: string;
  phiClassification?: string;
  productionUrl?: string;
  repoName?: string;
  repoSlug?: string;
  techStack?: string[];
  stack?: string[];
  keyMetrics?: Array<{ label: string; value: string }>;
  capabilities?: string[];
  queuedIntegrations?: string[];
  keyFeatures?: EcosystemProjectFeatureSummary[];
  inboundFeeds?: string[];
  outboundFeeds?: string[];
}

export interface PrivacyLayerSpec {
  layer: 1 | 2 | 3 | 4;
  id?: string;
  name: string;
  classification?: string;
  privacyClass?: string;
  containsPhi?: boolean;
  accessSummary?: string;
  description?: string;
  ruleSummary?: string;
  collections: string[];
  projects: EcosystemProjectId[];
  guardrails?: string[];
}

export interface SyntheticJourneyStep {
  stepNumber?: number;
  step?: number;
  project: EcosystemProjectId;
  projectName?: string;
  layer?: 1 | 2 | 3 | 4;
  privacyLayer?: string;
  actor: string;
  syntheticRecordId?: string;
  action: string;
  dataPayloadSummary?: string[];
  emittedDataSummary?: string;
  privacyGuarantee?: string;
  zeroPhiOnPublicSurface?: boolean;
}

export interface HealthcheckFinding {
  id: string;
  project: EcosystemProjectId;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  status: 'open' | 'in_progress' | 'resolved';
  title: string;
  description: string;
  filePath?: string;
  remediation: string;
  punchlistItemId?: string;
}

export interface HealthcheckSummary {
  status: string;
  checkedAt: string;
  reportPath?: string;
  totalFindings: number;
  openActionItems: number;
  bySeverity?: Record<string, number>;
  byProject?: Record<string, number>;
  findings?: HealthcheckFinding[];
}

export interface EcosystemManifest {
  version: string;
  updatedAt: string;
  ledgerSource: string;
  ecosystemName?: string;
  owner?: {
    name: string;
    role: string;
  };
  projects: EcosystemProjectSummary[];
  layers: PrivacyLayerSpec[];
  syntheticJourney: SyntheticJourneyStep[];
  healthcheckSummary: HealthcheckSummary;
  punchlistSummary: {
    total: number;
    byProject: Record<string, number>;
    byStatus: Record<string, number>;
    byPriority?: Record<string, number>;
  };
}

export type EcosystemPunchlistStatus = 'planned' | 'in_progress' | 'blocked' | 'done';
export type EcosystemPunchlistPriority = 'critical' | 'high' | 'medium' | 'low';

export interface EcosystemPunchlistItem {
  id: string;
  project: EcosystemProjectId;
  title: string;
  description: string;
  category: string;
  status: EcosystemPunchlistStatus;
  priority: EcosystemPunchlistPriority;
  source: string;
  ownerNotes?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface EcosystemPunchlistDocument {
  version: string;
  updatedAt: string;
  updatedBy: string;
  ledgerSource: string;
  healthcheckSource?: string;
  countsByProject: Record<string, number>;
  countsByStatus: Record<string, number>;
  items: EcosystemPunchlistItem[];
}

// =============================================================================
// NORMALIZED PUSH ROLE & LEGACY ROLE MAPPING HELPERS (ZERO-DEPENDENCY)
// =============================================================================

const NON_PRIVILEGED_PUSH_SELF_SET = new Set<string>([
  'client',
  'recovery_user',
  'resident',
  'recovery_resident',
  'user',
  'none'
]);

/**
 * Normalizes any PUSH legacy `UserRole`, `ApplicationRole`, or ledger alias
 * into the canonical 5-value `PushAppRole` enum (`admin | counselor | client | peer_mentor | none`).
 */
export function normalizePushAppRole(role?: string | null): PushAppRole {
  const clean = String(role || '').trim().toLowerCase();
  if (!clean || clean === 'none') return 'none';
  if (
    clean === 'super_admin' ||
    clean === 'super_user' ||
    clean === 'admin' ||
    clean === 'user_administrator' ||
    clean === 'board_member'
  ) {
    return 'admin';
  }
  if (
    clean === 'counselor' ||
    clean === 'clinical_director' ||
    clean === 'house_manager' ||
    clean === 'recovery_house_manager'
  ) {
    return 'counselor';
  }
  if (
    clean === 'peer_mentor' ||
    clean === 'recovery_coach_sponsor' ||
    clean === 'content_contributor'
  ) {
    return 'peer_mentor';
  }
  if (
    clean === 'client' ||
    clean === 'user' ||
    clean === 'recovery_user' ||
    clean === 'resident' ||
    clean === 'recovery_resident' ||
    clean === 'test_user'
  ) {
    return 'client';
  }
  return 'none';
}

/**
 * Maps any PUSH extended/app role string to PUSH v1's `LegacyPushRole`.
 */
export function normalizeLegacyPushRole(role?: string | null): LegacyPushRole {
  const clean = String(role || '').trim().toLowerCase();
  if (clean === 'super_admin' || clean === 'super_user') return 'super_admin';
  if (clean === 'admin' || clean === 'user_administrator' || clean === 'board_member') return 'admin';
  if (clean === 'clinical_director') return 'clinical_director';
  if (
    clean === 'counselor' ||
    clean === 'house_manager' ||
    clean === 'recovery_house_manager'
  ) {
    return 'counselor';
  }
  return 'user';
}

/**
 * Maps canonical `EcosystemAppRoles` back to PUSH v1's `LegacyPushRole`.
 */
export function toLegacyPushRoleFromAppRoles(
  appRoles?: Partial<EcosystemAppRoles> | null
): LegacyPushRole {
  if (!appRoles) return 'user';
  if (appRoles.progressPath === 'super_admin') return 'super_admin';
  if (appRoles.progressPath === 'admin' || appRoles.pushForRecovery === 'admin') return 'admin';
  if (appRoles.progressPath === 'supervisor') return 'clinical_director';
  if (appRoles.progressPath === 'clinician' || appRoles.pushForRecovery === 'counselor') {
    return 'counselor';
  }
  return 'user';
}

/**
 * Returns true only for non-privileged PUSH self-assignable roles
 * (`client`, `recovery_user`, `resident`, `recovery_resident`, `user`, `none`).
 */
export function isNonEscalatingPushSelfRole(role?: string | null): boolean {
  const clean = String(role || '').trim().toLowerCase();
  return clean === '' || NON_PRIVILEGED_PUSH_SELF_SET.has(clean);
}
