import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// Minimal deterministic in-memory Storage & Window mocks for Node test execution
class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

const memStorage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', {
  value: memStorage,
  configurable: true,
  writable: true,
});

import {
  SAVE_V2_KEY,
  SAVE_V2_PRE_V3_BACKUP_KEY,
  SAVE_V3_BACKUP_KEY,
  SAVE_V3_KEY,
  SAVE_V3_TMP_KEY,
  createDefaultBag,
  createDefaultSaveStateV3,
  getShadowNinjaSaveDiagnostics,
  getSpeedMultiplier,
  loadShadowNinjaSave,
  mergeShadowNinjaSyncPatch,
  migrateShadowNinjaSave,
  migrateShadowNinjaSaveV2ToV3,
  resetShadowNinjaSave,
  sanitizeSaveStateV3,
  saveShadowNinjaSave,
  toSaveStateV2Compat,
  validateShadowNinjaSave,
} from '../src/game/saveSystem';
import type { ShadowNinjaSaveState, ShadowNinjaSaveStateV3 } from '../src/types/pgf';

function resetStorage() {
  memStorage.clear();
}

function test1_NewUserDefaults() {
  resetStorage();
  const state = loadShadowNinjaSave();
  assert.equal(state.version, 3);
  assert.equal(state.coins, 100);
  assert.equal(state.level, 1);
  assert.equal(state.xp, 0);
  assert.equal(state.skills.shinobiAgility, 0);
  assert.deepEqual(state.costumes, ['shadow']);
  assert.equal(state.selectedCostume, 'shadow');
  assert.equal(state.gameMode, 'mission_ch0');
  assert.equal(state.ch0Completed, false);
  assert.equal(state.activeWeapon, null);
  assert.deepEqual(state.partsWeapons, {});
  assert.equal(state.playerArmor, 0);
  assert.ok(state.inventory.ShinobiBagInventory);
  assert.ok(Number.isFinite(Date.parse(state.lastUpdated)));
  assert.equal(validateShadowNinjaSave(state).valid, true);
  assert.ok(memStorage.getItem(SAVE_V3_KEY), 'v3 key should be written on first load');
  console.log('PASS [1]: New user initializes valid SaveState v3');
}

function test2_SaveAndReloadFullProgress() {
  resetStorage();
  const custom: ShadowNinjaSaveStateV3 = {
    ...createDefaultSaveStateV3(),
    coins: 2450,
    score: 18500,
    highScore: 32000,
    level: 6,
    xp: 210,
    skills: {
      vitality: 3,
      katanaMastery: 4,
      shinobiAgility: 5,
      gearCapacity: 2,
    },
    costumes: ['shadow', 'ronin', 'oni'],
    selectedCostume: 'oni',
    activeOutfit: 'street_hoodie',
    inventory: {
      shuriken: 21,
      smokeBombs: 6,
      ShinobiBagInventory: {
        bats: 2,
        ninjatos: 3,
        rifles: 1,
        knuckles: 4,
        healingElixirs: 5,
        armorPlates: 2,
        spareShurikens: 12,
        spareSmokeBombs: 3,
      },
    },
    activeWeapon: { type: 'ninjato', charges: 11, maxCharges: 16 },
    partsWeapons: {
      bat: { charges: 7, maxCharges: 15 },
      knuckle: { charges: 9, maxCharges: 16 },
    },
    playerArmor: 75,
    gameMode: 'free_ancient',
    ch0Completed: true,
    statistics: {
      totalCoinsEarned: 9400,
      missionsCompleted: 14,
      enemiesDefeated: 89,
    },
    settings: {
      lang: 'en',
      isMuted: true,
      musicVolume: 0.35,
      musicMuted: false,
      timeOfDay: 'night',
      graphicsQuality: 'medium',
      cameraSettings: {
        invertX: true,
        invertY: false,
        sensitivity: 1.45,
        smoothing: false,
      },
    },
  };

  assert.equal(saveShadowNinjaSave(custom), true);
  assert.equal(memStorage.getItem(SAVE_V3_TMP_KEY), null, 'atomic -tmp should be cleaned up');

  const reloaded = loadShadowNinjaSave();
  assert.equal(reloaded.version, 3);
  assert.equal(reloaded.coins, 2450);
  assert.equal(reloaded.score, 18500);
  assert.equal(reloaded.highScore, 32000);
  assert.equal(reloaded.level, 6);
  assert.equal(reloaded.xp, 210);
  assert.equal(reloaded.skills.shinobiAgility, 5);
  assert.equal(getSpeedMultiplier(reloaded.skills), 1.4);
  assert.deepEqual(reloaded.costumes, ['shadow', 'ronin', 'oni']);
  assert.equal(reloaded.selectedCostume, 'oni');
  assert.equal(reloaded.activeOutfit, 'street_hoodie');
  assert.equal(reloaded.inventory.shuriken, 21);
  assert.equal(reloaded.inventory.smokeBombs, 6);
  assert.equal(reloaded.inventory.ShinobiBagInventory.ninjatos, 3);
  assert.deepEqual(reloaded.activeWeapon, { type: 'ninjato', charges: 11, maxCharges: 16 });
  assert.deepEqual(reloaded.partsWeapons, {
    bat: { charges: 7, maxCharges: 15 },
    knuckle: { charges: 9, maxCharges: 16 },
  });
  assert.equal(reloaded.playerArmor, 75);
  assert.equal(reloaded.gameMode, 'free_ancient');
  assert.equal(reloaded.ch0Completed, true);
  assert.equal(reloaded.statistics.totalCoinsEarned, 9400);
  assert.equal(reloaded.statistics.missionsCompleted, 14);
  assert.equal(reloaded.statistics.enemiesDefeated, 89);
  assert.equal(reloaded.settings.lang, 'en');
  assert.equal(reloaded.settings.cameraSettings.invertX, true);
  assert.equal(reloaded.settings.cameraSettings.sensitivity, 1.45);
  console.log('PASS [2]: Full v3 progress, equipment, armor, gameMode, and ch0Completed restore accurately');
}

function test3_DoubleReloadStability() {
  const first = loadShadowNinjaSave();
  assert.equal(saveShadowNinjaSave(first), true);
  const second = loadShadowNinjaSave();
  assert.equal(second.coins, first.coins);
  assert.equal(second.skills.shinobiAgility, first.skills.shinobiAgility);
  assert.deepEqual(second.activeWeapon, first.activeWeapon);
  assert.deepEqual(second.partsWeapons, first.partsWeapons);
  assert.equal(second.playerArmor, first.playerArmor);
  assert.equal(second.gameMode, first.gameMode);
  assert.equal(second.ch0Completed, first.ch0Completed);
  console.log('PASS [3]: Double reload remains deterministic with zero drift');
}

function test4_V2ToV3MigrationAndBackup() {
  resetStorage();
  const legacyV2: ShadowNinjaSaveState & { bag: Record<string, number> } = {
    coins: 1230,
    totalCoinsEarned: 4500,
    score: 6400,
    highScore: 9800,
    level: 4,
    xp: 95,
    missionsCompleted: 7,
    enemiesDefeated: 42,
    unlockedSuits: ['shadow', 'ghost'],
    activeSuit: 'ghost',
    activeOutfit: 'street_hoodie',
    skills: {
      vitality: 2,
      katanaMastery: 1,
      shinobiAgility: 4,
      gearCapacity: 1,
    },
    shurikens: 15,
    smokeBombs: 4,
    bag: {
      ...createDefaultBag(),
      bats: 2,
      ninjatos: 1,
      bladeSeals: 2, // legacy compatibility check
      armorPlates: 3,
    },
    dailyRewards: {
      streakDay: 5,
      lastClaimDate: '2026-11-30',
      claimedDays: [1, 2, 3, 4, 5],
      cycleCount: 0,
      lastClaimTimestamp: 1764500000000,
    },
    lang: 'zh',
    isMuted: false,
    musicVolume: 0.72,
    musicMuted: true,
    timeOfDay: 'night',
    graphicsQuality: 'medium',
    cameraSettings: {
      invertX: false,
      invertY: true,
      sensitivity: 1.2,
      smoothing: true,
    },
    savedAt: 1764500000000,
  };

  const envelopeV2 = {
    gameId: 'playgamefree-shadow-ninja',
    schemaVersion: 2,
    updatedAt: legacyV2.savedAt,
    payload: legacyV2,
    state: legacyV2,
  };
  memStorage.setItem(SAVE_V2_KEY, JSON.stringify(envelopeV2));

  const migrated = loadShadowNinjaSave();
  assert.equal(migrated.version, 3);
  assert.equal(migrated.coins, 1230);
  assert.equal(migrated.statistics.totalCoinsEarned, 4500);
  assert.equal(migrated.score, 6400);
  assert.equal(migrated.highScore, 9800);
  assert.equal(migrated.level, 4);
  assert.equal(migrated.xp, 95);
  assert.equal(migrated.statistics.missionsCompleted, 7);
  assert.equal(migrated.statistics.enemiesDefeated, 42);
  assert.deepEqual(migrated.costumes, ['shadow', 'ghost']);
  assert.equal(migrated.selectedCostume, 'ghost');
  assert.equal(migrated.activeOutfit, 'street_hoodie');
  assert.equal(migrated.skills.shinobiAgility, 4);
  assert.equal(migrated.inventory.shuriken, 15);
  assert.equal(migrated.inventory.smokeBombs, 4);
  assert.equal(migrated.inventory.ShinobiBagInventory.ninjatos, 3);
  assert.equal(migrated.inventory.ShinobiBagInventory.armorPlates, 3);
  assert.equal(migrated.dailyRewards?.streakDay, 5);
  assert.equal(migrated.settings.lang, 'zh');
  assert.equal(migrated.settings.musicMuted, true);
  assert.equal(migrated.settings.cameraSettings.invertY, true);
  assert.ok(migrated.migratedFromV2At, 'migratedFromV2At timestamp must be set');

  // Verify v2 key & pre-v3 backup both preserved
  assert.ok(memStorage.getItem(SAVE_V2_KEY), 'Original v2 key must NOT be deleted during migration');
  assert.ok(memStorage.getItem(SAVE_V2_PRE_V3_BACKUP_KEY), 'Pre-v3 backup must be preserved');

  // Calling migrateShadowNinjaSaveV2ToV3 on already-v3 object must not reset or corrupt it
  const reMigrated = migrateShadowNinjaSaveV2ToV3(migrated);
  assert.equal(reMigrated.coins, 1230);
  assert.equal(reMigrated.migratedFromV2At, migrated.migratedFromV2At);
  console.log('PASS [4]: v2 -> v3 migration + backup + bladeSeals/shinobiAgility compat verified');
}

function test5_PreventReMigrationOverwrite() {
  // v2 already exists with 1230 coins; update v3 to 8888 coins & level 10, then ensure v2 does NOT overwrite v3
  const currentV3 = loadShadowNinjaSave();
  currentV3.coins = 8888;
  currentV3.level = 10;
  currentV3.ch0Completed = true;
  assert.equal(saveShadowNinjaSave(currentV3), true);

  const afterLoad = loadShadowNinjaSave();
  const afterMigrate = migrateShadowNinjaSave();
  assert.equal(afterLoad.coins, 8888);
  assert.equal(afterLoad.level, 10);
  assert.equal(afterLoad.ch0Completed, true);
  assert.equal(afterMigrate.coins, 8888);
  console.log('PASS [5]: Existing v3 save is protected from being overwritten by old v2 data');
}

function test6_BackwardCompatKeys() {
  const v3 = loadShadowNinjaSave();
  const v2Compat = toSaveStateV2Compat(v3);
  assert.equal(typeof v2Compat.skills.shinobiAgility, 'number');
  assert.equal(v2Compat.skills.shinobiAgility, v3.skills.shinobiAgility);
  assert.deepEqual(v2Compat.bag, v3.inventory.ShinobiBagInventory);
  console.log('PASS [6]: shinobiAgility & ShinobiBagInventory backward compatibility verified');
}

function test7_PartialSyncProtection() {
  const current: ShadowNinjaSaveStateV3 = {
    ...createDefaultSaveStateV3(),
    coins: 500,
    level: 5,
    skills: { vitality: 2, katanaMastery: 3, shinobiAgility: 4, gearCapacity: 1 },
    costumes: ['shadow', 'neon'],
    selectedCostume: 'neon',
    activeWeapon: { type: 'rifle', charges: 12, maxCharges: 18 },
    partsWeapons: { bat: { charges: 4, maxCharges: 15 } },
    playerArmor: 60,
    gameMode: 'free_modern',
    ch0Completed: true,
    inventory: {
      shuriken: 14,
      smokeBombs: 4,
      ShinobiBagInventory: { ...createDefaultBag(), healingElixirs: 7 },
    },
  };

  // Simulate partial PGF.onSync payload arriving with only coins + partial skill
  const merged = mergeShadowNinjaSyncPatch(current, {
    coins: 950,
    skills: { vitality: 4 },
  });

  assert.equal(merged.version, 3);
  assert.equal(merged.coins, 950);
  assert.equal(merged.level, 5);
  assert.equal(merged.skills.vitality, 4);
  assert.equal(merged.skills.shinobiAgility, 4, 'partial skills patch must preserve shinobiAgility');
  assert.equal(merged.skills.katanaMastery, 3);
  assert.deepEqual(merged.costumes, ['shadow', 'neon']);
  assert.equal(merged.selectedCostume, 'neon');
  assert.equal(merged.inventory.ShinobiBagInventory.healingElixirs, 7);
  assert.deepEqual(merged.activeWeapon, { type: 'rifle', charges: 12, maxCharges: 18 });
  assert.deepEqual(merged.partsWeapons, { bat: { charges: 4, maxCharges: 15 } });
  assert.equal(merged.playerArmor, 60);
  assert.equal(merged.gameMode, 'free_modern');
  assert.equal(merged.ch0Completed, true);

  // Also test public/games/pgf-sdk.js PGF_SYNC handler in isolated VM
  const sdkCode = fs.readFileSync(path.resolve(process.cwd(), 'public/games/pgf-sdk.js'), 'utf8');
  const vmStorage = new MemoryStorage();
  const listeners: Record<string, Array<(e: unknown) => void>> = {};
  const sandboxWindow: Record<string, unknown> = {
    localStorage: vmStorage,
    location: { search: '' },
    parent: null,
    addEventListener: (ev: string, fn: (e: unknown) => void) => {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(fn);
    },
  };
  const sandboxDoc = {
    currentScript: null,
    getElementsByTagName: () => [],
    documentElement: { lang: 'ru' },
    getElementById: () => null,
    querySelectorAll: () => [],
    readyState: 'complete',
    visibilityState: 'visible',
    addEventListener: () => {},
  };
  vm.runInNewContext(sdkCode, { window: sandboxWindow, document: sandboxDoc, console, URLSearchParams, Date, Math, Object, JSON });
  const pgf = sandboxWindow.PGF as {
    save: (d: unknown) => boolean;
    load: () => Record<string, unknown> | null;
  };
  pgf.save({ coins: 400, skills: { vitality: 1, shinobiAgility: 3 }, bag: { bats: 2 } });
  for (const fn of listeners.message || []) {
    fn({ data: { type: 'PGF_SYNC', payload: { coins: 777, skills: { vitality: 4 } } } });
  }
  const sdkAfterSync = pgf.load()!;
  assert.equal(sdkAfterSync.coins, 777);
  assert.equal((sdkAfterSync.skills as Record<string, number>).vitality, 4);
  assert.equal((sdkAfterSync.skills as Record<string, number>).shinobiAgility, 3, 'pgf-sdk.js PGF_SYNC must merge partial skills');
  assert.equal((sdkAfterSync.bag as Record<string, number>).bats, 2, 'pgf-sdk.js PGF_SYNC must preserve unpatched bag');
  console.log('PASS [7]: Partial PGF.onSync merge protection verified in both saveSystem.ts and pgf-sdk.js');
}

function test8_CorruptJsonAndTmpRecovery() {
  resetStorage();
  // Seed corrupt v3 + valid -tmp staging save -> should recover from -tmp and quarantine corrupt primary
  const validBackup = { ...createDefaultSaveStateV3(), coins: 3133, level: 7 };
  memStorage.setItem(SAVE_V3_KEY, '{BROKEN_JSON:::');
  memStorage.setItem(SAVE_V3_TMP_KEY, JSON.stringify(validBackup));

  const recoveredFromTmp = loadShadowNinjaSave();
  assert.equal(recoveredFromTmp.coins, 3133);
  assert.equal(recoveredFromTmp.level, 7);
  assert.equal(memStorage.getItem(SAVE_V3_BACKUP_KEY), '{BROKEN_JSON:::');
  assert.equal(memStorage.getItem(SAVE_V3_TMP_KEY), null);

  // Now corrupt v3 with NO -tmp and NO v2 -> should quarantine and return clean default v3 without crashing
  resetStorage();
  memStorage.setItem(SAVE_V3_KEY, 'not valid json at all');
  const fallback = loadShadowNinjaSave();
  assert.equal(fallback.version, 3);
  assert.equal(fallback.coins, 100);
  assert.equal(memStorage.getItem(SAVE_V3_BACKUP_KEY), 'not valid json at all');
  console.log('PASS [8]: Corrupt JSON quarantine & -tmp atomic recovery verified');
}

function test9_InvalidNumbersAndSanitization() {
  const dirty = {
    ...createDefaultSaveStateV3(),
    coins: Number.NaN,
    score: -500,
    highScore: Number.POSITIVE_INFINITY,
    level: 0,
    xp: -20,
    playerArmor: 999,
    skills: {
      vitality: 99,
      katanaMastery: -4,
      shinobiAgility: Number.NaN,
      gearCapacity: 2.9,
    },
    activeWeapon: { type: 'ninjato' as const, charges: 0, maxCharges: 16 },
    gameMode: 'invalid_mode' as 'mission_ch0',
  };

  const validation = validateShadowNinjaSave(dirty);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.length >= 5, 'Should catch NaN, Infinity, negative values, and level < 1');

  const sanitized = sanitizeSaveStateV3(dirty);
  assert.equal(validateShadowNinjaSave(sanitized).valid, true);
  assert.equal(sanitized.coins, 100);
  assert.equal(sanitized.score, 0);
  assert.equal(sanitized.level, 1);
  assert.equal(sanitized.xp, 0);
  assert.equal(sanitized.playerArmor, 100);
  assert.equal(sanitized.skills.vitality, 5);
  assert.equal(sanitized.skills.katanaMastery, 0);
  assert.equal(sanitized.skills.shinobiAgility, 0);
  assert.equal(sanitized.skills.gearCapacity, 2);
  assert.equal(sanitized.activeWeapon, null, '0-charge broken weapon should normalize to null');
  assert.equal(sanitized.gameMode, 'mission_ch0');
  console.log('PASS [9]: NaN / Infinity / negative / out-of-range sanitization verified');
}

function test10_ResetConfirmationAndKeyIsolation() {
  resetStorage();
  const v3 = { ...createDefaultSaveStateV3(), coins: 7777, ch0Completed: true };
  saveShadowNinjaSave(v3);
  memStorage.setItem(SAVE_V2_KEY, JSON.stringify({ legacy: true }));
  memStorage.setItem('ninja_suit', 'oni');
  memStorage.setItem('unrelated_portal_token', 'keep-me-safe');
  memStorage.setItem('gamehaven-locale', 'en');

  // Unconfirmed reset must NOT delete anything
  const unconfirmed = resetShadowNinjaSave(false);
  assert.equal(unconfirmed.coins, 7777);
  assert.equal(memStorage.getItem('unrelated_portal_token'), 'keep-me-safe');

  // Confirmed reset deletes ONLY Shadow Ninja keys and preserves unrelated keys
  const fresh = resetShadowNinjaSave(true);
  assert.equal(fresh.coins, 100);
  assert.equal(fresh.ch0Completed, false);
  assert.equal(memStorage.getItem(SAVE_V2_KEY), null);
  assert.equal(memStorage.getItem('ninja_suit'), null);
  assert.equal(memStorage.getItem('unrelated_portal_token'), 'keep-me-safe');
  assert.equal(memStorage.getItem('gamehaven-locale'), 'en');
  console.log('PASS [10]: Confirmed-only reset & unrelated key preservation verified');
}

function test11_DiagnosticsOutput() {
  resetStorage();
  memStorage.setItem(SAVE_V2_KEY, JSON.stringify({ schemaVersion: 2, payload: { coins: 333, level: 2 } }));
  loadShadowNinjaSave();
  const diag = getShadowNinjaSaveDiagnostics();
  assert.equal(diag.version, 3);
  assert.equal(diag.storageKey, SAVE_V3_KEY);
  assert.ok(diag.sizeBytes > 100);
  assert.equal(diag.validation.valid, true);
  assert.equal(diag.migratedFromV2, true);
  assert.equal(diag.v2BackupPresent, true);
  assert.equal(diag.keyFieldsPresent.shinobiAgility, true);
  assert.equal(diag.keyFieldsPresent.ShinobiBagInventory, true);
  assert.equal(diag.keyFieldsPresent.ch0Completed, true);
  assert.equal(diag.keyFieldsPresent.gameMode, true);
  console.log('PASS [11]: Save diagnostics verified (no PII exposed)');
}

function runAll() {
  test1_NewUserDefaults();
  test2_SaveAndReloadFullProgress();
  test3_DoubleReloadStability();
  test4_V2ToV3MigrationAndBackup();
  test5_PreventReMigrationOverwrite();
  test6_BackwardCompatKeys();
  test7_PartialSyncProtection();
  test8_CorruptJsonAndTmpRecovery();
  test9_InvalidNumbersAndSanitization();
  test10_ResetConfirmationAndKeyIsolation();
  test11_DiagnosticsOutput();
  console.log('\nALL SAVE V3 VERIFICATION CHECKS PASSED (11 suites)');
}

runAll();
