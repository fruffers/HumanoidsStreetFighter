import type { EventBus } from '../core/EventBus';
import { boxesOverlap, type Box } from '../core/math';
import { GAME } from './config';
import { KOMBO_FINISHER_STAGE, type Fighter, type HitSpec } from './Fighter';
import type { MoveData } from './moves';
import type { GameEvents } from './GameEvents';
import type { Hazard } from './Hazard';

const centre = (a: Box, b: Box) => ({
  x: (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2,
  y: (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2,
});

/** Named 3-hit kombos, keyed by the buttons used (P = punch, K = kick). */
const KOMBO_NAMES: Record<string, string> = {
  PPP: 'PUNCH-O-MATIC KOMBO!',
  KKK: 'KICK-TASTIC KOMBO!',
  PPK: 'ONE-TWO-BOOT KOMBO!',
  KKP: 'BOOT-BOOT-BONK KOMBO!',
  PKP: 'BOLT SANDWICH KOMBO!',
  KPK: 'NUTS & BOLTS KOMBO!',
  PKK: 'JAB & JIG KOMBO!',
  KPP: 'SPANNER IN THE WORKS KOMBO!',
};
/** Damage bonus for the finisher of a fully-landed kombo. */
const KOMBO_BONUS = 1.35;
/** Damage multiplier for hits on a knocked-down robot. */
const DOWNED_DAMAGE = 0.6;
/** A counterattack hits this much harder than the finisher it is based on. */
const COUNTER_BONUS = 1.5;
/** Punching or kicking out of a sprint (a DASH ATTACK) hits harder and sends them flying. */
const DASH_ATTACK_DAMAGE = 1.25;
const DASH_ATTACK_KNOCKBACK = 1.5;

/** Shield wear per blocked hit (in hits): heavy blows and supers chew through guards faster. */
function shieldCost(hit: HitSpec): number {
  if (hit.isSuper) return 2.5;
  return hit.knockdown || hit.impact === 'heavy' ? 1.5 : 1;
}

/** Detects contact between attacks and bodies and applies damage, meter and stun. */
export class CombatSystem {
  /** Longest hit-stop requested this step (simulation consumes it). */
  pendingHitstop = 0;

  constructor(private events: EventBus<GameEvents>) {}

  private canBlock(defender: Fighter, attackerX: number): boolean {
    if (defender.guardBroken) return false;
    // Guard button held (on the ground, walking or in the air) or already in block-stun.
    if (defender.isGuarding) return true;
    if (!defender.grounded) return false;
    // ...or simply holding away from the attacker.
    const awayDir = Math.sign(defender.x - attackerX) || -defender.facing;
    const intent = defender.lastIntent;
    const holdingAway = !!intent && intent.dir === awayDir;
    return holdingAway && defender.isNeutral;
  }

  strike(attacker: Fighter, defender: Fighter, hit: HitSpec, fromX = attacker.x): 'hit' | 'blocked' {
    const blocked = this.canBlock(defender, fromX);
    if (blocked && defender.wearShield(shieldCost(hit))) {
      // GUARD BREAK: the shield shatters and this blow smashes straight through.
      this.events.emit('guardBreak', { slot: defender.slot, x: defender.x + defender.facing * defender.stats.hurtWidth * 0.6, y: defender.y + defender.height * 0.5 });
      this.events.emit('sfx', { name: 'superRelease' });
      this.events.emit('shake', { amount: 0.25 });
      const result = this.strike(attacker, defender, hit, fromX); // can't block now: hits for real
      defender.guardCrushed();
      return result;
    }
    if (blocked) {
      const chip = hit.damage * (hit.isSuper ? 0.25 : 0.1);
      defender.health = Math.max(1, defender.health - chip);
      defender.receiveHit(hit, fromX, true);
      defender.addMeter(5);
      attacker.addMeter(2);
      this.pendingHitstop = Math.max(this.pendingHitstop, GAME.hitstopLight * 0.7);
      this.events.emit('hit', { attacker: attacker.slot, defender: defender.slot, x: hit.x, y: hit.y, damage: chip, impact: 'block', blocked: true, heavy: false });
      this.events.emit('sfx', { name: 'block' });
      return 'blocked';
    }
    // Normal hits get weaker deep into a combo; supers always hit at full strength.
    const scale = hit.isSuper ? 1 : Math.max(GAME.minComboScale, 1 - defender.comboCount * GAME.comboDecay);
    // Hitting a robot that's already down does a bit less.
    const damage = hit.damage * scale * (defender.isDowned ? DOWNED_DAMAGE : 1);
    defender.receiveHit({ ...hit, damage }, fromX, false);
    attacker.addMeter(damage * 0.14);
    defender.addMeter(damage * 0.07);
    const heavy = hit.knockdown || hit.impact === 'heavy' || hit.impact === 'super';
    this.pendingHitstop = Math.max(this.pendingHitstop, heavy ? GAME.hitstopHeavy : GAME.hitstopLight);
    // A roast landing shows as EMOTIONAL DAMAGE! rather than a bruise.
    this.events.emit('hit', { attacker: attacker.slot, defender: defender.slot, x: hit.x, y: hit.y, damage, impact: hit.emotional ? 'emotional' : hit.impact, blocked: false, heavy });
    this.events.emit('sfx', { name: hit.isSuper && hit.knockdown ? 'superRelease' : heavy ? 'heavy' : hit.impact === 'kick' ? 'kick' : 'punch' });
    if (heavy) this.events.emit('shake', { amount: hit.isSuper ? 0.3 : 0.16 });
    if (defender.comboCount >= 2) {
      this.events.emit('combo', { attacker: attacker.slot, count: defender.comboCount, x: defender.x, y: defender.y + defender.height + 0.2 });
    }
    return 'hit';
  }

  resolveMelee(attacker: Fighter, defender: Fighter): void {
    const box = attacker.attackBox();
    const move = attacker.move;
    if (!box || !move || attacker.hasHit(defender)) return;
    const hurt = defender.hurtbox();
    if (defender.isDodging) {
      if (boxesOverlap(box, hurt)) this.dodged(defender);
      return;
    }
    if (!defender.canBeHit || !boxesOverlap(box, hurt)) return;
    // One swing can clip several enemies, but the kombo only counts it once.
    const firstHitOfMove = !attacker.moveConnected;
    attacker.markHit(defender);
    const c = centre(box, hurt);
    if (defender.canCounter(attacker)) {
      this.counter(defender, attacker, move, c);
      return;
    }
    // A finisher whose two set-up hits both landed completes a KOMBO.
    const isKombo = attacker.chainStage === KOMBO_FINISHER_STAGE && attacker.chainHits >= 2 && attacker.chainKinds.length === 3;
    // A giant's swipe sends little robots flying (and gives them room to recover).
    const giant = attacker.isGiant && !defender.isGiant;
    const result = this.strike(attacker, defender, {
      damage: move.damage * attacker.stats.damageMult * (isKombo ? KOMBO_BONUS : 1) * (attacker.dashAttack ? DASH_ATTACK_DAMAGE : 1),
      hitstun: move.hitstun,
      blockstun: move.blockstun,
      knockback: move.knockback * (isKombo ? 1.3 : 1) * (giant ? 1.5 : 1) * (attacker.dashAttack ? DASH_ATTACK_KNOCKBACK : 1),
      knockdown: !!move.knockdown || giant,
      impact: isKombo ? 'super' : move.impact,
      x: c.x,
      y: c.y,
    });
    if (result === 'hit' && attacker.chainStage >= 0 && firstHitOfMove) {
      attacker.chainHits++;
      if (isKombo) {
        const key = attacker.chainKinds.map((k) => (k === 'punch' ? 'P' : 'K')).join('');
        attacker.addMeter(12);
        this.events.emit('kombo', { attacker: attacker.slot, name: KOMBO_NAMES[key] ?? 'MEGA KOMBO!', x: defender.x, y: defender.y + defender.height + 0.45 });
        this.events.emit('sfx', { name: 'kombo' });
      }
    }
  }

  /**
   * The defender pressed Block just as the blow landed (a parry): it hits straight back
   * with a finisher worth half as much again (and makes even the boss flinch).
   */
  private counter(defender: Fighter, attacker: Fighter, incoming: MoveData, at: { x: number; y: number }) {
    const finisher = defender.startCounter();
    const damage = Math.max(finisher.damage, incoming.damage) * defender.stats.damageMult * COUNTER_BONUS;
    defender.addMeter(10);
    this.strike(defender, attacker, {
      damage,
      hitstun: 0.6,
      blockstun: 0.3,
      knockback: finisher.knockback * 1.4,
      knockdown: true,
      impact: 'super',
      x: at.x,
      y: at.y,
      staggers: true,
    }, defender.x);
    // Announced after the hit, so the COUNTER! banner lands on top of the impact word.
    this.events.emit('counter', { slot: defender.slot, x: at.x, y: at.y });
    this.events.emit('sfx', { name: 'kombo' });
  }

  /** An attack passed straight through a sprinting robot's dodge: WHOOSH! (shown once per dodge). */
  private dodged(f: Fighter) {
    if (f.dodgeShown) return;
    f.dodgeShown = true;
    this.events.emit('dodge', { slot: f.slot, x: f.x, y: f.y + f.height * 0.6 });
    this.events.emit('sfx', { name: 'whoosh' });
  }

  /** Punching or kicking an enemy speech bubble pops it – the way through a wall of roasts. */
  resolvePops(hazards: readonly Hazard[], fighters: readonly Fighter[]): void {
    for (const h of hazards) {
      if (!h.poppable || !h.alive) continue;
      const hb = h.hitbox();
      for (const f of fighters) {
        if (f.team === h.team || f.removed || f.health <= 0) continue;
        const box = f.attackBox();
        if (!box || !boxesOverlap(box, hb)) continue;
        h.alive = false;
        f.addMeter(4);
        this.events.emit('pop', { slot: f.slot, x: h.x, y: h.y });
        this.events.emit('sfx', { name: 'block' });
        break;
      }
    }
  }

  resolveHazards(hazards: Hazard[], fighters: readonly Fighter[]): void {
    // Opposing projectiles cancel each other out.
    for (const a of hazards) {
      for (const b of hazards) {
        if (a === b || !a.alive || !b.alive || a.team === b.team || a.kind !== 'projectile' || b.kind !== 'projectile') continue;
        if (boxesOverlap(a.hitbox(), b.hitbox())) {
          a.alive = b.alive = false;
          this.events.emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          this.events.emit('sfx', { name: 'heavy' });
        }
      }
    }
    for (const h of hazards) {
      const owner = fighters[h.owner];
      for (const target of fighters) {
        if (!h.alive) break;
        if (target.team === h.team || target.removed || h.struck.has(target.slot)) continue;
        if (!h.hitsAirborne && target.y > 0.25) continue;
        // Projectiles sail over robots lying on the floor (ground shockwaves still roll into them).
        if (h.kind === 'projectile' && target.isDowned) continue;
        const hb = h.hitbox();
        const hurt = target.hurtbox();
        if (target.isDodging) {
          if (boxesOverlap(hb, hurt)) this.dodged(target);
          continue;
        }
        if (!target.canBeHit || !boxesOverlap(hb, hurt)) continue;
        h.struck.add(target.slot);
        if (!h.pierces) h.alive = false;
        const c = centre(hb, hurt);
        const result = this.strike(owner, target, {
          damage: h.damage, hitstun: h.hitstun ?? 0.6, blockstun: 0.3, knockback: h.knockdown === false ? 1.6 : 3.6, knockdown: h.knockdown ?? true,
          impact: h.isSuper === false ? 'heavy' : 'super', x: c.x, y: c.y, isSuper: h.isSuper ?? true, emotional: !!h.emotionalDamage,
        }, h.x - h.dir * 0.5);
        // Roasts hurt feelings – even blocked ones a little. A full meter: EMOTIONALLY DAMAGED.
        if (h.emotionalDamage && target.addEmotionalDamage(result === 'blocked' ? 8 : h.emotionalDamage)) {
          this.events.emit('heartbreak', { slot: target.slot, x: target.x, y: target.y + target.height + 0.3 });
        }
      }
    }
  }
}
