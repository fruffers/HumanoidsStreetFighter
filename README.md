# Autodiscovery: Humanoids Smash Down!

A cute, silly, Street Fighter–style 2D robot brawler for **Autodiscovery**. It runs in the browser and is built with **React + Three.js + Vite + TypeScript**.

21 real-world humanoid robots (plus Microduck, a tiny robot duck, and three members of the Autodiscovery team) fight at their **true relative heights** across nine stages – five around Wantage, the Oxford Robotics Institute, the Boston Dynamics and Unitree headquarters, and one on the Moon. Play 1 player vs CPU, 2-player versus, 2 vs 2 teams, co-op duck waves and boss battles, the two-phase Ameca Roast Boss, or the two-phase GD01 Mech Boss, using keyboard and/or gamepads.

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

`npm run dev` and `npm run build` first run `npm run prepare-assets`, which does two things:

- `scripts/prepare-sprites.mjs` copies the robot pose images from `Resources/` into `public/sprites/` unchanged and measures each one (see *Sprite pipeline* below).
- `scripts/prepare-backgrounds.mjs` re-encodes the pictures in `Resources/Backgrounds/` to WebP (full size plus a thumbnail) in `public/backgrounds/`. This cuts them from about 17 MB to about 3 MB.

> **No backend is needed.** Everything (game logic, art, music, sound) runs client-side, so Java Spring Boot was not required. If online leaderboards or accounts are wanted later, a small Spring Boot API could be added without touching the game code.

---

## How to play

A reminder of every control is shown **across the top of the screen during fights** – the keyboard keys, plus one row for **Xbox** and one for **Switch** controllers (in 1-player modes always; in other modes once a controller is connected). The health bars sit just below it, however tall it gets.

Switch controllers work by button *position*, so their letters differ from Xbox: Switch Y is where Xbox X is, B where A is, A where B is and X where Y is.

| Action | Player 1 keys | Player 2 keys | Xbox (PlayStation) | Switch |
|---|---|---|---|---|
| Move | A / D | ← / → | Stick or D-pad | Stick or D-pad |
| Jump | W or Space | ↑ | Up or Y / △ | Up or X |
| **Double jump** (jump again in mid-air) | W, W or Space, Space | ↑, ↑ | Y, Y | X, X |
| **Sprint** (hold), or double-tap forward | Left Shift | K or Numpad 5 | RB / R1 | R |
| **Block** (hold), or hold back | Q | L or Numpad 0 | LB / LT | L / ZL |
| Crouch (add left/right to crouch-walk) | S | ↓ | Down | Down |
| Punch | F | `,` or Numpad 1 | X / □ | Y |
| Kick | G | `.` or Numpad 2 | A / ✕ | B |
| **Kombo** (3 quick presses, mix freely) | F F F, G G G, F G F… | `, , ,`, `. . .`… | X X X, A A A… | Y Y Y, B B B… |
| **Super** (when the bar is full) | H, or F+G together | `/` or Numpad 3 | B / ○, RT | A or ZR |
| Pause | Esc | Numpad Enter | Start | + |
| **Title screen** (in a fight it pauses first – press again to leave) | Home | Home | Guide / PS button | Home |
| Menu confirm / back | F, Enter, Space / Esc | `,` / Numpad 0 | A / B | B / A |

**Home button:** the controller's Home / Guide / PS button (or the Home key) returns to the title screen from any menu. In a fight it pauses first, so a stray press never throws a match away – press it again (or pick **Quit to Title Screen** in the pause menu) to leave. Knock-off Switch-style pads that report their d-pad as a hat switch use button 12 for Home (and 13 for Capture), so on those the game reads 12 as Home rather than d-pad up. (Some systems keep the Guide button for themselves – e.g. the Windows Game Bar – in which case the browser never sees it.)

**Title menu:** move around the grid of modes with the stick, d-pad or arrow keys – up/down between rows, left/right between columns. The **CPU LEVEL** row above the grid sets the computer's difficulty (left/right while it is highlighted).

**Moves**
- **Kombos:** each punch or kick during an attack chains into the next step. The 3rd step is always a knockdown finisher: punch → uppercut, kick → spinning kick.
  - If all three hits land, you get a named **KOMBO** with bonus damage and extra super meter. Mix punches and kicks for different names: *PUNCH-O-MATIC*, *KICK-TASTIC*, *ONE-TWO-BOOT*, *NUTS & BOLTS*, *BOLT SANDWICH*…
  - Hit counters ("3 HITS!") show on the attacker's side of the screen.
- **Block:** hold Block to raise a glowing shield, or just hold away from your opponent. Blocked hits do only chip damage and still build super meter.
- **Sprint:** hold Sprint (or double-tap a direction) to run either way, fast, with a burst of speed off the mark.
- **Dodge:** the first 0.4 s of every sprint is a dodge – punches, kicks, projectiles, roasts, shockwaves and boss charges pass straight through you with a **WHOOSH!** (the robot flickers while it is untouchable). It recharges 1 s after it starts, so it rewards timing: sprint *through* an attack. The rest of a sprint can be hit as normal, so you can't run back and forth untouchable.
- **Dash attack:** punch or kick while sprinting to lunge into the blow with the run's momentum – 25% more damage and 50% more knockback.
- **Jumping:** every robot has big, floaty arcade jumps that carry them across the stage. Press jump again in mid-air to **double jump**.
- **Down + Punch** = rising uppercut (anti-air). **Down + Kick** = spinning knockdown kick.
- **Supers** hit hard: each one takes roughly 35–40% of a full health bar (more for high-power robots), and supers ignore combo damage scaling. They come in three flavours:
  - *beam:* a projectile such as Pepper's heart or K1's football
  - *rush:* a dash into a 3-hit flurry
  - *quake:* a ground slam whose shockwaves you dodge by jumping
- Matches are best of 3 rounds with a 60-second timer. You pick robots before every fight, and the result screen offers Rematch / Change Robots / Title.

Press **M** (or click the speaker icon) to toggle sound, and **O** (or click the outline icon next to it) to turn the coloured outlines around the fighters on or off – the choice is remembered in this browser. Browsers only start audio after a key press or click, so press a key on the title screen.

The first gamepad joins Player 1 and the second joins Player 2. You can move pads between players on the **Controls** screen with ◀ / ▶. In 1-player mode every keyboard and pad controls Player 1.

Moving works with the left stick or the d-pad on any controller the browser reports – the "standard" layout (Xbox, PlayStation and most modern pads) and generic layouts (many Bluetooth, third-party and DirectInput pads), whose d-pad arrives as a hat-switch axis or a pair of axes. On standard-layout pads **either stick** moves the fighter. Every axis **calibrates itself** as it is used: it learns where it really rests (the value it sits at most often – a stick never rests at the very end of its range, so one held when the pad woke up is recognised as soon as it is let go) and how far it really travels each way, and a push is measured from that. So sticks that rest off-centre, overshoot ±1 or only reach part of the range – common on knock-off controllers – still work in menus and fights. An axis that rests at the end of its range (a trigger or slider) is ignored, so it can never hold a direction down, and a hat d-pad is recognised by its released value (≈3.3), which no stick ever reaches. If left and right are both held (a drifting stick plus the d-pad, or two controllers), the one pressed most recently wins instead of the two cancelling out. The **Controls** screen has a **controller tester** that lights up what the game reads from each pad (directions and buttons) and shows the raw values the browser reports – the first place to look if a controller misbehaves.

---

## Game modes

| Mode | Players | How it works |
|---|---|---|
| **1 Player vs CPU** | 1 | Classic best-of-three rounds against the CPU (Easy / Normal / Hard). |
| **2 Player Versus** | 2 | Classic best-of-three rounds, player against player. |
| **2 vs 2 Team Battle** | 1–4 | TEAM PINK vs TEAM BLUE. Knock out *both* enemy robots to win a round. Seats nobody joins are filled by CPU robots. |
| **Duck Waves · 1 Player** | 1 | Pick one robot (any keyboard or gamepad controls it) and take on three waves of Microducks, then the **GIANT MICRODUCK** boss. |
| **Duck Waves · Co-op** | 1–4 | Everyone on one team against three waves of Microducks, then the **GIANT MICRODUCK** boss. Downed robots reboot between waves at 40% health. |
| **Duck Boss · 1 Player** | 1 | Straight into the boss battle against the GIANT MICRODUCK, on your own. |
| **Duck Boss · Co-op** | 1–4 | The boss battle with friends and/or CPU buddies. |
| **Ameca Roast Boss** | 1 | A two-phase boss fight against Ameca. **Phase 1 – The Roast:** she stands her ground firing slow sarcastic speech bubbles (Punch = quip, Kick = burn) and BRUTAL HONESTY barrages – jump them, block them or punch them to pop them on your way in. **Phase 2 – No More Talking:** when her first health bar is gone she gets back up with a fresh one, stops talking and fights for real – moving, kombos and supers, hitting 35% harder – to her own epic theme. Heroes get a 35% health top-up between phases. |
| **GD01 Mech Boss · 1 Player / Co-op** | 1 / 1–4 | A two-phase boss fight against the **Unitree GD01**, a 3 m piloted mech (true scale), which drops in from the sky. **Phase 1 – Mech Mode:** its armour shrugs off normal hits (land kombos and supers to make it stagger), and its super is a **Mecha Charge** – jump over it or block it. **Phase 2 – Overdrive:** when its first health bar is gone it **transforms** – dropping onto all fours like the real GD01 (lower, about 2.3 m, and much wider, swiping, lunging and sweeping) – and powers back up with a second bar (70% as long): 35% faster, hitting 25% harder and charging its super quicker, and it now mixes **ground-pound shockwaves** (jump them!) in with the charges, to its own theme. Downed heroes reboot at 40% health and everyone else gets a 30% top-up between phases. |

The 1-player duck modes use the normal robot select. The co-op modes and 2v2 start in a **join lobby**:
- Each keyboard half (WASD or arrows) and each gamepad presses **Punch** to take a seat. Up to four players can join.
- ◀ ▶ picks a robot, and in 2v2 ▲ ▼ switches team. Punch again means ready, and Back un-readies or leaves.
- When everyone is ready, a short countdown starts the match.
- In the co-op modes, **Super** adds a CPU buddy and **Block** removes one (there are also on-screen buttons).

**Counterattacks (parry):** press **Block** at the exact moment an enemy's blow is about to land (within 0.15 s, after they started swinging). You parry it and strike straight back with a knockdown finisher worth 1.5× a normal one, shown with a **COUNTER!** banner: an uppercut for powerful robots, a spinning kick for nimble ones. Counters also make the armoured bosses flinch. Holding Block from earlier is just a normal block. Mashing doesn't work: it has to be a single fresh press, you can counter at most once a second, and not while your guard is broken. CPUs parry now and then, more often on Hard.

**Ameca's Roast Mode** (optional, off by default): switch it on with the **ROAST MODE** button under Ameca on the character select (or press **Super** while she's showing), or on her seat card in a lobby. It's remembered in the browser and applies to every Ameca, yours or a CPU's.
- Ameca moves and fights as normal, plus roasts as special moves: **Super** fires a sarcastic quip (2.2 s cooldown), **Down + Super** a heavier burn that knocks down (3.4 s), and with a full super bar **Super** is **BRUTAL HONESTY**, a barrage of three huge roasts.
- Each speech bubble flies at its target and is a roast of that specific robot, e.g. *"Did someone order a garden gnome?"* at NAO or *"Kung fu? More like kung FLOPPED."* at G1. The lines live in [src/data/roasts.ts](src/data/roasts.ts).
- Bubbles drift slowly (about 2 m/s) so every word can be read. They hit hard, but you can jump over them, block or parry them, or **punch or kick them to pop them** (POP!). They cancel out against other projectiles and sail over robots lying on the floor.
- **Emotional damage:** a roast that lands shows **EMOTIONAL DAMAGE!** (or SICK BURN!) instead of a BONK!, and fills the target's 💔 emotional damage meter (shown under the shield gauge in any fight with a Roast-Mode Ameca). Three quips or two big roasts fill it; blocked roasts add a little, and it drains when the roasting stops. A full meter leaves the robot **EMOTIONALLY DAMAGED**: slumped and stunned for 1.6 s with sad blue hearts circling its head (it can be hit meanwhile). The Ameca boss's stream of roasts fills it a bit more slowly (four or five to stun).
- In testing against normal CPUs she wins some and loses some.

**Hitting robots that are down:** a knocked-down robot lying on the floor can be hit (low attacks like kicks connect best), for 60% damage and without keeping it down any longer. Each knockdown allows at most two follow-up hits, so a crowd can't juggle someone forever, and robots are safe for the brief moment they rise back up. Projectiles sail over robots lying on the floor; ground shockwaves still hit them.

**Blocking on the move:** hold Block to raise the shield. You can still walk (at 60% speed, with the walking poses) and jump or double jump; the shield stays up in the air, so you can block jump-ins and projectiles mid-air. Attacking drops the guard.

**Shield wear:** every blocked hit wears down the guard shield.
- A normal hit costs 1, a heavy hit or kombo finisher 1.5, and a super 2.5.
- The shield shrinks and turns orange as it weakens, then blinks white near breaking point. A thin gauge under each health bar shows how much is left.
- When it runs out: **GUARD BREAK!** The hit goes through, the robot is stunned, and it can't block for 1.5 s.
- The shield recharges super fast (from 0.5 s after the last blocked hit, at 5 hits per second), so only a sustained flurry breaks it.
- Strength depends on toughness: 4 hits (Microduck) up to 7 (UBTECH Walker S2). G1 Boxing has a boxer's 7-hit guard. The character select shows it as SHIELD.

Robots normally bump into enemies, but **a sprinting robot runs straight through anyone**, including ducks and the boss. Use it to escape a corner or to get behind an enemy. Team-mates can always walk through each other.

**The GIANT MICRODUCK** is 4.8 m tall.
- Its health grows with the number of heroes, and its stomp charges faster against bigger groups.
- Its armour means normal hits barely make it flinch; it only staggers after enough damage or from a super.
- Its slow, heavy swings knock robots down, but you can block them.
- It charges an earth-shaking stomp on its own: jump over the shockwaves!

## Features

- **Screens:**
  - title screen with the whole roster lined up at real heights
  - character select, with stats, bio, and a height ruler beside a 175 cm human silhouette
  - stage select
  - **VS screen**
  - fight
  - **win/lose screen**, with confetti or a sad trombone, plus a victory quote
- **Fight presentation:**
  - health bars with a trailing damage bar, super bars that flash "READY!", round stars, timer, and the on-screen controls strip
  - comic labels (**THWACK!**, **BONK!**, **KA-BLAMMO!!**), kombo banners, super cut-in banners
  - screen flashes, hit-stop, camera shake, slow-motion KOs
  - flying bolts, screws and gears, dust puffs, sprint after-images
- **Audio:** everything is synthesised live with the Web Audio API, so there are no licensing issues.
  - All music is **drum-free electronic synth music**: supersaw and acid leads, synth brass, plucks and bells, a **piano synth** (in every song – block chords, flowing broken chords or sparkling runs) and an **electric violin**, arpeggios through an echo, a filtered saw/sub bass, and pads that "pump" on every beat.
  - Menu and stage songs: an **epic piano-synth title theme** (a ~1-minute piece in six sections – solo piano intro, verse, build-up with piano runs, power chorus, piano bridge, final chorus – so it never feels like a short loop), a dramatic VS theme, a select-screen tune, and a **different soundtrack for each of the nine stages**.
  - **No song is a short loop:** every track is arranged into a ~1 minute piece – intro, verse, a second verse on a different instrument, a piano breakdown where the bass drops out, a build-up, and a big chorus where the main hook returns.
  - **Every robot has its own victory theme you can dance to** (120–138 BPM, a soft kick drum – the only drums in the game – off-beat synth bass, house-piano stabs, pumping pads and a soaring electric-violin counter-melody), either EPIC or DANCE in flavour, which plays on the win screen after the fanfare while **the winner dances** on the beat (fist pumps, side steps, kicks, hops and a twirl, built from its own poses) (e.g. *Kung Fu Kid*, *Warehouse Rave*, *Golden Goal Stadium Anthem*). The theme name is shown on the character select and win screens.
  - **Every robot has its own happy beep-boop voice** (pitch, tone and pattern set by the `voice` field in `robots.ts` – tiny robots squeak, big ones sound deeper). On the win screen the winner beeps happily and the loser answers with sad, droopy beeps – 2 or 3 rounds, each with a different phrase, with comic speech bubbles.
  - The win fanfare and the lose "wah-wah" jingle both have an electric violin playing along.
  - Sound effects for punch, kick, heavy hit, block, jump, double jump, landing, kombo, super charge and release, KO, win fanfare, lose "wah-wah", VS stinger and round bell.
- **CPU opponent** with Easy / Normal / Hard settings. It walks in, strings (sometimes mixed) kombos, guards, double-jumps in, anti-airs, dodges supers and uses its own super.

## Roster

All sprites are the supplied pose images, used **unaltered** and swapped frame-by-frame (the idle poses alternate while standing). Each robot is scaled to its real height. In fights a coloured outline shows who is who: pink, cyan, yellow and green for players 1–4 (in 2v2, pink and yellow are TEAM PINK, while cyan and green are TEAM BLUE). Enemy ducks get an orange outline. The giant boss reuses the Microduck art at 4.8 m and is hidden from the character select, as is the **Unitree GD01** mech boss (3 m – reports give 2.7–3.3 m with its pilot aboard; its art includes the pilot in the cockpit cage, in two forms: upright and four-legged).

| Robot | Height | Nickname | Super |
|---|---|---|---|
| Atlas | 190 cm | The Parkour Pro | Parkour Pulveriser (quake) |
| Ameca | 187 cm | The Queen of Side-Eye | The Ultimate Side-Eye (beam) |
| Unitree H2 ★ | 182 cm | The Graceful Giant | Firmware Upgrade Cannon (beam) |
| Unitree H1 ★ | 180 cm | The Marathon Machine | Marathon Meteor (rush) |
| XPENG IRON | 178 cm | The Catwalk Contender | Turing Runway (star beam) |
| UBTECH Walker S2 | 176 cm | The Battery-Swapping Beast | Hot-Swap Overdrive (rush) |
| Digit | 175 cm | The Warehouse Warrior | Tote-ally Wrecked (quake) |
| UBTECH Walker S3 | 174 cm | The Eight-Hour Shift | TOPS Cannon (beam) |
| Figure 03 | 173 cm | The Home Help | Helix Overload (beam) |
| Tesla Optimus | 173 cm | The Factory Showman | Full Self-Fighting (rush) |
| Unitree H2-X | 170 cm | The eXtra Spicy One | X-Treme X-Plosion (quake) |
| 1X NEO | 168 cm | The Soft-Knit Butler | Expert Mode (rush) |
| ASIMO | 130 cm | The Original Legend | Maestro Finale (beam) |
| AgiBot X1 | 130 cm | The Open-Source Upstart | Fork Bomb (quake) |
| Unitree G1 ★ | 132 cm | The Kung Fu Kid | Kung Fu Cyclone (rush) |
| G1 Boxing ★ | 132 cm | The Pocket Puncher | Knockout Haymaker (rush) |
| Pepper | 121 cm | The Emotional Damage Dealer | Emotional Damage (heart beam) |
| Noetix Bumi Pro | 98 cm | The Bargain Bruiser | Clearance Sale Smash (quake) |
| Booster K1 | 95 cm | The Penalty Kick Prodigy | Golden Goal (football beam) |
| Unitree R1 ★ | 121 cm | The Budget Breakdancer | Cartwheel Cannonball (rush) |
| NAO | 58 cm | The Tiny Professor | Pop Quiz Blast (star beam) |
| Microduck | 45 cm | The Quack Attack | Mega Quack Quake (quake) |
| Aron Kisdi (CEO & Managing Director) | 163 cm | The Managing Director | Blueberry Supernova (beam) |
| Wayne Tubby (Senior Hardware Engineer) | 196 cm | Please Clear the Print Bed | Print Bed Cleared! (rush) |
| Nicola Musgrove (Business Manager) | 183 cm | The Business Manager | Nuke It From Orbit (quake) |

★ = sold by Autodiscovery (shown with a badge in game). The **Autodiscovery team** (marked `human: true` in `robots.ts`) are playable – in their own **HUMANS** box on the character select, below the **ROBOTS** box (the cursor moves between the two boxes with up/down) – but left out of the title-screen robot line-up (Wayne 6 ft 5 in, Nicola 6 ft, Aron 5 ft 4 in). Ameca has her own roasts for each of them. Every height, nickname, bio and stat lives in [src/data/robots.ts](src/data/robots.ts) and is easy to adjust.

## Stages

The backgrounds are the illustrations in `Resources/Backgrounds/`. They are the original 16:9 pictures **extended left and right** (made by an image tool; `node scripts/merge-extended-background.mjs <Name> <originalGroundY> <originalHeightM>` can lay the full-detail original back over the middle of an extension). All but Riverside have since been repainted with an **open floor** – no people, benches or rocks along the floor line for the robots to walk through – keeping exactly the same framing, so their floor lines and scales did not change. The originals are kept in `ShortBackgrounds/` and the image tool's extended versions in `Extended/`; the asset script ignores both folders. Each picture is fixed in the world with its floor at the fighters' ground level, so it pans and zooms exactly with the robots – their feet stay planted and nothing appears to slide.

**True scale:** each picture is sized in the world from things of known size standing at its floor line (people, a parked car, garden tables, a path, lights), so the robots – shown at their real heights – match their surroundings. The scale is stored as the picture's height in metres (`heightM` per stage); the width follows from the picture's shape.

**Longer arenas:** the arena is as long as the picture (up to 28 m). The camera can only zoom out as far as the picture is tall, so fighters can't drift more than one screen apart: the screen's edges act as walls and the camera scrolls along long stages. Duck waves and the giant duck enter at the edge of the screen. To make a stage longer, give it a **wider version of the same picture**: keep the existing scene exactly as it is in the middle, add scenery to the left and right (same height in pixels and same framing top to bottom, so the floor line stays where it is), save it over the old file and run `npm run prepare-assets`. No code changes are needed. Each extra 100 px (at the current 941 px height) adds about 0.6–0.8 m on the town stages; twice as wide (~3,340 px) doubles the arena to about 20–25 m.

**Picture quality:** pictures are shown exactly as made. The camera zooms in on part of each one, so the real detail per metre at the floor line is what makes a stage look sharp: generating a wide picture in one go spreads the same pixels over more scenery and looks soft, while extending the original sideways (and merging, above) keeps the full detail. The converter in [scripts/prepare-backgrounds.mjs](scripts/prepare-backgrounds.mjs) can also upscale small pictures (`TARGET_HEIGHT`) or apply a painterly clean-up (`PAINT_RADIUS`); both are off. Pictures wider than 8,192 px are reduced to fit common GPU limits.

| Stage | Picture | Width at true scale (arena length) | Notes |
|---|---|---|---|
| Wantage Marketplace | CyberPunkWantage | 18.9 m (17.8 m) | Neon market night beneath King Alfred's statue |
| King Alfred's Head | KingAlfredsHead | 18 m (16.9 m) | The pub garden: fairy lights, benches, blossom tree |
| The Old Mill | OldMill | 15.6 m (14.5 m) | Victorian brick mill at sunset |
| Wantage Riverside | CyberPunkRiver | 20.2 m (19.1 m) | Glowing river walk |
| Uffington White Horse | UffingdonWhiteHorse | 22.1 m (20.9 m) | The ancient chalk horse on White Horse Hill at sunset |
| Oxford Robotics Institute | OxfordRoboticsInstitute | 21 m (19.9 m) | The George Building in Oxford at an autumn sunset, robot arms in the windows |
| Boston Dynamics HQ | BostonDynamicsHQ | 20.4 m (19.3 m) | Cherry blossom, a Spot on patrol and a robot-dog agility course |
| Unitree HQ | UnitreeHQ | 21 m (19.9 m) | The glowing plaza outside Unitree's headquarters. Its plaza is painted very deep, so it is scaled from the garden lanterns at the front instead of the building: at the building's own scale the robots would be tiny and the picture blurry |
| The Moon | Moon | 26.7 m (25.6 m) | Lunar outpost L-01, **very low gravity**: 28% of normal, with jumps up to 2.6× as high that hang in the air for ages |

To add or swap a stage:

1. Drop a picture into `Resources/Backgrounds/`.
2. Add an entry in [src/data/stages.ts](src/data/stages.ts) with its file name. `groundY` says where the floor is in the picture (0 = top edge, 1 = bottom edge), and `heightM` how many metres tall the picture is (measure something of known size standing at the floor line).

---

## Architecture

```
src/
  core/      types, EventBus, FrameClock (single rAF loop), math helpers
  data/      robots, stages, comic words, sprite metadata (pure data)
  input/     keyboard halves, gamepads, InputHub (device→player routing), MenuNavigator
  audio/     AudioEngine graph, RobotVoice (beep voices), Synth voices, SoundEffects, Composer (melody/harmony generator),
             SynthInstruments (electronic instrument rack), MusicPlayer (scheduling), songs
  game/      pure simulation: Fighter (states, kombo chains, guard), moves, supers,
             CombatSystem, controllers (Human / AI), FightSimulation (any number of fighters and teams),
             rules/ (MatchRules: RoundsRules for 1v1 and 2v2, HordeRules for duck waves and the boss)
  render/    Three.js: FightRenderer, CameraRig, FighterView (outline shader + guard shield),
             StageView (backdrop), EffectsSystem, FxTextures
  ui/        React screens, HUD, controls strip, services context, audio binder
```

How SOLID is applied:

- **Single responsibility:** each concern sits in its own class.
  - `CombatSystem` resolves hits and kombos, a `MatchRules` object runs rounds, waves and the timer, `CameraRig` frames the action, and `FighterView` draws one fighter.
  - `InputHub` routes devices to players, and `AudioBinder` turns game events into sounds.
- **Open/closed:** you can add content without editing the engine.
  - A new robot is a data entry in `robots.ts`, and a new stage is a picture plus a data entry in `stages.ts`.
  - A new super type is a new `SuperMove` strategy in `supers.ts`.
  - A new game mode is a new `MatchRules` implementation, plugged in from `ui/matchFactory.ts`. The simulation itself does not change.
  - A new song is a `SongSpec` in `songs.ts`, and a new kombo name is a line in `CombatSystem`.
- **Liskov substitution:** these sets are interchangeable behind their interfaces.
  - `HumanController` and `AIController` both implement `FighterController`.
  - `KeyboardDevice` and `GamepadDevice` both implement `InputDevice`.
  - `Projectile` and `Shockwave` both implement `Hazard`.
- **Interface segregation:** each consumer sees only what it needs.
  - Fighters see a small `FighterWorld`, and controllers see a read-only `ControllerContext`.
  - Audio is split into `SoundEffectPlayer` and `MusicService`.
- **Dependency inversion:**
  - The simulation publishes typed events on an `EventBus`. Rendering, UI and audio subscribe to it, so the game logic never imports Three.js, React or Web Audio.
  - React screens receive their services (input, audio, clock) through context rather than creating them.

### Sprite pipeline

The supplied art uses several naming schemes (including numbered files such as Asimo's `01_idle_01_relaxed.png`, and prefixed files such as GD01's `GD01_Upright_idle_01.png`, also inside sub-folders). A robot drawn in several forms lists them in `FORMS` (GD01: `Upright` and `Quadruped`), and each form becomes its own sprite set; in the game a fighter can `transform()` into another form, which switches its pictures and body shape. The four-legged GD01 never leaves the ground in its art, so it coils (`ready_01`) to jump, lunges (`charge_01`) for its double jump and kick, and skids to a braced stop (`braced_skid`) to land; it shoves, side-bashes and slams with its front limbs instead of punching. **Sprite sheets beside separate poses:** when a folder holds a `*_Sheet.png` (512-pixel grid squares) next to an `Individual_Poses/` folder, as GD01's do, each pose is cut whole from the sheet rather than taken from its separate file, because those files are cropped to their grid square and cut off whatever reaches past it (a lunging leg, a raised fist). Each separate file is an exact crop of the sheet, so the pipeline finds exactly which square it came from. Where two neighbouring figures touch on the sheet (two feet meeting at the border), they are split where they meet: through their soft, half-transparent edges. Four robots (Ameca, Atlas, Digit, G1) come tightly cropped with no manifest.

`scripts/prepare-sprites.mjs` maps both schemes onto 18 canonical frames. For each frame it measures:

- the solid-pixel bounding box,
- the feet line,
- the body centre (the median of opaque pixels, so extended limbs and glow effects don't shift it),
- the head centre (used for portraits).

Aron's and Nicola's separate pose files were cut from their sprite sheets on a rigid grid, which chopped off feet and picked up slices of neighbouring poses, so their poses are cut straight from the sheets instead (`ATLASES`): every separate shape goes with the pose whose grid square holds its centre, so each figure comes out whole.

The script can also apply small, documented clean-ups to artefacts in the supplied art (`ART_FIXES`, e.g. a white haze beside UBTECH Walker's arm in its second idle pose, and white background left in the gaps between the Walker S3's arms and body in its idle and super poses; in its super pose the background removal also took the outer half of one upper arm, which `fillBetween` paints back in out to the arm's remaining outline). Art cut out with hard, fully solid edges and a light rim left over from its background (the Walker S3) is listed in `SOFT_EDGES`: its outer pixel is trimmed and the new edge softened, so it doesn't look jagged or outlined in white when scaled up. It also removes **stray bits of neighbouring pictures** automatically: poses cut from a sprite sheet sometimes include a sliver of the next cell (a foot, part of a cage, a swoosh) along an edge, so any separate piece touching the image edge that is under 6% of the main body is cleared – which also keeps the feet anchored correctly. Effects floating free inside the picture are kept. The originals in `Resources/` are never modified.

At runtime every robot is scaled so its standing idle pose equals its real height, and every frame is anchored at the feet. Some poses are drawn facing left (most of G1 Boxing's, and Noetix Bumi Pro's run/jump/landing poses), so those frames are flagged in `robots.ts` and flipped automatically. Fighters' artwork always turns to face the opponent – on the ground, in the air, when hit and when getting up – and sprinting backwards is a back-dash rather than turning away. Robots never slide: attacks (except dash attacks, which lunge with the run), landings and guarding all stop dead on the spot, walking/running poses step in time with the robot's real speed for its size (small robots scurry, big ones stride), and robots can move freely anywhere on the stage – the camera simply zooms out to keep both in view.

### Dev helpers (dev server only)

- `/?quick=1&mode=versus&p1=nao&p2=ameca&stage=moon&cpu=hard` jumps straight into a fight.
- `/?quick=1&mode=waves|boss|ameca&solo=1&p1=h1` starts a single-player duck or Ameca boss mode. Add `&roast=1` to force Ameca's Roast Mode on.
- `/?quick=1&mode=teams|waves|boss&seats=h1,g1,nao,atlas&humans=1` starts a multi-fighter match. The first `humans` seats use the WASD keyboard and then the arrow keys; the rest are CPUs.
- Add `&screen=lobby|vs|result&winner=0` to open that screen instead of the fight.
- `window.__sim`, `window.__services` and `window.__renderer` are exposed for console tinkering.

`npm run typecheck` runs the TypeScript compiler in strict mode.
