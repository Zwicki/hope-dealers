# Unified Ecosystem Contract
**Version:** 1.0.0  
**Effective Date:** 2026-11-26  
**Owner / Super Admin:** Rick Fannin, CT (`rfannin25@gmail.com`)  
**Covered Applications:**
1. **Progress Path** (Clinical EHR — Invite-Only) · `Zwicki/ProgressPath`
2. **PUSH for Recovery** (Client Recovery Companion) · `PUSH-for-Recovery`
3. **Hope Dealers** (Community & Nonprofit) · `Zwicki/hope-dealers`

---

## 1. Shared Firebase Backend
All three applications authenticate against **one Firebase project** and read/write **one named Firestore database** with strict collection-level HIPAA isolation:

- **Firebase Project ID:** `gen-lang-client-0262683249`
- **Firestore Database ID:** `ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846`
- **Auth Providers:** Google SSO, Microsoft SSO (where enabled), Email/Password
- **Single Source of Truth for Types:** `src/types/ecosystem.ts` (copy verbatim into each repo)
- **Single Source of Truth for Rules:** `firestore.ecosystem.rules` (authored and deployed from Progress Path; mirrored read-only in other repos)

---

## 2. Four-Layer HIPAA Data Isolation Model

| Layer | Collections | Who Can Read | Who Can Write | PHI? |
| :--- | :--- | :--- | :--- | :--- |
| **Layer 1: Canonical Identity** | `users/{uid}` | Owner (`uid`), active Progress Path clinicians/admins, Hope Dealers admins | Owner (profile fields only, cannot escalate `appRoles`/`role`), Super Admin / Clinician Admin | Limited (Identity/Linkage) |
| **Layer 2: Clinical EHR** | `clients/*`, `clients/*/clinicalRecords/*`, `sessions/*`, `assessments/*`, `progressPathUsers/*`, `progressPathTemplates/*`, `clinicianProfiles/*` | Active Progress Path clinicians (caseload-scoped) & Supervisors/Admins ONLY | Active Progress Path clinicians & Supervisors/Admins ONLY (`progressPathUsers`: Super Admin only) | **YES — STRICT PHI** |
| **Layer 3: Shared Recovery Bridge** | `users/{uid}/inventorySubmissions/*`, `users/{uid}/awareResults/*`, `users/{uid}/relapsePlan/*`, `users/{uid}/relapseAnalyses/*`, `users/{uid}/journalEntries/*`, `users/{uid}/settings/*`, `clinicalHomework/*`, `clinicalMessages/*`, `curriculumProgress/*` | Owner (`uid`) + active Progress Path Clinician/Admin | Owner (`uid`) for own recovery entries & homework completion; Clinician/Admin for relapse plans, assigned homework, messages | **YES — Recovery Data** |
| **Layer 4: Hope Dealers Community** | `hope_dealers_events/*`, `hope_dealers_resources/*`, `hope_dealers_posts/*`, `hope_dealers_volunteers/*`, `hope_dealers_walks/*` | Public/Members (events/resources/posts); Owner + Hope Dealers Staff (volunteers) | Hope Dealers Staff (events/resources); Members (own posts/walks/volunteer signup) | **NO — Zero PHI** |

---

## 3. Canonical `users/{uid}` Identity Rules
1. **Document ID MUST be the Firebase Auth `uid`** for all new accounts across all three apps. Never generate `user_<timestamp>` document IDs.
2. **Per-App Role Map (`appRoles`):**
   - `appRoles.progressPath`: `'super_admin' | 'admin' | 'supervisor' | 'clinician' | 'none'`
   - `appRoles.pushForRecovery`: `'admin' | 'counselor' | 'client' | 'peer_mentor' | 'none'`
   - `appRoles.hopeDealers`: `'admin' | 'coordinator' | 'volunteer' | 'member' | 'none'`
3. **Backward Compatibility:** Keep legacy `role` (`'user' | 'counselor' | 'clinical_director' | 'admin' | 'super_admin'`) and `profile.name` populated so existing PUSH v1 screens continue working during transition.
4. **Legacy UID Consolidation:** Merged legacy documents (`user_<timestamp>`) are **not deleted** immediately; instead, their IDs are recorded in `users/{canonicalUid}.legacyUids[]` and the legacy doc is marked `archivedIntoUid: canonicalUid` and `status: 'disabled'`.

---

## 4. Rules Deployment SOP
> **CRITICAL:** Never deploy `PUSH-for-Recovery/firestore.rules` directly. Always publish `firestore.ecosystem.rules` from Progress Path to Firebase Console → Firestore Database (`ai-studio-pushforrecovery-266b51cc-47ce-45d9-8a5c-8c9f3d08c846`) → Rules.

---

## 5. Coordination Guide for Waves 2 & 3 (Including `/teamwork`)
Once Phase 0 & Wave 1 are verified in Progress Path:
- **Wave 2 (`PUSH-for-Recovery`):** Copy `src/types/ecosystem.ts` and `firestore.ecosystem.rules`, update user bootstrap to key strictly by `auth.uid`, write `appRoles.pushForRecovery: 'client'`, and read `clinicalHomework` / `relapsePlan` by canonical `uid` (with fallback to `legacyUids[]`).
- **Wave 3 (`Hope Dealers Website`):** Copy `src/types/ecosystem.ts` and Firebase config (`gen-lang-client-0262683249`), replace localStorage / Supabase auth with Firebase Auth SSO, provision `appRoles.hopeDealers: 'member'` on signup, and store community data strictly in `hope_dealers_*`.
- **Using `/teamwork`:** Add all 3 local folders to a multi-root workspace and provide this file (`docs/UNIFIED_ECOSYSTEM_CONTRACT.md`) as the shared contract brief so parallel agents stay 100% aligned.
