# Unified 4-Project Ecosystem AI Coordination Rule

This repository is part of Rick Fannin's unified 4-project recovery ecosystem:
1. **Progress Path** (`C:\Users\rfann\OneDrive\Progress Path`) — Clinical EHR, AI Scribe, RVI 2.0, PhD Research, Drug Court PO
2. **PUSH for Recovery** (`C:\Users\rfann\antigravity\PUSH-for-Recovery`) — Client Recovery App, Nightly Inventory, Formal Relapse Analysis
3. **Hope Dealers** (`C:\Users\rfann\OneDrive\Life Recovery Society\Hope Dealers Website`) — Community Walks & Volunteers (ZERO PHI)
4. **Life Recovery Society** (`C:\Users\rfann\OneDrive\Life Recovery Society\life recovery society website`) — Nonprofit Hub & Mission Funding (ZERO PHI)

## Mandatory Coordination Protocol
1. **Read Before Changing Shared Contracts:** Before modifying Firestore schemas, security rules, auth roles (`appRoles`), user profile fields (`recovery.substances`), or cross-app APIs, read `C:\Users\rfann\OneDrive\Ecosystem-Shared\ECOSYSTEM_SYNC_LEDGER.md`.
2. **Log After Shipping:** Whenever you ship a feature, schema change, security rule update, or new cross-app integration in this repo, append a concise dated entry to Section 4 (Chronological Changelog) and update Section 3 (Handoff Queue) in `C:\Users\rfann\OneDrive\Ecosystem-Shared\ECOSYSTEM_SYNC_LEDGER.md` so the other 3 project teams stay 100% aware.
3. **Enforce Strict HIPAA & 42 CFR Part 2 Boundaries:** Never leak Layer 2 clinical PHI (`clients`, `sessions`, `assessments`, `rviSnapshots`, `outcomeEvents`) into Layer 4 community apps (Hope Dealers / Life Recovery Society) or unconsented Drug Court views.
