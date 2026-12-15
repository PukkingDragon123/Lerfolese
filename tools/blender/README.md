# Blender pipeline: the Act II creatures (the Himmapan) and the Greek remakes

Every Act II creature, and the Act I remakes below, is built by a Python `bpy` script. Nothing is hand-modelled, so each model rebuilds
exactly from its script. You need Blender 4.2 (tested with 4.2.5 at `/opt/blender`), run headless, plus the
system `python3` with numpy and Pillow (for `slim.py`).

```
blender -b --factory-startup --python tools/blender/<creature>.py [-- --preview --shots=<dir> --noexport]
```

| script | output (assets/models/thai/) | rig | notes |
|---|---|---|---|
| `naga.py` | `naga.glb` | coil spine, neck1-2, head, jaw, hoodL1/R1/L2/R2, tail1-6 | five-headed serpent reared from its coil |
| `yaksha.py` | `yaksha.glb` | Limbo human names + jaw | green temple-gate giant with a krabong club |
| `yaksha.py -- --rook` | `yak_rook.glb` | same | YAK PRANG, the Act II boss (black lacquer, prang-tower crown) |
| `singha.py` | `singha.glb` | quadruped names (farm/fore/fpaw, thigh/shin/hock, tail1-4, ear_L/R, jaw) | temple lion; also used by the boss's gate lions |
| `kinnaree.py` | `kinnaree.glb` | Limbo human names + wing1/wing2 L/R + tail1-2 | swan-maiden dancer |
| `garuda.py` | `garuda.glb` | Limbo human names + jaw (lower beak) + wing1/wing2 L/R + tail1 | the elite: red bird-man with vast wings |
| `arena.py` | `arena.glb` | none (static) | the Act II battle stone: prang, chedi, broken stupa, naga-balustrade stairs, lotus throne, laterite wall, vihara pillar, lotus pad/leaf/flower/bud, flagstones; one atlas per prop. Uses `arch.py` (Khmer redented plans, stacked tiers, block/brick/stucco/carved/bronze painters). `--only=prang,stairs` writes `arena_part.glb`. About 7 minutes |

The Greek remakes (Act I) write to `assets/models/greek/` and replace the old procedural builds once their file
has loaded (`glbReady` in `thai.js`); the old builds stay as the fallback.

| script | output (assets/models/greek/) | rig | notes |
|---|---|---|---|
| `isaac.py` | `isaac.glb` | Limbo `BONES` + `SEC_BONES` (pack, hair, coat, badge, bust) + jaw, eyeL/R, lids, browL/R, mouthL/R, jabot | Sir Isaac: navy frock coat, red waistcoat, lace jabot, combed locks; the coat skirt is skinned to `coat` for `SkinnedCloth`. `professor.js` (`GlbBody`) puts it on the Limbo rig, so LimboAnim, the apples and the heat glow work unchanged. Loaded during the loading screen |
| `satyr.py` | `satyr.glb` | Limbo human names + jaw, eyeL/R, lids, tail1 | pot-bellied, goat legs and hooves, ram horns, ivy wreath, curly beard, wineskin and pan flute, wine-stained sash |
| `kobalos.py` | `kobalos.glb` | Limbo human names + jaw, eyeL/R, lids | green goblin, red hood, patched shorts, card sack, bronze shiv; the head is sculpted at human size and scaled up |
| `harpy.py` | `harpy.glb` | Limbo human names (uarm/farm/hand = the wing's arm, thigh/shin/foot = bird legs) + jaw, eyeL/R, lids, hair, tail1 | gaunt hawk-faced woman, arms that are wings, feather ruff, raptor shanks and talons |
| `wolf.py` | `wolf.glb` | quadruped names (as `singha.py`) | Hound of Artemis: silver coat, charcoal saddle, shaggy ruff, glowing crescent on the brow |

`face.py` is the shared head: a signed-distance head (`head_sdf`, `star_mesh`) with lids, eyeballs, a mouth cut,
landmarks for the rig, and helpers for hair and fur locks (`strand_tube`, `paint_strands`), surface-hugging rings
(`wrap_ring`), and `texture_scaled` (more texels on a face). The Greek material styles (`wool`, `linen`, `lace`,
`leather`, `human_skin`, `hair`, `brass`, `horn`, `iron`, `bronze`) live in `styles.py`. Pack the folder with
`python3 tools/blender/slim.py --pack assets/models/greek` after rebuilding.

Flags (after `--`):

* `--preview` renders a Cycles turntable (4 views) and close-ups to `--shots=<dir>` (default `/tmp/thai`).
* `--noexport` skips the .glb.

To check a model, render a turnaround sheet (one .glb per run): `blender -b --factory-startup --python tools/blender/sheet.py -- assets/models/thai/naga.glb --out=/tmp/naga.png [--views=4 --res=420]`. A close-up (a face): add `--focus=x,y,z --fsize=0.55` (Blender coordinates, Z up).

Each export runs `slim.py` on the new .glb. To rebuild everything and the hosted pack:

```
for s in naga yaksha singha kinnaree garuda arena; do blender -b --factory-startup --python tools/blender/$s.py; done
blender -b --factory-startup --python tools/blender/yaksha.py -- --rook
python3 tools/blender/slim.py --pack assets/models/thai     # writes pack.b64.json for the hosted build
```

## How a model is made (`kit.py`, `human.py`)

1. **Geometry.**
   * Building blocks: lofts (tubes with elliptic or keeled sections along a Catmull-Rom path), lathes,
     ellipsoids, and carved flat plates. Plates are used for kranok flames, feathers and leaf pendants; they
     are extruded, inset and raised into relief.
   * The organic body is the union of anatomy lofts. It is VOXEL-remeshed into one watertight skin, lightly
     smoothed, then collapse-decimated to a faceted low-poly surface.
   * Hard ornaments (crowns, gold, eyes, claws, feathers) stay separate meshes, each rigid to one bone.
   * `human.py` adds muscled limbs, wrapping rings (arm bands, belts, anklets) and the standard Limbo bone
     rows: hips, spine, chest, neck, head (+ jaw), uarm/farm/hand L|R and thigh/shin/foot L|R.
2. **Rig.**
   * An armature built from joint rows. The body gets heat-diffusion weights, with a nearest-bone fallback.
   * `paint_weights` forces regions such as the yaksha's lower jaw.
   * Each vertex keeps at most 4 influences.
   * Bone names follow the roles that `src/gfx/acting.js` reads, so the acting layer walks the creature,
     crouches it, lunges and strikes.
3. **Texture** (`paint.py`, `styles.py`).
   * Smart-UV atlas (one 512 px map), then a Cycles ambient-occlusion bake.
   * Every texel is rasterised back to its 3D point, normal, convexity, part id and plate coordinates.
   * Each texel is painted in numpy with hand-written pixel-art material styles: `gold_leaf`, `glass_mosaic`,
     `lacquer_lai`, `pearl_inlay`, `brocade`, `scales`, `feathers`, `plumage`, `fur`, `skin`, `ivory`, `eye`.
     The styles use hue-shifted ramps, Bayer-dithered steps, real structure (tesserae, leaf sheets, scale rows,
     vanes and barbs, weave), edge wear and cavity grime.
   * Outputs: base colour, ORM (occlusion, roughness, metal) and emission.
4. **Export.**
   * A glTF binary with +Y up, the creature facing +Z, and its left on +X.
   * `slim.py` then drops normals (the game shades flat and welds its own normals for the ink pass), stores
     skin weights as bytes, and re-palettes the PNGs. This halves the file; keep each .glb under about 1.5 MB.

## In the game

* `src/models/beasts/thai.js` loads each .glb with GLTFLoader and re-expresses the skin on the beasts kit's
  world-aligned bones (`createGeneric`).
* Each creature's spec adds its idle life, its keyed attack/cast/hurt/die clips, the spring follow-through
  and its death.
* `acting.js` (approach, lunge, strike styles incl. `stomp`) and `ragdoll.js` (hit springs, the ragdoll
  death) then drive it like every other beast.
* The ink outlines come from the global screen-space pass (`src/core/ink.js`).
* The hosted build reads `assets/models/thai/pack.b64.json` and `assets/models/greek/pack.b64.json` through
  `src/core/binfetch.js` when the .glb files cannot be served.
* The Greek specs (`SPECS.satyr`, `kobalos`, `harpy`, `wolf`) give an `h0`, the height the old build had, so
  the battle framing and hp plates stay where they were.
