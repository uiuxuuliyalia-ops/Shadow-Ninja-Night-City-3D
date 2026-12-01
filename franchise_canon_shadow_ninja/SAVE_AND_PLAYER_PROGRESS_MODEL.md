# SAVE & PLAYER PROGRESS MODEL — SAFESAVE V2 AUDIT & V3 TARGET

> **Status Summary:** Client-Side `SafeSave v2` (`src/game/saveSystem.ts`, `src/types/pgf.d.ts`, `public/games/pgf-sdk.js`): `IMPLEMENTED` · Cloud Auth Sync, Reputation, Territories, Story Choices & 22-Field `SaveState v3`: `NOT FOUND` / `PLANNED`

---

## 1. Current Client Persistence (`ShadowNinjaSaveState` v2 — `IMPLEMENTED`)

- **Storage Mechanism:** Browser `localStorage` under `playgamefree-shadow-ninja-save-v2` with `-tmp` staging key, `-corrupt-backup` quarantine, legacy key migration (`ninja_suit`, `ninja_quality`, `ninja_cam_sens`, `ninja_outfit`, `ninja_lang`, `spidey_lang`), and 150 KB cap in `public/games/pgf-sdk.js`.
- **Portal Messaging:** Posts `PGF_SAVE` / `PLAYGAMEFREE_SAVE_DATA` frames to parent portal on `visibilitychange`, `pagehide`, and `beforeunload`.
- **Existing Top-Level Fields Today (`22` sub-fields inside v2):**
  `coins`, `totalCoinsEarned`, `score`, `highScore`, `level`, `xp`, `missionsCompleted`, `enemiesDefeated`, `unlockedSuits`, `activeSuit`, `activeOutfit`, `skills` (4 numeric keys), `shurikens`, `smokeBombs`, `bag` (8 numeric keys), `dailyRewards` (5 fields), `lang`, `isMuted`, `musicVolume`, `musicMuted`, `timeOfDay`, `graphicsQuality`, `cameraSettings` (4 fields), `savedAt`.

---

## 2. Target Canonical `SaveState v3` Gap Reconciliation

1. **Wrap Root Schema Version:** Add explicit `version: 3` inside the JSON payload itself (`ShadowNinjaSaveState` lacks a root `version` field today).
2. **Identity Fields (`playerId`, `displayName`, `title`):** Absent (`NOT FOUND`). Must bind to guest UUID or authenticated session before leaderboards or profiles launch.
3. **RPG & World State (`reputation`, `influence`, `allies`, `clan`, `hideout`, `territories`, `businesses`, `achievements`, `storyChoices`, `careerHistory`):** Absent (`NOT FOUND`). Needs additive backward-compatible defaults inside `normalizeSaveState()` so existing v2 players migrate seamlessly without losing coins, suits, skills, or daily streaks.
4. **Expanded Equipment & Inventory:** Move runtime-only `activeWeapon` into `weapons`, add `unlockedMasks` & `unlockedBlueprints`, add `sealsCollected[]` & `scrollFragments[]` inside `inventory`.
5. **Security Boundary (`CRITICAL`):** Move authoritative currency (`coins`, USD purchases, rewarded-ad grants, clan scores) to server validation (`server.ts` + DB) once backend auth launches; keep `localStorage` as fast offline cache / guest fallback only.

---

## 3. Safe Migration Guarantee (`v2 -> v3`)

```text
Load localStorage['playgamefree-shadow-ninja-save-v2']
   ├── Missing version or schemaVersion === 2:
   │     ├── Preserve: coins, totalCoinsEarned, score, highScore, level, xp,
   │     │             missionsCompleted, enemiesDefeated, unlockedSuits, activeSuit,
   │     │             activeOutfit, skills, shurikens, smokeBombs, bag, dailyRewards, settings
   │     └── Hydrate Defaults: version=3, playerId=guestUUID, reputation={0,0,0,{}},
   │                         territories={}, businesses={}, hideout='bell_loft',
   │                         storyChoices={}, careerHistory={records:[]}
   └── Atomic write via SafeSave (-tmp -> primary) + mirror to cloud when authenticated
```
