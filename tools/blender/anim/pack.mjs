// Step 4 of the animation pipeline: pack every clip set (<id>.glb) into the one runtime file the game reads,
// assets/models/anim/pack.b64.json ({ "<id>.glb": base64 }), served through src/core/binfetch.js.
// usage: node tools/blender/anim/pack.mjs <dir with .glb clip sets> [out=assets/models/anim/pack.b64.json]
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'fs';
const [,, dir, out = 'assets/models/anim/pack.b64.json'] = process.argv;
const pack = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.glb'))) { const b = readFileSync(dir + '/' + f); pack[f] = b.toString('base64'); console.log(f, b.length, 'bytes'); }
writeFileSync(out, JSON.stringify(pack)); console.log(out, readFileSync(out).length, 'bytes', Object.keys(pack).join(', '));
