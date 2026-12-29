// Rules of the game: plain functions over a JSON state, shared by the page, online rooms and tests.
import { arabic, isArabic, plain } from './arabic.js?v=7d09c140';
export const POSITIONS = [['RB','ظهير أيمن'],['CB','قلب دفاع أول'],['CB','قلب دفاع ثاني'],['LB','ظهير أيسر'],['CM','وسط أول'],['CM','وسط ثاني'],['CM','وسط ثالث'],['RW','جناح أيمن'],['ST','رأس حربة'],['LW','جناح أيسر'],['GK','حارس مرمى']];
export const FORMATS = { boxes: 'الصناديق', auction: 'المزايدة', trap: 'ورّط صاحبك', guess: 'خمّن اللاعب', teams: 'النادي أو المنتخب' };
export const MODES = { mixed: 'معتزلين وحاليين', active: 'لاعبين حاليين', retired: 'لاعبين معتزلين', eng: 'الدوري الإنكليزي', esp: 'الدوري الإسباني', ita: 'الدوري الإيطالي', clasico: 'برشلونة وريال مدريد' };
// Which slots a position may fill: a holding or attacking midfielder is at home in midfield, a wing-back at full-back.
export const HOME = { RWB: 'RB', LWB: 'LB', CDM: 'CM', CAM: 'CM', RM: 'RW', LM: 'LW', CF: 'ST' };
export const suits = (player, position) => player.positions.some(p => (HOME[p] ?? p) === position);
const MINIMUM = 78; // rounds are drawn from good players; thin positions fall back to the rest
const LEAGUE = { eng: 'Premier League', esp: 'LALIGA', ita: 'Serie A' };
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/đ/gi, 'd').replace(/ı/g, 'i').replace(/[^a-z0-9 ]/gi, '').toLowerCase().trim();

export function pool(all, mode) {
  return all.filter(p => mode === 'active' ? p.league !== 'Icons' : mode === 'retired' ? p.league === 'Icons'
    : mode === 'clasico' ? ['FC Barcelona', 'Barcelona', 'Real Madrid'].includes(p.club) : LEAGUE[mode] ? p.league === LEAGUE[mode] : true);
}
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
function shuffle(list, rnd) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const slim = p => ({ id: p.id, name: p.name, rating: p.rating, positions: p.positions, club: p.club, nation: p.nation, league: p.league, ...(p.stats ? { stats: p.stats } : {}), ...(p.gk ? { gk: p.gk } : {}), ...(p.age ? { age: p.age } : {}) });
const need = (ok, message) => { if (!ok) throw Error(message); };

export function create(format, mode, names) {
  return { format, mode: format === 'teams' ? 'mixed' : mode, phase: 'waiting', turn: 0, round: 0, step: 0, seen: [],
    players: names.map(name => ({ name, lineup: Array(11).fill(null), cards: [], shielded: [], balance: 100, score: 0 })) };
}

export function play(old, action, all, rnd = Math.random) {
  const s = structuredClone(old), from = pool(all, s.mode), good = p => p.rating >= MINIMUM, strong = from.filter(good), strongAll = all.filter(good);
  const taken = () => new Set(s.players.flatMap(p => p.lineup.filter(Boolean).map(x => x.id)));
  // Free players for a position; ones not yet shown come first, and a thin pool falls back to the whole list.
  const free = (position, count) => {
    const used = taken(), fits = list => list.filter(p => suits(p, position) && !used.has(p.id));
    let list = fits(strong);
    for (const wider of [from, strongAll, all]) if (list.length < count) list = [...list, ...shuffle(fits(wider).filter(p => !list.includes(p)), rnd)].slice(0, count);
    const got = shuffle(list, rnd).sort((a, b) => s.seen.includes(a.id) - s.seen.includes(b.id)).slice(0, count);
    s.seen.push(...got.map(p => p.id));
    return got.map(slim);
  };
  const receiver = () => s.format === 'trap' ? 1 - s.turn : s.turn;

  function deal() {
    s.opened = null; s.declined = null;
    const position = POSITIONS[s.round][0];
    if (s.format === 'teams') {
      const used = taken(), fits = strongAll.filter(p => suits(p, position) && !used.has(p.id));
      const teams = [...new Set(fits.flatMap(p => ['c:' + p.club, 'n:' + p.nation]))];
      s.boxes = shuffle(teams, rnd).slice(0, 6).map(key => ({ label: key.slice(2), kind: key[0] === 'c' ? 'نادي' : 'منتخب',
        player: slim(pick(fits.filter(p => (key[0] === 'c' ? p.club : p.nation) === key.slice(2)), rnd)) }));
    } else s.boxes = free(position, 5).map(player => ({ player }));
    for (const box of s.boxes) box.card = rnd() < .14 ? (rnd() < .5 ? 'shield' : 'steal') : null;
    s.phase = 'pick';
  }
  function settle(box) {
    const player = s.boxes[box].player, me = s.players[s.turn], card = s.boxes[box].card;
    s.players[receiver()].lineup[s.round] = player;
    const got = card && me.cards.length < 3 ? card : null;
    if (got) me.cards.push(got);
    s.last = { text: 'deal', by: s.turn, to: receiver(), player, card: got };
    s.step++; s.round = Math.floor(s.step / 2);
    if (s.step === 22) { s.boxes = null; return powers('shield', 0); }
    s.turn = s.step % 4 === 1 || s.step % 4 === 2 ? 1 : 0; // 0,1,1,0: the first choice alternates
    deal();
  }
  function powers(card, first) {
    for (let i = first; i < 2; i++) if (s.players[i].cards.includes(card)) { s.phase = card; s.turn = i; return; }
    if (card === 'shield') return powers('steal', 0);
    s.phase = 'kickoff'; s.turn = 0;
  }
  const spend = card => { const c = s.players[s.turn].cards; c.splice(c.indexOf(card), 1); };

  function lot() {
    if (s.round === 11) { s.offer = null; s.phase = 'kickoff'; s.turn = 0; return; }
    s.offer = free(POSITIONS[s.round][0], 1)[0]; s.price = 0; s.phase = 'auction'; s.turn = s.round % 2;
    if (!s.players[s.turn].balance && s.players[1 - s.turn].balance) s.turn = 1 - s.turn;
  }
  function sell(winner, price) {
    s.players[winner].lineup[s.round] = s.offer; s.players[winner].balance -= price;
    const other = free(POSITIONS[s.round][0], 1)[0];
    s.players[1 - winner].lineup[s.round] = other;
    s.last = { text: 'sold', by: winner, player: s.offer, price, other };
    s.round++; lot();
  }
  function riddle() {
    s.secret = slim(pick(from.filter(p => p.rating >= 82 && !s.seen.includes(p.id)), rnd)); s.seen.push(s.secret.id);
    s.clues = 1; s.guesses = []; s.turn = s.round % 2; s.phase = 'guess';
  }
  function nextRiddle(winner) {
    s.last = { text: 'riddle', by: winner, player: s.secret }; if (winner !== null) s.players[winner].score++;
    s.round++;
    if (s.round < 5) riddle(); else { s.phase = 'finished'; s.secret = null; }
  }

  const { type, index } = action, me = s.players[s.turn], foe = s.players[1 - s.turn];
  switch (type) {
    case 'start': need(s.phase === 'waiting', 'بدأت اللعبة'); s.format === 'auction' ? lot() : s.format === 'guess' ? riddle() : deal(); break;
    case 'open':
      need(s.phase === 'pick' && s.boxes[index] && index !== s.declined, 'اختار صندوق ثاني');
      if (s.declined !== null) settle(index); else { s.opened = index; s.phase = 'decide'; } break;
    case 'deal': need(s.phase === 'decide', 'مو وقت القرار'); settle(s.opened); break;
    case 'reject': need(s.phase === 'decide', 'مو وقت القرار'); s.last = { text: 'reject', by: s.turn, player: s.boxes[s.opened].player }; s.declined = s.opened; s.opened = null; s.phase = 'pick'; break;
    case 'bid': need(s.phase === 'auction' && Number.isInteger(action.amount) && action.amount > s.price && action.amount <= me.balance, 'العرض لازم يكون أعلى من السعر وضمن رصيدك');
      s.price = action.amount; if (foe.balance > s.price) s.turn = 1 - s.turn; else sell(s.turn, s.price); break;
    case 'withdraw': need(s.phase === 'auction' && s.price > 0, 'ابدأ المزايدة أول'); sell(1 - s.turn, s.price); break;
    case 'free': need(s.phase === 'auction' && !me.balance && !foe.balance, 'بعد عندكم رصيد'); sell(s.turn, 0); break;
    case 'protect': need(s.phase === 'shield' && me.lineup[index] && !me.shielded.includes(index), 'اختار لاعب غير محمي'); spend('shield'); me.shielded.push(index);
      if (!me.cards.includes('shield')) powers('shield', s.turn + 1); break;
    case 'steal': need(s.phase === 'steal' && foe.lineup[index] && me.lineup[action.give] && !foe.shielded.includes(index) && !me.shielded.includes(action.give), 'هذا اللاعب محمي');
      s.last = { text: 'steal', by: s.turn, player: foe.lineup[index], other: me.lineup[action.give] }; spend('steal');
      [foe.lineup[index], me.lineup[action.give]] = [me.lineup[action.give], foe.lineup[index]];
      if (!me.cards.includes('steal')) powers('steal', s.turn + 1); break;
    case 'skip': need(['shield', 'steal'].includes(s.phase), 'ماكو شي تتخطاه'); powers(s.phase, s.turn + 1); break;
    case 'kickoff': need(s.phase === 'kickoff', 'المباراة مو جاهزة'); s.match = simulate(s.players, rnd); s.phase = 'finished'; break;
    case 'guess': {
      need(s.phase === 'guess' && String(action.text ?? '').trim(), 'اكتب اسم اللاعب');
      const arab = isArabic(action.text), said = plain(action.text), known = plain(arabic(s.secret.name));
      const text = fold(action.text), name = fold(s.secret.name);
      if (arab ? known && (said === known || said.length > 2 && known.split(' ').at(-1) === said) : text === name || (text.length > 2 && name.split(' ').at(-1) === text)) { nextRiddle(s.turn); break; }
      s.guesses.push({ by: s.turn, text: String(action.text).slice(0, 60) });
      if (s.clues === 6) nextRiddle(null); else { s.clues++; s.turn = 1 - s.turn; } break; }
    default: throw Error('حركة غير معروفة');
  }
  return s;
}

// Playing out of position costs 12 rating points.
export const effective = (player, slot) => suits(player, POSITIONS[slot][0]) ? player.rating : player.rating - 12;
const mean = (p, slots) => slots.reduce((sum, i) => sum + effective(p.lineup[i], i), 0) / slots.length;
export const strength = p => ({ attack: mean(p, [4, 5, 6, 7, 8, 9]), defence: mean(p, [0, 1, 2, 3, 4, 5, 10]), all: mean(p, [...Array(11).keys()]) });

export function simulate(players, rnd = Math.random) {
  const power = players.map(strength), events = [];
  const scorers = [8, 8, 8, 7, 7, 9, 9, 4, 5, 6, 1];
  for (const team of [0, 1]) {
    const edge = power[team].attack - power[1 - team].defence;
    const chance = Math.min(.6, Math.max(.07, .22 + edge * .022));
    for (let i = 0; i < 7; i++) {
      const goal = rnd() < chance;
      if (!goal && rnd() < .45) continue;
      events.push({ team, minute: 1 + Math.floor(rnd() * 90), player: players[team].lineup[pick(scorers, rnd)].name, kind: goal ? 'goal' : pick(['save', 'miss', 'post'], rnd) });
    }
  }
  events.sort((a, b) => a.minute - b.minute);
  const goals = [0, 1].map(t => events.filter(e => e.team === t && e.kind === 'goal').length);
  let penalties = null;
  if (goals[0] === goals[1]) {
    penalties = [0, 0];
    for (let i = 0; i < 5; i++) for (const t of [0, 1]) if (rnd() < .75) penalties[t]++;
    if (penalties[0] === penalties[1]) penalties[rnd() < .5 ? 0 : 1]++;
  }
  const final = penalties ?? goals;
  return { events, goals, penalties, winner: final[0] > final[1] ? 0 : 1 };
}
