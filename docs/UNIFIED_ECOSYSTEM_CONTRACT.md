# Unified Ecosystem Contract
**Version:** 1.1.0  
**Effective Date:** 2026-11-27  
**Owner / Super Admin:** Rick Fannin, CT (`rfannin25@gmail.com`)  
**Covered Applications (5-Project Unified Recovery Ecosystem):**
1. **Progress Path** (Clinical EHR, AI Scribe, RVI 2.0, PhD Research, Drug Court PO — Invite-Only) · `Zwicki/ProgressPath` · `C:\Users\rfann\OneDrive\Progress Path`
2. **PUSH for Recovery** (Client Recovery Companion, Coach Rick AI, Recovery Academy, NARR Sober Living OS) · `PUSH-for-Recovery-2026-10-17-1237e` · `https://pushforrecovery.com`
3. **Hope Dealers** (Street Outreach GPS Walks, Prayer/SDOH Encounter Pins, Volunteers — Zero PHI) · `Zwicki/hope-dealers` · `https://hopedealers.net`
4. **Life Recovery Society** (501(c)(3) Nonprofit Hub, Made for More Residences, Community Impact Engine — Zero PHI) · `Zwicki/liferecoverysociety` · `https://liferecoverysociety.org`
5. **Chillicothe Community Resources** (268-Resource Ross County Directory, 51 Meetings Feed, Multimodal AI Event Hub — Zero PHI) · `Zwicki/chillicothecommunityresources` · `https://chillicothecommunityresources.com`

---

## 1. Shared Firebase Backend & Cross-App Feed Bridges
Projects 1, 2, and 3 authenticate against **one Firebase project** and read/write **one named Firestore database** with strict collection-level HIPAA / 42 CFR Part 2 isolation. Projects 4 and 5 do **not** bundle the Firebase SDK and operate strictly in Layer 4 via public HTTPS APIs, Netlify Functions/Blobs, and Cloud Run zero-PHI feeds:

- **Firebase Project ID:** `gen-lang-client-0262683249`
- **Firestore Database ID:** `ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846`
- **Auth Providers:** Google SSO, Microsoft SSO (where enabled), Email/Password
- **Single Source of Truth for Types:** `src/types/ecosystem.ts` (authored in Progress Path, copied verbatim into PUSH for Recovery and Hope Dealers)
- **Single Source of Truth for Rules:** `firestore.ecosystem.rules` (authored and deployed from Progress Path; mirrored identically to `PUSH-for-Recovery-2026-10-17-1237e/firestore.rules` and `Hope Dealers Website/firestore.ecosystem.rules`)
- **Canonical Ecosystem Seed Files:**
  - `C:\Users\rfann\OneDrive\Ecosystem-Shared\ecosystem-manifest.json` (Layer 4 public zero-PHI showcase manifest)
  - `C:\Users\rfann\OneDrive\Ecosystem-Shared\ecosystem-punchlist.json` (Owner-only consolidated 5-project punchlist)
  - `C:\Users\rfann\OneDrive\Ecosystem-Shared\ECOSYSTEM_SYNC_LEDGER.md` (Cross-project AI sync ledger)

---

## 2. Four-Layer HIPAA & 42 CFR Part 2 Data Isolation Model

| Layer | Collections & Stores | Who Can Read | Who Can Write | PHI? |
| :--- | :--- | :--- | :--- | :--- |
| **Layer 1: Canonical Identity** | `users/{uid}` | Owner (`uid`), active Progress Path clinicians/admins, Hope Dealers admins | Owner (profile fields only, cannot escalate `appRoles`/`role`), Super Admin / Clinician Admin | Limited (Identity/Linkage) |
| **Layer 2: Clinical EHR** | `clients/*`, `clients/*/clinicalRecords/*`, `sessions/*`, `assessments/*`, `progressPathUsers/*`, `progressPathTemplates/*`, `clinicianProfiles/*`, `rviSnapshots/*`, `outcomeEvents/*`, `drugCourtComplianceSummaries/*` | Active Progress Path clinicians (caseload-scoped) & Supervisors/Admins ONLY (`drugCourtComplianceSummaries`: ROI-consented traffic-light compliance only, zero notes) | Active Progress Path clinicians & Supervisors/Admins ONLY (`progressPathUsers`: Super Admin only) | **YES — STRICT HIPAA PHI + 42 CFR Part 2** |
| **Layer 3: Shared Recovery Bridge** | `users/{uid}/inventorySubmissions/*`, `users/{uid}/awareResults/*`, `users/{uid}/relapsePlan/*`, `users/{uid}/relapseAnalyses/*`, `users/{uid}/journalEntries/*`, `users/{uid}/settings/*`, `user_recovery_data/{docId}`, `clinicalHomework/*`, `clinicalMessages/*`, `curriculumProgress/*`, `curriculumModules/*`, `videos/*` | Owner (`uid`) + active Progress Path Clinician/Admin (`curriculumModules/*` & `videos/*`: public/signed-in read) | Owner (`uid`) for own recovery entries & homework completion; Clinician/Admin for relapse plans, assigned homework, messages; Super Admin for `curriculumModules/*` & `videos/*` | **YES — Recovery Data** (except public `curriculumModules`) |
| **Layer 4: Community, Nonprofit, Public Resources & Ecosystem Showcase** | **Firestore:** `hope_dealers_events/*`, `hope_dealers_resources/*`, `hope_dealers_posts/*`, `hope_dealers_volunteers/*`, `hope_dealers_walks/*`, `ecosystem_manifest/current`<br>**Non-Firebase Public Stores:** LRS `/api/impact-sync` (Netlify Blobs `community-impact`), CCR `resources.json` (268), `embeddedMeetingsSeed.ts` (51), `community-events.json` (12) | Public / Unauthenticated (`hope_dealers_volunteers/*`: Owner + Hope Dealers Staff only; `ecosystem_manifest/current`: public read) | Hope Dealers Staff (`events`/`resources`); Members (own `posts`/`walks`/volunteer signup); `ecosystem_manifest/current`: Super Admin (`isAdmin()`) only | **NO — ZERO PHI** |

### Owner-Only Ecosystem Governance Store (Strictly Super Admin)
- **`ecosystem_punchlist/{itemId}`** (Firestore + PUSH Cloud Run `/api/ecosystem/punchlist`):
  - **Read & Write:** Strictly restricted to `isAdmin()` (`rfannin25@gmail.com` with `email_verified == true`). Unauthenticated callers receive `401` (API) / `PERMISSION_DENIED` (Firestore); any other signed-in user receives `403` / `PERMISSION_DENIED`.
  - **Zero-PHI Rule:** Punchlist descriptions and owner notes must never contain real client names, emails, phones, UIDs, or clinical narratives.

---

## 3. Canonical `users/{uid}` Identity, Role Normalization & Shared Enums

1. **Document ID MUST be the Firebase Auth `uid`** for all new accounts across Firebase-connected apps. Never generate `user_<timestamp>` document IDs.
2. **Per-App Role Map (`appRoles`):**
   - `appRoles.progressPath`: `'super_admin' | 'admin' | 'supervisor' | 'clinician' | 'none'`
   - `appRoles.pushForRecovery`: `'admin' | 'counselor' | 'client' | 'peer_mentor' | 'none'`
   - `appRoles.hopeDealers`: `'admin' | 'coordinator' | 'volunteer' | 'member' | 'none'`
3. **PUSH Role Normalization Contract:**
   - Firestore rules (`isSelfNonEscalatingUserCreate`) permit self-signup ONLY with `appRoles.pushForRecovery in ['client', 'none']`.
   - PUSH internal `ApplicationRole` values normalize cleanly to `PushAppRole`:
     - `'super_user' | 'user_administrator' | 'clinical_director'` -> `'admin'`
     - `'counselor'` -> `'counselor'`
     - `'recovery_coach_sponsor' | 'recovery_house_manager' | 'content_contributor'` -> `'peer_mentor'`
     - `'recovery_user' | 'recovery_resident'` -> `'client'`
     - `'test_user'` or unset -> `'none'` (with `isTestUser: true` where applicable)
4. **Canonical Substances (`PUSH_SUBSTANCE_OPTIONS` === `SUBSTANCES` — 8 items):**
   `Alcohol`, `Marijuana`, `Opioids (Heroin, Fentanyl, etc.)`, `Benzodiazepines (Xanax, Valium, etc.)`, `Stimulants (Cocaine, Meth, etc.)`, `Hallucinogens`, `Nicotine`, `Other`.
5. **Formal Relapse Analysis (`users/{uid}/relapseAnalyses/*`):**
   Must emit canonical RVI 2.0 closed-loop fields (`date`, `substanceOrBehavior`, `triggers`, `warningSignsMissed`, `spiritualFactors`, `scheduleFactors`, `lessonsLearned`, `summary`) alongside PUSH UI-specific fields.
6. **Hope Dealers Street Need Categories (`NeedCategoryId` — 7 items):**
   `food_water`, `shelter_housing`, `detox_recovery`, `clothing_hygiene`, `medical_mental`, `crisis_support`, `employment_id`.
7. **Legacy UID Consolidation:** Merged legacy documents (`user_<timestamp>`) are retained with `archivedIntoUid: canonicalUid`, `status: 'disabled'`, and IDs appended to `users/{canonicalUid}.legacyUids[]`.

---

## 4. Rules Deployment SOP
> **CRITICAL:** Never deploy stale v1 rules (`PUSH/firestore.rules` prior to sync) or diverge between repositories.
> 1. Author and test canonical rules in `C:\Users\rfann\OneDrive\Progress Path\firestore.ecosystem.rules`.
> 2. Mirror the exact file byte-for-byte to:
>    - `C:\Users\rfann\antigravity\PUSH-for-Recovery-2026-10-17-1237e\firestore.rules`
>    - `C:\Users\rfann\OneDrive\Life Recovery Society\Hope Dealers Website\firestore.ecosystem.rules`
> 3. Deploy to Firebase Project `gen-lang-client-0262683249` -> Firestore Database `ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846`.

---

## 5. Cross-App Bridges, Public Feeds & Zero-PHI Invariants

1. **Progress Path <-> PUSH Cloud Run Clinical Bridge (`/api/sync/*`):**
   - Server-to-server bridge calls (`/api/push-recovery/cohort`, `/api/push-recovery/push`) MUST present a valid Firebase ID token (`isClinicianOrAdmin`) or verified `X-Ecosystem-Bridge-Key` secret. Unauthenticated access to Layer 2/3 PII endpoints is strictly prohibited.
2. **PUSH / Hope Dealers -> Life Recovery Society (`/api/impact-sync`):**
   - Public Layer 4 impact feeds MUST consume only zero-PHI aggregate/anonymized endpoints (e.g., `GET /api/public/sober-living/impact`). Never transmit `recipientName`, `recipientEmail`, `recipientPhone`, `recipientUid`, `recorderEmail`, or personal/crisis narratives to public JSON bundles or `/community-impact`.
   - TLS verification MUST remain enabled (`NODE_TLS_REJECT_UNAUTHORIZED = "0"` is strictly forbidden).
3. **Chillicothe Community Resources <-> PUSH & Progress Path:**
   - CCR exposes strictly Layer 4 public resources (`resources.json`), recovery meetings (`embeddedMeetingsSeed.ts` + PUSH `/api/meetings/*` via `VITE_PUSH_RECOVERY_API_URL`), and events (`community-events.json`).
4. **Live Ecosystem Showcase (`/ecosystem` on `pushforrecovery.com`):**
   - `GET /api/ecosystem/manifest` (and `ecosystem_manifest/current`): public, unauthenticated, strictly zero-PHI (synthetic demo journey uses `Alex Rivera (Synthetic Demo)` / `demo_uid_alex_rivera` / `RES-DEMO01` / `DC-2026-104`).
   - `GET/POST/PATCH /api/ecosystem/punchlist` & `POST /api/ecosystem/sync`: strictly gated to verified `rfannin25@gmail.com` Firebase ID tokens.
5. **Cross-Repo AI Rule Parity:**
   - Every repository maintains an identical `.gemini/rules/ecosystem-sync.md` requiring pre-edit ledger checks and pre-push `tsc --noEmit` + test verification.
