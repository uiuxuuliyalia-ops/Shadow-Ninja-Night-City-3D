# PROGRESSION & SKILL SYSTEM — STATS, XP & FUTURE MASTERY TREES

> **Status Summary:** Player Level/XP Formula (`applyXpProgress`), 4 Upgradeable Skills (`vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity` ranks 0–5), Day 14 Free Skill Milestone: `IMPLEMENTED` (`src/game/saveSystem.ts`, `ShopModal.tsx`) · Echo Seal Trees, Career Role Perks & Weapon Mastery: `NOT FOUND` / `PLANNED`

---

## 1. Verified Live Progression Math (`src/game/saveSystem.ts`)

| System | Exact Code Formula (`saveSystem.ts`) | Max Cap | Status |
|---|---|---|---|
| **Level & XP Curve** | `getXpForNextLevel(lvl) = 200 + (lvl - 1) * 140` | Unbounded `level >= 1` | `IMPLEMENTED` |
| **Vitality (`vitality`)** | `getMaxHealth = 100 + rank * 20` (up to `200 HP`) | Rank `5` | `IMPLEMENTED` |
| **Katana Mastery (`katanaMastery`)** | `getDamageMultiplier = 1 + rank * 0.15` (up to `1.75x`) | Rank `5` | `IMPLEMENTED` |
| **Shinobi Agility (`shinobiAgility`)** | `getSpeedMultiplier = 1 + rank * 0.08` (up to `1.40x`) | Rank `5` | `IMPLEMENTED` |
| **Gear Capacity (`gearCapacity`)** | `maxWebFluid = 6 + rank`, `maxShurikens = 18 + rank*3`, `maxSmokeBombs = 5 + rank` | Rank `5` | `IMPLEMENTED` |

### Implemented Skill Upgrade Costs (`SKILL_CATALOG`)
- **Vitality:** `[150, 300, 550, 900, 1400]` Koban (`3,300` total)
- **Katana Mastery:** `[180, 360, 620, 1000, 1500]` Koban (`3,660` total)
- **Shinobi Agility:** `[160, 320, 580, 950, 1450]` Koban (`3,460` total)
- **Gear Capacity:** `[140, 280, 500, 820, 1300]` Koban (`3,040` total)

*(Note: Combined full maxing cost across all 4 core skills equals `13,460` Koban coins.)*

---

## 2. Identified Progression Gaps

1. **Level Has No Mechanical Gate:** `level` increases on XP gain (`+150 XP` per raid, etc.) and shows on HUD/Menu, yet suits, skills, and world modes have no level prerequisites or milestone unlocks (`NOT FOUND`).
2. **Single-Track Linear Stats:** Players upgrade 4 flat multipliers without branching tactical choices (*Stealth* vs. *Aerial Acrobatic* vs. *Heavy Duelist* builds).
3. **No Weapon / Suit Specialization:** Looted weapons have durability only; suits (`shadow`–`neon`) are visual skins without role synergy perks (`PARTIALLY IMPLEMENTED`).

---

## 3. Target Franchise Progression Architecture (`PLANNED`)

1. **Tier 1 — Core Discipline (Implemented Today):** `vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity` (ranks 0–5).
2. **Tier 2 — Role Mastery Branches (`PLANNED`):** Passive perks unlocked by advancing any of the 7 Career Roles (e.g., *Silent Step I–III* for Infiltrators, *Pendulum Overdrive* for Shadow Runners, *Negotiator's Margin* for Info Brokers).
3. **Tier 3 — 12 Echo Seals & 7 Tide Scrolls (`PLANNED`):** Active and slotted resonance powers earned through Campaign arcs and Chrono-Seam anomalies, upgradeable with **Resonance Shards**.
4. **Non-P2W Integrity Rule:** Skill ranks, Seal slots, and combat power multipliers are earned strictly through play (`XP`, Kobans, Seals, Achievements)—never sold in direct USD stat bundles.
