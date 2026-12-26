import {
  CONTENT, cleanCode, seedOf, randomCode, emblem, sameRound, puzzle, conflicts, isSolved, clock,
} from './core.js';

const app = document.getElementById('app');
const other = (seat) => (seat === 'left' ? 'right' : 'left');
const label = (seat) => (seat === 'left' ? 'Left seat' : 'Right seat');
const newSame = () => ({ round: 0, played: 0, right: 0, phase: 'start' });
const newRace = () => ({ round: 0, left: 0, right: 0, phase: 'start' });

/* ---------- storage: private windows can throw, and the games still work ---------- */
const load = (key) => { try { return JSON.parse(localStorage.getItem(`row:${key}`)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(`row:${key}`, JSON.stringify(value)); } catch { /* not kept */ } };

let game = null; // { code, seat: left | right | one, view: lobby | same | race, same, race }
let draft = { code: '', seat: 'left' };
let saved = 'saving'; // saving | ready | failed | unsupported
let wordShown = false;
let selected = null;
let timer = 0;

const keyOf = (g) => `${g.seat === 'one' ? 'one' : 'two'}:${CONTENT}:${seedOf(g.code)}`;
function save() {
  store(keyOf(game), game);
  store('last', { key: keyOf(game), code: game.code, seat: game.seat });
}
const seed = () => seedOf(game.code);
const one = () => game.seat === 'one';

/* ---------- the matching picture ---------- */
function half(side, place, seedText = seed()) {
  const { rings } = emblem(seedText, place);
  const x = side === 'left' ? 100 : 0;
  const sweep = side === 'left' ? 0 : 1;
  const quarters = rings.map(([top, bottom], i) => {
    const r = 100 - i * 25;
    const edge = side === 'left' ? 100 - r : r;
    return `<path fill="var(--c${top})" d="M${x} 100V${100 - r}A${r} ${r} 0 0 ${sweep} ${edge} 100z"/>`
      + `<path fill="var(--c${bottom})" d="M${x} 100V${100 + r}A${r} ${r} 0 0 ${1 - sweep} ${edge} 100z"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 200" aria-hidden="true">${quarters}</svg>`;
}

const sync = (place, text) => (one() ? '' : `
  <div class="sync" data-seat="${game.seat}">${half(game.seat, place)}
    <p class="small">${text}<br><strong>Match number ${emblem(seed(), place).number}</strong></p>
  </div>`);

const bar = (left) => `<div class="bar"><button class="link" data-act="lobby">Back to games</button>${left}</div>`;

const drift = (kind) => (one() ? '' : `
  <details class="small"><summary>Pictures don’t match?</summary>
    <div class="stack"><p>You may be on different rounds. This phone is on round ${game[kind].round + 1}. Change it until the numbers match.</p>
    <div class="pair"><button class="choice" data-act="shift" data-kind="${kind}" data-by="-1" ${game[kind].round ? '' : 'disabled'}>Round back</button>
    <button class="choice" data-act="shift" data-kind="${kind}" data-by="1">Round forward</button></div>
    <p>Still different? Check you both typed the same code. If you did, one phone has an older version of Row Games. Play on one phone instead.</p></div>
  </details>`);

/* ---------- screens ---------- */
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function savedNote() {
  const notes = {
    saving: ['Saving to this phone…', 'Stay online for a moment.'],
    ready: ['Saved. Ready for takeoff.', 'Everything works in airplane mode.'],
    failed: ['Not saved yet.', 'Connect to the internet, then <button class="link" data-act="retry">try saving again</button>.'],
    unsupported: ['This browser can’t save the games.', 'Open this page in Safari or Chrome, outside a private window.'],
  };
  let [title, detail] = notes[saved];
  if (saved === 'ready' && isApple && !isInstalled) {
    title = 'Saved in this browser. One more step.';
    detail = 'Tap Share, then Add to Home Screen. Open Row Games from its new icon while you’re still online, and wait for “Ready for takeoff”.';
  } else if (saved === 'ready') {
    detail += ' Your friend needs to open Row Games on their phone before you fly, too.';
  }
  return `<strong>${title}</strong><p class="small">${detail}</p>`;
}

function home() {
  const last = load('last');
  const s = seedOf(draft.code);
  return `
    <h1 tabindex="-1">Row Games</h1>
    <p>Two games for the person in the next seat. Type the same code on both phones. No internet needed.</p>
    <div class="phones" aria-hidden="true">
      <div data-on="${draft.seat === 'left'}">${half('left', 'lobby', s)}</div><div data-on="${draft.seat === 'right'}">${half('right', 'lobby', s)}</div>
    </div>
    <form class="stack" data-form="join">
      <label for="code"><strong>Your shared code</strong></label>
      <input class="code" id="code" data-key="code" value="${draft.code}" placeholder="UA212" maxlength="12"
        autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="code-help">
      <p class="soft small" id="code-help">Your flight number works well.</p>
      <div class="pair" role="group" aria-label="Where are you sitting?">
        ${['left', 'right'].map((x) => `<button type="button" class="choice" data-act="seat" data-key="seat-${x}" data-seat="${x}" aria-pressed="${draft.seat === x}">${label(x)}</button>`).join('')}
      </div>
      <button class="go" id="join" ${s ? '' : 'disabled'}>Play together</button>
    </form>
    <div>
      ${last ? `<button class="link" data-act="resume">Continue ${last.seat === 'one' ? 'on one phone' : `with ${last.code}`}</button><br>` : ''}
      <button class="link" data-act="one">Only one phone? Start a new game on it</button>
    </div>
    <div class="saved push" id="saved" data-state="${saved}" role="status">${savedNote()}</div>`;
}

function lobby() {
  const { same, race } = game;
  return `
    <div class="bar"><button class="link" data-act="leave">Change code</button><strong>${one() ? 'One phone' : game.code}</strong></div>
    <h1 tabindex="-1">${one() ? 'Pick a game' : 'Hold your phones side by side'}</h1>
    ${sync('lobby', 'The two halves should make one picture.')}
    <button class="game" data-act="open" data-view="same"><h2>Same or Not</h2>
      <span>Do you both have the same word? Find out with two clues each.</span>
      ${same.played ? `<span class="soft small">${same.right} right out of ${same.played}</span>` : ''}</button>
    <button class="game race" data-act="open" data-view="race"><h2>Number Race</h2>
      <span>${one() ? 'Take turns on two puzzles. Best time wins.' : 'The same number puzzle on both phones. First to finish wins.'}</span>
      ${race.left + race.right ? `<span class="soft small">${raceScore()}</span>` : ''}</button>`;
}

const raceScore = () => (one()
  ? `Left ${game.race.left}, right ${game.race.right}`
  : `You ${game.race[game.seat]}, friend ${game.race[other(game.seat)]}`);

const HIDDEN = '<button class="word" data-key="word" data-hidden="true" data-act="peek">Tap to see your word</button>';
const SHOWN = (w) => `<button class="word" data-key="word" data-act="peek" aria-label="Your word is ${w}. Tap to hide it.">${w}</button>`;
const guesses = '<div class="pair"><button class="go" data-act="guess" data-same="true">Same</button><button class="go" data-act="guess" data-same="false">Different</button></div>';

function same() {
  const g = game.same;
  const r = sameRound(seed(), g.round);
  const top = bar(`<span>${g.right} right out of ${g.played}</span>`);
  const place = `same${g.round}`;
  const starter = one() || r.starts !== game.seat ? (one() ? label(r.starts) : 'Your friend') : 'You';
  const rules = `<ol><li>${starter} go${starter === 'You' ? '' : 'es'} first. Take turns until you’ve each given two clues.</li>
    <li>A clue is one word. It has to be true, and it can’t be your word.</li>
    <li>${one() ? 'Then guess in turn, without telling each other.' : 'Count to three and both tap your guess.'}</li></ol>`;

  if (g.phase === 'reveal') {
    const outcome = (guess) => (guess === r.same ? 'got it right' : 'got it wrong');
    const mine = g.guess === r.same;
    const words = `<div class="words">${['left', 'right'].map((x) => `<div class="word"><div><small>${one() ? label(x) : x === game.seat ? 'You' : 'Your friend'}</small>${r[x]}</div></div>`).join('')}</div>`;
    return `${top}<h1 tabindex="-1">${r.same ? 'Same word' : 'Different words'}</h1>${words}
      ${one()
    ? `<p>Left seat ${outcome(g.guesses.left)}. Right seat ${outcome(g.guesses.right)}.</p><button class="go push" data-act="score" data-ok="${g.guesses.left === r.same && g.guesses.right === r.same}">Next round</button>`
    : mine
      ? '<p><strong>You got it right.</strong> You only score if you both did. Did your friend get it too?</p><div class="pair push"><button class="go" data-act="score" data-ok="true">Yes, both right</button><button class="choice" data-act="score" data-ok="false">No</button></div>'
      : '<p><strong>You got it wrong,</strong> so there’s no point this round.</p><button class="go push" data-act="score" data-ok="false">Next round</button>'}`;
  }

  if (!one()) {
    return `${top}<h1 tabindex="-1">Same or Not</h1>${sync(place, 'Check your halves match before you start.')}
      ${wordShown ? SHOWN(r[game.seat]) : HIDDEN}${rules}<div class="push stack">${guesses}</div>${drift('same')}`;
  }

  const seat = g.phase === 'start' || g.phase === 'guess-left' ? 'left' : 'right';
  if (g.phase === 'start' || g.phase === 'see-right') {
    return `${top}<h1 tabindex="-1">${label(seat)}, take the phone</h1><p>Look at your word, then hide it.</p>
      ${wordShown ? SHOWN(r[seat]) : HIDDEN}<button class="go push" data-act="step">${seat === 'left' ? 'Hide it and pass the phone' : 'Hide it and start the clues'}</button>`;
  }
  if (g.phase === 'clues') {
    return `${top}<h1 tabindex="-1">Give your clues</h1>${rules}<button class="go push" data-act="step">Ready to guess</button>`;
  }
  return `${top}<h1 tabindex="-1">${label(seat)}, what’s your guess?</h1><p>Did you both have the same word? Keep your answer hidden.</p><div class="push">${guesses}</div>`;
}

const racer = () => (one() ? (game.race.phase === 'start' || game.race.turn === 0 ? 'left' : 'right') : game.seat);

function race() {
  const g = game.race;
  const top = bar(`<span>${raceScore()}</span>`);
  if (g.phase === 'start' || g.phase === 'pass') {
    const turn = g.phase === 'pass' ? 'right' : 'left';
    return `${top}<h1 tabindex="-1">${one() ? `${label(turn)}, take the phone` : 'Number Race'}</h1>
      ${g.phase === 'pass' ? `<p>The time to beat is <strong>${clock(g.times.left)}</strong>. You get a different puzzle.</p>` : ''}
      ${sync(`race${g.round}`, 'Check your halves match before you start.')}
      <p>Fill the grid so each row, column and outlined box has the numbers 1 to 6.</p>
      <p>${one() ? 'The clock starts after a three-second countdown.' : 'Count to three and both tap Start.'}</p>
      <button class="go push" data-act="start">Start</button>${drift('race')}`;
  }
  if (g.phase === 'count') return `${top}<div class="count" id="count" role="timer">3</div>`;
  if (g.phase === 'play') {
    const { givens } = puzzle(seed(), g.round, g.turn);
    const clash = conflicts(g.cells);
    const cells = g.cells.map((n, i) => {
      const cls = [givens[i] && 'given', selected === i && 'on', clash.has(i) && 'clash'].filter(Boolean).join(' ');
      const where = `Row ${Math.floor(i / 6) + 1}, column ${(i % 6) + 1}, ${n || 'empty'}${givens[i] ? ', fixed' : ''}${clash.has(i) ? ', repeated' : ''}`;
      return `<button class="${cls}" data-act="cell" data-key="cell${i}" data-i="${i}" aria-label="${where}">${n || ''}</button>`;
    }).join('');
    return `${top}<div class="bar"><h1 tabindex="-1">${one() ? label(racer()) : 'Go!'}</h1><span class="time" id="time">${clock(Date.now() - g.began)}</span></div>
      <div class="board">${cells}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-act="put" data-key="put${n}" data-n="${n}">${n}</button>`).join('')}<button data-act="put" data-key="put0" data-n="0">Clear</button></div>
      <p class="soft small" role="status">${clash.size ? 'The underlined numbers repeat in a row, column or box.' : selected === null ? 'Tap an empty square, then a number.' : ''}</p>
      <button class="link push" data-act="stop">${one() ? 'Give up this puzzle' : 'My friend finished first'}</button>`;
  }
  if (one()) {
    const { left, right } = g.times;
    const winner = raceWinner(left, right);
    return `${top}<h1 tabindex="-1">${winner ? `${label(winner)} wins` : 'It’s a tie'}</h1>
      <div class="words">${['left', 'right'].map((x) => `<div class="word"><div><small>${label(x)}</small>${g.times[x] === null ? 'Gave up' : clock(g.times[x])}</div></div>`).join('')}</div>
      <button class="go push" data-act="raced" data-winner="${winner}">Next race</button>`;
  }
  return `${top}<h1 tabindex="-1">Finished! Say “done” out loud</h1><p class="big">${clock(g.times[game.seat])}</p><p>Who finished first?</p>
    <div class="pair push"><button class="go" data-act="raced" data-winner="${game.seat}">I did</button><button class="choice" data-act="raced" data-winner="${other(game.seat)}">My friend did</button></div>`;
}

// Compare what the players see: whole seconds. null means gave up.
function raceWinner(left, right) {
  const s = (t) => (t === null ? Infinity : Math.floor(t / 1000));
  return s(left) === s(right) ? '' : s(left) < s(right) ? 'left' : 'right';
}

/* ---------- drawing ---------- */
let lastScreen = '';
function draw() {
  clearInterval(timer);
  const view = game ? game.view : 'home';
  const phase = game && game[view] ? `${game[view].phase}${game[view].round}` : '';
  const focused = document.activeElement?.dataset?.key;
  app.innerHTML = { home, lobby, same, race }[view]();
  if (view + phase !== lastScreen) {
    if (lastScreen) app.querySelector('h1')?.focus({ preventScroll: true });
    scrollTo(0, 0);
  } else if (focused) {
    app.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }
  lastScreen = view + phase;
  if (view === 'race' && game.race.phase === 'count') timer = setInterval(countdown, 100);
  if (view === 'race' && game.race.phase === 'play') {
    timer = setInterval(() => { document.getElementById('time').textContent = clock(Date.now() - game.race.began); }, 250);
  }
}

function countdown() {
  const g = game.race;
  const left = Math.ceil((g.began - Date.now()) / 1000);
  if (left > 0) { document.getElementById('count').textContent = left; return; }
  g.phase = 'play';
  commit();
}

function commit() { save(); draw(); }

function join(code, seat) {
  const fresh = { code, seat, view: 'lobby', same: newSame(), race: newRace() };
  const kept = load(keyOf(fresh));
  game = kept ? { ...kept, code, seat, view: 'lobby' } : fresh;
  commit();
}

function finishRace(time) {
  const g = game.race;
  const seat = racer();
  g.times = { ...g.times, [seat]: time };
  if (one() && g.turn === 0) { g.phase = 'pass'; g.turn = 1; } else g.phase = 'done';
  selected = null;
  commit();
}

function put(n) {
  const g = game.race;
  if (selected === null || puzzle(seed(), g.round, g.turn).givens[selected]) return;
  g.cells[selected] = g.cells[selected] === n ? 0 : n;
  if (isSolved(g.cells)) finishRace(Date.now() - g.began);
  else commit();
}

function nextRace(winner) {
  const g = game.race;
  if (winner) g[winner]++;
  game.race = { round: g.round + 1, left: g.left, right: g.right, phase: 'start' };
  selected = null;
  commit();
}

const actions = {
  seat: (d) => { draft.seat = d.seat; draw(); },
  one: () => join(randomCode(), 'one'),
  resume: () => { const last = load('last'); join(last.code, last.seat); },
  retry: () => prepare(),
  leave: () => { draft = one() ? { code: '', seat: 'left' } : { code: game.code, seat: game.seat }; game = null; draw(); },
  lobby: () => {
    if (game.race.phase === 'count') game.race.phase = game.race.turn ? 'pass' : 'start';
    game.view = 'lobby'; wordShown = false; commit();
  },
  open: (d) => { game.view = d.view; wordShown = false; selected = null; commit(); },
  shift: (d) => {
    const g = game[d.kind];
    g.round = Math.max(0, g.round + Number(d.by));
    g.phase = 'start'; wordShown = false; commit();
    app.querySelector('details').open = true;
  },
  peek: () => { wordShown = !wordShown; draw(); },
  step: () => {
    wordShown = false;
    game.same.phase = { start: 'see-right', 'see-right': 'clues', clues: 'guess-left' }[game.same.phase];
    commit();
  },
  guess: (d) => {
    const g = game.same;
    const guess = d.same === 'true';
    wordShown = false;
    if (!one()) { g.guess = guess; g.phase = 'reveal'; } else if (g.phase === 'guess-left') {
      g.guesses = { left: guess }; g.phase = 'guess-right';
    } else { g.guesses.right = guess; g.phase = 'reveal'; }
    commit();
  },
  score: (d) => {
    const g = game.same;
    game.same = { round: g.round + 1, played: g.played + 1, right: g.right + (d.ok === 'true' ? 1 : 0), phase: 'start' };
    commit();
  },
  start: () => {
    const g = game.race;
    g.turn = g.phase === 'pass' ? 1 : 0;
    g.cells = [...puzzle(seed(), g.round, g.turn).givens];
    g.began = Date.now() + 3000;
    g.phase = 'count';
    selected = null;
    commit();
  },
  cell: (d) => { selected = Number(d.i); draw(); },
  put: (d) => put(Number(d.n)),
  stop: () => { if (one()) finishRace(null); else nextRace(other(game.seat)); },
  raced: (d) => nextRace(d.winner),
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act](el.dataset);
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  if (seedOf(draft.code)) join(cleanCode(draft.code), draft.seat);
});
app.addEventListener('input', (e) => {
  if (e.target.id !== 'code') return;
  draft.code = cleanCode(e.target.value);
  // Update around the field; redrawing it would move the cursor.
  const s = seedOf(draft.code);
  const [l, r] = app.querySelectorAll('.phones div');
  l.innerHTML = half('left', 'lobby', s);
  r.innerHTML = half('right', 'lobby', s);
  document.getElementById('join').disabled = !s;
});
addEventListener('keydown', (e) => {
  if (game?.view !== 'race' || game.race.phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[e.key];
  if (step) {
    e.preventDefault();
    selected = selected === null ? 0 : (selected + step + 36) % 36;
    draw();
    app.querySelector(`[data-key="cell${selected}"]`).focus();
  } else if (/^[1-6]$/.test(e.key)) put(Number(e.key));
  else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') put(0);
});

/* ---------- saving for the flight ---------- */
function setSaved(state) {
  saved = state;
  const box = document.getElementById('saved');
  if (box) { box.dataset.state = state; box.innerHTML = savedNote(); }
}

// "Ready" is only shown after finding every file on the phone.
async function allSaved() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active) return false;
  const hits = await Promise.all(self.FILES.map((f) => self.findFile(f)));
  return hits.every(Boolean);
}

async function prepare() {
  if (!('serviceWorker' in navigator) || !('caches' in self)) { setSaved('unsupported'); return; }
  setSaved('saving');
  const register = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  try {
    if (await allSaved()) {
      setSaved('ready');
      register().then((reg) => reg.update()).catch(() => { /* offline: keep the saved copy */ });
    } else {
      const reg = await register();
      const worker = reg.installing || reg.waiting;
      if (worker) {
        await new Promise((done, fail) => {
          const check = () => {
            if (worker.state === 'activated') done();
            if (worker.state === 'redundant') fail(new Error('Saving was interrupted'));
          };
          worker.addEventListener('statechange', check);
          check();
        });
      }
      // Phones can clear saved files to free up space, so put them back if they're gone.
      if (!await allSaved()) await self.saveFiles();
      setSaved(await allSaved() ? 'ready' : 'failed');
    }
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    setSaved('failed');
  }
}

draw();
prepare();
