{
const KEY = 'mhfq-seen', NAME = 'mhfq-name';
const $ = id => document.getElementById(id);
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// Works with an older config.js that has no SECONDS line.
const LIMIT = typeof SECONDS === 'number' ? SECONDS : 15;
const OUT = -1;               // recorded as the pick when time runs out
let ticking = 0;

// Count down on the current question. It uses the clock, not a count of ticks,
// so switching tabs doesn't pause it.
function startClock() {
  clearInterval(ticking);
  $('clock').hidden = !(LIMIT > 0);
  if (!(LIMIT > 0)) return;
  const end = performance.now() + LIMIT * 1000;
  const tick = () => {
    const left = Math.max(0, end - performance.now()) / 1000;
    $('sand').style.width = `${left / LIMIT * 100}%`;
    $('secs').textContent = Math.ceil(left);
    $('clock').className = left <= 2 ? 'low' : '';
    if (left <= 0) choose(OUT);
  };
  tick();
  ticking = setInterval(tick, 50);
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

// A random ID kept in this browser, so two people with the same name still
// count as two players.
let player = load('mhfq-player');
if (typeof player !== 'string' || !player) { player = newId(); store('mhfq-player', player); }

let S = null;                 // {game, ids: chosen questions, picks: answers so far, at: position}
let seen = load(KEY) || [];   // questions this player has already had
if (!Array.isArray(seen)) seen = [];

// Each question's number within its round, such as R1-Q5.
const counts = {};
const LABELS = QUESTIONS.map(([r]) => `R${r}-Q${counts[r] = (counts[r] || 0) + 1}`);

// Take n random questions from a group, skipping ones already seen until the
// group runs out.
function take(group, n) {
  let pool = group.filter(i => !seen.includes(i));
  if (pool.length < n) { seen = seen.filter(i => !group.includes(i)); pool = group.slice(); }
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  seen.push(...out);
  return out;
}
function draw() {
  const all = QUESTIONS.map((q, i) => i);
  const ids = PER_ROUND > 0
    ? [...new Set(QUESTIONS.map(q => q[0]))].flatMap(r => take(all.filter(i => QUESTIONS[i][0] === r), PER_ROUND))
    : take(all, TOTAL);
  store(KEY, seen);
  return ids;
}
const right = n => S.picks[n] === QUESTIONS[S.ids[n]][3];

function newGame() {
  S = {game: newId(), ids: draw(), picks: [], at: 0};
  scrollTo(0, 0);
  show();
}

function show() {
  const over = S.at >= S.ids.length;
  $('begin').hidden = true; $('play').hidden = over; $('end').hidden = !over;
  if (over) return finish();
  const [r, text, opts, ok] = QUESTIONS[S.ids[S.at]], pick = S.picks[S.at], answered = pick !== undefined;
  $('count').textContent = `Question ${S.at + 1} of ${S.ids.length}`;
  $('round').textContent = `Round ${r}`;
  $('pips').style.gridTemplateColumns = `repeat(${S.ids.length},minmax(0,1fr))`;
  $('pips').innerHTML = S.ids.map((_, n) => `<i class="${n < S.picks.length ? (right(n) ? 'y' : 'n') : n === S.at ? 'now' : ''}"></i>`).join('');
  $('q').textContent = text;
  $('opts').replaceChildren(...opts.map((o, n) => {
    const b = document.createElement('button'), k = document.createElement('b'), t = document.createElement('span'), m = document.createElement('span');
    k.textContent = 'ABCD'[n]; t.textContent = o; b.append(k, t, m);
    if (answered) {
      b.disabled = true;
      if (n === ok) { b.className = 'y'; m.textContent = 'Correct'; }
      else if (n === pick) { b.className = 'n'; m.textContent = 'Your pick'; }
    } else b.onclick = () => choose(n);
    return b;
  }));
  $('say').textContent = !answered ? '' : right(S.at) ? 'Correct!' : `${pick === OUT ? 'Time\'s up! ' : ''}The answer is ${'ABCD'[ok]}, ${opts[ok]}`;
  $('next').hidden = !answered;
  $('next').textContent = S.at === S.ids.length - 1 ? 'See your score' : 'Next question';
  (answered ? $('next') : $('q')).focus({preventScroll: !answered});
  if (!answered) startClock();
}
function choose(n) { if (S.picks.length === S.at) { clearInterval(ticking); S.picks.push(n); show(); } }

function finish() {
  const total = S.ids.length, wrong = S.ids.map((_, n) => n).filter(n => !right(n)), score = total - wrong.length;
  const verdict = PASS_MARK > 0 ? (score >= PASS_MARK ? 'You passed! ' : `You needed ${PASS_MARK} to pass. `) : '';
  $('score').textContent = `${score}/${total}`;
  $('line').textContent = verdict + (wrong.length ? 'Play again to get a different set.' : 'A perfect score!');
  $('missed').hidden = !wrong.length;
  $('miss').replaceChildren(...wrong.map(n => {
    const [, text, o, ok] = QUESTIONS[S.ids[n]], li = document.createElement('li'), a = document.createElement('strong'), y = document.createElement('span');
    a.textContent = o[ok]; y.textContent = S.picks[n] === OUT ? 'You ran out of time' : `You picked ${o[S.picks[n]]}`;
    li.append(text, document.createElement('br'), a, y); return li;
  }));
  scrollTo(0, 0); $('done').focus({preventScroll: true});
  save({
    game: S.game, player, name: $('name').value.trim(), score, total,
    result: PASS_MARK > 0 ? (score >= PASS_MARK ? 'Pass' : 'Fail') : '',
    answers: S.ids.map((id, n) => ({id: LABELS[id], question: QUESTIONS[id][1], picked: S.picks[n] === OUT ? 'Out of time' : QUESTIONS[id][2][S.picks[n]], correct: QUESTIONS[id][2][QUESTIONS[id][3]], right: right(n)}))
  });
}

// Show the average of every game played, on the start and score screens.
function showAverage(a) {
  if (!a || !(a.games > 0)) return;
  const size = PER_ROUND > 0 ? PER_ROUND * Object.keys(counts).length : TOTAL;
  const say = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const text = `Average for all players: ${(a.average * size).toFixed(1)} out of ${size} (${say(a.players, 'player')}, ${say(a.games, 'game')})`;
  document.querySelectorAll('.avg').forEach(p => { p.textContent = text; p.hidden = false; });
}

// Send one finished game to the Google Sheet. The game id lets the sheet
// ignore a repeat if "Try saving again" sends the same game twice.
async function save(data) {
  const mine = () => S.game === data.game && S.at >= S.ids.length;
  $('retrybox').hidden = true;
  if (!SCORE_URL) { $('saved').textContent = 'Score saving isn\'t set up yet.'; return; }
  $('saved').textContent = 'Saving your score...';
  try {
    // A plain text body is needed: Apps Script can't answer the browser's
    // extra check for JSON requests.
    const res = await fetch(SCORE_URL, {method: 'POST', body: JSON.stringify(data)});
    const back = await res.json();
    if (!back.ok) throw new Error('not saved');
    showAverage(back.stats);
    if (mine()) $('saved').textContent = 'Your score was saved.';
  } catch {
    if (!mine()) return;
    $('saved').textContent = 'Your score couldn\'t be saved.';
    $('retrybox').hidden = false;
    $('retry').onclick = () => save(data);
  }
}

$('name').value = load(NAME) || '';
if (SCORE_URL) fetch(SCORE_URL).then(r => r.json()).then(d => showAverage(d.stats)).catch(() => {});
$('begin').onsubmit = e => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (!name) { $('name').value = ''; $('name').reportValidity(); return; }
  store(NAME, name);
  newGame();
};
$('next').onclick = () => { S.at++; show(); };
$('again').onclick = newGame;
$('again').textContent = `Play again with ${PER_ROUND > 0 ? PER_ROUND * Object.keys(counts).length : TOTAL} new questions`;
addEventListener('keydown', e => {
  if (!S || e.ctrlKey || e.metaKey || e.altKey || S.at >= S.ids.length || e.key.length !== 1) return;
  const n = Math.max('abcd'.indexOf(e.key.toLowerCase()), '1234'.indexOf(e.key));
  if (n >= 0) choose(n);
});
}
