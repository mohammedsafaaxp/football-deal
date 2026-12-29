import { call as send, elsewhere, seek } from './net.js?v=7d09c140';
import { POSITIONS, FORMATS, MODES, create, play, strength, effective, suits, pool } from './engine.js?v=7d09c140';
import { search, filters } from './search.js?v=7d09c140';
import { botMove } from './bot.js?v=7d09c140';
import { arabic, isArabic, matchesArabic } from './arabic.js?v=7d09c140';
import { safe, face, sticker, flag, statsOf, photos, PLACE, LEAGUES } from './card.js?v=7d09c140';

const $ = (q, root = document) => root.querySelector(q), app = $('#app'), toast = $('#toast'), dialog = $('#detail');
const rooms = $('meta[name=rooms]')?.content !== 'off';
const invite = rooms ? new URL(location.href).searchParams.get('room')?.toUpperCase() : null;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* the game works without it */ } } };
const ABOUT = { boxes: 'افتح مغلف لكل مركز. ما عجبك؟ عندك فرصة ثانية وحدة.', auction: 'كل واحد وياه 100 مليون، وتزايدون على نفس اللاعب.', trap: 'اللاعب اللي تثبّته يروح لتشكيلة خصمك.', guess: 'خمس ألغاز، وكل غلطة تكشف تلميح.', teams: 'اختار نادي أو منتخب، ويطلعلك لاعب منه.' };
const ART = { boxes: '<path d="M12 9l5-4 5 4 5-4 5 4v34l-5 4-5-4-5 4-5-4z" transform="rotate(-8 24 26)" fill="#d91a55"/><path d="M26 11l5-4 5 4 5-4 5 4v32l-5 4-5-4-5 4-5-4z" transform="rotate(7 36 26)" fill="#a50f3f"/>', auction: '<circle cx="19" cy="34" r="13" fill="#ffd60a" stroke="#2b0b20" stroke-width="2.5"/><circle cx="34" cy="20" r="13" fill="#ffd60a" stroke="#2b0b20" stroke-width="2.5"/><path d="M34 13v14M30 17h6.500M31 23h7" stroke="#2b0b20" stroke-width="2.500"/>', trap: '<path d="M6 32h30l-8-8M46 18H16l8 8" fill="none" stroke="#d91a55" stroke-width="6" stroke-linejoin="round"/>', guess: '<circle cx="26" cy="17" r="10" fill="#2b0b20"/><path d="M6 47c1-14 9-18 20-18s19 4 20 18z" fill="#2b0b20"/><path d="M23 14c0-4 7-4 6 0-.5 2-3 2-3 5M26 22v.5" stroke="#ffd60a" stroke-width="2.500" fill="none" stroke-linecap="round"/>', teams: '<path d="M8 8h36v20c0 10-10 15-18 19C18 43 8 38 8 28z" fill="#1f4fd8"/><path d="M20 7h12v37l-6 3-6-3z" fill="#fff"/>' };
const POWER = { shield: 'كارت حماية', steal: 'كارت سرقة' };
const RIVALS = { bot: 'الكمبيوتر', friend: 'صديق على هذا الجهاز', ...(rooms ? { online: 'صديق أونلاين' } : {}) };

let all = [], state = null, versus = 'bot', room = null, target = null, busy = false, shown = 0, timer = null, look = null, heldFocus = false, lastCard = '', say = null;
let setup = { format: 'boxes', mode: 'mixed', rival: 'bot', a: '', b: '', ...store.get('fd:setup') }; if (!RIVALS[setup.rival]) setup.rival = 'bot';
const tell = text => { toast.textContent = text; clearTimeout(say); say = setTimeout(() => { toast.textContent = ''; }, 3500); };
const button = (act, label, cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${label}</button>`;
const DEFAULT = 'إنت', isYou = i => state.players[i]?.name === DEFAULT;
const mine = () => room ? room.seat === state.turn : versus !== 'bot' || state.turn === 0;
const saveGame = () => { if (!room) store.set('fd:game', state && state.phase !== 'finished' ? { state, versus } : null); };

/* ---------- start page ---------- */
function home() {
  const old = !state && store.get('fd:game'), options = (name, list, chosen, body) => Object.entries(list).map(([k, v]) => `<label><input type="radio" name="${name}" value="${k}" ${k === chosen ? 'checked' : ''}><span>${body ? body(k, v) : v}</span></label>`).join('');
  const heroes = ['Kylian Mbappé', 'Mohamed Salah', 'Lamine Yamal'].map(n => all.find(p => p.name === n)).filter(Boolean);
  if (invite && !room) { app.innerHTML = `<section class="cover invited"><div class="wrap"><form id="new"><h1>صاحبك ينتظرك!</h1><label class="field">اسمك<input name="a" maxlength="20" autocomplete="nickname" value="${safe(setup.a)}"></label><button class="btn go">ادخل للمباراة</button><p id="wait" role="status"></p><a href="./">أو العب مباراة ثانية</a></form></div></section>`; return; }
  app.innerHTML = `<section class="cover"><div class="wrap"><div><h1>صفقة الكرة</h1><p>افتح المغلفات، كوّن تشكيلتك، والعب المباراة ضد خصمك.</p><div class="row">${state || old ? button('resume', 'كمّل مباراتك', 'go') : ''}${rooms ? button('world', 'العب ويه شخص عشوائي', state || old ? '' : 'go') : ''}${invite ? '' : `<button class="btn" form="new">ابدأ مباراة</button>${rooms ? button('online', 'العب ويه صديق أونلاين') : ''}`}</div>${rooms && !room && store.get('fd:last') ? `<a class="back" href="?room=${safe(store.get('fd:last'))}#play">ارجع لمباراتك الأونلاين</a>` : ''}</div><div class="fan">${heroes.map(p => sticker(p)).join('')}</div></div></section>
  <form id="new" class="wrap setup">
  <fieldset><legend>شلون تريد تلعب؟</legend><div class="pick">${options('format', FORMATS, setup.format, (k, v) => `<svg viewBox="0 0 52 52" aria-hidden="true">${ART[k]}</svg><b>${v}</b><small>${ABOUT[k]}</small>`)}</div></fieldset>
  <fieldset id="modes" ${setup.format === 'teams' ? 'hidden' : ''}><legend>منو اللاعبين؟</legend><div class="pills">${options('mode', MODES, setup.mode)}</div></fieldset>
  <fieldset><legend>ضد منو؟</legend><div class="pills">${options('rival', RIVALS, setup.rival)}</div><div class="names"><label class="field">اسمك<input name="a" maxlength="20" autocomplete="nickname" value="${safe(setup.a)}"></label><label class="field" id="other" ${setup.rival === 'friend' ? '' : 'hidden'}>اسم صاحبك<input name="b" maxlength="20" value="${safe(setup.b)}"></label></div><button class="btn go">ابدأ اللعب</button></fieldset></form>`;
}

/* ---------- match ---------- */
function squad(i, view) {
  const p = state.players[i], me = i === state.turn, full = p.lineup.every(Boolean);
  const gives = state.phase === 'steal' && target !== null && mine(), foe = state.players[1 - i];
  const after = j => { const lineup = [...p.lineup]; lineup[j] = foe.lineup[target]; return strength({ lineup }).all.toFixed(1); };
  const slot = j => {
    const x = p.lineup[j], place = POSITIONS[j][0], shielded = p.shielded.includes(j);
    if (!x) return `<div class="slot empty"><span class="disc">${place}</span></div>`;
    const out = !suits(x, place), last = x.name.split(' ').at(-1), short = x.name.length > 8 && last.length > 2 ? last : x.name;
    const body = `<span class="r">${out ? effective(x, j) : safe(x.rating)}</span>${shielded ? '<span class="safe" title="محمي">🛡️</span>' : ''}<span class="disc">${face(x)}</span><span class="n"><bdi>${safe(short)}</bdi></span>${out ? '<span class="out">خارج مركزه</span>' : ''}${gives && me && !shielded ? `<span class="after">القوة ${after(j)}</span>` : ''}`;
    const act = mine() && !shielded ? state.phase === 'shield' ? me && 'protect' : state.phase === 'steal' && (me ? target !== null && 'give' : 'target') : '';
    return act ? `<button type="button" class="slot${act === 'target' && target === j ? ' chosen' : ''}" data-act="${act}" data-i="${j}" aria-label="${safe(x.name)}، ${safe(x.rating)}">${body}</button>` : `<div class="slot" title="${safe(x.name)}">${body}</div>`;
  };
  const note = full ? 'القوة ' + strength(p).all.toFixed(1) : state.format === 'auction' ? safe(p.balance) + ' مليون' : p.cards.map(c => POWER[c] ?? '').join('، ') || p.lineup.filter(Boolean).length + ' من 11';
  return `<section class="squad${i ? ' b' : ''}${view === i ? '' : ' off'}"><header><h3>${safe(p.name)}</h3><span class="num">${note}</span></header><div class="field-lines">${[[9, 8, 7], [4, 5, 6], [3, 1, 2, 0], [10]].map(l => `<div class="line">${l.map(slot).join('')}</div>`).join('')}</div></section>`;
}
function lastMove() {
  const l = state.last; if (!l) return '';
  const who = i => safe(state.players[i]?.name), name = p => `<b><bdi>${safe(p?.name)}</bdi></b> (${safe(p?.rating)})`;
  const took = i => isYou(i) ? 'إنت أخذت' : who(i) + ' أخذ';
  const text = { deal: () => `${name(l.player)} راح ${isYou(l.to) ? 'لتشكيلتك' : 'لتشكيلة ' + who(l.to)}${l.card ? `، و${took(l.by)} ${POWER[l.card] ?? ''}` : ''}.`, reject: () => isYou(l.by) ? `رفضت ${name(l.player)}.` : `${who(l.by)} رفض ${name(l.player)} ويفتح غيره.`, sold: () => `${isYou(l.by) ? 'اشتريت' : who(l.by) + ' اشترى'} ${name(l.player)} بـ ${safe(l.price)} مليون، و${took(1 - l.by)} ${name(l.other)} مجاناً.`, steal: () => `${isYou(l.by) ? 'سرقت' : who(l.by) + ' سرق'} ${name(l.player)} ${isYou(l.by) ? 'وانطيت' : 'وانطى'} ${name(l.other)}.`, riddle: () => `اللاعب كان ${name(l.player)}. ${l.by === null ? 'محد عرفه.' : isYou(l.by) ? 'النقطة إلك.' : `النقطة راحت لـ ${who(l.by)}.`}` }[l.text];
  return text ? `<p class="last">${l.player ? `<span class="disc">${face(l.player)}</span>` : ''}<span>${text()}</span></p>` : '';
}
const won = i => isYou(i) ? 'فزت!' : 'الفايز ' + safe(state.players[i]?.name);
const score = v => `<div class="score"><span>${safe(state.players[0].name)}</span><b class="num">${safe(v[1])}–${safe(v[0])}</b><span>${safe(state.players[1].name)}</span></div>`;
const again = () => state.random ? `<div class="row" style="justify-content:center">${button('world', 'خصم جديد', 'go')}<a class="btn" href="#home" data-act="leave">اطلع</a></div>` : `<div class="row" style="justify-content:center">${room?.seat ? `<p>ننتظر ${safe(state.players[0].name)} يبدي مباراة ثانية.</p>` : button('rematch', 'العب مرة ثانية', 'go')}<a class="btn" href="#home" data-act="leave">غيّر اللعبة</a></div>`;
function matchView() {
  const m = state.match, over = shown > m.events.length, seen = m.events.slice(0, shown), goals = [0, 1].map(t => seen.filter(e => e.team === t && e.kind === 'goal').length);
  const text = { goal: 'هدف!', save: 'الحارس يتصدى لتسديدة', miss: 'فرصة ضايعة من', post: 'بالقائم من' };
  const hits = [0, 1].map(t => seen.filter(e => e.team === t && e.kind === 'goal').map(e => `<bdi>${safe(e.player)}</bdi> <bdo dir="ltr">${safe(e.minute)}′</bdo>`).join('<br>'));
  return `<div class="final"><h2>${over ? won(m.winner) : 'المباراة شغالة'}</h2>${score(over ? m.goals : goals)}<div class="hits"><p>${hits[0]}</p><p>${hits[1]}</p></div>${over && m.penalties ? `<p>انحسمت بركلات الترجيح <b><bdo dir="ltr">${safe(m.penalties[1])}–${safe(m.penalties[0])}</bdo></b></p>` : ''}</div>${over ? again() : button('result', 'شوف النتيجة')}
  <ol class="events">${[...seen].reverse().map(e => `<li class="${e.kind === 'goal' ? 'goal' : ''}"><time>${safe(e.minute)}′</time><span>${text[e.kind] ?? ''} <bdi>${safe(e.player)}</bdi>، ${safe(state.players[e.team]?.name)}</span></li>`).join('')}</ol>`;
}
function guessView() {
  const x = state.secret, clues = [['المركز', PLACE[x.positions[0]] ?? x.positions[0]], ['الدوري', LEAGUES[x.league] ?? x.league], ['المنتخب', x.nation + ' ' + flag(x.nation)], ['التقييم', x.rating], ['النادي', x.club], ['أول حرف', [...x.name][0]]];
  return `<ul class="clues">${clues.map(([k, v], i) => i < state.clues ? `<li><span>${k}</span><b><bdi>${safe(v)}</bdi></b></li>` : `<li class="shut"><span>${k}</span><span>مخفي</span></li>`).join('')}</ul>
  ${mine() ? `<form id="guess" class="guess"><input class="text" id="guess-name" name="text" list="known" required maxlength="60" autocomplete="off" aria-label="اسم اللاعب" placeholder="مثلاً Salah أو محمد صلاح"><button class="btn go">خمّن</button><datalist id="known"></datalist></form>` : ''}${state.guesses.length ? `<p class="last">مو هذول: ${state.guesses.map(g => `<bdi>${safe(g.text)}</bdi>`).join('، ')}</p>` : ''}`;
}
// The invitation stays above the match until the friend is in; the first move does not have to wait for them.
function invitation() {
  if (!room || room.seat || room.full || state.random) return '';
  return `<section class="invitation" aria-label="دعوة صاحبك"><div><b>دز الرابط لصاحبك</b><span>${mine() ? 'العب دورك هسه، وهو يكمّل لما يدخل.' : 'هسه دوره. ننتظره يفتح الرابط ويدخل.'}</span></div><input id="link" class="text" readonly dir="ltr" aria-label="رابط الدعوة" value="${safe(location.origin + location.pathname + '?room=' + room.code)}"><div class="row">${navigator.share ? button('share', 'دز الرابط', 'go small') : ''}${button('copy', 'انسخ الرابط', navigator.share ? 'small' : 'go small')}</div></section>`;
}
function stage() {
  const s = state, p = s.players[s.turn], foe = s.players[1 - s.turn], active = mine();
  const time = s.random && s.phase !== 'finished' ? '<p id="clock" class="clock" aria-live="off"></p>' : '';
  const turn = `${time}<span class="turn${s.turn ? ' b' : ''}">${active && (room || versus === 'bot' || isYou(s.turn)) ? 'دورك' : 'دور ' + safe(p.name)}</span>`;
  if (s.phase === 'finished' && s.match) return matchView();
  if (s.phase === 'finished') { const [a, b] = s.players.map(x => x.score); return `<h2>${a === b ? 'تعادل' : won(a > b ? 0 : 1)}</h2>${score([a, b])}${lastMove()}${again()}`; }
  if (s.phase === 'guess') return `${turn}<h2>اللغز ${s.round + 1} من 5</h2>${score(s.players.map(x => x.score))}${guessView()}${lastMove()}`;
  if (s.phase === 'kickoff') return `<h2>التشكيلتين جاهزة</h2><p>قوة التشكيلة</p>${score(s.players.map(x => strength(x).all.toFixed(0)))}${active ? button('kickoff', 'ابدأ المباراة', 'go') : `<p>بانتظار ${safe(p.name)} يبدي المباراة.</p>`}${lastMove()}`;
  if (s.phase === 'shield') return `${turn}<h2>احمِ لاعب من السرقة</h2><p>${active ? 'اضغط على لاعب من تشكيلتك.' : 'خصمك يختار لاعب يحميه.'}</p>${active ? button('skip', 'ما أريد أحمي') : ''}${lastMove()}`;
  if (s.phase === 'steal') return `${turn}<h2>${target === null || !active ? 'وقت السرقة' : 'منو تنطيه بداله؟'}</h2><p>${!active ? 'خصمك يفكر منو يسرق.' : target === null ? `اضغط على اللاعب اللي تريده من تشكيلة ${safe(foe.name)}.` : `راح تاخذ <b><bdi>${safe(foe.lineup[target]?.name)}</bdi></b>. اختار لاعب من تشكيلتك. اللاعب خارج مركزه ينقص 12 نقطة.`}</p>${active && target !== null ? button('retarget', 'غيّر اختيارك') : ''}${active ? button('skip', 'ما أريد أسرق') : ''}${lastMove()}`;
  const place = POSITIONS[s.round], head = `${turn}<h2>${place[1]}</h2><div class="track" role="img" aria-label="المركز ${s.round + 1} من 11">${POSITIONS.map((_, i) => `<i class="${i < s.round ? 'on' : i === s.round ? 'now' : ''}"></i>`).join('')}</div>`;
  if (s.phase === 'auction') {
    const broke = !p.balance && !foe.balance, bid = s.price + 1, jump = [1, 5, 10].filter(n => s.price + n <= p.balance);
    return `${head}${sticker(s.offer, { big: true, place: place[0] })}<p>${s.price ? `أعلى عرض <b class="num">${safe(s.price)} مليون</b> ${s.players.indexOf(foe) >= 0 && isYou(1 - s.turn) ? 'منك' : 'من ' + safe(foe.name)}` : broke ? 'خلصت فلوس الاثنين.' : 'محد زايد بعد.'}</p><p class="purse">${s.players.map(x => `<span>${x.name === DEFAULT ? 'رصيدك' : safe(x.name)} <b class="num">${safe(x.balance)}</b></span>`).join('')}</p>${!active ? '' : broke ? button('free', 'كمّل بلا مزايدة', 'go')
      : `<div class="bid">${jump.map(n => button('bid', `${s.price + n} مليون`, n === 1 ? 'go' : '', `data-i="${s.price + n}"`)).join('')}</div><form id="bid" class="bid"><input class="text" id="bid-amount" name="amount" type="number" inputmode="numeric" min="${bid}" max="${p.balance}" value="${Math.min(p.balance, bid + 1)}" required aria-label="عرض ثاني بالمليون"><button class="btn">زايد بهذا المبلغ</button>${s.price ? button('withdraw', 'انسحب') : ''}</form>${s.price ? '<p class="last">إذا تنسحب تاخذ لاعب عشوائي مجاناً.</p>' : ''}`}${lastMove()}`;
  }
  if (s.opened !== null) { const { player, card } = s.boxes[s.opened];
    return `${head}${sticker(player, { big: true, place: place[0] })}${card ? `<p class="power">وياه ${POWER[card] ?? ''}. ${p.cards.length < 3 ? 'ثبّت اللاعب حتى تاخذه.' : 'بس عندك ثلاث كروت، وهذا الحد.'}</p>` : ''}${active ? `<div class="row" style="justify-content:center">${button('deal', s.format === 'trap' ? 'انطيه لخصمك' : 'ثبّت اللاعب', 'go')}${button('reject', 'افتح غيره')}</div>` : '<p>خصمك يقرر.</p>'}`; }
  const sides = s.format === 'teams';
  return `${head}<p>${!active ? 'خصمك يختار.' : s.declined !== null ? 'هذي فرصتك الأخيرة، واللاعب يتثبت مباشرة.' : sides ? 'اختار نادي أو منتخب.' : s.format === 'trap' ? `افتح مغلف. اللاعب يروح لـ ${safe(foe.name)}.` : 'اختار مغلف وافتحه.'}</p>
  <div class="packs${sides ? ' sides' : ''}">${s.boxes.map((b, i) => `<button type="button" class="${sides ? 'side' : 'pack'}${i === s.declined ? ' gone' : ''}" data-act="open" data-i="${i}" ${active && i !== s.declined ? '' : 'disabled'} ${sides ? '' : `aria-label="مغلف ${i + 1}"`}>${sides ? `${b.kind === 'منتخب' && flag(b.label) ? `<i>${flag(b.label)}</i>` : ''}<bdi>${safe(b.label)}</bdi><small>${safe(b.kind)}</small>` : `<span>${i + 1}</span>`}</button>`).join('')}</div>${lastMove()}`;
}
function match() {
  const s = state, plain = s.format === 'guess';
  const auto = s.phase === 'steal' ? (target === null ? 1 - s.turn : s.turn) : s.format === 'trap' && s.phase !== 'shield' ? 1 - s.turn : s.turn, view = look ?? auto;
  const focus = app.contains(document.activeElement) ? document.activeElement.dataset.act : null;
  app.innerHTML = `${room && !room.linked ? '<p class="wrap offline" role="status">جاري الاتصال…</p>' : ''}<div class="wrap">${invitation()}</div><div class="wrap table${plain ? ' only' : ''}">${plain ? '' : squad(0, view)}<section class="stage" aria-live="polite">${stage()}</section>${plain ? '' : squad(1, view)}${plain ? '' : `<div class="tabs">${s.players.map((p, i) => `<button type="button" data-act="look" data-i="${i}" aria-pressed="${view === i}">${safe(p.name)}</button>`).join('')}</div>`}</div>`;
  tick(); const big = $('.sticker.big', app), key = big ? s.round + $('.who b', big).textContent : ''; if (big && key !== lastCard) big.classList.add('fresh'); lastCard = key;
  if (focus || heldFocus) { const next = $('.stage .btn.go', app) ?? $('.stage button:not(:disabled)', app), title = $('.stage h2', app); heldFocus = !next; if (title) title.tabIndex = -1; (next ?? title)?.focus({ preventScroll: true }); }
  if (timer) return;
  if (s.phase === 'finished' && s.match && shown <= s.match.events.length) timer = setTimeout(() => { timer = null; shown++; route(); }, 750);
  else if (!room && versus === 'bot' && s.turn === 1 && s.phase !== 'finished') timer = setTimeout(() => {
    timer = null; if (state !== s) return;
    state = play(s, botMove(s, pool(all, s.mode).filter(p => p.rating >= 82).map(p => p.name)), all); look = null; saveGame(); route();
  }, s.phase === 'decide' ? 1500 : 1000);
}

/* ---------- album ---------- */
const wanted = { page: 1, sort: 'rating' }; let page = [], wait, lists;
function album() {
  lists ??= filters(all);
  const pick = (name, label, values, show = v => v) => `<label class="field extra">${label}<select name="${name}" id="f-${name}"><option value="">الكل</option>${values.map(v => `<option value="${safe(v)}" ${wanted[name] === v ? 'selected' : ''}>${safe(show(v))}</option>`).join('')}</select></label>`;
  const sorts = { rating: 'التقييم', pace: 'السرعة', shooting: 'التسديد', passing: 'التمرير', dribbling: 'المراوغة', defending: 'الدفاع', physical: 'البدنية', name: 'الاسم' };
  app.innerHTML = `<div class="wrap"><div class="album-top"><h1>ألبوم اللاعبين</h1><form id="filters" class="filters"><label class="field wide">دوّر على لاعب<input type="search" id="f-q" name="q" autocomplete="off" placeholder="Salah أو محمد صلاح" value="${safe(wanted.q)}"></label>${pick('position', 'المركز', lists.positions, v => PLACE[v] ?? v)}${pick('league', 'الدوري', lists.leagues, v => LEAGUES[v] ?? v)}${pick('club', 'النادي', lists.clubs)}${pick('nation', 'المنتخب', lists.nations)}
  <label class="field extra">رتّب حسب<select name="sort" id="f-sort">${Object.entries(sorts).map(([k, v]) => `<option value="${k}" ${wanted.sort === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></form><div class="row"><b id="count" role="status"></b><button type="button" class="btn small more" data-act="more">الفلاتر</button>${button('clear', 'امسح الفلاتر', 'small', 'id="clear"')}</div></div><section id="sheet" class="sheet" aria-label="اللاعبين"></section><nav class="pager" aria-label="الصفحات">${button('page', 'السابق', 'small', 'data-i="-1" id="back"')}<span id="where" class="num"></span>${button('page', 'التالي', 'small', 'data-i="1" id="next"')}</nav></div>`;
  fill();
}
function fill() {
  const r = search(all, new URLSearchParams(Object.entries(wanted).filter(x => x[1]))); page = r.players;
  $('#count').textContent = r.total ? r.total.toLocaleString('en') + ' لاعب' : isArabic(wanted.q ?? '') ? 'ما لقيناه بالعربي. اكتب الاسم بالإنكليزي، مثل Salah.' : 'ماكو لاعب بهاي المواصفات. امسح الفلاتر وجرّب مرة ثانية.';
  $('#clear').hidden = !['q', 'position', 'league', 'club', 'nation'].some(k => wanted[k]);
  $('#sheet').innerHTML = page.map((p, i) => sticker(p, { tag: 'button', attrs: `type="button" data-act="about" data-i="${i}"` })).join('');
  $('.pager').hidden = r.pages < 2; $('#where').textContent = `صفحة ${r.page} من ${r.pages}`; $('#back').disabled = r.page <= 1; $('#next').disabled = r.page >= r.pages;
}
function about(p) {
  const stars = n => n ? n + ' من 5' : '';
  const info = [['المراكز', p.positions.map(x => PLACE[x] ?? x).join('، ')], ['النادي', p.club], ['الدوري', LEAGUES[p.league] ?? p.league], ['المنتخب', p.nation], ['العمر', p.age && p.age + ' سنة'], ['الطول', p.height && parseInt(p.height) + ' سم'], ['القدم', { Right: 'اليمين', Left: 'اليسار' }[p.foot]], ['القدم الضعيفة', stars(p.weakFoot)], ['المهارات', stars(p.skillMoves)]].filter(x => x[1]);
  const f = photos[p.id];
  dialog.innerHTML = `<div class="about"><div>${sticker(p, { big: true })}</div><div><h2 id="who-name"><bdi>${safe(p.name)}</bdi></h2>${statsOf(p).filter(s => s[1] !== null).map(([k, v]) => `<div class="stat"><span>${k}</span><i style="--v:${Number(v)}%"></i><b class="num">${Number(v)}</b></div>`).join('')}<dl>${info.map(([k, v]) => `<dt>${k}</dt><dd><bdi>${safe(v)}</bdi></dd>`).join('')}</dl>${p.estimated ? '<p class="soft">هذا التقييم تقديري وخاص باللعبة.</p>' : ''}${f ? `<p class="soft" style="font-size:.8125rem">الصورة: <bdi>${safe(f[1] || 'ويكيميديا كومنز')}</bdi>، <a href="${safe(link(f[3]))}" target="_blank" rel="noopener">${safe(f[2])}</a></p>` : ''}<form method="dialog" style="margin-top:14px"><button class="btn">إغلاق</button></form></div></div>`;
  dialog.showModal();
}
const link = u => String(u).startsWith('https://') ? u : '#';
function credits() {
  const names = new Map(all.map(p => [p.id, p.name]));
  app.innerHTML = `<div class="wrap credits"><h1>المصورين والتراخيص</h1><p>كل الصور من ويكيميديا كومنز، وصغّرناها وتظهر مقصوصة. اضغط على الترخيص حتى تشوف الصورة الأصلية.</p><ul>${Object.entries(photos).map(([id, f]) => `<li><b><bdi>${safe(names.get(id))}</bdi></b>: <bdi>${safe(f[1] || 'غير مذكور')}</bdi>، <a href="${safe(link(f[3]))}" target="_blank" rel="noopener">${safe(f[2])}</a></li>`).join('')}</ul></div>`;
}

/* ---------- rooms and moves ---------- */
const call = (method, code, body) => send(method, code, body, room?.token);
// The seat in a room: kept per tab, and also for later visits unless another tab of this browser already plays the other side.
const seat = {
  second: false, save(code, token) { sessionStorage.setItem('fd:room:' + code, token); store.set((this.second ? 'fd:room2:' : 'fd:room:') + code, token); },
  async find(code) { const own = sessionStorage.getItem('fd:room:' + code); this.second = await elsewhere(code); return own || store.get((this.second ? 'fd:room2:' : 'fd:room:') + code); } };
function accept(d) { room = { code: d.code, seat: d.seat, version: d.version, token: d.token ?? room?.token, full: d.full, linked: d.linked, names: d.state.players.map(p => p.name) };
  seat.save(d.code, room.token); store.set('fd:last', d.state.phase === 'finished' ? null : d.code);
  if (d.version !== clock.version || d.full !== clock.full || d.code !== clock.code) clock = { code: d.code, version: d.version, full: d.full, at: Date.now() };
  state = d.state; state.players.forEach((p, i) => { if (state.random) p.name = plainName(p.name); p.name ||= i === d.seat ? DEFAULT : state.random ? 'خصمك' : 'صاحبك'; }); // a player without a name is "you" on their own screen only
}
// Strangers see each other's names: letters only, so that nobody can send a link or a number.
const plainName = n => String(n ?? '').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const push = (next, cover) => { const s = structuredClone(next); s.players.forEach((p, i) => { p.name = room.names[i]; }); if (s.random) { s.away = [...(s.away ?? [false, false])]; s.away[cover ? 1 - room.seat : room.seat] = !!cover; } return call('PUT', room.code, { version: room.version, state: s, cover }); };
// Between strangers every move has a time limit. When it runs out the computer moves for the missing player.
const LIMIT = 45; let clock = { at: 0 };
async function tick() {
  if (!room || !state?.random || !room.full || state.phase === 'finished' || busy) return;
  const left = LIMIT - Math.floor((Date.now() - clock.at) / 1000), gone = state.away?.[state.turn], me = mine(), box = $('#clock');
  if (box) box.textContent = me ? (left > 0 ? `باقي ${left} ثانية` : 'خلص وقتك. الكمبيوتر يلعب بدالك.') : gone ? 'خصمك طلع. الكمبيوتر يكمّل بداله.' : left > 0 ? `باقي لخصمك ${left} ثانية` : 'خصمك تأخر. الكمبيوتر يلعب بداله.';
  if (me || left > (gone ? LIMIT - 2 : -2)) return;
  busy = true;
  try { accept(await push(play(state, botMove(state, pool(all, state.mode).map(p => p.name)), all), true)); target = null; look = null; if (location.hash === '#play') route(); } catch { clock.at += 3000; } finally { busy = false; }
}
async function move(action) {
  if (busy || !state) return; busy = true;
  try {
    if (!mine()) throw Error('مو دورك هسه.');
    const next = play(state, action, all);
    if (room) accept(await push(next)); else state = next;
    const moved = ['protect', 'steal', 'skip'].includes(action.type); target = null; look = ['deal', 'open'].includes(action.type) && versus === 'bot' && next.turn === 1 && next.phase === 'pick' ? (next.format === 'trap' ? 1 : 0) : null; saveGame(); route(); if (moved) up();
  } catch (e) { tell(e.message); } finally { busy = false; }
}
let lost = 0, polling = false;
async function poll() {
  if (!room || busy || polling || !state) return;
  polling = true;
  try {
    const { code, version, full, linked } = room, d = await call('GET', code); if (busy || room?.code !== code) return;
    if (d.version > version || d.full !== full || d.linked !== linked) { const moved = d.version > version, over = state.phase === 'finished'; if (d.full && !full && !d.seat && !state.random) tell(d.state.players[1].name + ' دخل للمباراة.'); accept(d); if (moved) { target = null; look = null; if (over) reset(); } if (location.hash === '#play') route(); }
    lost = 0;
  } catch (e) { if (e.status || ++lost === 3) tell(e.message); } finally { polling = false; }
}
const up = () => $('.stage')?.scrollIntoView({ block: 'start' });
function reset() { clearTimeout(timer); timer = null; shown = 0; target = null; look = null; }
function ask() {
  dialog.innerHTML = `<div class="ask"><h2 id="who-name">عندك مباراة ما خلصت</h2><p>إذا تبدي وحدة جديدة، تنحذف القديمة.</p><div class="row">${button('resume', 'كمّل القديمة', 'go')}${button('fresh', 'ابدأ جديدة')}</div></div>`; dialog.showModal();
}
function lobby() {
  const games = Object.entries(FORMATS).map(([k, v]) => `<option value="${k}" ${setup.format === k ? 'selected' : ''}>${v}</option>`).join('');
  dialog.innerHTML = `<div class="ask"><h2 id="who-name">العب أونلاين</h2><form id="open" class="lobby"><label class="field">اسمك<input name="a" maxlength="20" autocomplete="nickname" value="${safe(setup.a)}"></label><label class="field">اللعبة<select name="format">${games}</select></label><button class="btn go">سوّي غرفة</button></form><form id="enter" class="lobby"><label class="field">عندك رابط من صاحبك؟<input name="link" autocomplete="off" required placeholder="الصق الرابط هنا"></label><button class="btn">ادخل للغرفة</button></form></div>`; dialog.showModal();
}
let hunt = null;
function world() {
  const games = Object.entries(FORMATS).map(([k, v]) => `<option value="${k}" ${setup.format === k ? 'selected' : ''}>${v}</option>`).join('');
  dialog.innerHTML = `<div class="ask"><h2 id="who-name">العب ويه شخص عشوائي</h2><form id="find" class="lobby"><label class="field">اسمك<input name="a" maxlength="14" autocomplete="nickname" value="${safe(plainName(setup.a))}"></label><p class="soft">خصمك شخص ما تعرفه، ويشوف اسمك. اكتب لقب مو اسمك الكامل.</p><label class="field">اللعبة<select name="format">${games}</select></label><p class="soft">إذا خصمك ينتظر قبلك، تلعبون لعبته.</p><button class="btn go">دوّر على خصم</button></form></div>`; dialog.showModal();
}
async function find() {
  hunt?.abort(); const mine = hunt = new AbortController(), signal = mine.signal, since = Date.now(); 
  dialog.innerHTML = `<div class="ask seeking"><h2 id="who-name">ندوّر على خصم</h2><div class="balls" aria-hidden="true"><i></i><i></i><i></i></div><p id="seek" role="status">خلي الصفحة مفتوحة.</p><div class="row" id="seek-more">${button('stop', 'إلغاء')}</div></div>`; if (!dialog.open) dialog.showModal();
  const slow = setTimeout(() => { $('#seek').textContent = 'ماكو أحد ينتظر هسه. نستمر ندوّر، أو العب ضد الكمبيوتر.'; $('#seek-more').insertAdjacentHTML('afterbegin', button('solo', 'العب ضد الكمبيوتر', 'go')); }, 25000);
  const name = plainName(setup.a); reset(); room = null; versus = 'online';
  const enter = d => { accept(d); history.replaceState(null, '', location.pathname + '?room=' + d.code); };
  try {
    const found = await seek({ signal,
      make: async () => {
        const fresh = play(create(setup.format, setup.mode, [name, '']), { type: 'start' }, all); fresh.random = true; const d = await send('POST', '', { state: fresh });
        return { code: d.code, joined: async () => { for (const end = Date.now() + 12000; Date.now() < end && !signal.aborted;) { const now = await send('GET', d.code, null, d.token); if (now.full) { enter({ ...now, token: d.token }); return true; } await new Promise(ok => setTimeout(ok, 500)); } return false; } };
      },
      join: async code => { try { const d = await send('POST', code, { name }); if (!d.state.random || signal.aborted) return false; enter(d); return true; } catch { return false; } } });
    if (!found) return;
    clock.at = Date.now(); dialog.close(); go('#play'); tell(`لقينا خصم: ${state.players[1 - room.seat].name}`);
  } catch (e) { dialog.close(); tell(e.message); } finally { clearTimeout(slow); if (hunt === mine) hunt = null; }
}
dialog.addEventListener('close', () => { hunt?.abort(); });
dialog.addEventListener('submit', async e => {
  e.preventDefault(); const f = new FormData(e.target), b = e.target.querySelector('.btn');
  if (e.target.id === 'enter') { const code = String(f.get('link')).toUpperCase().match(/(?:ROOM=|^\s*)((?:[A-HJ-NP-Z2-9]{10}|[A-HJ-NP-Z2-9]{6}))(?![A-Z0-9])/)?.[1]; if (code) location.href = location.pathname + '?room=' + code; else tell('الرابط مو كامل. انسخه مرة ثانية من صاحبك.'); return; }
  if (e.target.id === 'find') { Object.assign(setup, { a: f.get('a'), format: f.get('format') }); store.set('fd:setup', setup); return find(); }
  if (busy) return; busy = true; b.disabled = true;
  Object.assign(setup, { a: f.get('a'), format: f.get('format'), rival: 'online' }); store.set('fd:setup', setup);
  try { await begin(); dialog.close(); } catch (err) { tell(err.message); } finally { busy = false; b.disabled = false; }
});
async function begin() {
  reset(); const { format, mode, rival } = setup, a = setup.a.trim() || 'إنت', b = rival === 'bot' ? 'الكمبيوتر' : setup.b.trim() || 'صاحبك';
  if (room) { room = null; history.replaceState(null, '', location.pathname); }
  versus = rival; const fresh = create(format, mode, rival === 'online' ? [setup.a.trim(), ''] : [a, b]);
  if (rival === 'online') { accept(await call('POST', '', { state: play(fresh, { type: 'start' }, all) })); history.replaceState(null, '', location.pathname + '?room=' + room.code); } else state = play(fresh, { type: 'start' }, all);
  saveGame(); go('#play');
}
async function rematch() { // the same room and the same friend
  if (busy) return; busy = true;
  try { accept(await push(play(create(state.format, state.mode, state.players.map(p => p.name)), { type: 'start' }, all))); reset(); go('#play'); } catch (e) { tell(e.message); } finally { busy = false; }
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; scrollTo(0, 0); }
function route() {
  const at = location.hash;
  for (const a of document.querySelectorAll('.top nav a')) a.toggleAttribute('aria-current', a.hash === (at === '#players' ? '#players' : '#home'));
  if (at === '#players') album(); else if (at === '#credits') credits(); else if (at === '#play' && state) match(); else { home(); }
}
addEventListener('hashchange', () => { scrollTo(0, 0); route(); });
app.addEventListener('input', e => {
  const { name, value, form } = e.target;
  if (form?.id === 'new') { setup[name] = value; store.set('fd:setup', setup); if (!invite) { $('#modes').hidden = setup.format === 'teams'; $('#other').hidden = setup.rival !== 'friend'; } }
  if (form?.id === 'filters') { wanted[name] = value; wanted.page = 1; clearTimeout(wait); wait = setTimeout(() => $('#sheet') && fill(), name === 'q' ? 180 : 0); }
  if (form?.id === 'guess') { const q = value.toLowerCase(); $('#known').innerHTML = q.length < 2 ? '' : pool(all, state.mode).filter(p => (isArabic(q) ? matchesArabic(p.name, q) : p.name.toLowerCase().includes(q))).slice(0, 8).map(p => `<option value="${safe(isArabic(q) ? arabic(p.name) : p.name)}">`).join(''); }
});
app.addEventListener('submit', async e => {
  e.preventDefault(); const f = new FormData(e.target);
  if (e.target.id === 'bid') return move({ type: 'bid', amount: Number(f.get('amount')) });
  if (e.target.id === 'guess') return move({ type: 'guess', text: f.get('text') });
  if (e.target.id !== 'new' || busy) return; busy = true;
  try {
    if (!invite || room) { if (setup.rival !== 'online' && (state && state.phase !== 'finished' || !state && store.get('fd:game'))) { ask(); return; } return await begin(); }
    const b = $('#new .go'), wait = $('#wait'); b.disabled = true; b.textContent = 'جاري الدخول…';
    const slow = setTimeout(() => { wait.textContent = 'بعدنا نحاول. خلي هاي الصفحة مفتوحة.'; }, 5000);
    try { accept(await call('POST', invite, { name: setup.a.trim() })); } catch (e) { b.disabled = false; b.textContent = 'ادخل للمباراة'; wait.textContent = e.message; throw e; } finally { clearTimeout(slow); }
    go('#play');
  } catch (err) { tell(err.message); } finally { busy = false; }
});
document.addEventListener('click', async e => {
  if (e.target === dialog) { if (!hunt) dialog.close(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, index = Number(b.dataset.i);
  if (dialog.contains(b)) dialog.close();
  if (act === 'online') return lobby(); if (act === 'world') return world(); if (act === 'stop') return;
  if (act === 'solo') { setup.rival = 'bot'; return begin().catch(err => tell(err.message)); }
  if (act === 'fresh') return begin().catch(err => tell(err.message));
  if (act === 'resume') { if (!state) { const old = store.get('fd:game'); if (!old) return home(); state = old.state; versus = old.versus; } go('#play'); }
  else if (act === 'rematch') { if (room) rematch(); else begin().catch(err => tell(err.message)); }
  else if (act === 'leave') { reset(); state = null; room = null; history.replaceState(null, '', location.pathname); }
  else if (act === 'look') { look = index; route(); } else if (act === 'target') { target = index; look = null; route(); up(); } else if (act === 'retarget') { target = null; look = null; route(); }
  else if (act === 'give') move({ type: 'steal', index: target, give: index }); else if (act === 'bid') move({ type: 'bid', amount: index });
  else if (act === 'result') { clearTimeout(timer); timer = null; shown = state.match.events.length + 1; route(); }
  else if (act === 'share') navigator.share({ title: 'صفقة الكرة', text: 'تعال نلعب صفقة الكرة', url: $('#link').value }).catch(() => {});
  else if (act === 'copy') { const link = $('#link'); try { await navigator.clipboard.writeText(link.value); tell('اننسخ الرابط.'); } catch { prompt('انسخ الرابط', link.value); } }
  else if (act === 'about') about(page[index]); else if (act === 'page') { wanted.page += index; fill(); scrollTo(0, 0); }
  else if (act === 'more') $('#filters').classList.toggle('open'); else if (act === 'clear') { for (const k of ['q', 'position', 'league', 'club', 'nation']) delete wanted[k]; wanted.page = 1; album(); }
  else move({ type: act, index });
});
try {
  const [list, faces] = await Promise.all(['players.json', 'faces.json'].map(f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(f); return r.json(); }))); all = list; Object.assign(photos, faces);
  const token = invite && await seat.find(invite); if (token) { room = { code: invite, token }; try { accept(await call('GET', invite)); history.replaceState(null, '', location.pathname + location.search + '#play'); } catch (e) { room = null; tell(e.message); } }
  if (location.hash === '#play' && !state) { const old = store.get('fd:game'); if (old) { state = old.state; versus = old.versus; } }
  route(); setInterval(() => { poll(); tick(); }, 1000);
} catch { app.innerHTML = '<p class="wrap" style="padding-block:40px">ما قدرنا نحمّل اللاعبين. حدّث الصفحة.</p>'; }
