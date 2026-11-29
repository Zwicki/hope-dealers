import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';
import crypto from 'node:crypto';

const STORE_NAME = 'hope-dealers-cloud-db';
const MASTER_KEY = 'master-state-v1';

const FIREBASE_PROJECT_ID = 'gen-lang-client-0262683249';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SUPER_ADMIN_EMAIL = 'rfannin25@gmail.com';

let cachedCerts: Record<string, string> | null = null;
let cachedCertsExpiresAt = 0;

async function getFirebaseCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Firebase certs (${res.status})`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  aud: string;
  iss: string;
  exp: number;
  iat?: number;
  hopeDealersRole?: string;
  appRoles?: {
    hopeDealers?: string;
    [key: string]: unknown;
  };
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseClaims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;

    const header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8')
    ) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getFirebaseCerts();
    let certPem = certs[header.kid];
    if (!certPem) {
      cachedCertsExpiresAt = 0;
      const refreshed = await getFirebaseCerts();
      certPem = refreshed[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(
      certPem,
      Buffer.from(sigB64, 'base64url')
    );
    if (!signatureValid) return null;

    const claims = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as VerifiedFirebaseClaims;

    const nowSec = Math.floor(Date.now() / 1000);
    if (claims.aud !== FIREBASE_PROJECT_ID) return null;
    if (claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
      return null;
    }
    if (typeof claims.exp !== 'number' || claims.exp <= nowSec) return null;
    if (!claims.sub || typeof claims.sub !== 'string') return null;

    return claims;
  } catch {
    return null;
  }
}

function isSuperAdminClaims(claims: VerifiedFirebaseClaims | null): boolean {
  if (!claims) return false;
  const email = String(claims.email || '')
    .trim()
    .toLowerCase();
  return email === SUPER_ADMIN_EMAIL && claims.email_verified === true;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isAuthorizedOutreachOrStaff(
  claims: VerifiedFirebaseClaims | null,
  existing: CloudMasterRecord | null
): boolean {
  if (!claims || claims.email_verified !== true) return false;
  const email = String(claims.email || '')
    .trim()
    .toLowerCase();
  if (!email) return false;
  if (isSuperAdminClaims(claims)) return true;

  const envAllowlist = String(process.env.HOPE_DEALERS_AUTHORIZED_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (envAllowlist.includes(email)) return true;

  const claimHdRole = String(
    claims.appRoles?.hopeDealers || claims.hopeDealersRole || ''
  )
    .trim()
    .toLowerCase();
  if (['admin', 'coordinator', 'volunteer', 'outreach'].includes(claimHdRole)) {
    return true;
  }

  const users = Array.isArray(existing?.users) ? existing.users : [];
  return users.some((u) => {
    if (!isPlainObject(u)) return false;
    const uEmail = String(u.email || '')
      .trim()
      .toLowerCase();
    if (!uEmail || uEmail !== email) return false;
    if (u.active === false) return false;
    const role = String(u.role || '').trim().toLowerCase();
    const ecoRole = String(u.ecosystemRole || '').trim().toLowerCase();
    return (
      ['superuser', 'admin', 'coordinator', 'volunteer'].includes(role) ||
      ['admin', 'coordinator', 'volunteer', 'outreach'].includes(ecoRole)
    );
  });
}

function redactFreeTextPii(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return (
    trimmed
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
      .replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, '[redacted]')
      .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[redacted]')
      .trim() || fallback
  );
}

function redactStreetName(raw: unknown, fallback: string): string {
  const cleaned = redactFreeTextPii(raw, '')
    .replace(/\b\d{1,6}\s+(?=[A-Za-z])/g, '')
    .replace(/\b(?:Apt|Apartment|Suite|Ste|Unit|Lot|#)\s*[A-Za-z0-9-]+\b,?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^,\s*|,\s*$/g, '')
    .trim();
  return cleaned || fallback;
}

function sanitizeSafeDateString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function finiteNonNeg(raw: unknown, fallback = 0): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : fallback;
}

function sanitizeGpsPath(raw: unknown): [number, number][] {
  if (!Array.isArray(raw)) return [];
  const valid: [number, number][] = [];
  for (const pt of raw) {
    if (
      Array.isArray(pt) &&
      pt.length >= 2 &&
      typeof pt[0] === 'number' &&
      typeof pt[1] === 'number' &&
      Number.isFinite(pt[0]) &&
      Number.isFinite(pt[1]) &&
      pt[0] >= -90 &&
      pt[0] <= 90 &&
      pt[1] >= -180 &&
      pt[1] <= 180
    ) {
      valid.push([pt[0], pt[1]]);
    }
  }
  return valid;
}

function redactWalkPoint(point: unknown): Record<string, unknown> | undefined {
  if (!point || typeof point !== 'object' || Array.isArray(point)) return undefined;
  const p = point as Record<string, unknown>;
  if (typeof p.lat !== 'number' || !Number.isFinite(p.lat) || typeof p.lng !== 'number' || !Number.isFinite(p.lng)) {
    return undefined;
  }
  const timestamp = sanitizeSafeDateString(p.timestamp);
  return {
    lat: p.lat,
    lng: p.lng,
    ...(p.streetName !== undefined
      ? { streetName: redactStreetName(p.streetName, 'Chillicothe Outreach Corridor') }
      : {}),
    ...(timestamp ? { timestamp } : {}),
  };
}

function redactInteractionPoint(point: unknown): Record<string, unknown> | null {
  if (!point || typeof point !== 'object' || Array.isArray(point)) return null;
  const p = point as Record<string, unknown>;
  if (typeof p.lat !== 'number' || !Number.isFinite(p.lat) || typeof p.lng !== 'number' || !Number.isFinite(p.lng)) {
    return null;
  }
  const kind = p.kind === 'prayer' || p.kind === 'service' ? p.kind : 'interaction';
  const timestamp = sanitizeSafeDateString(p.timestamp) || '';
  return {
    ...(typeof p.id === 'string' && p.id.trim() ? { id: redactFreeTextPii(p.id, '') } : {}),
    ...(typeof p.walkId === 'string' && p.walkId.trim() ? { walkId: redactFreeTextPii(p.walkId, '') } : {}),
    lat: p.lat,
    lng: p.lng,
    ...(p.streetName !== undefined
      ? { streetName: redactStreetName(p.streetName, 'Chillicothe Outreach Corridor') }
      : {}),
    ...(timestamp ? { timestamp } : {}),
    kind,
    ...(typeof p.peopleCount === 'number' && Number.isFinite(p.peopleCount) && p.peopleCount > 0
      ? { peopleCount: p.peopleCount }
      : {}),
  };
}

function redactPublicWalk(w: SyncEntity): SyncEntity {
  const safeW: Record<string, unknown> = isPlainObject(w) ? w : {};
  const streetsWalked = Array.isArray(safeW.streetsWalked)
    ? (safeW.streetsWalked as unknown[])
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => redactStreetName(s, 'Chillicothe Outreach Corridor'))
        .filter(Boolean)
    : [];
  const safeStartPoint = redactWalkPoint(safeW.startPoint);
  const safeEndPoint = redactWalkPoint(safeW.endPoint);
  const safeInteractionLocations = Array.isArray(safeW.interactionLocations)
    ? safeW.interactionLocations
        .map(redactInteractionPoint)
        .filter((pt): pt is Record<string, unknown> => pt !== null)
    : undefined;
  const safeDate = sanitizeSafeDateString(safeW.date) || '';
  const safeStartTime = sanitizeSafeDateString(safeW.startTime);
  const safeEndTime = sanitizeSafeDateString(safeW.endTime);
  const safeUpdatedAt = sanitizeSafeDateString(safeW.updatedAt);

  return {
    id: String(safeW.id || ''),
    date: safeDate,
    ...(safeStartTime ? { startTime: safeStartTime } : {}),
    ...(safeEndTime ? { endTime: safeEndTime } : {}),
    durationMinutes: finiteNonNeg(safeW.durationMinutes, 0),
    recorderName: 'Hope Dealers Outreach Team',
    groupMembers: ['Hope Dealers Team'],
    groupSize:
      typeof safeW.groupSize === 'number' &&
      Number.isFinite(safeW.groupSize) &&
      safeW.groupSize > 0
        ? safeW.groupSize
        : 1,
    volunteerHours: finiteNonNeg(safeW.volunteerHours, 0),
    milesWalked: finiteNonNeg(safeW.milesWalked, 0),
    streetsWalked,
    ...(safeStartPoint ? { startPoint: safeStartPoint } : {}),
    ...(safeEndPoint ? { endPoint: safeEndPoint } : {}),
    gpsPath: sanitizeGpsPath(safeW.gpsPath),
    ...(safeInteractionLocations
      ? { interactionLocations: safeInteractionLocations }
      : {}),
    interactionsCount: finiteNonNeg(safeW.interactionsCount, 0),
    prayersCount: finiteNonNeg(safeW.prayersCount, 0),
    serviceLinkagesCount: finiteNonNeg(safeW.serviceLinkagesCount, 0),
    trashBagsCount: finiteNonNeg(safeW.trashBagsCount, 0),
    trashWeightLbs: finiteNonNeg(safeW.trashWeightLbs, 0),
    syncStatus: safeW.syncStatus === 'pending' ? 'pending' : 'synced',
    ...(safeUpdatedAt ? { updatedAt: safeUpdatedAt } : {}),
  };
}

function redactPublicPin(p: SyncEntity): SyncEntity {
  const safeP: Record<string, unknown> = isPlainObject(p) ? p : {};
  const rawName = String(safeP.firstName || '').trim();
  const isGroup =
    /group|people|couple|family|friends|several|two|men|women|neighbors/i.test(
      rawName
    ) || Number(safeP.peopleCount || 1) > 1;
  const type = safeP.type === 'service' || safeP.type === 'both' ? safeP.type : 'prayer';
  let description = 'Prayed together and offered encouragement.';
  if (type === 'service') {
    description = 'Connected neighbor with community support resources.';
  } else if (type === 'both') {
    description = 'Prayed together and provided community resource linkage.';
  }
  const safeTimestamp = sanitizeSafeDateString(safeP.timestamp) || '';
  const safeUpdatedAt = sanitizeSafeDateString(safeP.updatedAt);
  const safeNeedCategories = Array.isArray(safeP.needCategories)
    ? safeP.needCategories
        .filter((c): c is string => typeof c === 'string' && /^[a-z0-9_]+$/i.test(c.trim()))
        .map((c) => c.trim())
    : [];

  return {
    id: String(safeP.id || ''),
    walkId: String(safeP.walkId || ''),
    timestamp: safeTimestamp,
    lat: typeof safeP.lat === 'number' && Number.isFinite(safeP.lat) ? safeP.lat : 39.3331,
    lng: typeof safeP.lng === 'number' && Number.isFinite(safeP.lng) ? safeP.lng : -82.9824,
    streetName: redactStreetName(safeP.streetName, 'Chillicothe Outreach Corridor'),
    firstName: isGroup ? 'Group of Neighbors' : 'Community Neighbor',
    ...(typeof safeP.peopleCount === 'number' && Number.isFinite(safeP.peopleCount) && safeP.peopleCount > 0
      ? { peopleCount: safeP.peopleCount }
      : {}),
    description,
    type,
    needCategories: safeNeedCategories,
    loggedByRecorder: 'Hope Dealers Team',
    groupMembers: ['Hope Dealers Team'],
    syncStatus: safeP.syncStatus === 'pending' ? 'pending' : 'synced',
    ...(typeof safeP.manuallyRelocated === 'boolean' ? { manuallyRelocated: safeP.manuallyRelocated } : {}),
    ...(typeof safeP.snapToPath === 'boolean' ? { snapToPath: safeP.snapToPath } : {}),
    ...(typeof safeP.snappedWalkId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(safeP.snappedWalkId.trim())
      ? { snappedWalkId: safeP.snappedWalkId.trim() }
      : {}),
    ...(safeUpdatedAt ? { updatedAt: safeUpdatedAt } : {}),
  };
}

interface SyncEntity {
  id: string;
  updatedAt?: string;
  startTime?: string;
  timestamp?: string;
  name?: string;
  email?: string;
  password?: unknown;
  phone?: unknown;
  [key: string]: unknown;
}

interface CloudMasterRecord {
  users: SyncEntity[];
  walks: SyncEntity[];
  pins: SyncEntity[];
  deletedWalkIds: string[];
  deletedPinIds: string[];
  deletedUserIds: string[];
  lbsPerTrashBag?: number;
  updatedAt: string;
}

const NO_CACHE_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
};

function sanitizeUserForStorage(u: SyncEntity): SyncEntity {
  if (!isPlainObject(u)) return {} as SyncEntity;
  const { password: _pw, ...safe } = u;
  return safe as SyncEntity;
}

function sanitizeUserForResponse(u: SyncEntity): SyncEntity {
  if (!isPlainObject(u)) return {} as SyncEntity;
  const { password: _pw, phone: _ph, ...safe } = u;
  return safe as SyncEntity;
}

function sanitizeWalkForStorage(w: SyncEntity): SyncEntity {
  if (!isPlainObject(w)) return {} as SyncEntity;
  const clean: Record<string, unknown> = { ...w };
  if (clean.streetsWalked !== undefined) {
    clean.streetsWalked = Array.isArray(clean.streetsWalked)
      ? clean.streetsWalked.filter(
          (s): s is string => typeof s === 'string' && s.trim().length > 0
        )
      : [];
  }
  if (clean.gpsPath !== undefined) {
    clean.gpsPath = sanitizeGpsPath(clean.gpsPath);
  }
  if (clean.interactionLocations !== undefined) {
    clean.interactionLocations = Array.isArray(clean.interactionLocations)
      ? clean.interactionLocations.filter(isPlainObject)
      : [];
  }
  if (clean.startPoint !== undefined && !isPlainObject(clean.startPoint)) {
    delete clean.startPoint;
  }
  if (clean.endPoint !== undefined && !isPlainObject(clean.endPoint)) {
    delete clean.endPoint;
  }
  return clean as SyncEntity;
}

function sanitizePinForStorage(p: SyncEntity): SyncEntity {
  if (!isPlainObject(p)) return {} as SyncEntity;
  const clean: Record<string, unknown> = { ...p };
  if (clean.needCategories !== undefined) {
    clean.needCategories = Array.isArray(clean.needCategories)
      ? clean.needCategories.filter(
          (c): c is string => typeof c === 'string' && c.trim().length > 0
        )
      : [];
  }
  return clean as SyncEntity;
}

function buildPublicRecord(
  record: CloudMasterRecord | null,
  includeAdminFields: boolean,
  includeRawOutreachData = false
) {
  if (!isPlainObject(record)) return null;
  const rawWalks = (Array.isArray(record.walks) ? record.walks : []).filter(isPlainObject) as SyncEntity[];
  const rawPins = (Array.isArray(record.pins) ? record.pins : []).filter(isPlainObject) as SyncEntity[];
  const cleanIds = (arr: unknown): string[] =>
    Array.isArray(arr)
      ? arr.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
  const base = {
    walks: includeRawOutreachData ? rawWalks.map(sanitizeWalkForStorage) : rawWalks.map(redactPublicWalk),
    pins: includeRawOutreachData ? rawPins.map(sanitizePinForStorage) : rawPins.map(redactPublicPin),
    deletedWalkIds: cleanIds(record.deletedWalkIds),
    deletedPinIds: cleanIds(record.deletedPinIds),
    lbsPerTrashBag:
      typeof record.lbsPerTrashBag === 'number' && Number.isFinite(record.lbsPerTrashBag)
        ? record.lbsPerTrashBag
        : 15,
    updatedAt: record.updatedAt,
  };
  if (includeAdminFields) {
    return {
      ...base,
      users: (Array.isArray(record.users) ? record.users : [])
        .filter(isPlainObject)
        .map((u) => sanitizeUserForResponse(u as SyncEntity)),
      deletedUserIds: cleanIds(record.deletedUserIds),
    };
  }
  return base;
}

function mergeById(
  existingList: SyncEntity[],
  incomingList: SyncEntity[],
  deletedIdsSet: Set<string>
): SyncEntity[] {
  const map = new Map<string, SyncEntity>();

  for (const item of existingList || []) {
    if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id || deletedIdsSet.has(item.id)) continue;
    map.set(item.id, item);
  }

  for (const item of incomingList || []) {
    if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id || deletedIdsSet.has(item.id)) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      const prevTime = prev.updatedAt || '';
      const nextTime = item.updatedAt || '';
      if (!prevTime || nextTime >= prevTime) {
        map.set(item.id, item);
      }
    }
  }

  return Array.from(map.values());
}

function mergeUsers(
  existingUsers: SyncEntity[],
  incomingUsers: SyncEntity[],
  deletedUserIdsSet: Set<string>
): SyncEntity[] {
  const byName = new Map<string, SyncEntity>();

  for (const u of [...(existingUsers || []), ...(incomingUsers || [])]) {
    if (!isPlainObject(u) || typeof u.name !== 'string' || !u.name.trim()) continue;
    if (typeof u.id === 'string' && deletedUserIdsSet.has(u.id)) continue;
    const key = u.name.trim().toLowerCase();
    if (!key) continue;
    const sanitized = sanitizeUserForStorage(u as SyncEntity);
    const prev = byName.get(key);
    if (!prev || sanitized.role === 'superuser') {
      byName.set(key, sanitized);
    }
  }

  return Array.from(byName.values());
}

async function getBearerClaims(
  req: Request
): Promise<{ hasAuthHeader: boolean; claims: VerifiedFirebaseClaims | null }> {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { hasAuthHeader: false, claims: null };
  }
  const claims = await verifyFirebaseIdToken(match[1].trim());
  return { hasAuthHeader: true, claims };
}

export default async (req: Request, _context: Context) => {
  try {
    if (req.method === 'GET') {
      const { claims } = await getBearerClaims(req);
      const store = getStore({ name: STORE_NAME, consistency: 'strong' });
      const existing = (await store.get(MASTER_KEY, {
        type: 'json',
        consistency: 'strong',
      })) as CloudMasterRecord | null;

      const isSuperAdmin = isSuperAdminClaims(claims);
      const isAuthorized = isAuthorizedOutreachOrStaff(claims, existing);

      return new Response(
        JSON.stringify({
          ok: true,
          record: buildPublicRecord(existing, isSuperAdmin, isAuthorized),
        }),
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (req.method === 'POST') {
      const { claims } = await getBearerClaims(req);
      if (!claims) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: 'Authentication required. Please sign in with Firebase Auth.',
          }),
          { status: 401, headers: NO_CACHE_HEADERS }
        );
      }

      const store = getStore({ name: STORE_NAME, consistency: 'strong' });
      const existingOnPost = (await store.get(MASTER_KEY, {
        type: 'json',
        consistency: 'strong',
      })) as CloudMasterRecord | null;

      const isSuperAdmin = isSuperAdminClaims(claims);
      if (!isAuthorizedOutreachOrStaff(claims, existingOnPost)) {
        return new Response(
          JSON.stringify({
            ok: false,
            error:
              'Forbidden: verified email with authorized Hope Dealers outreach or staff role is required.',
          }),
          { status: 403, headers: NO_CACHE_HEADERS }
        );
      }

      let rawBody: unknown;
      try {
        rawBody = await req.json();
      } catch {
        return new Response(
          JSON.stringify({ ok: false, error: 'Invalid JSON request body.' }),
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }

      if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: 'Request body must be a non-null JSON object.',
          }),
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }

      const body = rawBody as {
        mode?: 'merge' | 'replace';
        users?: SyncEntity[];
        walks?: SyncEntity[];
        pins?: SyncEntity[];
        deletedWalkIds?: string[];
        deletedPinIds?: string[];
        deletedUserIds?: string[];
        lbsPerTrashBag?: number;
      };

      const arrayFields = [
        'walks',
        'pins',
        'deletedWalkIds',
        'deletedPinIds',
        'users',
        'deletedUserIds',
      ] as const;
      for (const field of arrayFields) {
        if (body[field] !== undefined && !Array.isArray(body[field])) {
          return new Response(
            JSON.stringify({ ok: false, error: `${field} must be an array.` }),
            { status: 400, headers: NO_CACHE_HEADERS }
          );
        }
      }

      for (const objField of ['walks', 'pins', 'users'] as const) {
        const arr = body[objField];
        if (arr !== undefined && arr.some((item: unknown) => !isPlainObject(item))) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `${objField} elements must be non-null JSON objects.`,
            }),
            { status: 400, headers: NO_CACHE_HEADERS }
          );
        }
      }

      for (const idField of ['deletedWalkIds', 'deletedPinIds', 'deletedUserIds'] as const) {
        const arr = body[idField];
        if (arr !== undefined && arr.some((id: unknown) => typeof id !== 'string' || !id.trim())) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `${idField} elements must be non-empty strings.`,
            }),
            { status: 400, headers: NO_CACHE_HEADERS }
          );
        }
      }

      if (body.mode !== undefined && body.mode !== 'merge' && body.mode !== 'replace') {
        return new Response(
          JSON.stringify({ ok: false, error: 'mode must be "merge" or "replace".' }),
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }

      if (
        body.lbsPerTrashBag !== undefined &&
        (typeof body.lbsPerTrashBag !== 'number' ||
          !Number.isFinite(body.lbsPerTrashBag) ||
          body.lbsPerTrashBag <= 0)
      ) {
        return new Response(
          JSON.stringify({ ok: false, error: 'lbsPerTrashBag must be a positive number.' }),
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }

      const touchesAdminOnlyFields =
        body.mode === 'replace' ||
        body.users !== undefined ||
        body.deletedUserIds !== undefined ||
        body.lbsPerTrashBag !== undefined;

      if (touchesAdminOnlyFields && !isSuperAdmin) {
        return new Response(
          JSON.stringify({
            ok: false,
            error:
              'Forbidden: SuperAdmin privileges with verified email are required for replace or roster/config updates.',
          }),
          { status: 403, headers: NO_CACHE_HEADERS }
        );
      }

      const nowIso = new Date().toISOString();

      const cleanWalks = (body.walks || []).map(sanitizeWalkForStorage);
      const cleanPins = (body.pins || []).map(sanitizePinForStorage);
      const cleanDeletedWalkIds = (body.deletedWalkIds || []).map((id) => id.trim());
      const cleanDeletedPinIds = (body.deletedPinIds || []).map((id) => id.trim());
      const cleanDeletedUserIds = (body.deletedUserIds || []).map((id) => id.trim());

      if (body.mode === 'replace') {
        const replaced: CloudMasterRecord = {
          users: (body.users || []).map(sanitizeUserForStorage),
          walks: cleanWalks,
          pins: cleanPins,
          deletedWalkIds: cleanDeletedWalkIds,
          deletedPinIds: cleanDeletedPinIds,
          deletedUserIds: cleanDeletedUserIds,
          lbsPerTrashBag: body.lbsPerTrashBag || 15,
          updatedAt: nowIso,
        };
        await store.setJSON(MASTER_KEY, replaced);
        return new Response(
          JSON.stringify({
            ok: true,
            record: buildPublicRecord(replaced, isSuperAdmin, true),
          }),
          { status: 200, headers: NO_CACHE_HEADERS }
        );
      }

      const existing = existingOnPost || {
        users: [],
        walks: [],
        pins: [],
        deletedWalkIds: [],
        deletedPinIds: [],
        deletedUserIds: [],
        updatedAt: nowIso,
      };

      const deletedWalksSet = new Set<string>([
        ...(Array.isArray(existing.deletedWalkIds)
          ? existing.deletedWalkIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          : []),
        ...cleanDeletedWalkIds,
      ]);
      const deletedPinsSet = new Set<string>([
        ...(Array.isArray(existing.deletedPinIds)
          ? existing.deletedPinIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          : []),
        ...cleanDeletedPinIds,
      ]);
      const deletedUsersSet = new Set<string>([
        ...(Array.isArray(existing.deletedUserIds)
          ? existing.deletedUserIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          : []),
        ...(isSuperAdmin ? cleanDeletedUserIds : []),
      ]);

      const mergedWalks = mergeById(
        (existing.walks || []).map(sanitizeWalkForStorage),
        cleanWalks,
        deletedWalksSet
      ).sort((a, b) =>
        String(b.startTime || '').localeCompare(String(a.startTime || ''))
      );

      const mergedPins = mergeById(
        (existing.pins || []).map(sanitizePinForStorage),
        cleanPins,
        deletedPinsSet
      ).sort((a, b) =>
        String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
      );

      const mergedUsers = mergeUsers(
        existing.users || [],
        isSuperAdmin ? body.users || [] : [],
        deletedUsersSet
      );

      const mergedRecord: CloudMasterRecord = {
        users: mergedUsers,
        walks: mergedWalks,
        pins: mergedPins,
        deletedWalkIds: Array.from(deletedWalksSet),
        deletedPinIds: Array.from(deletedPinsSet),
        deletedUserIds: Array.from(deletedUsersSet),
        lbsPerTrashBag: isSuperAdmin
          ? body.lbsPerTrashBag ?? existing.lbsPerTrashBag ?? 15
          : existing.lbsPerTrashBag ?? 15,
        updatedAt: nowIso,
      };

      await store.setJSON(MASTER_KEY, mergedRecord);

      return new Response(
        JSON.stringify({
          ok: true,
          record: buildPublicRecord(mergedRecord, isSuperAdmin, true),
        }),
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed' }),
      {
        status: 405,
        headers: NO_CACHE_HEADERS,
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error:
          err instanceof Error ? err.message : 'Netlify Cloud Store error',
      }),
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
};
