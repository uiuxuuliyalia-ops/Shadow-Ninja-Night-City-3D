# EQUIPMENT, WEAPONS & GEAR — ARSENAL CATALOG

> **Status Summary:** 5 Procedural Suits + 2 Outfit Silhouettes + Katana + Shurikens + Smoke Bombs + 4 Lootable Enemy Weapons (`bat`, `ninjato`, `rifle`, `knuckle`) + Bag Consumables: `IMPLEMENTED` (`NinjaModel.ts`, `ShopModal.tsx`, `WeaponWheelHud.tsx`, `saveSystem.ts`) · Detachable Masks, Forging Blueprints & Permanent Loadouts: `PLANNED` / `NOT FOUND`

---

## 1. Armor Suits (`SUIT_CATALOG` in `src/game/saveSystem.ts`) — `IMPLEMENTED`

All 5 suits are rendered procedurally in `NinjaModel.ts` and persisted in `ShadowNinjaSaveState.unlockedSuits` & `activeSuit`:

| ID | Display Name (EN / RU) | Cost (Koban) | Unlock Path | Status |
|---|---|---|---|---|
| `shadow` | *Shadow Shinobi* / Тень Шиноби | `0` | Starter default suit | `IMPLEMENTED` |
| `ronin` | *Cyber Ronin* / Кибер-Ронин | `350` | Purchase in Shop | `IMPLEMENTED` |
| `ghost` | *Stealth Phantom* / Белый Призрак | `650` | Shop OR Day 21 Daily Streak Milestone | `IMPLEMENTED` |
| `oni` | *Oni Demon* / Демон Они | `1200` | Shop OR Day 30 Daily Streak Milestone | `IMPLEMENTED` |
| `neon` | *Neon Agent* / Неоновый Агент | `1800` | Purchase in Shop | `IMPLEMENTED` |

> *Trademark Note:* Suit flavor copy in `localization.ts` references *"Shinobi"* and *"Cyberpunk"*; see [`TRADEMARK_AND_BRAND_RISK_REGISTER.md`](./TRADEMARK_AND_BRAND_RISK_REGISTER.md) for pre-launch terminology hardening.

---

## 2. Outfit Silhouettes (`OutfitMode`) — `IMPLEMENTED`

| Outfit ID | Visual Silhouette (`NinjaModel.ts`) | Toggle Location | Status |
|---|---|---|---|
| `latex` | Contoured tactical weave, armor shoulder plates, thigh holsters, mask | `GameMenu.tsx` ("Hero 2.0") | `IMPLEMENTED` |
| `street_hoodie` | Pointed hood, open street jacket with physics-spring tail flaps, cargo trousers, boots | `GameMenu.tsx` ("Hero 2.0") | `IMPLEMENTED` |

---

## 3. Weapons & Tactical Belt

### Core Equipped Tools
| Weapon / Gadget | Code Details | Combat / Traversal Role | Status |
|---|---|---|---|
| **Clan Katana** | Permanent primary weapon (`katanaName`), 5-hit combo + `F`/`V` parry thrust | Unlimited durability melee & Ch.0 projectile parry | `IMPLEMENTED` |
| **Motorized Kaginawa Winch** | Wrist-mounted grapple launcher (`E` swing / `RMB` zip) | Pendulum skyline flight & building/enemy gap-closer | `IMPLEMENTED` |
| **Hira Shurikens** | `18 + rank*3` max capacity (`Q`), 60 Koban per +10 pack | Ranged burst, aerial backflip fan throw | `IMPLEMENTED` |
| **Blind-Veil Smoke Bombs** | `5 + rank` max capacity (`R`), 90 Koban per +3 pack | 12m radius 5-second enemy blind/stun cloud | `IMPLEMENTED` |

### Looted Enemy Weapons (`ShinobiBagInventory` & `WeaponWheelHud.tsx`) — `IMPLEMENTED` (Session-scoped durability)
| Key | Item | Charges | Bonus / Behavior | Sell Value | Status |
|---|---|---|---|---|---|
| `bats` | Street Club / Bat | `15` | +25% heavy blunt impact & knockback | `25` Koban | `IMPLEMENTED` |
| `ninjatos` | Syndicate Ninjato | `16` | +40% sharp melee damage | `32` Koban | `IMPLEMENTED` |
| `rifles` | Tactical Carbine | `18` | Long-range crosshair hitscan tracer on `LMB` | `42` Koban | `IMPLEMENTED` |
| `knuckles` | Steel Wushu Knuckles | `16` | +45% damage, shatters enemy guard, alternate combo | `36` Koban | `IMPLEMENTED` |

*Gap:* Loot quantities (`bag`) persist in `SafeSave v2`, while mid-mission active weapon remaining charges reset if lost on reload (`weapons.activeLootWeapon` persistence is `PARTIALLY IMPLEMENTED`).

---

## 4. Field Supplies & Planned Forging Expansion

- **Implemented Bag Supplies:** `healingElixirs` (+35 HP, sells 22 Koban), `armorPlates` (+45 Armor up to 100, sells 28 Koban), `spareShurikens` (sells 5 Koban), `spareSmokeBombs` (sells 18 Koban).
- **Planned Gear Expansion (Phase 2–3):**
  - Detachable **Masks** slot independent of Suit (`SaveState.gear.unlockedMasks` — `NOT FOUND`).
  - Permanent **Forged Weapon Blueprints** (`Kusarigama Chain`, `Dual Crescent Sais`, `Electro-Nunchaku` — `NOT FOUND` in code).
  - Historical **Six-Tool Field Kit (*Rokugaku*):** straw *amigasa* disguise hat, stealth wall chalk, sleep-brew vial, pocket flint (`PLANNED` for 755 CE Kurosaki stealth missions).
