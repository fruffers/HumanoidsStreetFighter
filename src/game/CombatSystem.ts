import type { EventBus } from '../core/EventBus';
import { boxesOverlap, type Box } from '../core/math';
import { GAME } from './config';
import type { Fighter, HitSpec } from './Fighter';
import type { GameEvents } from './GameEvents';
import type { Hazard } from './Hazard';

const centre = (a: Box, b: Box) => ({
  x: (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2,
  y: (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2,
});

/** Detects contact between attacks and bodies and applies damage, meter and stun. */
export class CombatSystem {
  /** Longest hit-stop requested this step (simulation consumes it). */
  pendingHitstop = 0;

  constructor(private events: EventBus<GameEvents>) {}

  private canBlock(defender: Fighter, attackerX: number): boolean {
    const awayDir = Math.sign(defender.x - attackerX) || defender.facing * -1;
    const intent = defender.lastIntent;
    const holdingAway = !!intent && intent.dir === awayDir;
    return defender.grounded && holdingAway && (defender.isNeutral || defender.state === 'block');
  }

  strike(attacker: Fighter, defender: Fighter, hit: HitSpec, fromX = attacker.x): 'hit' | 'blocked' {
    const blocked = this.canBlock(defender, fromX);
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
    const scale = Math.max(GAME.minComboScale, 1 - defender.comboCount * GAME.comboDecay);
    const damage = hit.damage * scale;
    defender.receiveHit({ ...hit, damage }, fromX, false);
    attacker.addMeter(damage * 0.14);
    defender.addMeter(damage * 0.07);
    const heavy = hit.knockdown || hit.impact === 'heavy' || hit.impact === 'super';
    this.pendingHitstop = Math.max(this.pendingHitstop, heavy ? GAME.hitstopHeavy : GAME.hitstopLight);
    this.events.emit('hit', { attacker: attacker.slot, defender: defender.slot, x: hit.x, y: hit.y, damage, impact: hit.impact, blocked: false, heavy });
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
    if (!box || !move || !defender.canBeHit) return;
    const hurt = defender.hurtbox();
    if (!boxesOverlap(box, hurt)) return;
    attacker.moveConnected = true;
    const c = centre(box, hurt);
    this.strike(attacker, defender, {
      damage: move.damage * attacker.stats.damageMult,
      hitstun: move.hitstun,
      blockstun: move.blockstun,
      knockback: move.knockback,
      knockdown: !!move.knockdown,
      impact: move.impact,
      x: c.x,
      y: c.y,
    });
  }

  resolveHazards(hazards: Hazard[], fighters: [Fighter, Fighter]): void {
    // Projectiles cancel each other out.
    for (const a of hazards) {
      for (const b of hazards) {
        if (a === b || !a.alive || !b.alive || a.owner === b.owner || a.kind !== 'projectile' || b.kind !== 'projectile') continue;
        if (boxesOverlap(a.hitbox(), b.hitbox())) {
          a.alive = b.alive = false;
          this.events.emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          this.events.emit('sfx', { name: 'heavy' });
        }
      }
    }
    for (const h of hazards) {
      if (!h.alive) continue;
      const target = fighters[h.owner === 0 ? 1 : 0];
      const owner = fighters[h.owner];
      if (!target.canBeHit) continue;
      if (!h.hitsAirborne && target.y > 0.25) continue;
      const hb = h.hitbox();
      const hurt = target.hurtbox();
      if (!boxesOverlap(hb, hurt)) continue;
      h.alive = false;
      const c = centre(hb, hurt);
      this.strike(owner, target, {
        damage: h.damage, hitstun: 0.6, blockstun: 0.3, knockback: 3.6, knockdown: true,
        impact: 'super', x: c.x, y: c.y, isSuper: true,
      }, h.x - h.dir * 0.5);
    }
  }
}
