# NINJA ARCHETYPES & ABILITIES — MOVEMENT, COMBAT & ECHO SEALS

> **Status Summary:** Traversal Physics (`SpiderPhysics.ts`), Biomechanical IK (`BiomechanicsIK.ts`, `NinjaModel.ts`), 5-Hit Ground & 3-Hit Air Combos, Bullet Parry, Smoke/Shurikens (`EnemiesManager.ts`, `SpiderGame.tsx`): `IMPLEMENTED` · 12 Echo Seals & 7 Scrolls Gameplay Trees: `PLANNED` / `NOT FOUND`

---

## 1. Movement & Combat Pillars *(Verified in Code)*

| System | Implemented Mechanics in `src/` | Status |
|---|---|---|
| **Vertical Traversal** | Sprinting along vertical/horizontal walls, ledge vaulting/mantling, dive momentum (`Shift`/`Space`), inertia slide (`C`) | `IMPLEMENTED` (`SpiderPhysics.ts`) |
| **Kaginawa Grapple** | Pendulum arc swinging (`E`), rooftop point-zip (`RMB`), combat grapple-pull onto enemies (`RMB`) | `IMPLEMENTED` (`SpiderPhysics.ts`, `SpiderGame.tsx`) |
| **Melee Combos** | 5-hit katana/weapon combo (`LMB`) with 180ms transition buffer + 3-hit aerial juggle + slam finisher | `IMPLEMENTED` (`NinjaModel.ts`, `EnemiesManager.ts`) |
| **Stealth & Gadgets** | Behind-the-back stealth takedown (`F`/`LMB`), blinding smoke bombs (`R`, 12m radius), shuriken burst (`Q`), parry/thrust (`F`/`V`) | `IMPLEMENTED` (`SpiderGame.tsx`, `EnemiesManager.ts`) |
| **Ninja Instinct & Slow-Mo** | Danger halo indicator (`spiderSenseActive`), Perfect Dodge slow-motion window, Ch.0 Bullet-Time projectile parry | `IMPLEMENTED` (`SpiderGame.tsx`, `Chapter0SpireScene.ts`) |

---

## 2. The Seven Original Playable Archetypes *(Role-Bound Expressions)*

Instead of rigid class locks, Shadow City lets the player blend **4 active code skill trees** with **7 tactical archetypes** aligned with the 7 Player Roles:

1. **Gale Strider *(Shadow Runner Focus)*** — Chained pendulum arcs, rooftop speed preservation, zero-fall air trick recovery.
2. **Horizon Watcher *(Scout Focus)*** — High-perch gargoyle recon, thermal enemy tagging, Chrono-Seam beacon triangulation.
3. **Vanguard Warden *(Clan Leader Focus)*** — Multi-target crowd control, ally rally aura, defensive breach breaking.
4. **Skyline Sentinel *(Protector Focus)*** — Precision blade deflection, non-lethal incapacitation strikes, civilian shield-drop.
5. **Mute Mist *(Infiltrator Focus)*** — Footstep dampening, lantern extinguishing via shurikens, multi-chain stealth takedowns.
6. **Cipher Weaver *(Information Broker Focus)*** — Terminal overloads, jammer neutralization, social-veil infiltration.
7. **Iron Sovereign *(Territory Holder Focus)*** — Heavy impact slams, fortified armor-plate synergy, garrison siege breaking.

---

## 3. The Twelve Echo Seals *(Original Resonance Artifacts — Planned System)*

Replacing all legacy borrowed artifact concepts, the canon establishes **12 original octagonal Echo Seals** split between the **Azure Current** and **Obsidian Current**:

| # | Echo Seal Name | Current | Gameplay Effect *(Design Target)* | Code Status |
|---|---|---|---|---|
| 1 | **Seal of the Uplift Wing** | Azure | Prolonged aerial glide, reduced fall velocity, air-dash lift | `PARTIALLY IMPLEMENTED` (visual prop in Ch.0 sky vortex; passive glide `PLANNED`) |
| 2 | **Seal of Gale Step** | Azure | Burst dash speed boost & short water-skimming sprint | `NOT FOUND` |
| 3 | **Seal of Silent Fog** | Azure | Temporary optical refraction shroud & reduced detection radius | `NOT FOUND` |
| 4 | **Seal of Far Sight** | Azure | Detached drone-like spirit scouting through walls & closed roofs | `NOT FOUND` |
| 5 | **Seal of Deep Breath** | Azure | Instant toxin/smoke immunity & rapid stamina recovery | `NOT FOUND` |
| 6 | **Seal of Still Water** | Azure | Slowed projectile perception (*Bullet Time* extension outside Ch.0) | `PARTIALLY IMPLEMENTED` (Ch.0 scripted slow-mo only) |
| 7 | **Seal of Ironroot** | Obsidian | Heavy strike poise & barricade/crate shattering blows | `NOT FOUND` |
| 8 | **Seal of Ember Spark** | Obsidian | Heated blade arc igniting oil drums & cryo shields | `NOT FOUND` |
| 9 | **Seal of Twin Shade** | Obsidian | Decoy shadow clone drawing sniper fire & flanking patrols | `NOT FOUND` |
| 10 | **Seal of Living Stone** | Obsidian | Resonating spire gargoyles / lantern statues as temporary sentries | `NOT FOUND` |
| 11 | **Seal of Unbroken Shell** | Obsidian | Timed damage negation burst when health drops critical | `NOT FOUND` |
| 12 | **Seal of Horizon Arc** | Obsidian | Focused visor beam cutting armored relays at range | `NOT FOUND` |

---

## 4. Seven Scrolls of the Silent Tide *(Techniques — Planned)*

1. **Tide Step** *(micro shadow-blink up to 15m)* — `NOT FOUND`
2. **Acoustic Silence** *(nullifies wooden plank & gravel footsteps)* — `NOT FOUND`
3. **Blade Mirror** *(sustained projectile reflection beyond Ch.0)* — `PARTIALLY IMPLEMENTED`
4. **Whirlwind Cleave** *(360° rooftop knockback sweep)* — `PARTIALLY IMPLEMENTED` (5th combo hit animation exists)
5. **Mist Decoy** *(automatic smoke veil upon armor break)* — `NOT FOUND`
6. **Chrono Rewind** *(short 3-second positional safety rewind)* — `NOT FOUND`
7. **Tide Convergence** *(ultimate dual-era surge combining active Seals)* — `NOT FOUND`
