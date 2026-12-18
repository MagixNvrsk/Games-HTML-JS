# TANK ARENA — план и статус импорта GLB/glTF

Дата решения и реализации: 18.12.2026  
Рабочая ветка: \`refactor/tank-arena-modular\`

## 1. Принятое решение

Первый внешний формат — **GLB 2.0**. Используется официальный \`GLTFLoader\` из \`three@0.187.0\`; Three.js выполняет только parsing/import, а не заменяет игровой renderer.

- npm package: \`three@0.187.0\`
- loader: \`three/addons/loaders/GLTFLoader.js\`
- сборка: esbuild 0.25.0, локальный IIFE \`vendor/tank-arena-gltf-importer.js\`
- лицензия: MIT; upstream license хранится в \`vendor/THREE-LICENSE.txt\`
- сведения о форматах/лимитах: [MODEL_FORMAT.md](MODEL_FORMAT.md)

## 2. Текущий pipeline

1. Редактор принимает локальный \`.glb\` файл (лимит 64 МБ).
2. \`gltf-container.js\` проверяет GLB 2 header/chunks, JSON-first, asset.version 2.0, встроенный buffer и запрещает внешние URI/текстуры/required extensions.
3. Редактор лениво загружает локальный Three.js bundle; CDN и сетевые загрузки модели не используются.
4. \`GLTFLoader.parse(ArrayBuffer)\` разбирает сцену.
5. \`gltf-adapter.js\` преобразует статические BufferGeometry в массивы position/normal/RGB.
6. \`custom-model.js\` проверяет schema v2, вычисляет bounds/radius и лимиты.
7. Редактор добавляет модель в библиотеку, позволяет размещать её на карте, включает в preview и экспорт уровня.
8. \`game.js\` и \`standalone.html\` трансформируют vertex arrays в существующий Mesh backend и строят AABB collider.

Three.js WebGLRenderer не используется. WebGL и software renderer остаются прежними.

## 3. Поддерживаемый профиль

Поддерживаются статические треугольные mesh, позиции, нормали, vertex colors, базовый цвет материала и world transforms узлов. Один GLB может содержать несколько mesh.

Пока отклоняются:
- текстуры и изображения;
- внешние URI и внешние buffer;
- обязательные glTF extensions;
- skinning, morph targets и instancing;
- несколько материалов на одном mesh;
- анимационные клипы, Draco и meshopt compression.

Поддерживаемый экспорт из Blender — статическая low-poly модель с однотонными материалами, без анимации и текстур.

## 4. Схема и коллизии

- Legacy schema v1 (\`boxes[]\`) продолжает работать.
- GLB преобразуется в schema v2: \`meshes[]\`, плоские массивы по 9 чисел на вершину — position, normal, RGB.
- Лимит: 20 000 вершин и 64 mesh на модель; координаты исходной геометрии ±1000.
- Параметр scale изменяет X/Z, height изменяет Y, rotation поворачивает вокруг вертикальной оси, elevation поднимает над землёй.
- Коллизия — один консервативный AABB по bounds всей модели; точная mesh collision не реализована.

## 5. Сохранение ассетов

На первом этапе vertex arrays записываются непосредственно в \`customModels[]\` экспортируемого JS-файла уровня. Это позволяет сразу проверить полный цикл import → placement → preview → export → runtime. Чтобы не раздувать файлы, установлен лимит 20 000 вершин.

Отдельный бинарный asset descriptor/registry пока отложен. Если реальные модели будут крупнее лимита или экспорт станет неудобным, следующий шаг — вынести геометрию в отдельные бинарные файлы и добавить загрузку их по asset ID.

## 6. Автоматическая проверка

GitHub Actions regression #558: **246/246 тестов, 0 failures**. Добавлен интеграционный Node smoke test: локальный собранный GLTFLoader разбирает синтетический самодостаточный GLB с треугольником, после чего адаптер формирует schema v2 geometry. Сборочный job также проходит успешно.

## 7. Что ещё проверить вручную

- Экспортировать реальную модель из Blender и импортировать её в браузерный редактор.
- Проверить внешний вид, масштаб, ориентацию и точку origin.
- Проверить размещение, 3D preview, экспорт JS-уровня и повторный preview.
- Проверить WebGL и software fallback, запуск без интернета.
- Проверить проезд танков/снарядов рядом с AABB и убедиться, что collider не блокирует лишние проходы.
- Проверить работу на целевых браузерах/TV WebView. Не заявлять поддержку Android 4 без отдельного теста.

## 8. Принцип развития

Не заменять текущий движок на Three.js. Продолжать развивать внутренний Mesh pipeline, сохраняя schema v1, software fallback и существующую боевую механику. Следующий технический этап — ручной Blender smoke test и, при необходимости, отдельные бинарные assets и более точные collision presets.
