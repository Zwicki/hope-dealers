# Unified 5-Project Ecosystem AI Coordination Rule

This repository is part of Rick Fannin's unified 5-project recovery ecosystem:
1. **Progress Path** (`C:\Users\rfann\OneDrive\Progress Path`) — Clinical EHR, AI Scribe, RVI 2.0, Case Manager SDOH Punchlist, PhD Research, Drug Court PO
2. **PUSH for Recovery** (`C:\Users\rfann\antigravity\PUSH-for-Recovery-2026-10-17-1237e`) — Client Recovery App, Rick the AI Recovery Coach, Nightly Inventory, Formal Relapse Analysis (`https://pushforrecovery.com`)
3. **Hope Dealers** (`C:\Users\rfann\OneDrive\Life Recovery Society\Hope Dealers Website`) — Community Walks & Volunteers (ZERO PHI)
4. **Life Recovery Society** (`C:\Users\rfann\OneDrive\Life Recovery Society\life recovery society website`) — Nonprofit Hub, Sober Living, Grants (`https://liferecoverysociety.org`, ZERO PHI)
5. **Chillicothe Community Resources** (`C:\Users\rfann\OneDrive\#Serenity Wellness\Chillicothe Community Resources`) — Public Local Resource Directory, AA/NA 12-Step Meetings, Food Banks, Financial/Housing Aid, Community/MH/Recovery Events (`https://chillicothecommunityresources.com`, ZERO PHI)

## 1. Mandatory `/plan` Ecosystem Impact Review
Whenever the user invokes `/plan` (or proposes any new feature, schema change, or integration):
1. **ALWAYS read `C:\Users\rfann\OneDrive\Ecosystem-Shared\ECOSYSTEM_SYNC_LEDGER.md` first** before drafting the plan.
2. **Include a 5-Project Ecosystem Impact Matrix** explicitly evaluating whether Progress Path, PUSH for Recovery, Hope Dealers, Life Recovery Society, or Chillicothe Community Resources are affected (shared Firestore collections, security rules, auth `appRoles`, APIs, or UI handoffs).
3. **Cross-Repo Planning:** If 2+ projects are impacted, inspect the other affected local repo(s) (using read-only research subagents if needed) so schemas and contracts align on day one, and recommend `/teamwork` for parallel multi-repo execution.

## 2. Mandatory Pre-Push Verification Per Repo
Before committing or pushing in ANY repository (whether working solo or inside a `/teamwork` swarm):
1. Run TypeScript typechecking (`tsc --noEmit` or the repo's equivalent build/typecheck command) and confirm **0 errors**.
2. Run the repo's relevant unit/integration tests and confirm **100% pass**.
3. Check `git status` per repo to guarantee **ZERO client PHI**, no backup exports, and no `node_modules/` are staged.

## 3. Mandatory Post-Ship Sync
Whenever you ship a feature, schema change, security rule update, or new cross-app integration:
- Append a concise dated entry to `C:\Users\rfann\OneDrive\Ecosystem-Shared\ECOSYSTEM_SYNC_LEDGER.md` (preserving all other projects' sections) and update the Handoff Queue so the other 4 project teams stay 100% aware.

## 4. Strict HIPAA & 42 CFR Part 2 Privacy Boundaries
- **Never** leak Layer 2 clinical PHI (`clients`, `sessions`, `assessments`, `rviSnapshots`, `outcomeEvents`) into Layer 4 public/community apps (Hope Dealers, Life Recovery Society, Chillicothe Community Resources) or unconsented Drug Court views.
