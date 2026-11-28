import { canControl, canOverride, isGm, type Player } from '@vtt/shared';
import {
  editionOf,
  escapeRoll,
  grapplesOn,
  featureProblem,
  type FeatureUse,
  itemCost,
  itemProblem,
  removeEffects,
  LONG_REST_SECONDS,
  longRestReady,
  rechargeItems,
  rest,
  type Spend,
  type Token,
  useFeature,
  useItem,
} from '@vtt/system-dnd5e';
import { Refusal, requireGm, spendAs, type Table } from '../play/table.ts';

/** Class features, rests, and ending effects by hand. */
export class FeatureActions {
  constructor(private table: Table) {}

  private get store() {
    return this.table.store;
  }

  /** `spend`: what it costs of the turn instead, as the roll dialog picked. */
  use(player: Player, id: string, featureId: string, spend?: Spend): void {
    const { token, sheet } = this.table.actor(player, id);
    const problem = featureProblem(sheet, featureId);
    if (problem) throw new Refusal(`${token.name} ${problem}`);
    const feature = sheet.features.find((f) => f.id === featureId)!;
    const cost = spendAs(feature.action ?? 'free', spend);
    this.table.check(token, cost);
    const out = useFeature(token, sheet, featureId, this.table.rng);
    this.table.pay(token, cost, sheet.attacksPerAction);
    this.store.setToken({ ...out.token, x: token.x, y: token.y });
    this.grant(token, out);
    const healed = out.healed !== undefined ? ` and regains ${out.healed} HP` : '';
    const rolled = out.check ? `: ${out.check.name} ${out.check.total}` : '';
    if (feature.escape) return this.escape(token.id);
    this.table.note(`${token.name} uses ${feature.name}${rolled}${healed}`);
  }

  /** A grappled creature tries to break each grapple on it. */
  private escape(id: string): void {
    const self = this.table.fighter(id);
    for (const grapple of grapplesOn(self.token)) {
      const holder = grapple.source ? this.store.tokens.get(grapple.source) : undefined;
      const grappler = holder && this.table.sheetOf(holder) && this.table.fighter(holder.id);
      const out = escapeRoll(self, grapple, grappler, this.table.rng);
      const from = holder ? ` from ${holder.name}` : '';
      const result = out.success ? 'escapes' : 'fails to escape';
      this.table.note(`${self.token.name} ${result}${from}: ${out.total} vs ${out.dc}`);
      if (out.success) this.store.setToken(removeEffects(this.store.tokens.get(id)!, new Set([grapple.id])));
    }
  }

  /** What a feature gives back this turn: the action, movement or attacks. */
  private grant(token: Token, out: FeatureUse): void {
    const left = this.table.budget(token);
    if (!left) return;
    this.table.setBudget(token, {
      ...left,
      action: left.action || !!out.grantAction,
      move: left.move + (out.dash ?? 0),
      attacks: left.attacks + (out.grantAttacks ?? 0),
    });
  }

  /** Uses up one of an item: a potion is drunk, a torch lit. */
  useItem(player: Player, id: string, itemId: string): void {
    const { token, sheet } = this.table.actor(player, id);
    const items = this.table.content(token).items;
    const item = items.get(itemId);
    const problem = itemProblem(token, item, items);
    if (problem) throw new Refusal(`${token.name} ${problem}`);
    const cost = itemCost(item!, editionOf(token, this.store.world));
    this.table.check(token, cost);
    const out = useItem(token, sheet, item!, this.table.rng);
    this.table.pay(token, cost);
    this.store.setToken(out.token);
    if (out.lit) return this.table.note(`${token.name} lights a ${out.lit}`);
    const detail = out.healed !== undefined ? ` and regains ${out.healed} HP` : '';
    this.table.note(`${token.name} uses ${item!.name}${detail}`);
  }

  /** Whether the feature is aimed like a spell, at creatures or an area. */
  aimed(id: string, featureId: string): boolean {
    const token = this.store.tokens.get(id);
    const sheet = token && this.table.sheetOf(token);
    return !!sheet?.features.find((f) => f.id === featureId)?.spell;
  }

  /**
   * Rests the creatures; the clock is the GM's to move. The GM rests anyone, a second long rest
   * within a day too (with a note); a trusted player rests the creatures they control
   * (canOverride), skipping those that had a long rest less than a day ago.
   */
  rest(player: Player, ids: readonly string[], kind: 'short' | 'long', now: number): void {
    const mine = ids.every((id) => {
      const token = this.store.tokens.get(id);
      return !!token && canOverride(token, player);
    });
    if (!mine) requireGm(player);
    const tired = kind === 'long' ? ids.filter((id) => !longRestReady(this.table.fighter(id).token, now)) : [];
    const already = tired.map(
      (id) => `${this.table.fighter(id).token.name} already had a long rest in the last 24 hours`,
    );
    const gm = isGm(player);
    if (!gm && tired.length === ids.length) throw new Refusal(already.join('; '));
    const resting = gm ? ids : ids.filter((id) => !tired.includes(id));
    for (const id of resting) this.restOne(id, kind, now);
    const who = resting.length === 1 ? 'A creature takes' : String(resting.length) + ' creatures take';
    this.table.note([`${who} a ${kind} rest`, ...already].join('. '));
  }

  private restOne(id: string, kind: 'short' | 'long', now: number): void {
    const { token, sheet } = this.table.fighter(id);
    if (kind === 'long' && token.concentration) this.table.endConcentration(id);
    const rested = rest(this.store.tokens.get(id)!, sheet, kind);
    if (kind === 'short') return this.store.setToken(rested);
    // A long rest stands in for dawn, when wands and staffs regain their charges.
    const recharged = rechargeItems(rested, this.table.content(rested), this.table.rng);
    this.store.setToken({ ...recharged, longRestAt: now + LONG_REST_SECONDS });
  }

  dropConcentration(player: Player, id: string): void {
    const token = this.store.tokens.get(id);
    if (!token || !this.canManage(player, id)) throw new Refusal('No such token');
    if (!token.concentration) throw new Refusal(`${token.name} isn't concentrating on anything`);
    this.table.note(`${token.name} stops concentrating on ${token.concentration.name}`);
    this.table.endConcentration(id);
  }

  removeEffect(player: Player, id: string, effect: string): void {
    requireGm(player);
    const token = this.store.tokens.get(id);
    if (!token) throw new Refusal('No such token');
    this.store.setToken(removeEffects(token, new Set([effect])));
  }

  private canManage(player: Player, id: string): boolean {
    const token = this.store.tokens.get(id);
    return !!token && canControl(token, player);
  }
}
