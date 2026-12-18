# TANK ARENA — план импорта GLB/glTF

Дата решения: 18.12.2026  
Рабочая ветка: `refactor/tank-arena-modular`

## 1. Решение

Для первого внешнего формата выбрать **GLB (glTF 2.0, binary)** и официальный `GLTFLoader` из пакета **Three.js 0.187.0**.

- npm package: `three@0.187.0`.
- Loader import: `three/addons/loaders/GLTFLoader.js`.
- Официальная документация: https://threejs.org/docs/pages/GLTFLoader.html
- Руководство по моделям: https://threejs.org/manual/pages/loading-3d-models.html
- Версия и экспортные пути пакета: https://github.com/mrdoob/three.js/blob/dev/package.json
- Лицензия: MIT; при включении библиотеки сохранить copyright/license notice: https://github.com/mrdoob/three.js/blob/dev/LICENSE

Версия 0.187.0 зафиксирована как проверяемый кандидат по официальному package.json на дату решения. Перед добавлением в сборку её следует закрепить lock-файлом и использовать ту же версию для core и GLTFLoader.

## 2. Как использовать Three.js без замены игрового движка

Three.js будет **импортёром/парсером ассетов**, а не новым renderer игры.

Поток:
1. Редактор принимает локальный файл `.glb`.
2. `GLTFLoader.parse(ArrayBuffer, ...)` разбирает GLB без сетевого URL.
3. Адаптер обходит статические mesh-ноды, учитывает `matrixWorld`, индексированные и неиндексированные BufferGeometry.
4. Позиции, нормали и доступные vertex colors / базовый цвет материала преобразуются в текущий формат TANK ARENA Mesh (9 float на вершину).
5. Полученный mesh сохраняется в каталоге модели и включается в экспорт уровня как локальный asset descriptor.
6. Runtime загружает/использует внутренний Mesh через текущие WebGL и software renderer; Three.js WebGLRenderer не запускается.

Так мы получим экспорт из Blender и GLB pipeline, сохранив текущие камеры, split-screen, боевую механику, WebGL backend и Canvas 2D fallback.

## 3. Первый поддерживаемый профиль GLB

В первой версии ограничить импорт:
- статические треугольные mesh;
- позиции и нормали;
- vertex colors, если присутствуют;
- базовый цвет материала;
- локальные трансформации узлов;
- один или несколько mesh в одном GLB.

Пока не включать:
- скелетную анимацию, skinning и morph targets;
- animation clips;
- PBR-текстуры и сложные material extensions;
- Draco/meshopt compression и внешние decoder assets;
- внешние ссылки на `.bin`/текстуры из отдельного `.gltf`.

Для предсказуемого автономного импорта на первом этапе принимать самодостаточный GLB без внешних ресурсов. Текстуры и анимацию добавлять отдельно после профилирования.

## 4. Offline и совместимость

- Не использовать CDN и не загружать Three.js при запуске обычного матча.
- Библиотека и GLTFLoader должны быть локально bundled/vendor assets с зафиксированной версией.
- Импортёр подключать лениво только в редакторе; обычный игровой runtime не должен зависеть от него.
- JSON schema v1 остаётся лёгким fallback и продолжает работать без GLB.
- GLB — progressive enhancement: если браузер не поддерживает необходимые ES modules / APIs или загрузчик не инициализировался, редактор сообщает об этом, но игра и JSON-модели остаются доступны.
- Не обещать поддержку Android 4 / старых TV WebView без реального теста. Текущий пакет Three.js ориентируется на современные браузеры и не заявляет поддержку IE11; старые устройства должны продолжать использовать текущий runtime и JSON.
- Включить MIT LICENSE notice Three.js в репозиторий и third-party notices.

## 5. Коллизии и масштаб

- Не строить точную mesh collision для каждой вершины.
- Для импортированной модели рассчитывать local bounds после обхода всех mesh.
- Начальный collider: box по bounds или несколько box по mesh/node bounds; затем добавить ручной выбор box / cylinder / compound boxes в редакторе.
- Визуальный scale и collision scale должны иметь один источник параметров.
- Добавить тесты на node transforms, индексы геометрии, normals, bounds, пустые/неподдерживаемые сцены и ошибки импорта.

## 6. Порядок реализации

1. Создать локальную build-конфигурацию и закрепить `three@0.187.0` в lock-файле.
2. Собрать отдельный lazy-loaded importer bundle; не менять `js/game.js` до готовности адаптера.
3. Добавить GLB import в редактор рядом с JSON import.
4. Добавить адаптер BufferGeometry -> внутренний Mesh и тесты.
5. Сохранить бинарный GLB как asset в каталоге проекта; не раздувать JSON карты огромными массивами вершин.
6. Реализовать загрузку asset descriptor в runtime и collision bounds.
7. Проверить WebGL, software fallback, split-screen, offline режим и браузеры/TV.
8. Только после этого отмечать GLB import готовым.

## 7. Что не делаем

Не заменяем игровой рендерер на Three.js, не переписываем боевую механику, не убираем software fallback и не делаем CDN обязательным. Это решение относится к импорту и преобразованию моделей, а не к полной миграции движка.


## 8. Реализованный редакторный прототип — 18.12.2026

- `tank-arena/package.json` закрепляет `three@0.187.0` и `esbuild@0.25.0`.
- `js/gltf-importer-entry.js` использует официальный `GLTFLoader.parse(ArrayBuffer)`; importer bundle собирается как локальный IIFE для редактора.
- `js/gltf-container.js` проверяет GLB 2 header/chunks, JSON-first, asset.version 2.0, один встроенный buffer и запрещает внешние URI, изображения/текстуры и required extensions.
- `js/gltf-adapter.js` переводит статическую геометрию в vertex arrays внутреннего формата; skinning, instancing, morph targets и multi-material mesh отклоняются.
- В редакторе есть lazy-loaded кнопка проверки GLB. Она показывает количество mesh/вершин и габариты после успешного преобразования.
- Локальный изолированный прогон новых тестов Node 22: 15/15 passed. Полный GitHub Actions rerun и сборка bundle пока не подтверждены.
- Это пока инспектор геометрии, а не полноценный import-to-level pipeline. Размещение, asset serialization, экспорт и runtime loading остаются следующими этапами.


## 9. Подтверждение сборки — 18.12.2026

GitHub Actions regression run #536 (`50297049801`) завершился успешно: syntax check PASS, 239/239 tests, 0 failures. Зависимости установлены из закреплённого package.json/lockfile; локальный bundle собран (395.3 KB), прошёл `node --check`; рядом сохранён upstream MIT LICENSE. В игровом runtime Three.js не подключается.

Открытые пункты: сохранять геометрию как asset в проекте, размещать GLB на карте, экспортировать asset descriptor, загружать геометрию в текущие WebGL/software backends, строить collision bounds и проверить реальный Blender GLB в браузере/offline.


## 10. Размещение и runtime schema v2 — 18.12.2026

- [x] Валидатор принимает `schemaVersion: 2` и массивы vertex mesh, проверяет лимиты, нормали и цвета, вычисляет bounds/radius.
- [x] Редактор добавляет импортированную GLB в библиотеку пользовательских моделей и размещает её щелчком по карте.
- [x] Экспорт уровня включает vertex geometry в `customModels[]`; предпросмотр использует тот же формат.
- [x] `js/game.js` и `standalone.html` строят runtime mesh и bounds AABB collider.
- [x] Существующий schema v1 boxes сохранён.
- [x] Реальный Node smoke test вызвал локальный GLTFLoader и преобразовал встроенный GLB triangle; GitHub Actions #552 — 245/245 tests.
- [ ] Blender model visual smoke test, WebGL/software fallback, offline browser test и проверка физического поведения collider.
