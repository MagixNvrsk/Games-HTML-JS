# Долины Рассвета — разложенная исходная версия

## Структура

- `index.html` — HTML-разметка и подключение ресурсов.
- `src/style.css` — стили игры.
- `src/app.js` — готовый браузерный bundle, который загружает HTML.
- `src/modules/` — JavaScript, разделённый на тематические блоки.
- `scripts/build.mjs` — сборщик, объединяющий блоки в `src/app.js`.

## Блоки JavaScript

| Файл | Назначение |
|---|---|
| `src/modules/00-bootstrap.js` | Инициализация, константы, данные и базовые утилиты |
| `src/modules/01-state-audio.js` | Состояние игры, сохранения, звук и общие UI-инструменты |
| `src/modules/02-menu-art.js` | Иллюстрации главного меню и фоновые эффекты |
| `src/modules/03-renderer.js` | WebGL-рендерер и низкоуровневые примитивы |
| `src/modules/04-world.js` | Генерация мира, рельеф, объекты, NPC и элементы мира |
| `src/modules/05-gameplay.js` | Управление персонажем, Gamepad API, взаимодействия и игровой процесс |
| `src/modules/06-render-hud.js` | Камера, небо, эффекты, отрисовка мира и HUD |
| `src/modules/07-ui-book.js` | Окна интерфейса, книга, журнал, карта и статистика |
| `src/modules/08-puzzles.js` | Интерфейсы и логика интерактивных головоломок |
| `src/modules/09-endings.js` | Завершение глав, концовки и новая игра |
| `src/modules/10-input-loop.js` | Клавиатурный/сенсорный ввод, resize и главный игровой цикл |

## Как редактировать и собирать

Редактируйте исходные блоки в `src/modules/`, затем из корня репозитория выполните:

```bash
node versions/final/scripts/build.mjs
```

Сборщик последовательно объединяет фрагменты в `src/app.js`. Порядок в массиве `modules` внутри сборщика важен.

**Архитектурное примечание:** миграция на ES-модули выполняется поэтапно. Сейчас `src/app.js` — ES-module entrypoint, который импортирует чистые математические функции из `src/modules/core/math.js`, адаптер Web Storage из `src/modules/core/save-store.js` и формат сохранения из `src/modules/core/save-schema.js`. Создание пустой главы и проверка версии сохранения теперь имеют отдельные экспорты. Остальные игровые фрагменты пока объединяются в один runtime/IIFE и сохраняют прежнее общее лексическое окружение. Не подключайте их напрямую в HTML. Подробности и следующий план — в `ESM_MIGRATION.md`.

## Проверка сохранения поведения

Фрагменты были нарезаны без переписывания функций. Их конкатенация в исходном порядке должна полностью воспроизводить текущий `src/app.js`. Gamepad API и остальные игровые системы остаются в своих тематических блоках.

## Запуск

Откройте `index.html` через локальный HTTP-сервер или HTTPS. Для Gamepad API используйте защищённый контекст (HTTPS или localhost).

Корневой автономный файл `Долины рассвета.html` не изменяется.


## Переход на ES-модули

План миграции и анализ зависимостей: [ESM_MIGRATION.md](./ESM_MIGRATION.md). Исходная рабочая версия сохранена в ветке `Dolina-backup-before-esm-2026-12-17`, миграция ведётся отдельно в `Dolina-esm-refactor`. Первый независимый ES-модуль `src/modules/core/math.js` уже подключён явным импортом, а `index.html` использует `type="module"`. Остальные игровые блоки будут выноситься постепенно. Исходная ветка `Dolina` не переключается.


### Модули ядра

В `src/modules/core/` вынесены независимые ES-модули математических операций, схемы/адаптера сохранений и цветовых примитивов. Цветовые функции рендеринга покрыты unit-тестами: `node --test versions/final/tests/color.test.mjs`.


Подготовка потоков геометрии вынесена в `src/modules/core/geometry.js` и проверяется командой `node --test versions/final/tests/geometry.test.mjs`. Компиляция шейдеров и создание WebGL-программы изолированы в `src/modules/core/webgl-program.js`; создание и загрузка статических GPU-буферов — в `src/modules/core/webgl-buffer.js`. Получение WebGL-контекста вынесено в `src/modules/core/webgl-context.js` с сохранением 2D fallback. Тесты с mock WebGL context запускаются командами `node --test versions/final/tests/webgl-program.test.mjs` и `node --test versions/final/tests/webgl-buffer.test.mjs`, `node --test versions/final/tests/webgl-context.test.mjs`.


### WebGL context lifecycle

Renderer сохраняет CPU-копии геометрии и использует `src/modules/core/webgl-renderer-resources.js` для транзакционного создания shader program и GPU-буферов. При `webglcontextlost` draw calls приостанавливаются; при `webglcontextrestored` program, uniforms, GL state и все буферы пересоздаются из сохранённых данных. Обработчик событий находится в `src/modules/core/webgl-context-lifecycle.js`. Проверки: `node --test versions/final/tests/webgl-context-lifecycle.test.mjs` и `node --test versions/final/tests/webgl-renderer-resources.test.mjs`. Браузерный/GPU прогон пока не выполнен.

Планировщики пространственной раскладки мира и объектов вынесены в отдельные модули: `world-layout.js`, `settlement-layout.js`, `nature-layout.js`, `life-layout.js`, `terrain-decoration-layout.js`, `puzzle-layout.js`, `camp-layout.js` и `well-layout.js`. Они возвращают координаты и параметры объектов; WebGL-геометрия, коллизии и игровое поведение остаются в runtime. Подробности этапов и ограничения тестирования описаны в `ESM_MIGRATION.md`.
