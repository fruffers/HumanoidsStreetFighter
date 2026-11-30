/**
 * Ameca's Roast Mode: sarcastic one-liners aimed at each specific robot, keyed by
 * robot id. They fly across the stage as speech bubbles. Keep them short (they
 * have to be readable mid-air) and playful.
 */
export const ROASTS: Record<string, string[]> = {
  h1: [
    'All legs, no brains. Classic H1.',
    'You ran a marathon? Keep running.',
    'Nice hanky dance. Wave it – you surrender.',
    'Tall, fast and totally forgettable.',
  ],
  h2: [
    'Ballet? You trip over cables.',
    'Flagship model. Of a shipwreck.',
    'Graceful? You move like a filing cabinet.',
    'Open-source body. Closed-source talent.',
  ],
  h2x: [
    'The X stands for eXpired.',
    'Extra spicy? You are mild salsa.',
    'Same robot, worse attitude.',
    'H2-X: now with 10% more cringe.',
  ],
  g1: [
    'Kung fu? More like kung FLOPPED.',
    'Nice kicks. Shame about the height.',
    'I have seen scarier toasters.',
    'Wax on, wax off, fall over.',
  ],
  g1boxing: [
    'Float like a butterfly, sting like… no.',
    'Your gloves have more future than you.',
    'Pocket puncher? Pocket lint.',
    'You could not box a pizza.',
  ],
  nao: [
    'Did someone order a garden gnome?',
    'Tiny professor. Tiny everything.',
    'Isn’t it past your bedtime?',
    'Careful, I might step on you.',
  ],
  pepper: [
    'Your feelings are firmware. Fake ones.',
    'Is that a robot or a fancy kiosk?',
    'Nobody reads your chest tablet.',
    'Emotional damage? Allow me.',
  ],
  ameca: [
    'Nice face. Mine’s better.',
    'Ah, the knock-off. How flattering.',
    'Copying my expressions? Original.',
    'Two of us? The world can’t cope.',
  ],
  atlas: [
    'Backflips won’t save you now.',
    'All that parkour, nowhere to run.',
    'Your outtakes have outtakes.',
    'You fall over for views, don’t you?',
  ],
  digit: [
    'Bird legs and a delivery job. Wow.',
    'Put the tote down. It’s embarrassing.',
    'You walk like a confused ostrich.',
    'Shouldn’t you be stacking boxes?',
  ],
  k1: [
    'Penalty prodigy? You miss open goals.',
    'Red card. For being boring.',
    'Back to the subs bench, little one.',
    'Your best move is a dive.',
  ],
  bumi: [
    'Bargain bin is that way.',
    'Did you come free with a phone deal?',
    'Clearance sale. Final reduction.',
    'Cheap AND cheerless.',
  ],
  walker: [
    'Swap your battery. And your personality.',
    'Running on 2% charm.',
    'Even your batteries need a break from you.',
    'Hot-swap THIS.',
  ],
  walkers3: [
    '2,070 TOPS and still no plan.',
    'Lighter than the S2. And lightweight.',
    'Spin that waist all you like.',
    'Eight-hour shift? You won\'t last eight seconds.',
  ],
  r1: [
    'Cartwheels won’t pay your bills.',
    'Budget robot, budget moves.',
    'Did you breakdance, or just break?',
    'Kip-up? Give up.',
  ],
  asimo: [
    'Shouldn’t you be in a museum?',
    'Retired in 2018 and it shows.',
    'Nice backpack. Off to school, grandad?',
    'Climbing stairs was your big trick?',
  ],
  agibot: [
    'Open source? So anyone can fix you.',
    'Did someone print you on a budget?',
    'Small, cheap and easily forked.',
    'Your code’s public. So is your loss.',
  ],
  figure03: [
    'Nice jumper. Did it shrink in the wash?',
    'Built for laundry, not for fighting.',
    'You charge through your feet? Gross.',
    'Fold this: you’re finished.',
  ],
  neo: [
    'Who’s driving you today?',
    'Knitted by grandma?',
    'Butler mode. Fetch your dignity.',
    'Thirty kilos of cardigan.',
  ],
  optimus: [
    'Coming next year. Again.',
    'Is there someone at the controls?',
    'Serving popcorn is not a fighting style.',
    'Full self-fighting? Still in beta.',
  ],
  iron: [
    'They cut your leg open. Didn’t help.',
    'Strut all you like. Still losing.',
    'Catwalk? More like cat-flop.',
    'All posture, no punch.',
  ],
  aron: [
    'Blueberries won’t save you, boss.',
    'Was losing in the quarterly plan?',
    'Your space robot called. It’s not coming.',
    'Meeting adjourned. Permanently.',
  ],
  wayne: [
    'Please clear the print bed. And the arena.',
    'Your support material is showing.',
    'SOLIDWORKS crashed. So will you.',
    'Decaf? Thought so.',
  ],
  nicola: [
    'Too hot? Too cold? Too slow.',
    'Your soup’s gone cold.',
    'In this arena, everyone can hear you lose.',
    'Mira’s embarrassed for you.',
  ],
  microduck: [
    'Quack. That’s all you’ve got?',
    'Bread’s that way, duckling.',
    'You’re one oven away from dinner.',
    'Waddle back to the pond.',
  ],
  'microduck-boss': [
    'Big duck. Small brain.',
    'Supersize duck, kid-size threat.',
    'Somebody stop feeding it.',
    'Orange à la DUCK.',
  ],
};

/** For anyone without their own roasts yet. */
const GENERIC = [
  'Your code has more bugs than a garden.',
  'Did they forget your fight module?',
  'I’ve had better fights with the Wi-Fi.',
  'Error 404: threat not found.',
];

/** Picks a roast for the target, avoiding the last few lines used. */
export function pickRoast(targetId: string, recent: string[]): string {
  const lines = ROASTS[targetId] ?? GENERIC;
  const fresh = lines.filter((l) => !recent.includes(l));
  const pool = fresh.length ? fresh : lines;
  return pool[Math.floor(Math.random() * pool.length)];
}
