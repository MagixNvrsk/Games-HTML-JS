// Build the browser bundle from ordered source fragments.
// Run from the repository root: node versions/final/scripts/build.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(here, '../src');
const modules = [
  "00-bootstrap.js",
  "01-state-audio.js",
  "02-menu-art.js",
  "03-renderer.js",
  "04-world.js",
  "05-gameplay.js",
  "06-render-hud.js",
  "07-ui-book.js",
  "08-puzzles.js",
  "09-endings.js",
  "10-input-loop.js"
];
const parts = await Promise.all(modules.map(name => readFile(path.join(srcDir, 'modules', name), 'utf8')));
const imports = `import { PI, TAU, cos, sin, abs, hypot, clamp, mix, smooth, mod, diff } from './modules/core/math.js';
import { createSaveStore } from './modules/core/save-store.js';
import { SAVE_KEY, createBlankLevel, isCompatibleSave } from './modules/core/save-schema.js';
import { rgb, hex, cssRGB, blend } from './modules/core/color.js';
import { appendTriangleVertices, appendQuadVertices, appendBlockVertices, appendColumnVertices, appendBlobVertices, appendBeamVertices, appendDiskVertices, buildGeometryData } from './modules/core/geometry.js';
import { createChunkDescriptor } from './modules/core/world-chunks.js';
import { createWorldLayout } from './modules/core/world-layout.js';
import { createSettlementLayout } from './modules/core/settlement-layout.js';
import { createNatureLayout } from './modules/core/nature-layout.js';
import { createLifeLayout } from './modules/core/life-layout.js';
import { createTerrainDecorationLayout } from './modules/core/terrain-decoration-layout.js';
import { createPuzzleLayout } from './modules/core/puzzle-layout.js';
import { createCampLayout } from './modules/core/camp-layout.js';
import { createWellLayout } from './modules/core/well-layout.js';
import { findRoadData } from './modules/core/road-geometry.js';
import { getRiverCenterZ, isWaterClearanceBlocked } from './modules/core/water-geometry.js';
import { hashTerrain2, terrainNoise, getBaseTerrainHeight } from './modules/core/terrain-height.js';
import { getGroundSurfaceHeight } from './modules/core/terrain-surface.js';
import { getTerrainColor } from './modules/core/terrain-color.js';
import { createTerrainGridSampler } from './modules/core/terrain-grid.js';
import { isWorldPositionBlocked } from './modules/core/world-collision.js';
import { selectGamepadByFirstButtonPress } from './modules/core/gamepad-selection.js';
import { createStaticBuffer } from './modules/core/webgl-buffer.js';
import { createWebGLContext } from './modules/core/webgl-context.js';
import { observeWebGLContext } from './modules/core/webgl-context-lifecycle.js';
import { createWebGLRendererResources } from './modules/core/webgl-renderer-resources.js';

`;
const bundle = imports + parts.join('');
await writeFile(path.join(srcDir, 'app.js'), bundle, 'utf8');
console.log(`Built src/app.js from ${modules.length} source fragments (${bundle.length} characters).`);
