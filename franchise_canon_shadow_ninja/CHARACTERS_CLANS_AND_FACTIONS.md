# CHARACTERS, CLANS & FACTIONS — ORIGINAL ROSTER

> **Status Summary:** Playable Hero Rig + Enemy Archetypes (`thug`, `brute`, `ranged`, `ninja`) + Boss Prototype (`Chapter0SpireScene.ts`): `IMPLEMENTED` · Named Clan Diplomacy, Recruitable Allies & 20-Boss Council AI: `NOT FOUND` / `PLANNED`

---

## 1. Core Cast *(Code-Verified vs. Canonical Targets)*

| Character | Canonical Role | Current Code Presence | Status & Rename Note |
|---|---|---|---|
| **Kaito Ren** *(Codename: Shadow Lynx)* | Protagonist. Last highland initiate of *Ao-Nagare* displaced across the Chrono-Seam into modern Shadow City. | Named `Kaito` / `Lynx` in Ch.0 subtitles (`localization.ts`); rigged in `NinjaModel.ts`. | `PARTIALLY IMPLEMENTED` (full rig & combat live; dialogue choices `NOT FOUND`) |
| **Iron-Shogun Kagemaru / Raiketsu** *(Code: Cyber-Shogun Raiden)* | Sworn elder brother who betrayed the 755 CE mountain temple to Kurogane ironmasters, surviving centuries via cyber-grafts and Seal shards. | Boss entity on Ch.0 helipad (`Chapter0SpireScene.ts` `raidenHp`, `raidenShield`). | `IMPLEMENTED` as *Cyber-Shogun Raiden*; **rename to `Kagemaru` / `Raiketsu` queued** to eliminate *Raiden* trademark overlap. |
| **Master Tengu *(Sōjō Tengu)*** | Wise mentor of *Ao-Nagare* who sacrificed himself during the 755 CE siege so Kaito could escape with the Featherweight Seal. | Voice cue `ch0Sub6Tengu` in `localization.ts` finale. | `PARTIALLY IMPLEMENTED` (subtitle only; 3D NPC model `NOT FOUND`) |
| **Lin "Siren" Mei** | Master cipher-architect & underground tech ally running hidden relay nodes beneath the Old Silk Quarter. | `NOT FOUND` in `src/` (planned voice/mission coordinator). | `PLANNED` / `NOT FOUND` |
| **Captain Jack Strand** | Exhausted anti-corruption detective of Vigilance Precinct 09 investigating skyline anomalies and syndicate murders. | Radio voice cue `ch0Sub1Strand` in `localization.ts`. | `PARTIALLY IMPLEMENTED` (Ch.0 radio line only; NPC entity `NOT FOUND`) |
| **Patriarch Kenshiro Kurogane** | Immortal strategist behind the Kurogane-Kage Directorate seeking all 12 Echo Seals to lock history under corporate control. | Mentioned via `KUROGANE HEAVY IND.` billboard in `CityGenerator.ts`. | `PARTIALLY IMPLEMENTED` (world signage only; boss encounter `PLANNED`) |
| **Dr. Evelyn Wei** | Chief bio-engineer inside *Vespera Bio-Works* (prototype code: `GENTEK`), secretly supplying stealth weave blueprints to resistance allies. | `GENTEK BIO-SYSTEMS` rooftop sign in `CityGenerator.ts:962`. | `PARTIALLY IMPLEMENTED` (legacy sign needs rename to *Vespera* or *Kurogane Med-Tech*) |
| **Madam Iris** *(Golden Lotus Archive)* | Neutral information broker running the subterranean tea-house & black ledger market in Old Silk Quarter. | `NOT FOUND` in `src/`. | `PLANNED` |

---

## 2. The Six Original Factions & Clans

> **Implementation Reality:** Currently `EnemiesManager.ts` spawns hostile squads with 4 mechanical archetypes (`thug`, `brute`, `ranged`, `ninja`) regardless of clan banner. Formal 6-faction reputation and AI territory allegiance are `PLANNED`.

1. **Order of Ao-Nagare *(The Silent Stream)***
   - **Alignment:** Traditional honor & balance across eras.
   - **Base:** Mountain Pagoda of Kurosaki (755 CE) & Underground Midtown Dojo (21st Century).
   - **Player Hook:** Source of stealth disciplines, Scrolls, and ethical Restraint.

2. **Kurogane-Kage Directorate *(Iron-Shadow Syndicate)***
   - **Alignment:** Technocratic authoritarian control.
   - **Base:** Obsidian Spire & Automated Relay Core.
   - **Player Hook:** Primary high-altitude adversary; fields armored guards, sniper drones, and jammer pylons.

3. **Crimson Docks Consortium *(Harbor Cartels)***
   - **Alignment:** Smuggling, extortion, street contraband.
   - **Base:** Lantern Harbor Piers & Foundry Warehouses.
   - **Player Hook:** Early-campaign street threats; rival to both Kurogane techs and Precinct 09.

4. **The Hollow Lantern Archive *(Info-Brokers)***
   - **Alignment:** Pragmatic neutrality & intelligence commerce.
   - **Base:** Old Silk Quarter Subterranean Tea-House.
   - **Player Hook:** Buys decrypted ledgers, sells enemy patrol routes, enables Information Broker career path.

5. **Vigilance Precinct 09 *(Civic Watch)***
   - **Alignment:** Fractured law enforcement (clean officers vs. bribed commanders).
   - **Base:** Harbor Precinct & Skybridge Checkpoints.
   - **Player Hook:** Responds positively to Protector rescues and non-lethal takedowns; provides clean radar sweeps.

6. **The Glass Veils *(Chrono-Seam Seekers)***
   - **Alignment:** Radical rift-harvesters & fringe alchemists.
   - **Base:** Verdant Crown Anomalies & Jade Ruins.
   - **Player Hook:** Unlocks esoteric Echo Seal rituals and high-risk seasonal rift events.

---

## 3. Faction Standing & Diplomacy Matrix *(Planned RPG System)*

| Action by Player | Ao-Nagare | Kurogane | Crimson Docks | Hollow Lantern | Precinct 09 | Glass Veils |
|---|---|---|---|---|---|---|
| Non-lethal rooftop rescue | +Trust | -Alert | -Fear | Neutral | +Trust | Neutral |
| Sell encrypted Kurogane ledger to Iris | Neutral | -Hostility | Neutral | +Access | -Trust | Neutral |
| Destroy Harbor contraband without lethal force | +Trust | Neutral | -Control | +Intel | +Trust | Neutral |
| Harvest raw Chrono-Seam shard for power | -Honor | -Rivalry | Neutral | Neutral | Neutral | +Standing |
