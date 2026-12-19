// Step 1 of the animation pipeline: dump a game rig (skeleton + rest mesh) for Blender.
// usage: node tools/blender/anim/dump_rig.mjs <id> <out.json> [base=http://127.0.0.1:8123]
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, id = 'isaac', out = `rig_${id}.json`, base = 'http://127.0.0.1:8123'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(`${base}/tools/rig-dump.html?id=${encodeURIComponent(id)}`); await p.waitForFunction('window.__done', null, { timeout: 60000 });
const rig = await p.evaluate(() => window.__rig); writeFileSync(out, JSON.stringify(rig));
console.log(`${id}: ${rig.bones.length} bones, ${rig.mesh ? rig.mesh.pos.length / 3 : 0} verts, rigScale ${rig.rigScale} -> ${out}`); await b.close();
