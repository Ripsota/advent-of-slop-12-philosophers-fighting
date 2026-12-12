import './style.css';
import { audio } from './audio';
import { createMatchState, startMatch, triggerDanceInput, triggerSlapMove, updateMatch } from './game';
import { PHILOSOPHER_LIST, PHILOSOPHERS, TICKER_HEADLINES } from './philosophers';
import { renderStage } from './renderer';
import type { DanceLane, GameMode, PhilosopherId } from './types';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app');

let selectedP1: PhilosopherId = 'socrates';
let selectedP2: PhilosopherId = 'nietzsche';
let selectedMode: GameMode = '1p';

const state = createMatchState(selectedP1, selectedP2, selectedMode);

app.innerHTML = `
  <section class="hud-top chrome-frame">
    <div class="fighter-hud p1">
      <div class="fighter-name-row">
        <span class="mc-name" id="p1-mc">MC GADFLY</span>
        <span class="real-name" id="p1-real">Socrates</span>
      </div>
      <div class="bar-shell">
        <div class="bar-fill p1-ego" id="p1-ego-bar" style="width: 100%"></div>
        <span class="bar-label" id="p1-ego-text">EGO 100 / 100</span>
      </div>
      <div class="flow-row">
        <span class="flow-tag" id="p1-flow-text">FLOW 0%</span>
        <div class="flow-shell"><div class="flow-fill" id="p1-flow-bar" style="width: 0%"></div></div>
      </div>
    </div>

    <div class="hud-center">
      <span class="phase-pill" id="phase-pill">ROUND 1 · SLAP</span>
      <span class="timer-num" id="phase-timer">14</span>
      <div class="hype-meter" title="Crowd Hype Tug-of-War">
        <div class="hype-marker" id="hype-marker" style="left: 50%"></div>
      </div>
    </div>

    <div class="fighter-hud p2">
      <div class="fighter-name-row">
        <span class="mc-name" id="p2-mc">LIL' ÜBERMENSCH</span>
        <span class="real-name" id="p2-real">Nietzsche</span>
      </div>
      <div class="bar-shell">
        <div class="bar-fill p2-ego" id="p2-ego-bar" style="width: 100%"></div>
        <span class="bar-label" id="p2-ego-text">EGO 100 / 100</span>
      </div>
      <div class="flow-row">
        <span class="flow-tag" id="p2-flow-text">FLOW 0%</span>
        <div class="flow-shell"><div class="flow-fill" id="p2-flow-bar" style="width: 0%"></div></div>
      </div>
    </div>
  </section>

  <section class="stage-wrap">
    <canvas id="stage"></canvas>

    <div class="stage-toolbar">
      <button type="button" class="mini-btn" id="btn-sound">🔊 BEAT: ON</button>
      <button type="button" class="mini-btn" id="btn-roster">💿 ROSTER</button>
      <button type="button" class="mini-btn" id="btn-restart">↻ REMATCH</button>
    </div>

    <div class="dance-highway" id="dance-highway">
      <div class="dance-header">
        <span id="dance-score-p1">P1 GROOVE: 0</span>
        <span>CARDBOARD CYPHER BREAK!</span>
        <span id="dance-score-p2">P2 GROOVE: 0</span>
      </div>
      <div class="dance-lanes" id="dance-lanes">
        <div class="dance-lane" data-lane="0"><button type="button" class="receptor" data-lane="0">←</button></div>
        <div class="dance-lane" data-lane="1"><button type="button" class="receptor" data-lane="1">↓</button></div>
        <div class="dance-lane" data-lane="2"><button type="button" class="receptor" data-lane="2">↑</button></div>
        <div class="dance-lane" data-lane="3"><button type="button" class="receptor" data-lane="3">→</button></div>
      </div>
    </div>

    <!-- Fighter Select Overlay -->
    <div class="overlay" id="select-overlay">
      <h1 class="title-logo">AGORA CYPHER 2K4</h1>
      <div class="subtitle">Argument-Slap Duel × Breakdance-Off · 94 BPM</div>

      <div class="mode-tabs">
        <button type="button" class="mini-btn active" data-mode="1p">1P VS CPU</button>
        <button type="button" class="mini-btn" data-mode="2p">2P LOCAL CYPHER</button>
        <button type="button" class="mini-btn" data-mode="cpu">WATCH CPU BEEF</button>
      </div>

      <div class="select-grid">
        <div class="pick-col p1">
          <h3>PLAYER 1 CORNER</h3>
          <div class="roster-cards" id="p1-roster"></div>
        </div>
        <div class="pick-col p2">
          <h3>PLAYER 2 / RIVAL CORNER</h3>
          <div class="roster-cards" id="p2-roster"></div>
        </div>
      </div>

      <button type="button" class="cta-btn" id="btn-start">DROP THE BEAT!</button>
    </div>

    <!-- KO / Winner Overlay -->
    <div class="overlay" id="ko-overlay" hidden>
      <div class="chrome-frame ko-card">
        <h2 class="title-logo" id="ko-title">YOU GOT SERVED!</h2>
        <p id="ko-quote" style="color: #fef08a; font-size: 1rem; margin: 8px 0;"></p>
        <p id="ko-sub" style="color: #cbd5e1; font-size: 0.82rem; margin: 0;"></p>
        <div class="ko-actions">
          <button type="button" class="cta-btn" id="btn-ko-rematch">RUN IT BACK!</button>
          <button type="button" class="mini-btn" id="btn-ko-roster" style="padding: 10px 16px; font-size: 0.88rem;">CHANGE PHILOSOPHERS</button>
        </div>
      </div>
    </div>
  </section>

  <section class="deck chrome-frame">
    <div class="turntable-box">
      <div class="vinyl" id="vinyl-ring"></div>
      <div class="beat-hint">
        <strong id="beat-status">94 BPM BEAT</strong>
        <span>Time slaps on glow<br />for 1.8x CRIT!</span>
      </div>
    </div>

    <div class="move-buttons" id="slap-controls">
      <button type="button" class="move-btn jab" id="btn-jab">
        <span class="key-cap">J / 1</span>
        <span class="move-title">JAB QUIP</span>
      </button>
      <button type="button" class="move-btn slap" id="btn-slap">
        <span class="key-cap">K / 2</span>
        <span class="move-title">THESIS SLAP</span>
      </button>
      <button type="button" class="move-btn parry" id="btn-parry">
        <span class="key-cap">L / 3</span>
        <span class="move-title">FALLACY PARRY</span>
      </button>
    </div>

    <div class="move-buttons" id="dance-controls" style="display: none;">
      <button type="button" class="move-btn dance-pad" data-dance="0"><span class="key-cap">A / ←</span><span class="move-title">←</span></button>
      <button type="button" class="move-btn dance-pad" data-dance="1"><span class="key-cap">S / ↓</span><span class="move-title">↓</span></button>
      <button type="button" class="move-btn dance-pad" data-dance="2"><span class="key-cap">W / ↑</span><span class="move-title">↑</span></button>
      <button type="button" class="move-btn dance-pad" data-dance="3"><span class="key-cap">D / →</span><span class="move-title">→</span></button>
    </div>

    <div class="p2-keys-hint" id="controls-hint">
      <strong>1P:</strong> J / K / L to Slap<br />
      <strong>Dance:</strong> Arrows or A W S D
    </div>
  </section>

  <footer class="ticker">
    <span class="ticker-badge">AGORA-TV LIVE</span>
    <span class="ticker-text" id="ticker-text">${TICKER_HEADLINES[0]}</span>
  </footer>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const ctx = canvas.getContext('2d')!;

const p1Mc = document.querySelector<HTMLElement>('#p1-mc')!;
const p1Real = document.querySelector<HTMLElement>('#p1-real')!;
const p1EgoBar = document.querySelector<HTMLElement>('#p1-ego-bar')!;
const p1EgoText = document.querySelector<HTMLElement>('#p1-ego-text')!;
const p1FlowBar = document.querySelector<HTMLElement>('#p1-flow-bar')!;
const p1FlowText = document.querySelector<HTMLElement>('#p1-flow-text')!;

const p2Mc = document.querySelector<HTMLElement>('#p2-mc')!;
const p2Real = document.querySelector<HTMLElement>('#p2-real')!;
const p2EgoBar = document.querySelector<HTMLElement>('#p2-ego-bar')!;
const p2EgoText = document.querySelector<HTMLElement>('#p2-ego-text')!;
const p2FlowBar = document.querySelector<HTMLElement>('#p2-flow-bar')!;
const p2FlowText = document.querySelector<HTMLElement>('#p2-flow-text')!;

const phasePill = document.querySelector<HTMLElement>('#phase-pill')!;
const phaseTimerEl = document.querySelector<HTMLElement>('#phase-timer')!;
const hypeMarker = document.querySelector<HTMLElement>('#hype-marker')!;
const vinylRing = document.querySelector<HTMLElement>('#vinyl-ring')!;
const beatStatus = document.querySelector<HTMLElement>('#beat-status')!;
const tickerText = document.querySelector<HTMLElement>('#ticker-text')!;

const selectOverlay = document.querySelector<HTMLElement>('#select-overlay')!;
const koOverlay = document.querySelector<HTMLElement>('#ko-overlay')!;
const koTitle = document.querySelector<HTMLElement>('#ko-title')!;
const koQuote = document.querySelector<HTMLElement>('#ko-quote')!;
const koSub = document.querySelector<HTMLElement>('#ko-sub')!;

const danceHighway = document.querySelector<HTMLElement>('#dance-highway')!;
const danceScoreP1 = document.querySelector<HTMLElement>('#dance-score-p1')!;
const danceScoreP2 = document.querySelector<HTMLElement>('#dance-score-p2')!;
const slapControls = document.querySelector<HTMLElement>('#slap-controls')!;
const danceControls = document.querySelector<HTMLElement>('#dance-controls')!;
const controlsHint = document.querySelector<HTMLElement>('#controls-hint')!;
const laneEls = Array.from(document.querySelectorAll<HTMLElement>('.dance-lane'));
const receptorEls = Array.from(document.querySelectorAll<HTMLButtonElement>('.receptor'));

const btnSound = document.querySelector<HTMLButtonElement>('#btn-sound')!;

function renderRoster(): void {
  const p1Box = document.querySelector<HTMLElement>('#p1-roster')!;
  const p2Box = document.querySelector<HTMLElement>('#p2-roster')!;
  p1Box.innerHTML = '';
  p2Box.innerHTML = '';

  for (const prof of PHILOSOPHER_LIST) {
    const c1 = document.createElement('button');
    c1.type = 'button';
    c1.className = `roster-card${selectedP1 === prof.id ? ' selected-p1' : ''}`;
    c1.innerHTML = `<strong>${prof.mcName}</strong><span>${prof.name} · ${prof.hood}</span>`;
    c1.addEventListener('click', () => {
      selectedP1 = prof.id;
      renderRoster();
    });
    p1Box.append(c1);

    const c2 = document.createElement('button');
    c2.type = 'button';
    c2.className = `roster-card${selectedP2 === prof.id ? ' selected-p2' : ''}`;
    c2.innerHTML = `<strong>${prof.mcName}</strong><span>${prof.name} · ${prof.hood}</span>`;
    c2.addEventListener('click', () => {
      selectedP2 = prof.id;
      renderRoster();
    });
    p2Box.append(c2);
  }
}

renderRoster();

// Mode buttons
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedMode = btn.dataset.mode as GameMode;
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    controlsHint.innerHTML =
      selectedMode === '2p'
        ? '<strong>P1:</strong> 1/2/3 + A/S/W/D<br /><strong>P2:</strong> I/O/P + Arrows'
        : selectedMode === 'cpu'
          ? '<strong>SPECTATE:</strong> CPU vs CPU<br />Sit back & watch the beef!'
          : '<strong>1P:</strong> J/K/L (or 1/2/3) to Slap<br /><strong>Dance:</strong> Arrows or A W S D';
  });
});

async function launchMatch(): Promise<void> {
  await audio.unlock();
  selectOverlay.hidden = true;
  koOverlay.hidden = true;
  startMatch(state, selectedP1, selectedP2, selectedMode);
}

document.querySelector('#btn-start')!.addEventListener('click', () => void launchMatch());
document.querySelector('#btn-restart')!.addEventListener('click', () => void launchMatch());
document.querySelector('#btn-ko-rematch')!.addEventListener('click', () => void launchMatch());

document.querySelector('#btn-roster')!.addEventListener('click', () => {
  state.phase = 'select';
  audio.setIntensity('idle');
  selectOverlay.hidden = false;
  koOverlay.hidden = true;
});

document.querySelector('#btn-ko-roster')!.addEventListener('click', () => {
  state.phase = 'select';
  audio.setIntensity('idle');
  koOverlay.hidden = true;
  selectOverlay.hidden = false;
});

btnSound.addEventListener('click', async () => {
  await audio.unlock();
  const muted = audio.toggleMute();
  btnSound.textContent = muted ? '🔇 BEAT: OFF' : '🔊 BEAT: ON';
});

// Clickable Slap Controls (always acts for P1 when allowed)
document.querySelector('#btn-jab')!.addEventListener('click', async () => {
  await audio.unlock();
  if (state.mode !== 'cpu') triggerSlapMove(state, 0, 'jab');
});
document.querySelector('#btn-slap')!.addEventListener('click', async () => {
  await audio.unlock();
  if (state.mode !== 'cpu') triggerSlapMove(state, 0, 'slap');
});
document.querySelector('#btn-parry')!.addEventListener('click', async () => {
  await audio.unlock();
  if (state.mode !== 'cpu') triggerSlapMove(state, 0, 'parry');
});

// Clickable Dance Pads
document.querySelectorAll<HTMLButtonElement>('[data-dance], .receptor').forEach((btn) => {
  btn.addEventListener('pointerdown', async () => {
    await audio.unlock();
    const lane = Number(btn.dataset.dance ?? btn.dataset.lane) as DanceLane;
    if (state.mode !== 'cpu') {
      flashReceptor(lane);
      triggerDanceInput(state, 0, lane);
    }
  });
});

function flashReceptor(lane: DanceLane): void {
  const el = receptorEls[lane];
  if (!el) return;
  el.classList.add('flash');
  window.setTimeout(() => el.classList.remove('flash'), 110);
}

// Keyboard Controls
window.addEventListener('keydown', async (e) => {
  if (e.repeat) return;
  if (state.phase === 'select' || state.phase === 'ko') return;

  await audio.unlock();
  const k = e.key.toLowerCase();

  // P1 Slap Controls (J/K/L or 1/2/3)
  if (state.phase === 'slap' && state.mode !== 'cpu') {
    if (k === 'j' || k === '1') triggerSlapMove(state, 0, 'jab');
    else if (k === 'k' || k === '2') triggerSlapMove(state, 0, 'slap');
    else if (k === 'l' || k === '3') triggerSlapMove(state, 0, 'parry');
  }

  // P2 Slap Controls in 2P mode (I / O / P)
  if (state.phase === 'slap' && state.mode === '2p') {
    if (k === 'i') triggerSlapMove(state, 1, 'jab');
    else if (k === 'o') triggerSlapMove(state, 1, 'slap');
    else if (k === 'p') triggerSlapMove(state, 1, 'parry');
  }

  // Dance-Off Controls
  if (state.phase === 'dance') {
    const p1LaneMap: Record<string, DanceLane> = { a: 0, s: 1, w: 2, d: 3 };
    const arrowLaneMap: Record<string, DanceLane> = {
      arrowleft: 0,
      arrowdown: 1,
      arrowup: 2,
      arrowright: 3,
    };

    if (k in p1LaneMap && state.mode !== 'cpu') {
      const lane = p1LaneMap[k]!;
      flashReceptor(lane);
      triggerDanceInput(state, 0, lane);
    } else if (k in arrowLaneMap) {
      e.preventDefault();
      const lane = arrowLaneMap[k]!;
      if (state.mode === '2p') {
        flashReceptor(lane);
        triggerDanceInput(state, 1, lane);
      } else if (state.mode === '1p') {
        flashReceptor(lane);
        triggerDanceInput(state, 0, lane);
      }
    }
  }
});

// Canvas resize handling
function resizeCanvas(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.max(320, Math.round(rect.width * dpr));
  const targetH = Math.max(200, Math.round(rect.height * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

const LANE_COLORS = ['#38bdf8', '#f472b6', '#fde047', '#4ade80'];
const LANE_ARROWS = ['←', '↓', '↑', '→'];

function syncDomHud(): void {
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];

  p1Mc.textContent = f0.profile.mcName;
  p1Real.textContent = f0.profile.name;
  p1EgoBar.style.width = `${(f0.ego / f0.maxEgo) * 100}%`;
  p1EgoText.textContent = `EGO ${f0.ego} / ${f0.maxEgo}`;
  p1FlowBar.style.width = `${f0.flow}%`;
  p1FlowText.textContent = `FLOW ${Math.round(f0.flow)}%`;

  p2Mc.textContent = f1.profile.mcName;
  p2Real.textContent = f1.profile.name;
  p2EgoBar.style.width = `${(f1.ego / f1.maxEgo) * 100}%`;
  p2EgoText.textContent = `EGO ${f1.ego} / ${f1.maxEgo}`;
  p2FlowBar.style.width = `${f1.flow}%`;
  p2FlowText.textContent = `FLOW ${Math.round(f1.flow)}%`;

  const isDance = state.phase === 'dance' || state.phase === 'dance_intro';
  phasePill.className = `phase-pill${isDance ? ' dance' : ''}`;
  phasePill.textContent =
    state.phase === 'select'
      ? 'CHOOSE FIGHTERS'
      : isDance
        ? `R${state.round} · DANCE-OFF`
        : state.phase === 'finisher'
          ? 'SERVED!!'
          : state.phase === 'ko'
            ? 'K.O.!!'
            : `ROUND ${state.round} · SLAP`;

  phaseTimerEl.textContent =
    state.phase === 'select' || state.phase === 'ko' ? '--' : String(Math.max(0, Math.ceil(state.phaseTimer)));

  // Hype marker (-100..+100 -> 10%..90%)
  const hypePct = 50 + (state.hype / 100) * 40;
  hypeMarker.style.left = `${hypePct}%`;

  // Spinning vinyl + beat indicator
  vinylRing.style.transform = `rotate(${(state.songTime * 140) % 360}deg)`;
  const distToBeat = Math.min(state.beatPhase, 1 - state.beatPhase);
  const onBeat = distToBeat < 0.18;
  vinylRing.classList.toggle('on-beat', onBeat);
  beatStatus.textContent = onBeat ? '🔥 DROP NOW!' : '94 BPM BEAT';

  tickerText.textContent = TICKER_HEADLINES[state.tickerIndex] ?? TICKER_HEADLINES[0]!;

  // Switch controls between Slap & Dance-Off
  const showDance = state.phase === 'dance';
  const isSpectating = state.mode === 'cpu';
  danceHighway.classList.toggle('visible', showDance);
  slapControls.style.display = showDance ? 'none' : 'flex';
  danceControls.style.display = showDance ? 'flex' : 'none';
  slapControls.classList.toggle('spectating', isSpectating);
  danceControls.classList.toggle('spectating', isSpectating);

  if (showDance) {
    danceScoreP1.textContent = `P1 GROOVE: ${f0.danceScore}`;
    danceScoreP2.textContent = `P2 GROOVE: ${f1.danceScore}`;

    // Render falling notes inside P1's 4 lanes
    for (const laneEl of laneEls) {
      laneEl.querySelectorAll('.note-arrow').forEach((el) => el.remove());
    }
    const travelSec = 1.45;
    const laneHeight = laneEls[0]?.clientHeight ?? 150;
    const targetY = laneHeight - 46;

    for (const n of state.danceNotes) {
      if (n.owner !== 0 || n.hit || n.missed) continue;
      const dtRemaining = n.targetTime - state.songTime;
      if (dtRemaining < -0.25 || dtRemaining > travelSec) continue;

      const progress = 1 - dtRemaining / travelSec;
      const topPx = progress * targetY;
      const noteEl = document.createElement('div');
      noteEl.className = 'note-arrow';
      noteEl.style.top = `${topPx}px`;
      noteEl.style.background = LANE_COLORS[n.lane]!;
      noteEl.textContent = LANE_ARROWS[n.lane]!;
      laneEls[n.lane]?.append(noteEl);
    }
  }

  // KO overlay sync
  if (state.phase === 'ko' && state.winner !== -1 && koOverlay.hidden) {
    const winF = state.fighters[state.winner];
    const loseF = state.fighters[state.winner === 0 ? 1 : 0];
    koTitle.textContent = `${winF.profile.mcName} WINS!`;
    koQuote.textContent = `"${winF.profile.quips.victory}"`;
    koSub.textContent = `${winF.profile.name} served ${loseF.profile.name} in Round ${state.round}.`;
    koOverlay.hidden = false;
  }
}

// Keep select screen preview alive with idle animation
let lastTs = performance.now();
function loop(ts: number): void {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;

  resizeCanvas();
  // Sync preview fighters on select screen when user changes picks
  if (state.phase === 'select') {
    if (state.fighters[0].profile.id !== selectedP1) {
      state.fighters[0].profile = PHILOSOPHERS[selectedP1];
    }
    if (state.fighters[1].profile.id !== selectedP2) {
      state.fighters[1].profile = PHILOSOPHERS[selectedP2];
    }
  }

  updateMatch(state, dt);
  renderStage(ctx, canvas.width, canvas.height, state, audio.getKickPulse());
  syncDomHud();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

if (new URLSearchParams(location.search).get('demo') === '1') {
  selectOverlay.hidden = true;
  startMatch(state, 'socrates', 'nietzsche', 'cpu');
  state.phase = 'slap';
  state.phaseTimer = 10;
  state.hype = -38;
  state.crowdEnergy = 0.85;
  state.fighters[0].pose = 'slap';
  state.fighters[0].poseTimer = 2.0;
  state.fighters[0].poseDuration = 2.0;
  state.fighters[0].lastQuip = 'SOCRATIC METHOD SLAP!!';
  state.fighters[0].quipTimer = 3.0;
  state.fighters[0].flow = 72;
  state.fighters[0].combo = 3;
  state.fighters[1].pose = 'hit';
  state.fighters[1].poseTimer = 2.0;
  state.fighters[1].poseDuration = 2.0;
  state.fighters[1].ego = 64;
  state.fighters[1].hatOffset = { x: 18, y: -12, rot: 0.35, vx: 0, vy: 0 };
  state.fighters[1].lastQuip = 'ARGH—THE ABYSS HIT BACK!';
  state.fighters[1].quipTimer = 3.0;
  state.floatingTexts.push({
    id: 999,
    text: 'SLAP!!',
    subtext: '-15 EGO · 3x COMBO',
    x: 0.67,
    y: 0.57,
    vx: 0,
    vy: 0,
    color: '#fde047',
    stroke: '#09090b',
    scale: 1.15,
    life: 3,
    maxLife: 3,
  });
}
