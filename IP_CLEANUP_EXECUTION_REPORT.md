# IP_CLEANUP_EXECUTION_REPORT — Отчёт о выполнении Этапа 1 безопасной очистки production-кода *Shadow Ninja*

> **Основание:** [`IP_CLEANUP_PLAN.md`](./IP_CLEANUP_PLAN.md) (Этап 1 — безопасная очистка production-кода без изменения игровых механик, сцен, управления, баланса, физики и визуального дизайна).  
> **Область изменений:** Только production-код в `src/` и статическая папка `public/assets/aistudio/`. Каноническая документация (`franchise_canon_shadow_ninja/`, `STORY_AND_CAMPAIGN.md`, `docs/`) на этом этапе не изменялась.

---

## 1. Удалённые файлы

| Файл / директория | Причина удаления | Проверка использования в production-коде | Статус в `dist/` |
| :--- | :--- | :--- | :--- |
| `src/game/SpidermanModel.ts` | Неиспользуемый артефакт прототипа с прямыми ссылками на `SpidermanCharacter`, `classic`, `symbiote`, `miles`, `drawSpiderLogo`. | Импорты отсутствовали во всём `src/`. | Не попадает в сборку. |
| `public/assets/aistudio/promt_ca6d2ab6.txt` | Текстовый промпт в публичной папке с прямыми упоминаниями сторонних франшиз. | Не импортировался и не запрашивался из `src/`. | Удалён; в `dist/` отсутствует. |
| `public/assets/aistudio/image_285eec99.png` | Неподтверждённый статический референс-ассет в `public/`. | Не импортировался в `src/`. | Удалён; в `dist/` отсутствует. |
| `public/assets/aistudio/image_5c4ce40b.png` | Неподтверждённый статический референс-ассет в `public/`. | Не импортировался в `src/`. | Удалён; в `dist/` отсутствует. |
| `public/assets/aistudio/image_7f86704b.png` | Неподтверждённый статический референс-ассет в `public/`. | Не импортировался в `src/`. | Удалён; в `dist/` отсутствует. |
| `public/assets/aistudio/image_c812ff79.png` | Неподтверждённый статический референс-ассет в `public/`. | Не импортировался в `src/`. | Удалён; в `dist/` отсутствует. |

*(Директория `public/assets/aistudio/` удалена целиком; каталог `public/assets/` пуст.)*

---

## 2. Переименованные файлы и идентификаторы

### 2.1. Переименованные файлы и основные классы
- `src/game/SpiderGame.tsx` → `src/game/ShadowNinjaGame.tsx` (`SpiderGame` → `ShadowNinjaGame`; обновлён импорт и JSX-рендер в `src/App.tsx`).
- `src/game/SpiderPhysics.ts` → `src/game/ShadowPhysics.ts` (`SpiderPhysics` → `ShadowPhysics`, `SpiderState` → `ShadowState`, `WebAnchor` → `ShadowTraversalAnchor`).

### 2.2. Переименованные символы, методы, поля и ключи по файлам
- **`src/App.tsx`:** `SpiderGame` → `ShadowNinjaGame`.
- **`src/game/ShadowNinjaGame.tsx`:**
  - `SpiderPhysics` → `ShadowPhysics`, `SpidermanCharacter` → `NinjaCharacter`;
  - `spidermanRef`, `spidermanPos` и связанные переменные/параметры `spiderman*` → `shadowHero*`;
  - `spiderSense*` → `shadowSense*`;
  - `webFluid*` / `maxWebFluid` → `shadowTraversalGear*` / `maxShadowTraversalGear`;
  - `webSwing` → `shadowSwing`, `attachWeb` → `attachShadowTraversal`, `releaseWeb` → `releaseShadowTraversal`, `startWebStrike` → `startShadowTraversalStrike`;
  - `webStrikeTarget` → `shadowTraversalStrikeTarget`, `'WEB_STRIKE'` → `'SHADOW_STRIKE'`;
  - `'WEB_WRAPPED'` / `isWebbed` → `'SHADOW_SNARED'` / `isSnared`;
  - `webPullTargetRef`, `webMesh*`, `webGeom`, `webMat`, `webMid`, `webDir` → `shadowTraversalPullTargetRef`, `shadowWire*`;
  - вызовы `triggerWeb*`, `shootWeb*`, `playWeb*`, `findBestWebAnchor` → соответствующие `triggerShadowTraversal*`, `shootShadowTraversal*`, `playShadowTraversal*`, `findBestShadowTraversalAnchor`;
  - поля событий и состояния Главы 0 `raiden*` → `kagemaru*` (`ch0`, `ev`).
- **`src/game/ShadowPhysics.ts`:**
  - `SpiderPhysics` → `ShadowPhysics`, `SpiderState` → `ShadowState`, `WebAnchor` → `ShadowTraversalAnchor`;
  - `'WEB_STRIKE'` → `'SHADOW_STRIKE'`, `webStrike*` / `onWebStrikeHit` → `shadowTraversalStrike*` / `onShadowTraversalStrikeHit`;
  - `attachWeb` → `attachShadowTraversal`, `releaseWeb` → `releaseShadowTraversal`, `startWebStrike` → `startShadowTraversalStrike`;
  - `input.webSwing` → `input.shadowSwing`;
  - обновлены вызовы `findBestShadowTraversalAnchor` и `SoundEngine`.
- **`src/game/NinjaModel.ts`:**
  - удалён алиас `export { NinjaCharacter as SpidermanCharacter }`;
  - `rightWristWebNode`, `leftWristWebNode`, `wristWebNode` → `rightWristAnchorNode`, `leftWristAnchorNode`, `wristAnchorNode`;
  - `spiderSenseAlertMesh`, `setSpiderSense` → `shadowSenseAlertMesh`, `setShadowSense`;
  - `triggerWebPellet`, `triggerWebCocoonBlast` → `triggerShadowTraversalPellet`, `triggerShadowTraversalSnareBlast`;
  - состояние `'WEB_STRIKE'` → `'SHADOW_STRIKE'`.
- **`src/game/EnemiesManager.ts`:**
  - `WebPellet` → `ShadowTraversalPellet`, `'WEB_WRAPPED'` → `'SHADOW_SNARED'`, `webTimer` → `snareTimer`;
  - `findBestTargetForWebStrike` → `findBestTargetForShadowTraversalStrike`;
  - `shootWebPellet` → `shootShadowTraversalPellet`, `shootWebCocoonNet` → `shootShadowTraversalSnareNet`;
  - `onSpiderSense` → `onShadowSense`;
  - обновлены вызовы `SoundEngine` (`playShadowTraversalShoot`, `playShadowTraversalAttach`, `playShadowTraversalSnare`, `playShadowSense`).
- **`src/game/Chapter0SpireScene.ts`:**
  - `RaidenProjectile` → `KagemaruProjectile`;
  - `buildCyberShogunRaiden` → `buildIronShogunKagemaru`, `damageRaiden` → `damageKagemaru`;
  - поля и события `raidenDamageDealtToPlayer`, `raidenParriedReturn`, `raidenDefeatedNow` и прочие `raiden*` → `kagemaru*`;
  - `findBestWebAnchor` → `findBestShadowTraversalAnchor`.
- **`src/game/CityGenerator.ts`:**
  - `oscorpMat` → `corporateTowerMat`, `bugleMat` → `cityNewsMat`, `isOscorp` → `isCorporateTower`;
  - `findBestWebAnchor` → `findBestShadowTraversalAnchor`, `findWebAnchor` → `findShadowTraversalAnchor`.
- **`src/game/WorldTypes.ts` & `src/game/AncientEastWorld.ts`:**
  - `findBestWebAnchor` → `findBestShadowTraversalAnchor`.
- **`src/game/EnemyBiomechanics.ts`:**
  - `'WEB_WRAPPED'` → `'SHADOW_SNARED'`.
- **`src/game/SoundEngine.ts`:**
  - `playWebShoot` → `playShadowTraversalShoot`;
  - `playWebAttach` → `playShadowTraversalAttach`;
  - `playSpiderSense` → `playShadowSense`;
  - `playWebWrap` → `playShadowTraversalSnare`.
- **`src/game/saveSystem.ts`:**
  - `maxWebFluid` → `maxShadowTraversalGear`;
  - удалён legacy-fallback `|| readLegacyString('spidey_lang')`.
- **`src/game/localization.ts` & `src/game/GameMenu.tsx`:**
  - ключи словаря: `webFluid` → `shadowTraversalGear`, `spiderSenseAlert` → `shadowSenseAlert`, `ctrlWebPellet*` → `ctrlShadowTraversalExecute*`, `ctrlWebCocoon*` → `ctrlShadowTraversalSnare*`, `ch0Sub2Raiden` → `ch0Sub2Kagemaru`, `ch0Sub5Raiden` → `ch0Sub5Kagemaru`.

---

## 3. Заменённые строки и комментарии в production-коде

- **Баннер трюка пикирования (`src/game/ShadowNinjaGame.tsx`):**
  - `'🦅 HAYABUSA DIVE'` → `'🦅 KAGEFALL DIVE'`.
- **Боевой поп-ап (`src/game/EnemiesManager.ts`):**
  - `'WEB YANK!'` → `'SHADOW PULL!'`.
- **Босс Главы 0 во всех 3 языках локализации (`src/game/localization.ts`) и HUD/сообщениях (`src/game/ShadowNinjaGame.tsx`):**
  - EN: `Cyber-Shogun Raiden` / `Raiden` → `Iron-Shogun Kagemaru` / `Kagemaru`;
  - RU: `Кибер-Сёгун Райдэн` / `Райдэн` → `Железный Сёгун Кагэмару` / `Кагэмару`;
  - ZH: `赛博将军·雷电` / `雷电` → `铁幕将军·影丸` / `影丸`;
  - боевой баннер отражения снаряда (`ShadowNinjaGame.tsx`): `'⚔️ ОТРАЖЕНО В РАЙДЭНА!'` → `'⚔️ ОТРАЖЕНО В КАГЭМАРУ!'`.
- **Технические комментарии со сторонними упоминаниями в изменённых файлах:**
  - очищены комментарии со ссылками на *Marvel / Marvel's Spider-Man / Rogues Gallery / Insomniac / Sable / Roxxon / Prototype / 4-point spider* в `ShadowNinjaGame.tsx`, `ShadowPhysics.ts`, `NinjaModel.ts`, `EnemiesManager.ts`, `CityGenerator.ts`, `SoundEngine.ts`, `EnemyBiomechanics.ts`, `Chapter0SpireScene.ts`.

---

## 4. Элементы, сознательно не тронутые на Этапе 1

По условиям Этапа 1 без изменений сохранены следующие элементы (они не препятствуют сборке и требуют отдельного решения по ребрендингу, миграции сохранений или редактированию документации):

1. **`Night City`** — название в `metadata.json`, `index.html`, `src/game/localization.ts` (`Night City ready!`, `Modern Night City`), заголовках комментариев `saveSystem.ts`, `SoundEngine.ts`, `NinjaModel.ts`, `localization.ts`.
2. **`SHINOBI`** — публичные метаданные (`index.html`, `metadata.json`), компонент `src/components/ShinobiCrest.tsx`, видимые строки в `localization.ts` (`SHINOBI SHOP`, `SHINOBI ARMOR`) и `ShadowNinjaGame.tsx` (`SHINOBI STRIKE!`, `SHINOBI VAULT!`, `SHINOBI EXECUTE & SHEATH!`, `SHINOBI FINISHER!`, `SHINOBI TELEMETRY`), CSS-классы `.font-shinobi` / `.shinobi-*` в `src/index.css` и TSX-компонентах, тип/ключ сохранения `shinobiAgility` и `ShinobiBagInventory` в `src/types/pgf.d.ts` и `src/game/saveSystem.ts`, а также комментарии в `AncientEastWorld.ts`, `CityGenerator.ts`, `NinjaModel.ts`, `GameMenu.tsx`.
3. **`'GENTEK BIO-SYSTEMS'`** — текстура вывески на крыше небоскрёбов в `src/game/CityGenerator.ts:962`.
4. **Комментарии о городской архитектуре в нецелевых файлах этапа:** `src/game/CityArchitecture.ts` (`L1386, L1427` — `Prototype`), `src/game/CityGenerator.ts` (`Manhattan` в комментариях), `src/game/SoundEngine.ts:972` (`Manhattan`), `src/game/NinjaModel.ts` (`ASSASSIN / PROTOTYPE HOOD`, `Assassin's Creed` в комментариях), `src/game/localization.ts:629` (`cyberpunk` в описании ночного освещения).
5. **Документация и сюжетные файлы:** вся папка `franchise_canon_shadow_ninja/` (включая `Valmont` в `STORY_CAMPAIGN_VOL1_1_60.md:36` и ссылки в аудит-документах), `STORY_AND_CAMPAIGN.md`, `AGENTS.md`, `WORKFLOW_RULES.md`, `docs/**` — за исключением добавления раздела 5 в `IP_CLEANUP_PLAN.md` и создания настоящего отчёта.
6. **Стандартные Web API и платформенные идентификаторы:** `WebGL*`, `Web Audio API`, `webkit*`, `website` — не относятся к игровой логике паутины и оставлены без изменений.

---

## 5. Результат typecheck (`npm run lint`)

- Команда: `npm run lint` (`tsc --noEmit`).
- **Результат:** **Успешно (exit code 0, 0 ошибок TypeScript).**
- При первичной проверке были обнаружены 2 пропущенных вызова `this.releaseWeb(false)` в `src/game/ShadowPhysics.ts` (строки `1114` и `1130`); оба заменены на `this.releaseShadowTraversal(false)`, после чего повторный запуск `tsc --noEmit` прошёл полностью чисто.

---

## 6. Результат production build (`npm run build`)

- Команда: `vite build` (`compile_applet`).
- **Результат:** **Успешно (`Build succeeded - the applet is compiled`).**
- **Содержимое `dist/`:** `dist/index.html`, `dist/assets/index-XzRkxgVi.js`, `dist/assets/index-CYPPX-Lm.css`, `dist/games/pgf-sdk.js`.
- **Проверка чистоты сборки и исходников:**
  - Повторный `grep` по `src/`, `public/`, `index.html`, `metadata.json` на удалённые/переименованные шаблоны Этапа 1 (`spider`, `spidey`, `oscorp`, `bugle`, `raiden`, `райдэн`, `雷电`, `hayabusa`, `marvel`, `insomniac`, `symbiote`, `aistudio`, `webfluid`, `webswing`, `webstrike`, `web_wrapped`, `webanchor`, `webpellet`, `webcocoon`, `attachweb`, `releaseweb`, `webwrap`, `webshoot`, `web yank`) — **0 совпадений**.
  - Повторный `grep` по `dist/` на `SpidermanModel`, `aistudio`, `image_285eec99`, `promt_ca6d2ab6`, `oscorpMat`, `bugleMat`, `HAYABUSA`, `Cyber-Shogun Raiden`, `spiderSense`, `webFluid`, `WEB_WRAPPED`, `WEB YANK` — **0 совпадений**; каталог `dist/assets/aistudio/` отсутствует.

---

## 7. Оставшиеся элементы уровня риска HIGH

1. **Видимый 3D-билборд `'GENTEK BIO-SYSTEMS'` в игре:**
   - `src/game/CityGenerator.ts:962` (`createSignTex('GENTEK BIO-SYSTEMS', '#0369a1', '#ffffff')`). Прямое совпадение с корпорацией *Gentek* (*Prototype*).
2. **Публичное использование торговой марки `SHINOBI` в метаданных, логотипе и видимом UI:**
   - `index.html:6–9` (`3D Cyber Shinobi`);
   - `metadata.json:3` (`3D Cyber Shinobi...`);
   - `src/components/ShinobiCrest.tsx` (логотип и компонент герба);
   - `src/game/localization.ts` (`SHINOBI SHOP`, `SHINOBI ARMOR`, `Shinobi Bag`, `Shadow Shinobi`, `30-Day Shinobi Login Rewards` и др.);
   - `src/game/ShadowNinjaGame.tsx` (`SHINOBI STRIKE!`, `SHINOBI VAULT!`, `SHINOBI EXECUTE & SHEATH!`, `SHINOBI FINISHER!`, `SHINOBI TELEMETRY`).
3. **Заимствованный злодей `Valmont` в новом сюжетном каноне:**
   - `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36` (`**Valmont** *(Glass Veils Auctioneer)*`).
4. **Массив непереработанного заимствованного лора в старой/архивной документации:**
   - `STORY_AND_CAMPAIGN.md`, `SHADOW_NINJA_FRANCHISE_MASTER_BIBLE.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/cities/*` (`01_shin_manhattan_lungmen.md`, `07_chicago_gotham_azuchi.md`, `10_miami_vice_ryukyu.md` и др.), `docs/concepts/*`, `docs/franchise_ideas/*` — содержат упоминания *12 Talismans / Dark Hand / Valmont / Cyber-Shogun Raiden / Gentek / Gotham / Arkham / Shin-Manhattan / Miami Vice / Spider-Man*.

---

## 8. Оставшиеся элементы уровня риска MEDIUM

1. **`Night City` в названии приложения, метаданных, UI и структуре документации:**
   - `metadata.json:2`, `index.html:6, 8`, `src/game/localization.ts:801, 837` (`Night City ready!`, `Modern Night City`), заголовки комментариев в `src/` и файл `franchise_canon_shadow_ninja/NIGHT_CITY_AND_LOCATIONS.md`.
2. **Технические идентификаторы, CSS-классы и ключи сохранений со словом `shinobi`:**
   - `src/types/pgf.d.ts` (`SkillKey = ... | 'shinobiAgility'`, `ShinobiBagInventory`);
   - `src/game/saveSystem.ts` (`shinobiAgility`, `ShinobiBagInventory` — переименование требует аккуратной миграции сохранений `SafeSave v3`);
   - `src/index.css` (`.font-shinobi`, `.shinobi-panel`, `.shinobi-bevel`, `.shinobi-scroll` и аналогичные классы в `ShopModal.tsx`, `DailyRewardsModal.tsx`, `WeaponWheelHud.tsx`, `TitleStartOverlay.tsx`, `GameLoadingScreen.tsx`, `GameMenu.tsx`, `ShadowNinjaGame.tsx`).
3. **Оставшиеся локализованные формулировки и комментарии кода со сторонними словами/брендами:**
   - `src/game/localization.ts`: `"cyberpunk"` (`L348, L629, L910`), `"assassin hood"` (`L866`), упоминания топонима `Lungmen` в Древнем Востоке;
   - `src/game/NinjaModel.ts`: комментарии `ASSASSIN / PROTOTYPE HOOD` (`L1393`), `Assassin's Creed` (`L1408`), `SHINOBI` (`L2577` и др.);
   - `src/game/CityArchitecture.ts:1386, 1427` (комментарии с `Prototype`);
   - `src/game/CityGenerator.ts` (комментарии `Prototype`, `Manhattan`, `SHINOBI HARBOR PIERS`), `src/game/SoundEngine.ts:972` (`Manhattan`), `src/game/AncientEastWorld.ts:1100` (`SHINOBI FORGE SHED`).
4. **Ссылки на старые имена файлов/переменных внутри `franchise_canon_shadow_ninja/`:**
   - технические разделы и аудит-таблицы в документах канона (`FRANCHISE_PASSPORT_SHADOW_NINJA.md`, `TECHNICAL_LIMITS_AND_GAPS.md`, `CANON_INDEX.md` и др.) по-прежнему ссылаются на `SpiderGame.tsx`, `SpiderPhysics.ts`, `SpidermanModel.ts`, `maxWebFluid`, `Cyber-Shogun Raiden` и требуют синхронного обновления документации на следующем этапе.
