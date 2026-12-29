// The computer opponent. It sees only what a person in its seat would see.
import { effective, fold } from './engine.js?v=7d09c140';
const SLOTS = [...Array(11).keys()];
export function botMove(s, names, rnd = Math.random) {
  const me = s.players[s.turn], foe = s.players[1 - s.turn], best = (list, score) => list.reduce((a, b) => score(b) > score(a) ? b : a);
  switch (s.phase) {
    case 'pick': { const open = s.boxes.map((_, i) => i).filter(i => i !== s.declined); return { type: 'open', index: open[Math.floor(rnd() * open.length)] }; }
    case 'decide': { const { player, card } = s.boxes[s.opened]; return { type: (s.format === 'trap' ? player.rating <= 81 : player.rating >= 82 || !!card && me.cards.length < 3) ? 'deal' : 'reject' }; }
    case 'auction': {
      if (!me.balance && !foe.balance) return { type: 'free' };
      const worth = Math.max(1, Math.min(Math.round((s.offer.rating - 77) * 2), Math.ceil(me.balance / (11 - s.round) * 2.2))), next = s.price + 1 + Math.floor(rnd() * 3);
      if (s.price && (s.price >= worth || s.price >= me.balance)) return { type: 'withdraw' };
      return { type: 'bid', amount: Math.min(me.balance, Math.max(s.price + 1, Math.min(next, worth))) }; }
    case 'shield': return { type: 'protect', index: best(SLOTS.filter(i => !me.shielded.includes(i)), i => effective(me.lineup[i], i)) };
    case 'steal': {
      const pairs = SLOTS.filter(i => !foe.shielded.includes(i) && !me.shielded.includes(i)); if (!pairs.length) return { type: 'skip' };
      const gain = i => effective(foe.lineup[i], i) - effective(me.lineup[i], i), i = best(pairs, gain); return gain(i) > 0 ? { type: 'steal', index: i, give: i } : { type: 'skip' }; }
    case 'guess': { const wrong = names.filter(n => fold(n) !== fold(s.secret.name)); return { type: 'guess', text: rnd() < s.clues * .07 ? s.secret.name : wrong[Math.floor(rnd() * wrong.length)] }; }
    default: return { type: 'kickoff' };
  }
}
