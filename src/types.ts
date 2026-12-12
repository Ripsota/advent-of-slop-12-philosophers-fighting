export type PhilosopherId = 'socrates' | 'nietzsche' | 'kant' | 'beauvoir';

export type GameMode = '1p' | '2p' | 'cpu';

export type MatchPhase = 'select' | 'intro' | 'slap' | 'dance_intro' | 'dance' | 'finisher' | 'ko';

export type FighterPose =
  | 'idle'
  | 'jab'
  | 'windup'
  | 'slap'
  | 'parry'
  | 'hit'
  | 'dance_toprock'
  | 'dance_pop'
  | 'dance_krump'
  | 'dance_freeze'
  | 'ko'
  | 'victory';

export type SlapMoveType = 'jab' | 'slap' | 'parry';

export type DanceLane = 0 | 1 | 2 | 3; // 0: Left, 1: Down, 2: Up, 3: Right

export interface PhilosopherProfile {
  id: PhilosopherId;
  name: string;
  mcName: string;
  era: string;
  hood: string;
  tagline: string;
  signatureMove: string;
  signatureDance: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    skin: string;
    hair: string;
    bling: string;
  };
  outfit: {
    hat: 'fitted' | 'bucket' | 'kangol' | 'beret';
    shades: 'stunna' | 'visor' | 'round' | 'none';
    chain: 'question' | 'bolt' | 'clock' | 'venus';
    top: 'velour' | 'jersey' | 'puffer' | 'trackjacket';
  };
  quips: {
    intro: string[];
    jab: string[];
    slap: string[];
    parry: string[];
    hit: string[];
    dance: string[];
    finisher: string;
    victory: string;
  };
}

export interface FighterState {
  profile: PhilosopherProfile;
  ego: number; // 0..100 health
  maxEgo: number;
  flow: number; // 0..100 dance/special meter
  combo: number;
  pose: FighterPose;
  poseTimer: number; // seconds remaining in transient pose
  poseDuration: number;
  hitFlash: number;
  hatOffset: { x: number; y: number; rot: number; vx: number; vy: number };
  shadesKnocked: boolean;
  lastQuip: string;
  quipTimer: number;
  danceScore: number;
  danceStreak: number;
  pendingMove: { type: SlapMoveType; triggerAt: number; timingMult: number } | null;
  parryWindow: number; // seconds remaining where parry counters incoming hits
  cooldown: number;
}

export interface DanceNote {
  id: number;
  owner: 0 | 1; // 0 = P1, 1 = P2
  lane: DanceLane;
  targetTime: number; // beat-clock songTime when note hits receptor
  hit: boolean;
  missed: boolean;
}

export interface FloatingText {
  id: number;
  text: string;
  subtext?: string;
  x: number; // normalized 0..1 of canvas width
  y: number; // normalized 0..1 of canvas height
  vx: number;
  vy: number;
  color: string;
  stroke: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  kind: 'spark' | 'sweat' | 'page' | 'bling' | 'star';
  life: number;
  maxLife: number;
}

export interface MatchState {
  mode: GameMode;
  phase: MatchPhase;
  round: number;
  phaseTimer: number;
  phaseDuration: number;
  hype: number; // -100 (P1 dominance) to +100 (P2 dominance), 0 neutral
  crowdEnergy: number; // 0..1
  screenShake: number;
  hitStop: number;
  flashAlpha: number;
  flashColor: string;
  spotlightOwner: -1 | 0 | 1; // -1 = both/center
  fighters: [FighterState, FighterState];
  danceNotes: DanceNote[];
  floatingTexts: FloatingText[];
  particles: Particle[];
  winner: -1 | 0 | 1;
  danceWinner: -1 | 0 | 1;
  beatCount: number;
  beatPhase: number; // 0..1 within current beat
  songTime: number;
  tickerIndex: number;
  finisherCaller: 0 | 1;
}
