import { audio, BEAT_SEC } from './audio';
import { PHILOSOPHERS, TICKER_HEADLINES } from './philosophers';
import type {
  DanceLane,
  DanceNote,
  FighterPose,
  FighterState,
  GameMode,
  MatchState,
  Particle,
  PhilosopherId,
  SlapMoveType,
} from './types';

let nextId = 1;

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)] as T;
}

export function createFighter(id: PhilosopherId): FighterState {
  return {
    profile: PHILOSOPHERS[id],
    ego: 100,
    maxEgo: 100,
    flow: 0,
    combo: 0,
    pose: 'idle',
    poseTimer: 0,
    poseDuration: 0,
    hitFlash: 0,
    hatOffset: { x: 0, y: 0, rot: 0, vx: 0, vy: 0 },
    shadesKnocked: false,
    lastQuip: '',
    quipTimer: 0,
    danceScore: 0,
    danceStreak: 0,
    pendingMove: null,
    parryWindow: 0,
    cooldown: 0,
  };
}

export function createMatchState(
  p1: PhilosopherId = 'socrates',
  p2: PhilosopherId = 'nietzsche',
  mode: GameMode = '1p',
): MatchState {
  return {
    mode,
    phase: 'select',
    round: 1,
    phaseTimer: 0,
    phaseDuration: 14,
    hype: 0,
    crowdEnergy: 0.25,
    screenShake: 0,
    hitStop: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    spotlightOwner: -1,
    fighters: [createFighter(p1), createFighter(p2)],
    danceNotes: [],
    floatingTexts: [],
    particles: [],
    winner: -1,
    danceWinner: -1,
    beatCount: 0,
    beatPhase: 0,
    songTime: 0,
    tickerIndex: 0,
    finisherCaller: 0,
  };
}

export function startMatch(
  state: MatchState,
  p1: PhilosopherId,
  p2: PhilosopherId,
  mode: GameMode,
): void {
  state.mode = mode;
  state.round = 1;
  state.hype = 0;
  state.crowdEnergy = 0.35;
  state.winner = -1;
  state.danceWinner = -1;
  state.fighters = [createFighter(p1), createFighter(p2)];
  state.danceNotes = [];
  state.floatingTexts = [];
  state.particles = [];
  state.spotlightOwner = -1;
  state.phase = 'intro';
  state.phaseTimer = 1.9;
  state.phaseDuration = 1.9;

  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  f0.lastQuip = pick(f0.profile.quips.intro);
  f0.quipTimer = 2.1;
  f1.lastQuip = pick(f1.profile.quips.intro);
  f1.quipTimer = 2.1;

  audio.setIntensity('slap');
  audio.playScratch();
  spawnFloatingText(state, 'ROUND 1: DROP BARS!', 'SLAP ON THE BEAT', 0.5, 0.28, '#fde047', '#09090b', 1.15, 1.7);
}

export function triggerSlapMove(state: MatchState, actorIdx: 0 | 1, move: SlapMoveType): boolean {
  if (state.phase !== 'slap') return false;
  const actor = state.fighters[actorIdx];
  if (actor.cooldown > 0 || actor.pendingMove !== null || actor.pose === 'hit') return false;

  // Evaluate beat timing (0 and 1 are on-beat)
  const distToBeat = Math.min(state.beatPhase, 1 - state.beatPhase);
  let timingMult = 1.0;
  let timingLabel = '';
  if (distToBeat <= 0.17) {
    timingMult = 1.85;
    timingLabel = 'PERFECT BEAT 1.8x!';
  } else if (distToBeat <= 0.30) {
    timingMult = 1.35;
    timingLabel = 'ON BEAT 1.3x';
  }

  const posX = actorIdx === 0 ? 0.33 : 0.67;

  if (move === 'parry') {
    actor.pose = 'parry';
    actor.poseTimer = 0.44;
    actor.poseDuration = 0.44;
    actor.parryWindow = 0.42;
    actor.cooldown = 0.55;
    actor.lastQuip = pick(actor.profile.quips.parry);
    actor.quipTimer = 1.3;
    audio.playParry(false);
    spawnFloatingText(state, 'FALLACY CHECK!', timingLabel || undefined, posX, 0.44, '#22d3ee', '#09090b', 0.78, 0.8);
    return true;
  }

  if (move === 'jab') {
    actor.pose = 'jab';
    actor.poseTimer = 0.24;
    actor.poseDuration = 0.24;
    actor.cooldown = 0.36;
    actor.pendingMove = { type: 'jab', triggerAt: state.songTime + 0.08, timingMult };
    actor.lastQuip = pick(actor.profile.quips.jab);
    actor.quipTimer = 1.4;
    if (timingLabel) {
      spawnFloatingText(state, timingLabel, undefined, posX, 0.68, '#fde047', '#09090b', 0.68, 0.75);
    }
    return true;
  }

  // Heavy Thesis Slap!
  actor.pose = 'windup';
  actor.poseTimer = 0.24;
  actor.poseDuration = 0.24;
  actor.cooldown = 0.68;
  actor.pendingMove = { type: 'slap', triggerAt: state.songTime + 0.22, timingMult };
  actor.lastQuip = pick(actor.profile.quips.slap);
  actor.quipTimer = 1.7;
  if (timingLabel) {
    spawnFloatingText(state, timingLabel, undefined, posX, 0.68, '#fde047', '#09090b', 0.75, 0.85);
  }
  return true;
}

export function triggerDanceInput(state: MatchState, actorIdx: 0 | 1, lane: DanceLane): 'sick' | 'fresh' | 'miss' | null {
  if (state.phase !== 'dance') return null;

  const fighter = state.fighters[actorIdx];
  // Find closest unhit note in this lane for this owner
  let bestNote: DanceNote | null = null;
  let bestAbs = Infinity;
  for (const n of state.danceNotes) {
    if (n.owner !== actorIdx || n.lane !== lane || n.hit || n.missed) continue;
    const diff = Math.abs(n.targetTime - state.songTime);
    if (diff < bestAbs) {
      bestAbs = diff;
      bestNote = n;
    }
  }

  const posX = actorIdx === 0 ? 0.36 : 0.64;

  if (!bestNote || bestAbs > 0.25) {
    fighter.danceStreak = 0;
    audio.playDanceMiss();
    spawnFloatingText(state, 'WACK!', undefined, posX, 0.44, '#ef4444', '#09090b', 0.7, 0.6);
    return 'miss';
  }

  bestNote.hit = true;
  const isSick = bestAbs <= 0.115;
  const pts = isSick ? 150 + fighter.danceStreak * 15 : 90 + fighter.danceStreak * 8;
  fighter.danceScore += pts;
  fighter.danceStreak += 1;
  fighter.flow = Math.min(100, fighter.flow + (isSick ? 14 : 9));

  // Swing hype toward actor!
  const dir = actorIdx === 0 ? -1 : 1;
  state.hype = Math.max(-100, Math.min(100, state.hype + dir * (isSick ? 11 : 7)));
  state.crowdEnergy = Math.min(1, state.crowdEnergy + 0.1);

  // Pick expressive dance pose!
  const dancePoses: FighterPose[] = ['dance_toprock', 'dance_pop', 'dance_krump', 'dance_freeze'];
  const chosenPose = isSick && fighter.danceStreak % 3 === 0 ? 'dance_freeze' : dancePoses[(lane + fighter.danceStreak) % 3]!;
  fighter.pose = chosenPose;
  fighter.poseTimer = 0.55;
  fighter.poseDuration = 0.55;

  if (fighter.danceStreak % 3 === 1) {
    fighter.lastQuip = pick(fighter.profile.quips.dance);
    fighter.quipTimer = 1.4;
  }

  audio.playDanceHit(isSick);
  spawnParticles(state, posX, 0.62, isSick ? 9 : 4, isSick ? 'bling' : 'spark', fighter.profile.colors.accent);
  spawnFloatingText(
    state,
    isSick ? 'SICK!!' : 'FRESH!',
    fighter.danceStreak >= 3 ? `${fighter.danceStreak}x FLOW` : undefined,
    posX,
    0.42,
    isSick ? '#22d3ee' : '#fde047',
    '#09090b',
    isSick ? 0.92 : 0.78,
    0.75,
  );
  return isSick ? 'sick' : 'fresh';
}

function resolvePendingMove(state: MatchState, actorIdx: 0 | 1): void {
  const actor = state.fighters[actorIdx];
  const oppIdx: 0 | 1 = actorIdx === 0 ? 1 : 0;
  const opp = state.fighters[oppIdx];
  const move = actor.pendingMove;
  if (!move) return;
  actor.pendingMove = null;

  const isHeavy = move.type === 'slap';
  const oppX = oppIdx === 0 ? 0.33 : 0.67;
  const actorX = actorIdx === 0 ? 0.33 : 0.67;

  // Check if opponent parried!
  if (opp.parryWindow > 0) {
    opp.parryWindow = 0;
    opp.pose = 'slap';
    opp.poseTimer = 0.38;
    opp.poseDuration = 0.38;
    opp.flow = Math.min(100, opp.flow + 28);
    opp.combo += 1;

    // Counter slap hits the original attacker!
    const counterDmg = 16;
    actor.ego = Math.max(0, actor.ego - counterDmg);
    actor.pose = 'hit';
    actor.poseTimer = 0.45;
    actor.poseDuration = 0.45;
    actor.hitFlash = 0.25;
    actor.combo = 0;
    actor.hatOffset.vx = (actorIdx === 0 ? -1 : 1) * 90;
    actor.hatOffset.vy = -80;

    state.hitStop = 0.08;
    state.screenShake = 0.95;
    state.flashAlpha = 0.35;
    state.flashColor = '#22d3ee';
    state.crowdEnergy = Math.min(1, state.crowdEnergy + 0.35);
    state.hype = Math.max(-100, Math.min(100, state.hype + (oppIdx === 0 ? -24 : 24)));

    audio.playParry(true);
    audio.playSlap(true);
    spawnParticles(state, actorX, 0.56, 16, 'bling', '#22d3ee');
    spawnFloatingText(state, 'COUNTER-ARGUMENT!!', 'FALLACY EXPOSED -16', 0.5, 0.34, '#22d3ee', '#09090b', 1.15, 1.35);

    checkKo(state, oppIdx);
    return;
  }

  // Hit connects!
  if (isHeavy) {
    actor.pose = 'slap';
    actor.poseTimer = 0.34;
    actor.poseDuration = 0.34;
  }

  // Interrupt opponent's pending windup if fast jab or heavy slap lands first!
  if (opp.pendingMove) {
    opp.pendingMove = null;
  }

  const baseDmg = isHeavy ? 15 : 7;
  const dmg = Math.round(baseDmg * move.timingMult);
  opp.ego = Math.max(0, opp.ego - dmg);
  opp.pose = 'hit';
  opp.poseTimer = isHeavy ? 0.42 : 0.24;
  opp.poseDuration = opp.poseTimer;
  opp.hitFlash = isHeavy ? 0.22 : 0.12;
  opp.combo = 0;

  if (isHeavy) {
    const knockDir = oppIdx === 0 ? -1 : 1;
    opp.hatOffset.vx = knockDir * 110;
    opp.hatOffset.vy = -95;
    if (opp.ego < 45) opp.shadesKnocked = true;
    opp.lastQuip = pick(opp.profile.quips.hit);
    opp.quipTimer = 1.25;
  }

  actor.combo += 1;
  actor.flow = Math.min(100, actor.flow + (isHeavy ? 22 : 13) * move.timingMult);

  const hypeDir = actorIdx === 0 ? -1 : 1;
  state.hype = Math.max(-100, Math.min(100, state.hype + hypeDir * (isHeavy ? 18 : 9)));
  state.crowdEnergy = Math.min(1, state.crowdEnergy + (isHeavy ? 0.28 : 0.12));

  if (isHeavy) {
    state.hitStop = 0.065;
    state.screenShake = 0.85;
    state.flashAlpha = 0.24;
    state.flashColor = actor.profile.colors.accent;
  } else {
    state.screenShake = 0.28;
  }

  audio.playSlap(isHeavy);
  spawnParticles(state, oppX, 0.55, isHeavy ? 14 : 6, isHeavy ? 'page' : 'sweat', actor.profile.colors.accent);
  spawnParticles(state, oppX, 0.52, isHeavy ? 8 : 3, 'star', '#fde047');

  const hitWord = isHeavy
    ? pick(['SLAP!!', 'RATIO’D!!', 'Q.E.D.!!', 'VALIDATED!!'])
    : pick(['JAB!', 'PREMISE!', 'SNIP!']);
  spawnFloatingText(
    state,
    hitWord,
    `-${dmg} EGO${actor.combo >= 3 ? ` · ${actor.combo}x COMBO` : ''}`,
    oppX,
    0.58,
    isHeavy ? '#fde047' : '#ffffff',
    '#09090b',
    isHeavy ? 1.05 : 0.78,
    isHeavy ? 1.15 : 0.75,
  );

  if (!checkKo(state, actorIdx)) {
    // Trigger Dance-Off automatically when someone hits 100% Flow!
    if (actor.flow >= 100) {
      actor.flow = 0;
      startDanceIntro(state);
    }
  }
}

function checkKo(state: MatchState, potentialWinner: 0 | 1): boolean {
  const oppIdx: 0 | 1 = potentialWinner === 0 ? 1 : 0;
  if (state.fighters[oppIdx].ego > 0) return false;

  state.phase = 'ko';
  state.winner = potentialWinner;
  state.phaseTimer = 999;
  state.spotlightOwner = potentialWinner;
  state.fighters[oppIdx].pose = 'ko';
  state.fighters[oppIdx].poseTimer = 999;
  state.fighters[potentialWinner].pose = 'victory';
  state.fighters[potentialWinner].poseTimer = 999;
  state.fighters[potentialWinner].lastQuip = state.fighters[potentialWinner].profile.quips.victory;
  state.fighters[potentialWinner].quipTimer = 6;
  state.screenShake = 1.2;
  state.flashAlpha = 0.45;
  state.flashColor = '#fde047';

  audio.setIntensity('idle');
  audio.playAirhorn();
  spawnParticles(state, potentialWinner === 0 ? 0.33 : 0.67, 0.45, 36, 'bling', '#fde047');
  spawnFloatingText(
    state,
    'PHILOSOPHICAL K.O.!!',
    `${state.fighters[potentialWinner].profile.mcName} WINS THE CYPHER!`,
    0.5,
    0.3,
    '#fde047',
    '#09090b',
    1.25,
    3.5,
  );
  return true;
}

function startDanceIntro(state: MatchState): void {
  state.phase = 'dance_intro';
  state.phaseTimer = 1.8;
  state.phaseDuration = 1.8;
  state.spotlightOwner = -1;
  state.fighters[0].pendingMove = null;
  state.fighters[1].pendingMove = null;
  state.fighters[0].danceScore = 0;
  state.fighters[1].danceScore = 0;
  state.fighters[0].danceStreak = 0;
  state.fighters[1].danceStreak = 0;

  audio.setIntensity('dance');
  audio.playScratch();
  spawnFloatingText(
    state,
    'DANCE-OFF CYPHER!!',
    'HIT ARROWS ON THE BEAT TO SERVE YOUR RIVAL!',
    0.5,
    0.32,
    '#22d3ee',
    '#09090b',
    1.15,
    1.7,
  );
}

function beginDanceRound(state: MatchState): void {
  state.phase = 'dance';
  const totalBeats = 16; // 16 beats (~10.2s at 94 BPM)
  state.phaseDuration = totalBeats * BEAT_SEC;
  state.phaseTimer = state.phaseDuration;
  state.danceNotes = [];

  // Align chart start cleanly to next beat!
  const startBeatTime = state.songTime + BEAT_SEC * 1.5;
  const pattern: DanceLane[] = [0, 3, 1, 2, 0, 2, 3, 1, 2, 0, 1, 3, 0, 3, 2, 1];

  for (let i = 0; i < 14; i++) {
    const t = startBeatTime + i * BEAT_SEC * 0.85;
    const lane = pattern[i % pattern.length]!;
    state.danceNotes.push({ id: nextId++, owner: 0, lane, targetTime: t, hit: false, missed: false });
    state.danceNotes.push({
      id: nextId++,
      owner: 1,
      lane: state.mode === '2p' ? lane : (((lane + 1) % 4) as DanceLane),
      targetTime: t,
      hit: false,
      missed: false,
    });
  }
}

function finishDanceRound(state: MatchState): void {
  const s0 = state.fighters[0].danceScore;
  const s1 = state.fighters[1].danceScore;
  const winner: 0 | 1 = s0 >= s1 ? 0 : 1;
  const loser: 0 | 1 = winner === 0 ? 1 : 0;

  state.danceWinner = winner;
  state.finisherCaller = winner;
  state.phase = 'finisher';
  state.phaseTimer = 2.2;
  state.phaseDuration = 2.2;
  state.spotlightOwner = winner;
  state.danceNotes = [];

  const winF = state.fighters[winner];
  const loseF = state.fighters[loser];

  winF.pose = 'slap';
  winF.poseTimer = 1.1;
  winF.poseDuration = 1.1;
  winF.lastQuip = winF.profile.quips.finisher;
  winF.quipTimer = 2.2;

  const dmg = 20;
  loseF.ego = Math.max(0, loseF.ego - dmg);
  loseF.pose = 'hit';
  loseF.poseTimer = 1.1;
  loseF.poseDuration = 1.1;
  loseF.hitFlash = 0.35;
  loseF.shadesKnocked = true;
  loseF.hatOffset.vx = (loser === 0 ? -1 : 1) * 140;
  loseF.hatOffset.vy = -120;

  state.hitStop = 0.09;
  state.screenShake = 1.2;
  state.flashAlpha = 0.4;
  state.flashColor = '#ec4899';

  audio.playAirhorn();
  audio.playSlap(true);
  spawnParticles(state, loser === 0 ? 0.36 : 0.64, 0.52, 24, 'bling', '#fde047');
  spawnFloatingText(
    state,
    'YOU GOT SERVED!!',
    `${winF.profile.mcName} WINS DANCE-OFF (-${dmg} EGO)`,
    0.5,
    0.29,
    '#ec4899',
    '#09090b',
    1.2,
    2.1,
  );
}

// Simple AI timers
let aiCooldown0 = 0.4;
let aiCooldown1 = 0.4;

function runCpuLogic(state: MatchState, idx: 0 | 1, dt: number): void {
  const isCpu = (idx === 1 && state.mode === '1p') || state.mode === 'cpu';
  if (!isCpu) return;

  if (state.phase === 'slap') {
    const timer = idx === 0 ? (aiCooldown0 -= dt) : (aiCooldown1 -= dt);
    if (timer > 0) return;

    const actor = state.fighters[idx];
    const opp = state.fighters[idx === 0 ? 1 : 0];
    if (actor.cooldown > 0 || actor.pendingMove) return;

    // Reactive parry if opponent is winding up a heavy slap!
    if (opp.pose === 'windup' && Math.random() < 0.48) {
      triggerSlapMove(state, idx, 'parry');
      if (idx === 0) aiCooldown0 = 0.55;
      else aiCooldown1 = 0.55;
      return;
    }

    // Prefer attacking near the beat!
    const distToBeat = Math.min(state.beatPhase, 1 - state.beatPhase);
    if (distToBeat < 0.28 || Math.random() < 0.25) {
      const r = Math.random();
      const move: SlapMoveType = r < 0.48 ? 'jab' : r < 0.88 ? 'slap' : 'parry';
      triggerSlapMove(state, idx, move);
      const nextWait = (state.mode === 'cpu' ? 0.5 : 0.82) + Math.random() * 0.65;
      if (idx === 0) aiCooldown0 = nextWait;
      else aiCooldown1 = nextWait;
    }
  } else if (state.phase === 'dance') {
    const accuracy = state.mode === 'cpu' ? 0.84 : 0.72;
    for (const n of state.danceNotes) {
      if (n.owner !== idx || n.hit || n.missed) continue;
      if (state.songTime >= n.targetTime - 0.03) {
        if (Math.random() < accuracy) {
          triggerDanceInput(state, idx, n.lane);
        } else {
          n.missed = true;
          state.fighters[idx].danceStreak = 0;
        }
        break;
      }
    }
  }
}

export function updateMatch(state: MatchState, dt: number): void {
  const { beatIndex, phase } = audio.getBeatPhase();
  if (beatIndex !== state.beatCount) {
    state.beatCount = beatIndex;
    if (beatIndex % 16 === 0) {
      state.tickerIndex = (state.tickerIndex + 1) % TICKER_HEADLINES.length;
    }
  }
  state.beatPhase = phase;
  state.songTime = audio.getSongTime();
  audio.decayKickPulse(dt);

  // Decay visual juice even during hitStop
  state.screenShake = Math.max(0, state.screenShake - dt * 3.8);
  state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.2);
  state.crowdEnergy = Math.max(0.2, state.crowdEnergy - dt * 0.12);

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  // Update floating texts & particles
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i]!;
    ft.life -= dt;
    ft.x += ft.vx * dt;
    ft.y += ft.vy * dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.65 * dt;
    p.rot += p.vrot * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Update fighters
  for (const idx of [0, 1] as const) {
    const f = state.fighters[idx];
    f.cooldown = Math.max(0, f.cooldown - dt);
    f.parryWindow = Math.max(0, f.parryWindow - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.quipTimer = Math.max(0, f.quipTimer - dt);

    // Hat spring back after slap knock
    f.hatOffset.x += f.hatOffset.vx * dt;
    f.hatOffset.y += f.hatOffset.vy * dt;
    f.hatOffset.vx *= Math.pow(0.05, dt);
    f.hatOffset.vy *= Math.pow(0.05, dt);
    f.hatOffset.x += (0 - f.hatOffset.x) * Math.min(1, dt * 5);
    f.hatOffset.y += (0 - f.hatOffset.y) * Math.min(1, dt * 5);
    f.hatOffset.rot = f.hatOffset.x * 0.02;

    if (f.poseTimer > 0 && f.pose !== 'ko' && f.pose !== 'victory') {
      f.poseTimer -= dt;
      if (f.poseTimer <= 0) {
        f.pose = state.phase === 'dance' ? 'dance_toprock' : 'idle';
        f.poseDuration = 0;
      }
    }

    if (f.pendingMove && state.songTime >= f.pendingMove.triggerAt && state.phase === 'slap') {
      resolvePendingMove(state, idx);
    }
  }

  // Phase machine
  if (state.phase === 'select' || state.phase === 'ko') return;

  state.phaseTimer -= dt;

  if (state.phase === 'intro' && state.phaseTimer <= 0) {
    state.phase = 'slap';
    state.phaseDuration = 14;
    state.phaseTimer = 14;
  } else if (state.phase === 'slap') {
    runCpuLogic(state, 0, dt);
    runCpuLogic(state, 1, dt);
    if (state.phaseTimer <= 0) {
      startDanceIntro(state);
    }
  } else if (state.phase === 'dance_intro' && state.phaseTimer <= 0) {
    beginDanceRound(state);
  } else if (state.phase === 'dance') {
    runCpuLogic(state, 0, dt);
    runCpuLogic(state, 1, dt);

    // Mark missed notes once past window
    for (const n of state.danceNotes) {
      if (!n.hit && !n.missed && state.songTime > n.targetTime + 0.26) {
        n.missed = true;
        state.fighters[n.owner].danceStreak = 0;
      }
    }

    if (state.phaseTimer <= 0) {
      finishDanceRound(state);
    }
  } else if (state.phase === 'finisher' && state.phaseTimer <= 0) {
    if (!checkKo(state, state.finisherCaller)) {
      state.round += 1;
      state.phase = 'slap';
      state.phaseDuration = 14;
      state.phaseTimer = 14;
      state.spotlightOwner = -1;
      audio.setIntensity('slap');
      spawnFloatingText(state, `ROUND ${state.round}!!`, 'BACK TO THE SLAP DUEL!', 0.5, 0.3, '#fde047', '#09090b', 1.1, 1.4);
    }
  }
}

export function spawnFloatingText(
  state: MatchState,
  text: string,
  subtext: string | undefined,
  x: number,
  y: number,
  color: string,
  stroke: string,
  scale: number,
  duration: number,
): void {
  state.floatingTexts.push({
    id: nextId++,
    text,
    subtext,
    x,
    y,
    vx: 0,
    vy: -0.045,
    color,
    stroke,
    scale,
    life: duration,
    maxLife: duration,
  });
}

export function spawnParticles(
  state: MatchState,
  x: number,
  y: number,
  count: number,
  kind: Particle['kind'],
  color: string,
): void {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 0.12 + Math.random() * 0.34;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 0.18,
      size: kind === 'page' ? 7 : 5 + Math.random() * 4,
      color,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 10,
      kind,
      life: 0.55 + Math.random() * 0.45,
      maxLife: 1.0,
    });
  }
}
