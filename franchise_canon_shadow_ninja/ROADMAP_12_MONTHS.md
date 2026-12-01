# ROADMAP 12 MONTHS — EXECUTION PLAN & LAUNCH GATES

> **Baseline Assumption:** Starts from verified current state (`v1.0.0` Three.js/React browser slice with `mission_ch0`, `free_modern`, `free_ancient`, `SafeSave v2`). All commercial forecasts intentionally omitted (`DATA NOT AVAILABLE`).

---

## 1. Quarterly Milestones (Months 1–12)

### Q1 (Months 1–3): Legal Hygiene, Architecture & Mobile Unblock *(Pre-Publish Gate)*
- **Month 1 — IP Scrub & Repo Clean:**
  - Remove `public/assets/aistudio/` and unused `src/game/SpidermanModel.ts`.
  - Scrub `GENTEK`, `oscorpMat`/`bugleMat`, `Raiden` -> **Kagemaru**, `SHINOBI` mark -> **Kage / Shadow**, and `Spider*` identifier cleanup.
  - Self-host fonts (`public/fonts/`) + `OFL.txt`.
- **Month 2 — Backend, Auth, Analytics & Mobile Controls:**
  - Split `SpiderGame.tsx` monolith into dedicated controllers (`GameController`, `MissionManager`, `CameraController`, `CombatController`).
  - Add `server.ts` (Express) with session Auth (`playerId`), server-validated `SaveState v3` sync, privacy-safe funnel analytics, and disable/secure simulated USD checkout until live Stripe/Xsolla webhooks are wired.
  - Build **Mobile Touch Controls** (virtual thumbstick, camera drag area, grapple/parry/attack/smoke radial buttons).
- **Month 3 — Public Beta Readiness Gate:**
  - Automated Playwright smoke suite (WebGL boot, Ch.0 loop, SaveState `v2->v3` migration, touch HUD).
  - Verify 60 FPS desktop / 30+ FPS mobile stability.

### Q2 (Months 4–6): Phase 2 — Core Open-City RPG Loop
- **Month 4:** Ship headless **Quest & Dialogue Engine** + **Chapters 1–3** (*Kurosaki Courtyard Investigation, Nightingale Hall, Jade Cavern & Concrete Drizzle*).
- **Month 5:** Launch **Hideout Dojo Hub**, **Territory Control State** across Shadow City's 5 boroughs, **6-Faction Reputation**, and first **3 Echo Seals** (*Uplift Wing, Gale Step, Silent Fog*).
- **Month 6:** Launch **7 Career Role Tracking**, **Shadow Profile Modal**, **PNG Profile/Stealth Scorecards**, **Challenge Deep-Links**, and **Weekly Leaderboards**.

### Q3 (Months 7–9): Phase 3 — Volume I Completion & Clan Ecosystem
- **Month 7:** Expand streaming sectors (`Harbor Piers`, `Old Silk Quarter`, `Foundry Ward`) & Chapters 4–30 + interactive Businesses/Tea-Houses.
- **Month 8:** Ship **Clan Creation & Weekly Faction Standings**, **Cosmetic-Only Shop Expansion** (detachable Masks, UI Themes, Profile Frames, Emotes, Hideout Themes — zero P2W).
- **Month 9:** Complete **Volume I (Chapters 31–60)** + first **Seasonal Chrono-Storm Event** + **9:16 Vertical Highlight Clip Exporter**.

### Q4 (Months 10–12): Volume II Launch & Cross-Media Scale
- **Month 10:** Ship **Causal Chrono-Seam World Mutations** (755 CE decisions unlocking modern vaults/routes) & Chapters 61–90.
- **Month 11:** Complete **Volume II (Chapters 91–120)**, remaining Obsidian Echo Seals 7–12, Three Canonical Endings, and Post-Story Sovereign Free World.
- **Month 12:** Evaluate standalone Desktop/Mobile wrappers alongside PlayGameFree Studio **Book 1**, **OST Digital Release**, and **Twelve Echoes Tabletop Prototype**.

---

## 2. Release Phase Separation Summary

| Gate | Must-Complete Deliverable | Blocking? |
|---|---|---|
| **Pre-Publish Commercial Gate** | IP/Trademark scrub (`SHINOBI`, `Raiden`, `Gentek`, `aistudio/`, `SpidermanModel.ts`), real vs. disabled USD checkout, self-hosted fonts, Mobile Touch Controls, basic Analytics | **YES (Strict Blocker)** |
| **Phase 2 (Core Franchise Value)** | Modular Quest Engine (`Ch. 1–60` start), Hideout Hub, Reputation & 6 Factions, Territory Control, 7 Career Roles, Shadow Profile & Shareable Cards, Auth + Cloud Save `v3` | High-Value Growth |
| **Phase 3 (Long-Term Scale)** | `Vol. 2` (`Ch. 61–120`), Causal Dual-Era Engine, Clan Wars, Seasonal Passes, Short Video Clip Exporter, Novels / Tabletop / Merch | Ecosystem Scale |
