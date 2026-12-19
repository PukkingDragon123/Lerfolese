# Lerfolese (formerly "Apple of Discord") — project rules for Claude

## Art direction (current, from the user — newest decisions win)
- NEVER simple/lazy shapes as visible art: no plain spheres/cubes/cylinders/cones, no blobs stuck together, no round "AI slop" gradient shading, no circle textures.
- STYLE (USER, FINAL): REALISTIC LOW-POLY PIXEL ART for the WHOLE game. Sharp, clean low-poly geometry (faceted, flat-shaded, strong silhouettes, real anatomy/structure) with REALISTIC hand-made pixel-art textures and REALISTIC lighting. Keep THIN black ink outlines. NOT cartoony: no cartoon cel bands, no cartoon faces/eyes on creatures that shouldn't have them. Never voxel/Minecraft, never crude.
- (superseded by the realistic low-poly pixel-art rule above) colours harmonised like a painting, rich and saturated but natural.
- Artifacts, items, furniture and props: sharp very-low-poly with detailed pixel-art textures (same as everything now).
- LIGHTING (newest, supersedes 'moody'): MORE COLOURFUL, beautiful REALISTIC CEL SHADE (soft realistic light with clean cel-style shadow terminators, rich natural colour, not washed out, not cartoon).
- UI must be COOL and INTERACTIVE (alive objects reacting to hover/press/drag with motion, sound and light), never 'a detailed block with text'.
- Rendering (newest, user): NOT pixelated: full native resolution, crisp. Only the galaxy/astral scenes get a slight pixel-art look. Subtle motion blur on fast motion. Grass: WARM palette (golden/olive/ochre), same colour family as its ground. No tilt-shift, no chromatic aberration.
- UI: detailed PHYSICAL 3D objects (hourglass health, gold jar, etc.), realistic and polished; text is crisp 3D floating text (no paper notes); never glowing DOM text or flat rectangles.
- HERO: a real young Isaac Newton (20s, cool), built on the Limbo Phobia human engine (src/models/limbo). He WALKS (no levitation) and fights with the magic apple. Fluid, human-like procedural animation.
- HUMANOIDS (Cyclops, Minotaur body, Centaur torso, Spartoi, Talos, Harpy, satyr, Medusa, Kobalos, all event NPCs) are built on the SAME Limbo human base as Newton, with consistent style; extra parts are attachments. The sculpted pipeline is only for non-humanoid beasts.
- CREATURES (all animals/monsters): borrow ODDWORLD's creature-MODELLING approach (believable anatomy and weight, one or two traits pushed for character, weathered lived-in surfaces, expressive realistic faces) but themed to our Greek-myth science storybook; original designs, never their look.
- Monsters: Greek mythology, custom rigs (src/models/beasts), weighted physical animations. Gore welcome (blood droplets, splatter, severed hydra heads).
- Combat feel: physical, minimal VFX (real attack animations, knockback, 3D debris and dust), magic as tasteful 3D shader effects plus a few fine polished pixel particles. No big low-res sprite FX.
- LEAVES = many 2D pixel-art leaf-spray cards around real branch structure (never blocky faceted chunks). Halley's coat = pixel-art cord cards. (Menu/loading: see Story and presentation.)
- World: big detailed places (forest, pond, lake, village), wind, little animals, beautiful painted anime sky. Events are full cinematic cutscenes with visible characters.
- Map: big miniature diorama (enemy figurines, miniature trees, rivers, paths, fog, chests). Not chess pieces.
- Cards: hand-pixelled illustrations; backdrops are nature or space scenes; Laws/Force/Rotation art is magic effects, no hands.

## Game design (current — big remake, user-confirmed)
- HERO: young Isaac Newton WALKS (no levitation/flying). His weapon is the MAGIC APPLE (bends physics, stops time); attacks revolve around it (grab, throw, time-stop, gravity bends). Fluid, believable animation.
- Cards: Slay the Spire / Balatro feel, BIG easy-to-read card text. Card kinds include draw-more and discard cards. Merge into attacks; when cards become an attack, show an illustration of Isaac performing it. Cool cinematic attack animations.
- Preparing your turn: TIME IS STOPPED (world frozen). END TURN is a physical GOLDEN APPLE: clicking it makes time flow again and all your queued actions play out.
- Deaths: procedural RAGDOLL (weighted crumple, killing-blow impulse); procedural animation everywhere (hit reactions, staggers, breathing). Removed: dodge QTE, "Second Thoughts" redraw basket.
- Battle UI: health = an HOURGLASS (sand pours when hurt); gold = a JAR. No paper notes: text is crisp 3D FLOATING TEXT. UI realistic, polished, detailed; no ugly big text.
- Combat dilemmas: full zoom-in interactive scenes showing Isaac doing the action. Bosses include the wizard FROG, the BOOKWORMS, and some events become optional boss fights (e.g. Prometheus' eagle, the Sphinx).
- GAME NAME: LERFOLESE (renamed from Apple of Discord) in all user-visible text.
- Combat like Slay the Spire: BLOCK is central, enemies hit hard with telegraphed intents, and it is a LOT HARDER. Map board figurines show exactly the enemies of each node's pre-rolled encounter.
- CARD INFO (newest): cards show full clear info like Slay the Spire (type, exact live numbers green/red with modifiers, highlighted keywords + tooltips), big and high-res.
- SPELLS (newest): NO 2D pixel-art 'Isaac doing the attack' vignette. Merging = mixing an EQUATION; the result is a complete SPELL CARD (distinct gilded arcane frame, name, equation, stats) whose art is an ANIMATED live 3D scene of Isaac performing that attack. Gameplay must be clear, deterministic and feel like a real experiment (set up, predict, run); many more enemies.
- CARDS: card picks are BACK (see Remake direction): pick 1 of 3 or skip after fights; merging stays as the discovery/spell layer.
- The APPLE has a lot of FRICTION and builds HEAT (a core mechanic: heat glows/smokes on the apple and changes its moves).
- Roguelike depth stays: synergies/anti-synergies, multipliers, odds, discovery picks, enemy loot only, hard difficulty.

## Story and presentation (current)
- PROLOGUE: kid Isaac (cool kid proportions, NOT a big head) runs to his old frail TEACHER in an old apple garden. Cinematic camera, narrator with floating 3D text. Teacher gives 3 cards (Apple, Force, Spin) and teaches merging/multipliers; Isaac just grabs and throws the apple (no magic). Tutorial fight vs a FAT RACCOON; more tutorial on forces. Then a SNAKE biting a GOLDEN APPLE slithers in and drops it while the teacher reads; slow-motion grab, the teacher screams, giant shockwave, time stops in black-and-white, white flash -> a painted "Creation of Adam" style cutscene: Isaac touches the hand of a pure white god-entity, who says he broke the rules and is trapped forever in the realm of gods, but out of pity lets him keep the magic apple (bend reality/physics, stop time).
- MENU: Isaac on TOP OF HIS TOWER (fantasy tower with gears and striking shapes) looking over a sunset landscape, cool pose. Buttons are floating 3D CLOUDS: Resume / New Game ("New Adventure" when no run); clicking zooms in and shows you walking off. Swipe left = inside the tower: ACHIEVEMENT HALL with the golden apple and floating memory shards (rifts from scenes); hard achievements and challenges unlock permanent things (scenes, content). The mop dog Halley is REMOVED (user). Old garden/library/frog-shop menu removed.
- MENU (newest): a SPIRAL fantasy tower, absolutely beautiful and detailed to the max, with a better town below (reuse village/Poly Haven assets). Sir Isaac stands on the tower on the RIGHT; the menu words float on the LEFT as cool, polished 3D text (crisp, bevelled/extruded, subtle metal, hover shimmer) - NOT cloud text. Clicking looks up to the sky -> a beautiful pixel-art ASTRAL scene: pick a CONSTELLATION = run start (starting artifact/deck twist), then the run begins. No riding-a-cloud sequence.
- MENU SYSTEMS (newest): 4 polished icons: STUDIES (experiment-hall room: discovered combos/laws as research; completing a study gives a permanent reward; studied cards usable as starts/more common; detailed 2D UI + interactive 3D scenes), STARS (achievements in SPACE, each one a constellation, with animated memory scenes/rifts), JOURNAL, SETTINGS. You can NOT enter the tower (no swipe-in hall).
- Tower view: never low-poly trees/scenery; detailed and heavily optimised, light distance fog/blur OK. Game should read clearly and look like a painting.
- Fonts: never low-res. Titles/menu = Alagard rendered high-res as 3D extruded, bevelled metal/stone with cinematic light (medieval, not flat 2D).
- Enemy intents: shown as an apple TIME-PREDICTION (the golden apple foretells what each foe will do), cool and clean, not ugly UI. Raccoon tutorial fight easier and better.
- No cloud effects/cloud UI in battle.
- NEVER circle/round-blob shapes in any effect or transition (reads as AI). Clouds = painterly sculpted cumulus (flat bases, billowing tops, crisp lit edges, wisps).
- Do NOT show the game name on screen (tab title and credits only). No cloud UI or cloud text. Very little floating text; what text there is must feel cool and polished.
- TRANSITIONS: never the blank ink wipe; use a billowing CLOUD transition (default) and a swirling MAGIC GALAXY transition (menu/run, prologue/god, death, hall).
- LOADING: see Remake direction (apple rots in the garden, physical worms, percent).
- SOUND: 8-bit / chiptune from FREE licence-checked packs (OpenGameArt, Kenney etc.), credited; never self-generated.
- CLOTH everywhere: real stitched/fibre pixel textures and cloth physics (spring-simulated hems, capes, sleeves).
- Voices (Web Speech) and narrator stay; dialogue as 3D floating text.
- Fonts: Alagard titles; PixelSans/NanoPlus/RuneMono; always high-resolution, crisp.

## Newest direction (user, latest wins)
- STORY: full Greek mythology, but the MAIN ANTAGONIST is a CHESS MASTER GOD who plays chess with mortals: every boss is one of his pieces (Pawn/Knight/Bishop/Rook/Queen/King themed, Greek-myth flavoured), the final fight is against him. Storylines with full cinematics; polished arenas and map. Game STARTS with cinematic cutscenes; intro is skippable.
- FONT: use ALAGARD as the main font almost everywhere, always rendered high-res (never low-res pixel fonts).
- VOICES: uncanny gibberish babble (per-character pitch/timbre), text shows meaning.
- Menu features (Studies, Stars, Journal) are LOCKED until the first won run; a run-end screen shows everything newly unlocked.
- Cards: muted, old-book look (aged paper, ink, faded colours), not bold. Icons mix 3D and 2D (3D apples/objects on painted backgrounds) with animated effects.
- Space/astral: less colourful. Constellation select shows each shape (apple etc.) as a very cool 3D model made of stars.
- Loading: has sound; the apple floats with space physics, click to push it; procedural feel.
- Lots more motion blur. Tutorial camera never turns away from the garden. Tutorial apple 'gold spinning machine' effect becomes cool magic-force science particles.
- Must not bug; MOBILE supported (touch, layout, performance).

## Remake direction (user, 2026-11, NEWEST - wins over everything above)
- UI: remake EVERY piece of UI. NEVER Persona UI (user, final): no slanted panels, cut-in banners or angular wipes, no modern UI slop. DESIGN PHILOSOPHY: everything on screen is an OBJECT FROM ISAAC'S WORLD (brass, glass, parchment, leather, ink, wax, gilt; pixel-art textures, never white slabs); TEXT is the hero: cool crisp Alagard inked/engraved/gilded into its object, few words, always readable; motion is PHYSICS (weight, springs, hinges); time-stop = the world CRACKS like glass and rewinds on the golden apple.
- CARD INSPECT: clicking a card = zoom-in/open transition; you HOLD the item (the physical card) and see the full 3D scene of its power, with floating text explaining the ability.
- BATTLE START: a crack / time-rift, time stops. Pressing the golden apple to resume reverses it (time comes back).
- BACKPACK: your bag is a backpack; click it to see your spoils (items/loot).
- CARDS REMAKE: rarity = physical form: common = a sheet of PAPER, uncommon = a BOOK, rare = a GRIMOIRE; detailed 3D models. Card art is a full, beautiful, ANIMATED 3D scene (living moving pictures), all visuals remade.
- GAMEPLAY: clear loop; real BUILD choices like Slay the Spire (card picks 1-of-3 or skip after fights, removal, upgrades); needs brains, not mixing anything; enemies a LOT harder.
- Every scene, UI, enemy attack and death must feel super impressive: detailed, magnificent, wow.
- STORY: more poetic and detailed.
- MAP: 100x better.
- LOADING: the apple sits IN THE GARDEN (not space), shows loading PERCENT, worms are PHYSICAL, the apple just ROTS (does not grow into a tree).
- FEEDBACK on cards pass (user rated 3/10, 2026-11-29): UI was weirdly WHITE (no bright white/ivory slabs), models ugly (books/paper need real structure), not physics-based enough, wants SHATTERING (world/time cracks), NO modern/clean UI, NO Persona. ALL UI textures and 3D UI models must be PIXEL ART. Text must be READABLE (high-res, high contrast, sane minimum size; "smaller" = less chrome, never illegible).
- CARDS (user, newest): the card objects must look far more MAGICAL and BEAUTIFUL (enchanted paper/book/grimoire: gilt light, living glowing script, fine pixel motes, rich illuminated borders, real book structure) while keeping pixel-art textures, ink outlines and readable text.
- LIGHTING (user, 2026-12, newest - overrides the warm-key wording in COLOUR + SHADERS): BRIGHT, beautiful, like a bright painting. NO WARM/ORANGE LIGHTS. Scenery itself is already good: change lighting only. Clear, clean daylight (neutral-white sun, cool sky fill), no haze murk; beautiful and PAINTERLY, like a landscape painting: harmonious colour, soft colour variation, still vivid.
- COMBAT PACING (user, 2026-12): NO ONE-SHOTS either way. Fights are back-and-forth: normals ~4-6 turns, elites ~6-9, bosses ~9-14; no single enemy blow should take more than ~25-30% of Isaac's max HP; the player's burst is capped so normal foes don't die to one play without a deliberate multi-turn setup.

## Workflow
- ASK THE USER FIRST (short question with options) before any big or ambiguous change or before launching agents; the user pays for every token.

## Tech
- Static site, three.js r170 vendored, ES modules, no build. Serve the repo root (`python3 -m http.server`).
- Tests: `node tools/sim.mjs 300` (rules); `node tools/play2.mjs "<url>?q=test" out.png 30000 "<actions @@-separated>"` (Playwright, long timeouts). Battle intro skip: `click:640:360@@key:Space@@wait:3000@@key:Space@@wait:15000`. Debug: `?battle=a,b&kind=elite`, `?node=event&event=icarus`, `&ink=1`.
- Hosted artifact: https://claude.ai/artifact/QV1BdMLkQoY2fbe5JLMmJ5 (.glb/.hdr ship as .b64.json via src/core/binfetch.js).
- COLOUR + SHADERS (user, newest): the game felt colourless - world and lighting must be VIVID and colourful (rich saturated natural colour, strong warm key / cool fill, coloured bounce and sky light); no global desaturating grade or hue-harmony that greys things out. Old-book muting applies to card faces only, not the world. Shaders a LOT better (surface detail, rim/sky light, AO, water, foliage translucency, atmosphere).
- END TURN golden apple must look MUCH better (detailed, alive, polished, satisfying hover/press).
- CARDS (user, 2026-12-07, NEWEST - overrides 3D card models above): cards are NOT 3D models. They are flat 2D hand-made PIXEL-ART cards, richly TEXTURED (paper grain, ink, gilt, wear, ornament drawn in pixels), never bland/flat-filled. Rarity paper/book/grimoire is DRAWN in pixel art, not modelled. Motion (tilt, hover, play) may stay, but the card itself is a 2D pixel sprite.
- CONSISTENCY (user, 2026-12-07, revised): do NOT overhaul the art or replace assets (Poly Haven scenery stays). Make it consistent with small targeted fixes only. Zero lazy work: no flat-filled, bland, low-effort pixel textures like the cards pass had; every texture must be detailed and hand-crafted quality.

## Balatro + Thai direction (user, 2026-12-15, NEWEST - wins over everything above)
- COMBAT = Slay the Spire + BALATRO. Full chips x mult scoring: every attack sums card chips, stacks mult, then CHARMS fire one by one left-to-right (order matters) with big satisfying animated counting; the final number is the damage. Strategic, not random.
- CHARMS are the core of a build (like Balatro jokers): 5 slots, bought/found/sold, many kinds (on-play, per-card-kind, scaling over the run, on-discard, held-in-hand), cool and charming, with abilities. Physical objects from Isaac's world, pixel-art textured.
- ENEMIES AFFECT YOUR DECK: telegraphed status/curse cards shuffled in, debuffed card kinds, hand-size/discard penalties, boss-blind style rules.
- Game HARDER than before; COMBAT PACING (no one-shots, turn targets) still applies, achieved through enemy HP/ward/rules rather than visible damage clamps.
- New ACT 2 = THAI MYTHOLOGY: Himmapan forest, temples, rivers, lotus ponds; Naga, Yaksha giants, Kinnaree, Singha; Garuda elite; boss = a chess-god piece in Thai form (Yaksha temple guardian as his Rook).
- MODELS: made in BLENDER from now on (exported .glb), realistic low-poly + hand-made pixel-art textures + thin ink outlines. Old models get remade in Blender over time too.
- Top-left battle UI must look better. Whole game: beautiful like a painting, fully polished.
- ANIMATION (user, 2026-12-15): EVERY model gets cool, detailed, physics-based, realistic animation: enemies approach/lunge/bite/claw with weight and anticipation, hit reactions, procedural RAGDOLL deaths. ISAAC cooler: FLOATING APPLES orbit him and are his weapons (he still walks), and his attacks have absolutely beautiful VFX (overrides the old 'minimal VFX' line; still no big low-res sprite FX, no round-blob shapes).

## Map, water, cel-paint pass (user, 2026-12-15, NEWEST - wins over everything above)
- MAP: the big map feels EMPTY. Make it 100x better: densely detailed and beautiful everywhere, no bare flat fields.
- WATER: absolutely beautiful and realistic in every scene (rivers, lakes, ponds, the map).
- STYLE: the whole game is a CEL-SHADED PAINTING: clean cel shadow bands with painterly, harmonious colour.
- UI: a LOT better. A little ink and outline, SUPER INTERACTIVE (everything reacts), so beautiful.
- MODELS (user, 2026-12-15, NEWEST): REMAKE the models, but on the OLD base (Limbo human engine for Isaac and humanoids, the existing beast rigs) in the game's OLD stylised art style. NOT the uncanny "realistic" Blender look (waxy long faces, mannequin realism), NOT crude pixel blocks, NOT visible combined-shape seams: each body reads as one continuous, polished, appealing form. Show the user one finished model before batching the rest.
- MODEL STYLE (user, 2026-12-15, NEWEST): the old models are bad, ANIMALS especially. Target = STYLISED + BEAUTIFUL but REALISTIC anatomy and proportions (a real wolf skull, legs, stance). NEVER round/circle forms, malformed "inbred" anatomy, or the "AI sculpted" look.

## Detail pass (user, 2026-12-16, NEWEST)
- MODELS (user, final): use the ORIGINAL models (the pre-remake set, restored from commit 90f2a49; the continuous-body/edge-loop remake is dropped). Improve them only a little: more fine detail and texture, cool detailed animations, a more realistic look. Do NOT change the faces or the shapes. Quality bar = the best stylised models on Sketchfab.
- ACT II gets 8 MORE Thai monsters.
- UI needs more polish. LOADING SCREEN must be better.
- THAI MODELS (user, 2026-12-16, overrides 'made in BLENDER'): the Thai creatures must be the SAME STYLE as the original Greek models: built in JS on the same bases (Limbo human engine for humanoids, the existing beast rigs/painters for animals), same texture and detail language. No Blender .glb creatures. Thai flavour comes from costume and attachments, not a different render style.
- ANIMALS (user, 2026-12-16, NEWEST): all animals/beasts (Greek and Thai) = REALISTIC LOW-POLY: faceted, a little blocky, flat planes following real anatomy; REAL proportions (from real animal anatomy/reference); small realistic eyes set in the skull (no cartoon eyes, no big whites); NOT cartoony, NOT rounded blobs, no weird proportions. Same JS pipeline as the other models. Show one finished animal before batching.

## Opening, cards, Blender animation (user, 2026-12-19, NEWEST)
- LOADING: NO interaction with the apple; CINEMATIC camera angles; a real apple that rots believably (no glossy sphere, no red blobs).
- NO galaxy transition into the story: just ZOOM OUT and show the kid RUNNING. The prologue's first shots are full and beautiful, never empty flat land or a grey void.
- CARDS: detailed, beautiful 2D pixel art (the earlier good card art, made better); text crisp and easy to read. Quality bar = a polished Steam release, no slop.
- ANIMATION: ALL cinematics and animations are authored in BLENDER, physics-based and professional (baked clips played in game on the existing rigs). Order: cinematics, then Isaac, then every enemy.
- CARDS (user, 2026-12-19, NEWEST): the 3D "living picture" card art is REJECTED. Use the OLD hand-built 2D pixel-art cards (src/gfx/cards/* at commit 5e405c9: frame, backdrops, subjects, magic, overlays) as the base and IMPROVE them. Keep current rules data and readable text.
- CARDS (user, 2026-12-19, newest): the restored 2D cards must look MORE HAND-DRAWN: hand-inked pixel art (varying line weight, engraving hatching, irregular hand-placed shapes, painterly backdrops), no geometric/gradient-filled shapes; still crisp and readable.
