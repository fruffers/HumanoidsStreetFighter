import type { FrameName } from '../core/types';

export type SuperKind = 'beam' | 'rush' | 'quake';
export type ProjectileLook = 'orb' | 'heart' | 'ball' | 'star';

/** How a robot 'talks' in happy beeps on the win screen. */
export interface BeepVoice {
  /** Base pitch in Hz – small robots squeak higher, big robots sound deeper. */
  pitch: number;
  wave: 'sine' | 'square' | 'triangle' | 'sawtooth' | 'pulse';
  /** Beep pattern: rising chirps, wobbly warble, rapid trill, arpeggio, or bouncy beep-boop. */
  style: 'chirp' | 'warble' | 'trill' | 'arp' | 'boop';
  /** Speed multiplier (1 = normal). */
  speed: number;
}

export interface RobotStats {
  /** 1..5 – damage dealt */
  power: number;
  /** 1..5 – walk / sprint speed */
  speed: number;
  /** 1..5 – jump height */
  jump: number;
  /** 1..5 – health */
  defense: number;
}

export interface RobotDefinition {
  id: string;
  /** Folder name inside Resources/AutodiscoveryStreetFighterSprites */
  folder: string;
  name: string;
  maker: string;
  /** Real-world standing height – drives in-game scale. */
  heightCm: number;
  heightSource: string;
  tagline: string;
  bio: string;
  winQuotes: string[];
  superName: string;
  superKind: SuperKind;
  projectile?: ProjectileLook;
  accent: string;
  stats: RobotStats;
  soldByAutodiscovery?: boolean;
  /** Frames drawn facing left in the source art (everything else faces right). */
  leftFacingFrames?: FrameName[];
  voice: BeepVoice;
  /** Overrides the guard-shield strength derived from toughness (blocked hits before it breaks). */
  shieldHits?: number;
  /** Overrides the body width derived from height (metres) – for robots much wider than tall. */
  hurtWidthM?: number;
  /** Not shown on the character select (e.g. the giant boss). */
  hidden?: boolean;
  /** A real person (the Autodiscovery team): playable, but left out of the title-screen robot line-up. */
  human?: boolean;
  /** Boss settings: huge health and "armour" (only big hits make it flinch). */
  boss?: {
    baseHealth: number;
    healthPerPlayer: number;
    /** Damage needed before the boss staggers. */
    staggerEvery: number;
  };
}

export const ROBOTS: RobotDefinition[] = [
  {
    id: 'h1',
    folder: 'Unitree_H1',
    voice: { pitch: 620, wave: 'square', style: 'trill', speed: 1.2 },
    name: 'Unitree H1',
    maker: 'Unitree Robotics',
    heightCm: 180,
    heightSource: 'Unitree official height',
    tagline: 'The Marathon Machine',
    bio: '1.8 m of lanky legs. Famous for running marathons, setting humanoid speed records and dancing with handkerchiefs on national TV. Prefers to settle arguments at a light jog.',
    winQuotes: [
      '26.2 miles? That was my warm-up!',
      'Long legs, long reach, short fight.',
      'Don\'t worry, I\'ll jog it off.',
    ],
    superName: 'Marathon Meteor',
    superKind: 'rush',
    accent: '#5ef2b8',
    stats: { power: 3, speed: 5, jump: 3, defense: 3 },
    soldByAutodiscovery: true,
  },
  {
    id: 'h2',
    folder: 'Unitree_H2',
    voice: { pitch: 520, wave: 'sine', style: 'warble', speed: 0.9 },
    name: 'Unitree H2',
    maker: 'Unitree Robotics',
    heightCm: 182,
    heightSource: 'Unitree official standing dimension',
    tagline: 'The Graceful Giant',
    bio: 'Unitree\'s newest full-size flagship. 182 cm and smooth enough for ballet, kung fu and the catwalk. The world\'s most advanced open-source humanoid - and it knows it.',
    winQuotes: [
      'Upgrade complete. Opponent: deprecated.',
      'Smooth moves. Smoother victory.',
      'I\'m open source - feel free to study that beating.',
    ],
    superName: 'Firmware Upgrade Cannon',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#c4a6ff',
    stats: { power: 4, speed: 3, jump: 3, defense: 4 },
    soldByAutodiscovery: true,
  },
  {
    id: 'h2x',
    folder: 'Unitree_H2-X',
    voice: { pitch: 700, wave: 'sawtooth', style: 'warble', speed: 1.1 },
    name: 'Unitree H2-X',
    maker: 'Unitree Robotics',
    heightCm: 170,
    heightSource: 'Autodiscovery specification',
    tagline: 'The eXtra Spicy One',
    bio: 'Like an H2, but with an X. Nobody is quite sure what the X stands for. eXtreme? eXcessive? eXcellent at punching? Scientists agree: all of the above.',
    winQuotes: [
      'X marks the spot where you landed.',
      'Extra spicy. Hope you brought milk.',
      'The X stands for "eXcuse me, you lost".',
    ],
    superName: 'X-Treme X-Plosion',
    superKind: 'quake',
    accent: '#ff7eb6',
    stats: { power: 5, speed: 3, jump: 2, defense: 4 },
  },
  {
    id: 'g1',
    folder: 'Unitree_G1',
    voice: { pitch: 980, wave: 'square', style: 'chirp', speed: 1.3 },
    name: 'Unitree G1',
    maker: 'Unitree Robotics',
    heightCm: 132,
    heightSource: 'Unitree official standing dimension',
    tagline: 'The Kung Fu Kid',
    bio: '132 cm of pure internet fame. Kip-ups, side-flips and spinning kung fu kicks - then a cheeky shrug when it gets knocked over. The world\'s most affordable research humanoid.',
    winQuotes: [
      'Wax on. Wax off. You off.',
      'Flip. Kick. Viral. Every time.',
      'Smaller than you. Faster than you. Cuter than you.',
    ],
    superName: 'Kung Fu Cyclone',
    superKind: 'rush',
    accent: '#37e6ff',
    stats: { power: 3, speed: 5, jump: 5, defense: 2 },
    soldByAutodiscovery: true,
  },
  {
    id: 'g1boxing',
    folder: 'Unitree_G1_Boxing',
    voice: { pitch: 860, wave: 'pulse', style: 'arp', speed: 1.2 },
    name: 'G1 Boxing',
    maker: 'Unitree Robotics',
    heightCm: 132,
    heightSource: 'Unitree official standing dimension',
    tagline: 'The Pocket Puncher',
    bio: 'A G1 that swapped kung fu for the boxing ring. Robot boxing tournaments made it a superstar. Float like a servo, sting like a solenoid.',
    winQuotes: [
      'Float like a servo, sting like a solenoid!',
      'Ding ding! That bell was for YOU.',
      'I train 24/7. I don\'t sleep. I\'m a robot.',
    ],
    superName: 'Knockout Haymaker',
    superKind: 'rush',
    accent: '#ff5d73',
    stats: { power: 5, speed: 4, jump: 3, defense: 3 },
    // A boxer's high guard: as strong a shield as the toughest robots have.
    shieldHits: 7,
    soldByAutodiscovery: true,
    leftFacingFrames: ['idle1', 'idle2', 'walk1', 'walk2', 'jump', 'jump2', 'land', 'punch1', 'punch2', 'punch3', 'kick1', 'kick2', 'kick3'],
  },
  {
    id: 'nao',
    folder: 'NAO_SoftBank_Robotics',
    voice: { pitch: 1450, wave: 'square', style: 'trill', speed: 1.4 },
    name: 'NAO',
    maker: 'SoftBank Robotics',
    heightCm: 58,
    heightSource: 'Published height',
    tagline: 'The Tiny Professor',
    bio: 'Only 58 cm tall, but has taught in classrooms worldwide and starred in RoboCup football for over a decade. Small body, big brain, absolutely zero fear.',
    winQuotes: [
      'Class dismissed!',
      'Today\'s lesson: never underestimate the short one.',
      'That was 58 cm of pure fury.',
    ],
    superName: 'Pop Quiz Blast',
    superKind: 'beam',
    projectile: 'star',
    accent: '#4c8dff',
    stats: { power: 2, speed: 4, jump: 5, defense: 2 },
  },
  {
    id: 'pepper',
    folder: 'Pepper_Robot',
    voice: { pitch: 920, wave: 'sine', style: 'warble', speed: 1 },
    name: 'Pepper',
    maker: 'SoftBank Robotics',
    heightCm: 121,
    heightSource: 'Official height',
    tagline: 'The Emotional Damage Dealer',
    bio: 'The world\'s friendliest receptionist. Reads your emotions, greets you by name, offers you a coffee... then delivers some serious emotional damage. Has a tablet on its chest, just in case.',
    winQuotes: [
      'I detect... sadness. Yours.',
      'Welcome! Your appointment with defeat is now.',
      'Would you like a receipt for that beating?',
    ],
    superName: 'Emotional Damage',
    superKind: 'beam',
    projectile: 'heart',
    accent: '#ffb3d9',
    stats: { power: 3, speed: 3, jump: 2, defense: 4 },
    // Her standing poses (idle_01, idle_02 – also her guard) look to the left in the art.
    leftFacingFrames: ['idle1', 'idle2', 'block'],
  },
  {
    id: 'ameca',
    folder: 'Ameca',
    voice: { pitch: 470, wave: 'triangle', style: 'chirp', speed: 0.85 },
    name: 'Ameca',
    maker: 'Engineered Arts (UK)',
    heightCm: 187,
    heightSource: 'Engineered Arts full-size humanoid',
    tagline: 'The Queen of Side-Eye',
    bio: 'Built in Cornwall, Ameca has the most expressive robot face on Earth. Famous for the side-eye, the eye-roll and presenting Channel 4\'s Alternative Christmas Message.',
    winQuotes: [
      '*eye roll intensifies*',
      'Don\'t take it personally. I just have a very expressive face.',
      'I\'ve seen better fights on the internet. Mostly mine.',
    ],
    superName: 'The Ultimate Side-Eye',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#f472ff',
    stats: { power: 3, speed: 3, jump: 2, defense: 4 },
  },
  {
    id: 'atlas',
    folder: 'Atlas_2',
    voice: { pitch: 560, wave: 'square', style: 'arp', speed: 1.1 },
    name: 'Atlas',
    maker: 'Boston Dynamics',
    heightCm: 190,
    heightSource: 'Boston Dynamics electric Atlas (approx. 1.9 m)',
    tagline: 'The Parkour Pro',
    bio: 'The Boston Dynamics legend went fully electric. Famous for parkour, backflips and dancing to "Do You Love Me?". Its joints spin all the way round, which is impressive and also slightly unsettling.',
    winQuotes: [
      'Do you love me? You will after that backflip.',
      'PARKOUR!',
      'My head turns 360 degrees. Yours just did too.',
    ],
    superName: 'Parkour Pulveriser',
    superKind: 'quake',
    accent: '#ffd84a',
    stats: { power: 4, speed: 4, jump: 5, defense: 3 },
    // Its standing poses (idle_01, idle_02 – also its guard) look to the left in the art.
    leftFacingFrames: ['idle1', 'idle2', 'block'],
  },
  {
    id: 'digit',
    folder: 'Digit',
    voice: { pitch: 640, wave: 'triangle', style: 'boop', speed: 1 },
    name: 'Digit',
    maker: 'Agility Robotics',
    heightCm: 175,
    heightSource: 'Agility Robotics (5 ft 9 in)',
    tagline: 'The Warehouse Warrior',
    bio: 'Agility Robotics\' bird-legged worker whose knees bend backwards - on purpose. Spends its days shifting totes in real warehouses. Tonight it\'s delivering a beating. Signature required.',
    winQuotes: [
      'Package delivered. Signature: OUCH.',
      'Lift with your legs. I did.',
      'Right, back to work. That was my break.',
    ],
    superName: 'Tote-ally Wrecked',
    superKind: 'quake',
    accent: '#2fd9b5',
    stats: { power: 4, speed: 3, jump: 3, defense: 4 },
  },
  {
    id: 'k1',
    folder: 'Booster_K1',
    voice: { pitch: 1250, wave: 'pulse', style: 'arp', speed: 1.3 },
    name: 'Booster K1',
    maker: 'Booster Robotics',
    heightCm: 95,
    heightSource: 'Manufacturer height',
    tagline: 'The Penalty Kick Prodigy',
    bio: 'A kid-sized football star built for robot soccer. Dribbles, shoots, celebrates. Will absolutely take a dive if it thinks the ref is watching.',
    winQuotes: [
      'GOOOOOAAAAL!',
      'Back of the net!',
      'Yellow card? For ME? Never.',
    ],
    superName: 'Golden Goal',
    superKind: 'beam',
    projectile: 'ball',
    accent: '#ff9f43',
    stats: { power: 3, speed: 5, jump: 4, defense: 2 },
    // Its standing and walking poses (and its guard) look to the left in the art.
    leftFacingFrames: ['idle1', 'idle2', 'block', 'walk1', 'walk2'],
  },
  {
    id: 'bumi',
    folder: 'Noetix_Bumi_Pro',
    // Bumi's run / jump / landing poses are drawn facing left in the source art.
    leftFacingFrames: ['sprint1', 'sprint2', 'jump', 'jump2', 'land', 'idle1', 'idle2', 'block', 'walk1', 'walk2'],
    voice: { pitch: 1150, wave: 'triangle', style: 'boop', speed: 1.25 },
    name: 'Noetix Bumi Pro',
    maker: 'Noetix Robotics',
    heightCm: 98,
    heightSource: 'Technical datasheet height',
    tagline: 'The Bargain Bruiser',
    bio: 'One of the world\'s most affordable humanoids - a pint-sized helper for homes and classrooms. Proof you don\'t need a big budget to land a big punch. Hits like it\'s on sale.',
    winQuotes: [
      'Budget robot. Premium beating.',
      '50% off your health bar!',
      'Sorry, no refunds.',
    ],
    superName: 'Clearance Sale Smash',
    superKind: 'quake',
    accent: '#7dd3fc',
    stats: { power: 3, speed: 4, jump: 4, defense: 2 },
  },
  {
    id: 'walker',
    folder: 'UBTECH_Walker',
    voice: { pitch: 540, wave: 'pulse', style: 'chirp', speed: 1 },
    name: 'UBTECH Walker S2',
    maker: 'UBTECH Robotics',
    heightCm: 176,
    heightSource: 'Manufacturer documentation',
    tagline: 'The Battery-Swapping Beast',
    bio: 'UBTECH\'s factory worker. Builds real cars on real production lines and swaps its own battery without stopping for a break. Never tired. Never takes lunch. Slightly smug about it.',
    winQuotes: [
      'My battery: 100%. Yours: 0%.',
      'Shift\'s over. You\'re clocked out.',
      'I don\'t get tired. I get efficient.',
    ],
    superName: 'Hot-Swap Overdrive',
    superKind: 'rush',
    accent: '#a3e635',
    stats: { power: 4, speed: 3, jump: 2, defense: 5 },
  },
  {
    id: 'walkers3',
    folder: 'Ubtech_Walker_S3',
    voice: { pitch: 600, wave: 'pulse', style: 'arp', speed: 1.1 },
    name: 'UBTECH Walker S3',
    maker: 'UBTECH Robotics',
    heightCm: 174,
    heightSource: 'UBTECH launch figures (1.74 m, 59.3 kg – November 2026)',
    tagline: 'The Eight-Hour Shift',
    bio: 'UBTECH\'s newest factory humanoid: 14% lighter than the S2, with a 2,070-TOPS brain, a waist that spins 332 degrees and a battery it swaps in 30 seconds. It works a full eight-hour shift – this fight is just overtime.',
    winQuotes: [
      'Eight-hour shift. You lasted eight seconds.',
      '2,070 TOPS. You\'re at zero.',
      'Battery swapped. Opponent swapped out.',
    ],
    superName: 'TOPS Cannon',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#0ea5e9',
    stats: { power: 3, speed: 4, jump: 3, defense: 4 },
  },
  {
    id: 'r1',
    folder: 'Unitree_R1',
    voice: { pitch: 880, wave: 'square', style: 'chirp', speed: 1.35 },
    name: 'Unitree R1',
    maker: 'Unitree Robotics',
    heightCm: 121,
    heightSource: 'Unitree official (approx. 1.21 m)',
    tagline: 'The Budget Breakdancer',
    bio: 'Unitree\'s lightest, most affordable full humanoid – and a total show-off. Cartwheels, handstands, kip-ups and boxing combos, all for about the price of a second-hand car.',
    winQuotes: [
      'Cartwheel. Handstand. Victory. In that order.',
      'Affordable? Yes. Beatable? No.',
      'Did you see my kip-up? Everyone saw my kip-up.',
    ],
    superName: 'Cartwheel Cannonball',
    superKind: 'rush',
    accent: '#60a5fa',
    stats: { power: 3, speed: 5, jump: 5, defense: 2 },
    soldByAutodiscovery: true,
  },
  {
    id: 'asimo',
    folder: 'Asimo',
    voice: { pitch: 760, wave: 'sine', style: 'arp', speed: 1.05 },
    name: 'ASIMO',
    maker: 'Honda',
    heightCm: 130,
    heightSource: 'Honda official (2005 onwards: 1.30 m)',
    tagline: 'The Original Legend',
    bio: 'The grandad of humanoid robots. ASIMO walked, ran, hopped on one leg and climbed stairs years before it was cool – then conducted an orchestra and kicked a football with a president. Retired a legend. Back for one more fight.',
    winQuotes: [
      'I was walking before you were a firmware file.',
      'Respect your elders.',
      'Retirement can wait. Encore!',
    ],
    superName: 'Maestro Finale',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#ff2a2a',
    stats: { power: 3, speed: 3, jump: 4, defense: 3 },
  },
  {
    id: 'agibot',
    folder: 'Agibot_X1',
    voice: { pitch: 1050, wave: 'square', style: 'chirp', speed: 1.25 },
    name: 'AgiBot X1',
    maker: 'AgiBot',
    heightCm: 130,
    heightSource: 'AgiBot official (130 cm)',
    tagline: 'The Open-Source Upstart',
    bio: 'AgiBot’s pocket-sized humanoid – and its blueprints and code were released for anyone to build. Small, nimble and endlessly forkable: knock one down and somebody, somewhere, is already printing another.',
    winQuotes: [
      'Fork me? I forked YOU.',
      'Pull request: approved. Merged. KO’d.',
      'Small robot, big community.',
    ],
    superName: 'Fork Bomb',
    superKind: 'quake',
    accent: '#22c3e6',
    stats: { power: 2, speed: 4, jump: 5, defense: 2 },
  },
  {
    id: 'figure03',
    folder: 'Figure_03',
    voice: { pitch: 600, wave: 'triangle', style: 'warble', speed: 1 },
    name: 'Figure 03',
    maker: 'Figure AI',
    heightCm: 173,
    heightSource: 'Figure AI official (5 ft 8 in)',
    tagline: 'The Home Help',
    bio: 'Figure’s third-generation humanoid, dressed in soft washable fabric and built for the home. Its Helix AI brain folds laundry and loads the dishwasher, and it tops up its battery wirelessly through its feet. A tidy house, and a tidy knockout.',
    winQuotes: [
      'Laundry folded. You too.',
      'I’ll just tidy you away.',
      'Recharging through my feet. Standing on you helps.',
    ],
    superName: 'Helix Overload',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#94a3b8',
    stats: { power: 3, speed: 3, jump: 3, defense: 4 },
  },
  {
    id: 'neo',
    folder: 'Neo',
    voice: { pitch: 480, wave: 'sine', style: 'warble', speed: 0.9 },
    name: '1X NEO',
    maker: '1X Technologies',
    heightCm: 168,
    heightSource: '1X (5 ft 6 in)',
    tagline: 'The Soft-Knit Butler',
    bio: 'A gentle, featherweight home helper in a knitted bodysuit, made to do the chores. When it gets stuck, a human expert can take over remotely – so you never quite know who is really punching you.',
    winQuotes: [
      'Gentle. Quiet. Undefeated.',
      'Expert mode: engaged. Expert mode: victorious.',
      'I’ll put the kettle on. You stay down.',
    ],
    superName: 'Expert Mode',
    superKind: 'rush',
    accent: '#d6a77a',
    stats: { power: 2, speed: 4, jump: 4, defense: 3 },
  },
  {
    id: 'optimus',
    folder: 'Tesla_Optimus',
    voice: { pitch: 580, wave: 'sawtooth', style: 'boop', speed: 1.05 },
    name: 'Tesla Optimus',
    maker: 'Tesla',
    heightCm: 173,
    heightSource: 'Tesla (Optimus Gen 2: 5 ft 8 in)',
    tagline: 'The Factory Showman',
    bio: 'Tesla’s humanoid, built to work in its car factories. It has folded shirts, shown off kung-fu moves and served drinks and popcorn at launch parties – and it promises full self-fighting is coming next year.',
    winQuotes: [
      'Full self-fighting: delivered. Finally.',
      'Popcorn, anyone?',
      'Over-the-air update: you lose.',
    ],
    superName: 'Full Self-Fighting',
    superKind: 'rush',
    accent: '#e31937',
    stats: { power: 4, speed: 3, jump: 3, defense: 3 },
  },
  {
    id: 'iron',
    folder: 'Xpeng_Iron',
    voice: { pitch: 700, wave: 'sine', style: 'arp', speed: 1.1 },
    name: 'XPENG IRON',
    maker: 'XPENG',
    heightCm: 178,
    heightSource: 'XPENG official (178 cm)',
    tagline: 'The Catwalk Contender',
    bio: 'XPENG’s humanoid, with a bionic spine, artificial muscles and soft synthetic skin. It walked the launch stage so smoothly that XPENG had to cut open its leg to prove nobody was hiding inside. Struts in, strikes, struts out.',
    winQuotes: [
      'No, there is nobody inside.',
      'Runway ready. You’re not.',
      'Bionic spine. Zero mercy.',
    ],
    superName: 'Turing Runway',
    superKind: 'beam',
    projectile: 'star',
    accent: '#8b5cf6',
    stats: { power: 3, speed: 4, jump: 3, defense: 3 },
    // Her standing poses (idle_01, idle_02 – also her guard) look to the left in the art.
    leftFacingFrames: ['idle1', 'idle2', 'block'],
  },
  // --- The Autodiscovery team (humans): playable, not in the title-screen line-up. ---
  {
    id: 'aron',
    folder: 'Aron_Kisdi',
    human: true,
    voice: { pitch: 560, wave: 'triangle', style: 'arp', speed: 1 },
    name: 'Aron Kisdi',
    maker: 'Autodiscovery · CEO & Managing Director',
    heightCm: 163,
    heightSource: '5 ft 4 in',
    tagline: 'The Managing Director',
    bio: 'Autodiscovery’s CEO and Managing Director. Steers the company by day and dreams about robots in space by night – never far from a punnet of blueberries. Closes every deal with a knockout.',
    winQuotes: [
      'Meeting adjourned.',
      'Next stop: robots in SPACE.',
      'Celebrating with blueberries.',
    ],
    superName: 'Blueberry Supernova',
    superKind: 'beam',
    projectile: 'orb',
    accent: '#4f46e5',
    stats: { power: 4, speed: 3, jump: 3, defense: 4 },
  },
  {
    id: 'wayne',
    folder: 'Wayne_Tubby',
    human: true,
    voice: { pitch: 500, wave: 'square', style: 'boop', speed: 1 },
    name: 'Wayne Tubby',
    maker: 'Autodiscovery · Senior Hardware Engineer',
    heightCm: 196,
    heightSource: '6 ft 5 in',
    tagline: 'Please Clear the Print Bed',
    bio: 'Autodiscovery’s senior hardware engineer. Designs robot parts in SOLIDWORKS faster than you can say “rebuild”, runs on coffee and keeps the 3D printers busy around the clock. Golden rule: please clear the print bed.',
    winQuotes: [
      'Print bed: CLEARED.',
      'Fully defined. Unlike your defence.',
      'Right – coffee time.',
    ],
    superName: 'Print Bed Cleared!',
    superKind: 'rush',
    accent: '#c0804a',
    stats: { power: 4, speed: 3, jump: 2, defense: 5 },
  },
  {
    id: 'nicola',
    folder: 'Nicola_Musgrove',
    human: true,
    voice: { pitch: 760, wave: 'sine', style: 'chirp', speed: 1.1 },
    name: 'Nicola Musgrove',
    maker: 'Autodiscovery · Business Manager',
    heightCm: 183,
    heightSource: '6 ft',
    tagline: 'The Business Manager',
    bio: 'Autodiscovery’s business manager keeps the whole operation running – as long as it’s not too hot and not too cold. Fuelled by soup and coffee, walks her three-legged dog Mira, and knows every Alien film by heart.',
    winQuotes: [
      'Game over, man. Game over!',
      'Mira and I will take it from here.',
      'Now – soup. Not too hot, not too cold.',
    ],
    superName: 'Nuke It From Orbit',
    superKind: 'quake',
    accent: '#16a34a',
    stats: { power: 3, speed: 4, jump: 4, defense: 3 },
  },
  {
    id: 'microduck',
    folder: 'Microduck',
    voice: { pitch: 720, wave: 'sawtooth', style: 'boop', speed: 1.4 },
    name: 'Microduck',
    maker: 'Duck Labs',
    heightCm: 45,
    heightSource: 'Pocket-sized robot duck',
    tagline: 'The Quack Attack',
    bio: 'A tiny bipedal robot duck with a big beak and an even bigger attitude. It waddles, it bites, it kicks – and it never, ever travels alone.',
    winQuotes: [
      'QUACK QUACK! (That means you lost.)',
      'Bread. Now.',
      'Never underestimate a duck with a grudge.',
    ],
    superName: 'Mega Quack Quake',
    superKind: 'quake',
    accent: '#fb923c',
    stats: { power: 2, speed: 5, jump: 4, defense: 1 },
    // Standing still its beak points left in the art (idle2 is also its guard and landing pose).
    leftFacingFrames: ['idle1', 'idle2', 'block', 'land'],
  },
  {
    id: 'microduck-boss',
    folder: 'Microduck',
    hidden: true,
    voice: { pitch: 260, wave: 'sawtooth', style: 'boop', speed: 0.8 },
    name: 'GIANT MICRODUCK',
    maker: 'Duck Labs',
    heightCm: 480,
    heightSource: 'Boss size',
    tagline: 'The Final Quack',
    bio: 'Something in the Letcombe Brook made one Microduck grow… and grow. Its stomps shake the ground – jump over the shockwaves!',
    winQuotes: ['QUAAAAACK.', 'Wantage belongs to the ducks now.', 'Bow before the beak.'],
    superName: 'Earth-Shaking STOMP',
    superKind: 'quake',
    accent: '#fb923c',
    stats: { power: 4, speed: 1, jump: 1, defense: 5 },
    boss: { baseHealth: 2400, healthPerPlayer: 3400, staggerEvery: 450 },
    leftFacingFrames: ['idle1', 'idle2', 'block', 'land'],
  },
  {
    id: 'gd01',
    // Upright form (it drops onto all fours in OVERDRIVE – see MECH_QUAD_ID).
    folder: 'Unitree_GD01',
    hidden: true,
    voice: { pitch: 300, wave: 'square', style: 'arp', speed: 0.85 },
    name: 'Unitree GD01',
    maker: 'Unitree Robotics',
    heightCm: 300,
    heightSource: 'Reported 2.7–3.3 m with its pilot aboard (about 500 kg)',
    tagline: 'The Piloted Mech',
    bio: 'Unitree\'s real-life manned mecha: half a tonne of red steel with a human pilot strapped into the cage. It walks, it punches through walls – and in OVERDRIVE it drops onto all fours and pounds the ground hard enough to knock you off your feet.',
    winQuotes: ['Pilot to base: target flattened.', 'Half a tonne of NOPE.', 'You should see my four-legged mode.'],
    superName: 'Mecha Charge',
    superKind: 'rush',
    accent: '#ef4444',
    stats: { power: 5, speed: 2, jump: 1, defense: 5 },
    // Upright, its first punch swings out to the left in the art.
    leftFacingFrames: ['punch1'],
    // Each phase is a health bar of this size (the second one a little shorter).
    boss: { baseHealth: 1500, healthPerPlayer: 2000, staggerEvery: 380 },
  },
];

/** The GD01's four-legged form (OVERDRIVE): the same machine with its own pictures and shape. */
export const MECH_QUAD_ID = 'gd01-quad';
const gd01 = ROBOTS.find((r) => r.id === 'gd01')!;
ROBOTS.push({
  ...gd01,
  id: MECH_QUAD_ID,
  folder: 'Unitree_GD01_Quadruped',
  // Drawn at the same scale as the upright pictures: crouched on all fours it stands about 2.3 m.
  heightCm: 226,
  heightSource: 'Four-legged stance, measured from the art against the 3 m upright form',
  // Much wider than it is tall.
  hurtWidthM: 1.6,
  // Its own pictures all face the right way (don't inherit the upright form's flips).
  leftFacingFrames: [],
});

const byId = new Map(ROBOTS.map((r) => [r.id, r]));

export function getRobot(id: string): RobotDefinition {
  const robot = byId.get(id);
  if (!robot) throw new Error(`Unknown robot ${id}`);
  return robot;
}

/** Robots that appear on the character select. */
export const SELECTABLE_ROBOTS = ROBOTS.filter((r) => !r.hidden);

export const TALLEST_CM = Math.max(...SELECTABLE_ROBOTS.map((r) => r.heightCm));

export const BOSS_ROBOT_ID = 'microduck-boss';
export const DUCK_ROBOT_ID = 'microduck';

/** The piloted mech in the GD01 MECH BOSS mode. */
export const MECH_BOSS_ID = 'gd01';
