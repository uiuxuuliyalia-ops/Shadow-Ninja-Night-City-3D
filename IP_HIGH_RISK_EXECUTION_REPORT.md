# IP_HIGH_RISK_EXECUTION_REPORT — Отчёт о выполнении Этапа 3 (точечное устранение HIGH-рисков *Shadow Ninja*)

> **Основание:** [`IP_SECOND_REVIEW.md`](./IP_SECOND_REVIEW.md), раздел рекомендаций *«1. Что заменить немедленно»*.  
> **Характер изменений:** Строго точечная очистка только двух приоритетных элементов без изменения игровых механик, сцен, управления, баланса, визуального стиля (кроме текста на 3D-билборде), структуры `SafeSave`, CSS-классов или архивной документации.

---

## 1. Изменённые файлы

| # | Файл | Контур | Суть изменения |
| :-: | :--- | :--- | :--- |
| 1 | `src/game/CityGenerator.ts` | Production-код (3D-окружение) | В строке `962` заменена надпись текстуры корпоративного билборда на крышах небоскрёбов (`corporateTowerMat`). |
| 2 | `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md` | Новый канон франшизы | В строке `36` (таблица Арки VIII, главы 43–48) заменено имя антагониста *Glass Veils Auctioneer*. |

*(Также создан настоящий отчётный файл `IP_HIGH_RISK_EXECUTION_REPORT.md`. Все остальные файлы проекта — включая `STORY_AND_CAMPAIGN.md`, `docs/**`, `src/game/saveSystem.ts`, `src/types/pgf.d.ts`, `src/index.css`, `index.html`, `metadata.json` — оставлены без изменений.)*

---

## 2. Старые и новые названия

| Старое название | Новое оригинальное название | Файл и строка | Проверка отсутствия старого варианта |
| :--- | :--- | :--- | :--- |
| `GENTEK BIO-SYSTEMS` | `VESPERA BIO-WORKS` | `src/game/CityGenerator.ts:962` | `grep -rni "gentek" src public index.html metadata.json dist` → **0 совпадений**; в `dist/assets/index-V4E4Xsl1.js` присутствует `"VESPERA BIO-WORKS"`. |
| `Valmont` | `Kessler Voss` | `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36` | `grep -rniE "valmont\|валмонт" franchise_canon_shadow_ninja FRANCHISE_PASSPORT_SHADOW_NINJA.md src` → **0 совпадений** (выбрано единое имя `Kessler Voss`). |

---

## 3. Проверка импортов и совместимости `SaveState` / `SafeSave`

1. **Проверка импортов:** Все импорты в `src/` провалидированы компилятором TypeScript и сборщиком Vite — ошибок импорта, битых путей или неиспользуемых новых ссылок нет (`CityGenerator.ts` не менял публичный API, экспорты и импорты).
2. **Совместимость `ShadowNinjaSaveState` и `SafeSave v2` (`src/types/pgf.d.ts`, `src/game/saveSystem.ts`):**
   - `SkillKey` (`'vitality' | 'katanaMastery' | 'shinobiAgility' | 'gearCapacity'`) сохранён без изменений;
   - интерфейс `ShinobiBagInventory` и поле `bag: ShinobiBagInventory` сохранены без изменений;
   - функции `createDefaultSaveState()` и `normalizeSaveState()` в `src/game/saveSystem.ts` не затрагивались — **полная 100% обратная совместимость сохранений игроков гарантирована**.
3. **Сохранённые без изменений CSS-классы и архив:**
   - `.font-shinobi`, `.shinobi-panel`, `.shinobi-bevel`, `.shinobi-bevel-sm`, `.shinobi-scroll`, `.shinobi-no-scrollbar` в `src/index.css` и компонентах UI не изменялись;
   - архивные документы `STORY_AND_CAMPAIGN.md` (17 упоминаний `Valmont`/`Валмонт`) и `docs/**` (включая `docs/cities/08_bayside_vegas_dunhuang.md` с 12 упоминаниями) не изменялись.

---

## 4. Результат typecheck (`tsc --noEmit`)

- **Команда:** `npm run lint` (`tsc --noEmit`).
- **Результат:** **Успешно (exit code 0, 0 ошибок TypeScript).**

---

## 5. Результат production build (`vite build`)

- **Команда:** `vite build` (`compile_applet`).
- **Результат:** **Успешно (`Build succeeded - the applet is compiled`).**
- **Проверка бандла `dist/`:**
  - В `dist/assets/index-V4E4Xsl1.js` подтверждено наличие строки `"VESPERA BIO-WORKS"`.
  - В `dist/` полностью отсутствуют вхождения `GENTEK` / `gentek`.

---

## 6. Какие риски остаются (согласно `IP_SECOND_REVIEW.md`)

На уровне игрового 3D-мира (`src/`) и активного канона (`franchise_canon_shadow_ninja/`) немедленные HIGH-блокеры по `GENTEK BIO-SYSTEMS` и `Valmont` сняты. Перед публичным релизом или внешним размещением остаются следующие осознанно отложенные категории рисков:

1. **Публичные брендовые и SEO-использования `SHINOBI` (риск MEDIUM–HIGH до публикации):**
   - `index.html:6–9` и `metadata.json:3` (`"3D Cyber Shinobi"`);
   - `src/components/ShinobiCrest.tsx` (логотип и компонент герба);
   - видимые заголовки и баннеры в `src/game/localization.ts` (`SHINOBI SHOP`, `SHINOBI ARMOR`, `Shadow Shinobi`, `30-Day Shinobi Login Rewards`, `Shinobi Bag`, `Shinobi Belt`, `МАГАЗИН СИНОБИ`, `ДОСПЕХИ ШИНОБИ`, `Тень Шиноби`, `30 дней наград Синоби`, `Хроники ночного шиноби`) и `src/game/ShadowNinjaGame.tsx` (`SHINOBI TELEMETRY`, `SHINOBI STRIKE!`, `SHINOBI VAULT!`, `SHINOBI EXECUTE & SHEATH!`, `SHINOBI FINISHER!`).
2. **Брендированный титул и название города `Night City` (риск MEDIUM):**
   - `metadata.json:2`, `index.html:6, 8`, `src/game/localization.ts` (`SHADOW NINJA: NIGHT CITY`, `Night City ready!`, `Modern Night City`), а также имя файла `franchise_canon_shadow_ninja/NIGHT_CITY_AND_LOCATIONS.md`.
3. **Изоляция старой архивной документации (риск HIGH в случае открытой публикации архива):**
   - `STORY_AND_CAMPAIGN.md`, `SHADOW_NINJA_FRANCHISE_MASTER_BIBLE.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/cities/*`, `docs/concepts/*`, `docs/franchise_ideas/*` — по-прежнему содержат `Valmont`, `Gentek`, `Dark Hand`, `12 Talismans` и упоминания сторонних франшиз (подлежат переносу в закрытый архив либо исключению перед открытием репозитория).
4. **Прочие остаточные элементы уровня LOW–MEDIUM:**
   - упоминания `"cyberpunk"` (`localization.ts:348, 629, 910`), `"assassin hood"` (`localization.ts:866`), топоним `Lungmen` в Древнем Востоке, отдельные комментарии с `Manhattan` / `Prototype` / `Assassin's Creed` в `CityGenerator.ts`, `CityArchitecture.ts`, `NinjaModel.ts`, `SoundEngine.ts`;
   - технические ссылки на прежние имена кода в канонических аудит-таблицах (`franchise_canon_shadow_ninja/*`);
   - внутренний ключ сохранения `shinobiAgility`, тип `ShinobiBagInventory` и CSS-классы `.shinobi-*` / `.font-shinobi` (рекомендовано оставить без изменений ради совместимости `SafeSave v2`).
