# Autodiscovery: Humanoids Smash Down!

A cute, silly, Street Fighter–style 2D robot brawler for **Autodiscovery**. It runs in the browser and is built with **React + Three.js + Vite + TypeScript**.

13 real-world humanoid robots fight at their **true relative heights** across four hand-painted stages: Wantage Marketplace, The Old Mill, Wantage Riverside and The Moon. You can play 1 player vs CPU or 2 players on one screen, using keyboard and/or gamepads.

---

## Quick start

Requires **Node.js 20+**.

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build (a fully static site in `dist/` that you can host anywhere: S3, Netlify, IIS, nginx…):

```bash
npm run build
npm run preview    # serves dist/ on http://localhost:4173
```

`npm run dev` and `npm run build` first run `scripts/prepare-sprites.mjs`. It copies the robot pose images from `Resources/` into `public/sprites/` unchanged and measures each one (see *Sprite pipeline* below).

> **No backend is needed.** Everything (game logic, art, music, sound) runs client-side, so Java Spring Boot was not required. If online leaderboards or accounts are wanted later, a small Spring Boot API could be added without touching the game code.

---

## How to play

| Action | Player 1 keys | Player 2 keys | Gamepad |
|---|---|---|---|
| Move | A / D | ← / → | D-pad / left stick |
| Jump (tap again in the air = double jump) | W | ↑ | Up or Y / △ |
| Crouch | S | ↓ | Down |
| Punch | F | Numpad 1 or `,` | X / □ (or LB) |
| Kick | G | Numpad 2 or `.` | A / ✕ (or LT) |
| **Super** (when the bar is full) | H, or F+G together | Numpad 3 or `/` | B / ○, RB, RT |
| Pause | Esc | Numpad Enter | Start |
| Menu confirm / back | F, Enter, Space / Esc | Numpad 1 / Numpad 0 | A / B |

- **Sound:** press **M** (or click the speaker icon) to toggle sound. Browsers only start audio after a key press or click, so press a key on the title screen.
- **Gamepads:** with the standard mapping, the first pad joins Player 1 and the second joins Player 2. You can move pads between players on the **Controls** screen with ◀ / ▶. In 1-player mode every keyboard and pad controls Player 1.

**Moves**
- Press punch or kick repeatedly for 3-hit strings: Straight → Hook → Uppercut, and Front → Side → Spinning kick.
- **Down + Punch** = rising uppercut (anti-air). **Down + Kick** = spinning knockdown kick.
- **Double-tap forward** to sprint. Attacking while sprinting gives a dash attack.
- **Hold back** (away from your opponent) to block. Blocking still builds super meter.
- **Supers** come in three flavours: *beam* (a projectile such as Pepper's heart or K1's football), *rush* (a dash into a 3-hit flurry) and *quake* (a ground slam whose shockwaves you dodge by jumping).
- Matches are best of 3 rounds with a 60-second timer. You pick robots before every fight, and the result screen offers Rematch / Change Robots / Title.

---

## Features

- **Screens:** title screen with the whole roster lined up at real heights → character select (stats, bio, height ruler beside a 175 cm human silhouette) → stage select → **VS screen** → fight → **win/lose screen** (confetti or sad trombone, plus a victory quote).
- **Fight presentation:** health bars with a trailing damage bar, super bars that flash "READY!", round stars, timer, comic labels (**THWACK!**, **BONK!**, **KA-BLAMMO!!**), combo counters, super cut-in banners, screen flashes, hit-stop, camera shake, slow-motion KOs, flying bolts, screws and gears, dust puffs, and sprint after-images.
- **Audio:** everything is synthesised live with the Web Audio API, so there are no licensing issues.
  - Six original chiptune songs (title, select, and one per stage).
  - Sound effects for punch, kick, heavy hit, block, jump, double jump, landing, super charge and release, KO, win fanfare, lose "wah-wah", VS stinger and round bell.
  - A cheerful announcer using the browser's speech synthesis.
- **CPU opponent** with Easy / Normal / Hard settings. It approaches, strings combos, blocks, anti-airs, dodges supers and uses its own super.
- **The Moon** has low gravity, so jumps are floaty.

## Roster

All sprites are the supplied pose images, used **unaltered** and swapped frame-by-frame (the idle poses alternate while standing). Each robot is scaled to its real height. In fights a pink or cyan outline is drawn around each robot to show Player 1 / Player 2.

| Robot | Height | Nickname | Super |
|---|---|---|---|
| Ameca | 187 cm | The Queen of Side-Eye | The Ultimate Side-Eye (beam) |
| Unitree H2 ★ | 182 cm | The Graceful Giant | Firmware Upgrade Cannon (beam) |
| Unitree H1 ★ | 180 cm | The Marathon Machine | Marathon Meteor (rush) |
| Unitree H2-X | 180 cm* | The eXtra Spicy One | X-Treme X-Plosion (quake) |
| UBTECH Walker S2 | 176 cm | The Battery-Swapping Beast | Hot-Swap Overdrive (rush) |
| Digit | 175 cm | The Warehouse Warrior | Tote-ally Wrecked (quake) |
| Atlas | 152 cm* | The Parkour Pro | Parkour Pulveriser (quake) |
| Unitree G1 ★ | 132 cm | The Kung Fu Kid | Kung Fu Cyclone (rush) |
| G1 Boxing ★ | 132 cm | The Pocket Puncher | Knockout Haymaker (rush) |
| Pepper | 121 cm | The Emotional Damage Dealer | Emotional Damage (heart beam) |
| Noetix Bumi Pro | 98 cm | The Bargain Bruiser | Clearance Sale Smash (quake) |
| Booster K1 | 95 cm | The Penalty Kick Prodigy | Golden Goal (football beam) |
| NAO | 58 cm | The Tiny Professor | Pop Quiz Blast (star beam) |

★ = sold by Autodiscovery (shown with a badge in game).
\* H2-X has no published height, so the manifest's 180 cm estimate is used. Atlas uses Boston Dynamics' ~5 ft figure from the research notes. Every height, nickname, bio and stat lives in [src/data/robots.ts](src/data/robots.ts) and is easy to adjust.

## Stages

All backgrounds are painted procedurally in code ([src/render/stages/](src/render/stages/)), based on the Research references and drawn in a bright, cel-shaded, cute style with cyberpunk neon accents. The reference photos are not shipped: the riverside one is a watermarked stock image.

- **Wantage Marketplace:** Georgian red-brick terraces, the King Alfred statue (with a pigeon), green-and-white striped flower stalls, bunting, cheering fans and robot dogs.
- **The Old Mill:** banded Victorian brickwork, slate roof, white gabled dormer, red lamp, the brook, fairy lights, a sunset sky and the road's **SLOW** marking.
- **Wantage Riverside:** the Letcombe Brook, black iron railings, an iron footbridge, willows, lily pads and a family of ducks.
- **The Moon:** Wantage Moon Base, lunar lander, Autodiscovery flag, Earth-rise, and low gravity.

---

## Architecture

```
src/
  core/      types, EventBus, FrameClock (single rAF loop), math helpers
  data/      robots, stages, comic words, sprite metadata (pure data)
  input/     keyboard halves, gamepads, InputHub (device→player routing), MenuNavigator
  audio/     AudioEngine graph, Synth voices, SoundEffects, Composer + MusicPlayer, Announcer
  game/      pure simulation: Fighter, moves, supers, CombatSystem, MatchDirector,
             controllers (Human / AI), FightSimulation (no DOM, no Three.js)
  render/    Three.js: FightRenderer, CameraRig, FighterView (outline shader),
             StageView (parallax), EffectsSystem, FxTextures, stages/* (painters)
  ui/        React screens, HUD, services context, audio binder
```

How SOLID is applied:

- **Single responsibility:** each concern sits in its own class.
  - `CombatSystem` resolves hits, `MatchDirector` runs rounds and the timer, `CameraRig` frames the action, and `FighterView` draws one fighter.
  - `InputHub` routes devices to players, and `AudioBinder` turns game events into sounds.
- **Open/closed:** you can add content without editing the engine.
  - A new robot is a data entry in `robots.ts`.
  - A new stage is a new `StageArtist` registered in `StageArt.ts`.
  - A new super type is a new `SuperMove` strategy in `supers.ts`.
  - A new song is a `SongSpec` in `songs.ts`.
- **Liskov substitution:** these sets are interchangeable behind their interfaces.
  - `HumanController` and `AIController` both implement `FighterController`.
  - `KeyboardDevice` and `GamepadDevice` both implement `InputDevice`.
  - `Projectile` and `Shockwave` both implement `Hazard`.
- **Interface segregation:** each consumer sees only what it needs.
  - Fighters see a small `FighterWorld`, and controllers see a read-only `ControllerContext`.
  - Audio is split into `SoundEffectPlayer`, `MusicService` and `Announcer`.
- **Dependency inversion:**
  - The simulation publishes typed events on an `EventBus`. Rendering, UI and audio subscribe to it, so the game logic never imports Three.js, React or Web Audio.
  - React screens receive their services (input, audio, clock) through context rather than creating them.

### Sprite pipeline

The supplied art uses two naming schemes, and four robots (Ameca, Atlas, Digit, G1) come tightly cropped with no manifest.

`scripts/prepare-sprites.mjs` maps both schemes onto 18 canonical frames. For each frame it measures:

- the solid-pixel bounding box,
- the feet line,
- the body centre (the median of opaque pixels, so extended limbs and glow effects don't shift it),
- the head centre (used for portraits).

At runtime every robot is scaled so its standing idle pose equals its real height, and every frame is anchored at the feet. G1 Boxing's art mostly faces left, so those frames are flagged in `robots.ts` and flipped automatically.

### Dev helpers (dev server only)

- `/?debug=stages` shows a gallery of all four painted stages.
- `/?quick=1&mode=versus&p1=nao&p2=ameca&stage=moon&cpu=hard` jumps straight into a fight.
- `window.__sim` and `window.__services` are exposed for console tinkering.

`npm run typecheck` runs the TypeScript compiler in strict mode.
