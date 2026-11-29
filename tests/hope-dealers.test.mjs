import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const repoRequire = createRequire(path.join(REPO_ROOT, 'package.json'));

async function loadTsModuleInMemory(entryRelativePath) {
  const entryPath = path.join(REPO_ROOT, entryRelativePath);
  const stubPlugin = {
    name: 'node-test-stubs',
    setup(build) {
      build.onResolve(
        { filter: /^(@supabase\/supabase-js|\.\/firebaseEcosystem|firebase\/.*)$/ },
        (args) => ({ path: args.path, namespace: 'stub' })
      );
      build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
        contents: `
          export const createClient = () => null;
          export const ecosystemAuth = { currentUser: null };
          export const getEcosystemIdToken = async () => null;
        `,
        loader: 'js',
      }));
    },
  };

  const result = await esbuild.build({
    entryPoints: [entryPath],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    plugins: [stubPlugin],
    define: {
      'import.meta.env': JSON.stringify({
        VITE_SUPABASE_URL: '',
        VITE_SUPABASE_ANON_KEY: '',
      }),
    },
  });

  const code = result.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', code);
  fn(mod.exports, repoRequire, mod, entryPath, path.dirname(entryPath));
  return mod.exports;
}

test('cloudSyncService.normalizeWalkInteractions auto-balances prayers and service linkages', async () => {
  const { normalizeWalkInteractions } = await loadTsModuleInMemory('src/services/cloudSyncService.ts');

  const baseWalk = {
    id: 'walk_1',
    date: '2026-11-27',
    startTime: '2026-11-27T10:00:00.000Z',
    durationMinutes: 45,
    recorderName: 'Outreach Team',
    groupMembers: ['Outreach Team'],
    groupSize: 2,
    volunteerHours: 1.5,
    milesWalked: 1.2,
    streetsWalked: ['Paint St'],
    gpsPath: [],
    interactionsCount: 0,
    prayersCount: 2,
    serviceLinkagesCount: 3,
    trashBagsCount: 1,
    trashWeightLbs: 15,
    syncStatus: 'pending',
  };

  const balanced = normalizeWalkInteractions(baseWalk);
  assert.equal(balanced.interactionsCount, 5);
  assert.equal(balanced.prayersCount, 2);
  assert.equal(balanced.serviceLinkagesCount, 3);

  const pins = [
    {
      id: 'pin_1',
      walkId: 'walk_1',
      timestamp: '2026-11-27T10:10:00.000Z',
      lat: 39.3331,
      lng: -82.9824,
      streetName: 'Paint St',
      firstName: 'Friend',
      peopleCount: 2,
      description: 'Prayer and resource referral',
      type: 'both',
      needCategories: ['food_water'],
      loggedByRecorder: 'Outreach Team',
      groupMembers: ['Outreach Team'],
      syncStatus: 'pending',
    },
    {
      id: 'pin_2',
      walkId: 'walk_1',
      timestamp: '2026-11-27T10:20:00.000Z',
      lat: 39.334,
      lng: -82.981,
      streetName: 'E Main St',
      firstName: 'Friend',
      peopleCount: 2,
      description: 'Housing support',
      type: 'service',
      needCategories: ['shelter_housing'],
      loggedByRecorder: 'Outreach Team',
      groupMembers: ['Outreach Team'],
      syncStatus: 'pending',
    },
  ];

  const withPins = normalizeWalkInteractions({ ...baseWalk, prayersCount: 0, serviceLinkagesCount: 0 }, pins);
  assert.equal(withPins.prayersCount, 2);
  assert.equal(withPins.serviceLinkagesCount, 4);
  assert.equal(withPins.interactionsCount, 6);
});

test('hopeDealers.ts exports 7 canonical NEED_CATEGORIES and Chillicothe center coordinates', async () => {
  const { NEED_CATEGORIES, CHILLICOTHE_CENTER } = await loadTsModuleInMemory('src/types/hopeDealers.ts');
  assert.deepEqual(
    NEED_CATEGORIES.map((c) => c.id),
    [
      'food_water',
      'shelter_housing',
      'detox_recovery',
      'clothing_hygiene',
      'medical_mental',
      'crisis_support',
      'employment_id',
    ]
  );
  assert.equal(CHILLICOTHE_CENTER.length, 2);
  assert.ok(CHILLICOTHE_CENTER[0] > 39 && CHILLICOTHE_CENTER[0] < 40);
  assert.ok(CHILLICOTHE_CENTER[1] < -82 && CHILLICOTHE_CENTER[1] > -84);
});

test('ecosystem.ts exports canonical projectId, firestoreDatabaseId, superAdminEmail, and collections', async () => {
  const { ECOSYSTEM_FIREBASE_IDENTITY, ECOSYSTEM_COLLECTIONS } = await loadTsModuleInMemory('src/types/ecosystem.ts');
  assert.equal(ECOSYSTEM_FIREBASE_IDENTITY.projectId, 'gen-lang-client-0262683249');
  assert.equal(
    ECOSYSTEM_FIREBASE_IDENTITY.firestoreDatabaseId,
    'ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846'
  );
  assert.equal(ECOSYSTEM_FIREBASE_IDENTITY.superAdminEmail, 'rfannin25@gmail.com');
  assert.equal(ECOSYSTEM_COLLECTIONS.ecosystemManifest, 'ecosystem_manifest');
  assert.equal(ECOSYSTEM_COLLECTIONS.ecosystemPunchlist, 'ecosystem_punchlist');
});

test('firestore.ecosystem.rules protects Layer 2 clients and includes ecosystem manifest/punchlist rules', () => {
  const rules = fs.readFileSync(path.join(REPO_ROOT, 'firestore.ecosystem.rules'), 'utf-8');
  assert.match(rules, /match \/ecosystem_manifest\/\{docId\}/);
  assert.match(rules, /match \/ecosystem_punchlist\/\{itemId\}/);
  const clientsSection = rules.match(/match \/clients\/\{clientId\}[\s\S]*?match \/sessions\/\{sessionId\}/);
  assert.ok(clientsSection, 'Expected Layer 2 /clients/{clientId} block');
  assert.equal(/isHopeDealersStaff/.test(clientsSection[0]), false);
});

test('src/ and netlify/functions/ contain zero hardcoded password or access-code assignments', () => {
  const roots = [path.join(REPO_ROOT, 'src'), path.join(REPO_ROOT, 'netlify/functions')];
  const files = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|mts|js|mjs)$/.test(entry.name)) files.push(full);
    }
  }
  roots.forEach(walk);
  assert.ok(files.length > 0);
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf-8');
    assert.equal(/SUPER_USER_PASSWORD\s*[:=]/.test(text), false, `Found SUPER_USER_PASSWORD in ${f}`);
    assert.equal(/teamAccessCode\s*[:=]\s*['"][^'"]+['"]/.test(text), false, `Found hardcoded teamAccessCode in ${f}`);
  }
});
