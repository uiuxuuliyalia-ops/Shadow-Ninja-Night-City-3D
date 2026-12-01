# IP_MEDIUM_RISK_EXECUTION_REPORT — Отчёт о выполнении Этапа 4 (очистка пользовательских текстов, SEO и metadata *Shadow Ninja*)

> **Основание:** Четвёртый этап IP-очистки на базе [`IP_SECOND_REVIEW.md`](./IP_SECOND_REVIEW.md) — точечное обновление **только** видимых пользовательских текстов, UI-заголовков, SEO и metadata.  
> **Единая терминология:**  
> - вместо `SHINOBI` (в пользовательском брендинге/текстах): **`Shadow Order`** (EN) / **`Орден Теней`** (RU) / **`暗影教团`** (ZH);  
> - вместо `Night City` (в пользовательском брендинге/текстах): **`Shadow City`** (EN) / **`Город Теней`** (RU) / **`暗影之城`** (ZH).  
> **Защита логики и совместимости:** Игровые механики, физика, баланс, визуальный стиль, структура `ShadowNinjaSaveState`, ключи `SafeSave v2`, типы TypeScript и CSS-классы не изменялись.

---

## 1. Какие пользовательские тексты изменены

### 1.1. Локализация интерфейса `src/game/localization.ts` (RU / EN / ZH)

| Ключ локализации | Локаль | Было | Стало |
| :--- | :---: | :--- | :--- |
| `gameTitle` | RU | `SHADOW NINJA: NIGHT CITY` | `SHADOW NINJA: ГОРОД ТЕНЕЙ` |
| `gameTitle` | EN | `SHADOW NINJA: NIGHT CITY` | `SHADOW NINJA: SHADOW CITY` |
| `gameTitle` | ZH | `暗影忍者：夜之城` | `暗影忍者：暗影之城` |
| `gameSubtitle` | RU | `Хроники ночного шиноби` | `Хроники Ордена Теней` |
| `gameSubtitle` | EN | `Chronicles of the Urban Shinobi` | `Chronicles of the Shadow Order` |
| `gameSubtitle` | ZH | `夜行忍者的都市传说` | `暗影教团的都市传说` |
| `selectSuit` | RU | `ДОСПЕХИ ШИНОБИ` | `ДОСПЕХИ ОРДЕНА ТЕНЕЙ` |
| `selectSuit` | EN | `SHINOBI ARMOR` | `SHADOW ORDER ARMOR` |
| `selectSuit` | ZH | `忍者战甲` | `暗影教团战甲` |
| `suitShadow` | RU | `Тень Шиноби` | `Тень Ордена Теней` |
| `suitShadow` | EN | `Shadow Shinobi` | `Shadow Order` |
| `suitShadow` | ZH | `暗影忍者` | `暗影教团` |
| `suitShadowDesc` | EN | `Classic stealth matte black shinobi attire...` | `Classic stealth matte black Shadow Order attire...` |
| `ctrlMovementDesc` | RU | `Перемещение шиноби в направлении обзора камеры` | `Перемещение бойца Ордена Теней в направлении обзора камеры` |
| `shopTitle` | RU | `МАГАЗИН СИНОБИ` | `МАГАЗИН ОРДЕНА ТЕНЕЙ` |
| `shopTitle` | EN | `SHINOBI SHOP` | `SHADOW ORDER SHOP` |
| `shopTitle` | ZH | `忍者商店` | `暗影教团商店` |
| `bagEmptyTitle` | EN | `Shinobi Bag is empty` | `Shadow Order Bag is empty` |
| `skillGear` | RU | `Пояс синоби` | `Пояс Ордена Теней` |
| `skillGear` | EN | `Shinobi Belt` | `Shadow Order Belt` |
| `skillGear` | ZH | `忍者腰带` | `暗影教团腰带` |
| `adPlayingTitle` | RU | `Рекламная пауза синоби` | `Рекламная пауза Ордена Теней` |
| `loadingStageDefault` | ZH | `正在准备夜之城...` | `正在准备暗影之城...` |
| `loadingStageHero` | RU | `Подготовка синоби и боевой системы...` | `Подготовка Ордена Теней и боевой системы...` |
| `loadingStageHero` | EN | `Equipping shinobi & combat AI...` | `Equipping Shadow Order & combat AI...` |
| `loadingStageReady` | EN | `Night City ready!` | `Shadow City ready!` |
| `dailyTitle` | RU | `30 дней наград Синоби` | `30 дней наград Ордена Теней` |
| `dailyTitle` | EN | `30-Day Shinobi Login Rewards` | `30-Day Shadow Order Login Rewards` |
| `dailyTitle` | ZH | `30日忍者签到奖励` | `30日暗影教团签到奖励` |
| `modeFreeModern` | EN | `Modern Night City` | `Modern Shadow City` |
| `modeFreeModern` | ZH | `现代夜之城（自由漫游）` | `现代暗影之城（自由漫游）` |
| `ch0BtnModern` | RU | `Ночной город (XXI век)` | `Город Теней (XXI век)` |

### 1.2. Боевые баннеры и HUD в `src/game/ShadowNinjaGame.tsx`

| Контекст в `ShadowNinjaGame.tsx` | Было | Стало |
| :--- | :--- | :--- |
| Комбо-рейтинг (`L1545`) | `'🥋 SHINOBI STRIKE!'` | `'🥋 SHADOW ORDER STRIKE!'` |
| Баннер перемаха, EN (`L1912`) | `'⚡ SHINOBI VAULT!'` | `'⚡ SHADOW ORDER VAULT!'` |
| Баннер добивания, EN (`L2660`) | `'🗡️ SHINOBI EXECUTE & SHEATH! +250'` | `'🗡️ SHADOW ORDER EXECUTE & SHEATH! +250'` |
| Фоллбэк-баннер серии (`L3079`) | `'🌪️ SHINOBI FINISHER!'` | `'🌪️ SHADOW ORDER FINISHER!'` |
| Заголовок панели F1-телеметрии (`L4943`) | `SHINOBI TELEMETRY` | `SHADOW ORDER TELEMETRY` |

### 1.3. Компонент эмблемы `src/components/ShinobiCrest.tsx`
- Проверено, что SVG-компонент не выводит текстовых строк пользователю (`aria-hidden="true"`, без `alt`/`title`/`<text>`).
- Внутри SVG обновлены комментарий `{/* Outer octagonal Shadow Order diamond seal */}` и внутренний идентификатор градиента `id="shinobiBladeGrad"` → `id="shadowOrderBladeGrad"`.

---

## 2. Какие SEO-поля и metadata изменены

### 2.1. `index.html` (строки 6–9)
- **`<title>`:** `Shadow Ninja: Night City - 3D Cyber Shinobi` → **`Shadow Ninja: Shadow City - 3D Cyber Shadow Order`**
- **`<meta name="description">`:** `3D Cyber Shinobi parkour and grappling hook action game set in a neon night metropolis.` → **`3D Cyber Shadow Order parkour and grappling hook action game set in Shadow City.`**
- **`<meta property="og:title">`:** `Shadow Ninja: Night City - 3D Cyber Shinobi` → **`Shadow Ninja: Shadow City - 3D Cyber Shadow Order`**
- **`<meta property="og:description">`:** `3D Cyber Shinobi parkour and grappling hook action game set in a neon night metropolis.` → **`3D Cyber Shadow Order parkour and grappling hook action game set in Shadow City.`**

### 2.2. `metadata.json` (строки 2–3)
- **`"name"`:** `"Shadow Ninja: Night City"` → **`"Shadow Ninja: Shadow City"`**
- **`"description"`:** `"3D Cyber Shinobi parkour, katana combat, and kaginawa grappling hook action game set in a neon metropolis."` → **`"3D Cyber Shadow Order parkour, katana combat, and kaginawa grappling hook action game set in Shadow City."`**

---

## 3. Какие внутренние технические ключи и символы намеренно оставлены

Для сохранения 100% совместимости `SafeSave v2`, отсутствия изменений в TypeScript-типах и сохранности стилей UI намеренно оставлены без изменений:

1. **Ключи и типы `SafeSave v2` / `SaveState` (`src/types/pgf.d.ts`, `src/game/saveSystem.ts`, `ShopModal.tsx`, `ShadowPhysics.ts`, `ShadowNinjaGame.tsx`, `WeaponWheelHud.tsx`):**
   - `SkillKey`: `'shinobiAgility'` (включая `skills.shinobiAgility` в сохранениях игроков и `SKILL_CATALOG`);
   - `ShinobiBagInventory` и поле `bag: ShinobiBagInventory` в `ShadowNinjaSaveState`;
   - `data-game="shadow-ninja"` в `index.html` и прочие ключи `SafeSave`.
2. **CSS-классы (`src/index.css` и TSX-компоненты):**
   - `.font-shinobi`, `.shinobi-panel`, `.shinobi-bevel`, `.shinobi-bevel-sm`, `.shinobi-no-scrollbar`, `.shinobi-scroll`.
3. **Имя файла и TypeScript-символ компонента:**
   - `src/components/ShinobiCrest.tsx` (`ShinobiCrestProps`, `ShinobiCrest`) — сохранены, чтобы не менять TypeScript-типы и импорты в 4 компонентах.
4. **Внутренние комментарии кода в `src/`:**
   - технические комментарии разработчика (например, шапки файлов `saveSystem.ts:2`, `NinjaModel.ts:3`, `localization.ts:3`, `SoundEngine.ts:2` и комментарии в `AncientEastWorld.ts`, `CityGenerator.ts`, `EnemiesManager.ts`, `GameMenu.tsx`, `GameLoadingScreen.tsx`, `TitleStartOverlay.tsx`).

---

## 4. Какие архивные и канонические упоминания намеренно оставлены

На данном этапе не редактировались:
- **Архивная документация:** `STORY_AND_CAMPAIGN.md`, `AGENTS.md`, `WORKFLOW_RULES.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/CITIES_COMPETITOR_ANALYSIS.md`, `docs/cities/**`, `docs/concepts/**`, `docs/franchise_ideas/**` (включая старые упоминания `Valmont`, `Gentek`, `Shinobi`, `Night City`, `12 Talismans`, `Dark Hand` и ссылки на сторонние игры).
- **Франшизный канон (`franchise_canon_shadow_ninja/**` и `FRANCHISE_PASSPORT_SHADOW_NINJA.md`):** файлы канона на этом этапе не изменялись (включая `franchise_canon_shadow_ninja/NIGHT_CITY_AND_LOCATIONS.md` и ссылки аудита на старые имена кода).

---

## 5. Результат typecheck (`tsc --noEmit`)

- **Команда:** `npm run lint` (`tsc --noEmit`).
- **Результат:** **Успешно (exit code 0, 0 ошибок TypeScript).**

---

## 6. Результат production build (`vite build`)

- **Команда:** `vite build` (`compile_applet`).
- **Результат:** **Успешно (`Build succeeded - the applet is compiled`).**
- **Проверка UI и `dist/`:**
  - Проверка показала **0** пользовательских строк с `SHINOBI` / `Синоби` / `Шиноби` / `Night City` / `Ночной город` / `夜之城` в UI, `index.html`, `metadata.json`, `ShadowNinjaGame.tsx` и `localization.ts`.
  - В `dist/assets/index-DMIsJPAa.js` и `dist/index.html` подтверждено присутствие обновлённых строк (`Shadow City`, `Shadow Order`, `Город Теней`, `Орден Теней`, `暗影之城`, `暗影教团`).
  - Ключ `shinobiAgility`, тип `ShinobiBagInventory` и CSS-классы `.shinobi-*` / `.font-shinobi` остались без изменений.

---

## 7. Оставшиеся IP-риски

После Этапов 1, 3 и 4 в **видимой пользователю части игры (`src/`, `index.html`, `metadata.json`)** основные брендовые и SEO-риски устранены. Остаются только следующие пункты низкого или локального/документационного характера:

1. **Изоляция старой архивной документации (риск HIGH при публикации репозитория):** `STORY_AND_CAMPAIGN.md`, `docs/**` — подлежат переносу в закрытый архив или исключению из публичного комплекта.
2. **Второстепенные формулировки в UI / локализации (риск LOW–MEDIUM):**
   - `localization.ts:348, 629, 910` — жанровое слово `cyberpunk` / `киберпанк` / `赛博朋克` в описании пресета ночного освещения;
   - `localization.ts:866` — `"Pointed assassin hood..."` в описании уличного силуэта;
   - `localization.ts:551, 559, 570, 832, 840, 851, 1113, 1121, 1132` — топоним `Lungmen` (совпадает с реальными гротами Лунмэнь и городом из *Arknights*, по новому канону — *Kurosaki Valley*);
   - `src/game/CityLivingDetails.ts:838` — надпись `'BUS · M14'` на автобусных остановках.
3. **Внутренние комментарии и технические имена в коде (риск LOW):**
   - комментарии с `Night City`, `Manhattan`, `Prototype`, `Assassin's Creed`, `SHINOBI` в `src/game/*.ts`;
   - внутренние технические имена `ShinobiCrest`, `shinobiAgility`, `ShinobiBagInventory` и `.shinobi-*` (безопасно оставлены ради совместимости `SafeSave v2` и стилей).
4. **Синхронизация канона и переименование файла документации (риск LOW–MEDIUM):**
   - в `franchise_canon_shadow_ninja/` при следующем документообороте можно переименовать `NIGHT_CITY_AND_LOCATIONS.md` → `SHADOW_CITY_AND_LOCATIONS.md` и обновить технические ссылки на прежние имена кода.
