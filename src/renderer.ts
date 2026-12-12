import type { FighterPose, FighterState, MatchState, Particle } from './types';

interface RigAngles {
  bodyY: number;
  bodyX: number;
  torsoTilt: number;
  headTilt: number;
  lUpperArm: number;
  lForearm: number;
  rUpperArm: number;
  rForearm: number;
  lLeg: number;
  rLeg: number;
  invert?: boolean; // for breakdance freeze!
  palmScale?: number;
  slapArc?: boolean;
  shield?: boolean;
}

const crowdSeeds = Array.from({ length: 14 }, (_, i) => ({
  x: 0.09 + (i / 13) * 0.82,
  height: 0.88 + ((i * 37) % 10) * 0.025,
  phase: i * 0.7,
  hat: i % 3 === 0 ? 'cap' : i % 3 === 1 ? 'beanie' : 'none',
}));

export function renderStage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: MatchState,
  kickPulse: number,
): void {
  ctx.save();

  // Screen shake
  if (state.screenShake > 0.01) {
    const sx = (Math.random() - 0.5) * state.screenShake * 18;
    const sy = (Math.random() - 0.5) * state.screenShake * 14;
    ctx.translate(sx, sy);
  }

  const beatSin = Math.sin(state.beatPhase * Math.PI * 2);
  const beatBounce = Math.abs(Math.sin(state.beatPhase * Math.PI));

  // 1. Sky + City Skyline
  drawSkyAndCity(ctx, width, height, state, beatBounce);

  // 2. Brick wall, Graffiti & Chain-Link Fence
  drawBackdropWall(ctx, width, height);

  // 3. Asphalt & Cardboard Breakdance Mat
  drawFloorAndMat(ctx, width, height, state);

  // 4. Crowd Silhouettes behind the mat
  drawCrowd(ctx, width, height, state, beatBounce);

  // 5. Dual Thumping Speaker Stacks
  drawSpeakerStack(ctx, width * 0.055, height * 0.77, width, height, kickPulse, 1);
  drawSpeakerStack(ctx, width * 0.945, height * 0.77, width, height, kickPulse, -1);

  // 6. Spotlights (stronger during dance/finisher)
  drawSpotlights(ctx, width, height, state);

  // 7. Fighters
  const isDance = state.phase === 'dance' || state.phase === 'dance_intro';
  const p1X = isDance ? width * 0.36 : width * 0.33;
  const p2X = isDance ? width * 0.64 : width * 0.67;
  const floorY = height * 0.81;

  // Draw non-acting fighter first so the attacker's slap overlaps cleanly
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  const p1Active = f0.pose === 'slap' || f0.pose === 'jab';

  if (p1Active) {
    drawFighter(ctx, f1, p2X, floorY, -1, width, height, state.beatPhase, beatSin);
    drawFighter(ctx, f0, p1X, floorY, 1, width, height, state.beatPhase, beatSin);
  } else {
    drawFighter(ctx, f0, p1X, floorY, 1, width, height, state.beatPhase, beatSin);
    drawFighter(ctx, f1, p2X, floorY, -1, width, height, state.beatPhase, beatSin);
  }

  // 8. Particles (sweat, stars, bling, thesis pages)
  drawParticles(ctx, state.particles, width, height);

  // 9. Speech Bubbles (Philosophical Quips)
  drawQuipBubble(ctx, f0, p1X, floorY - height * 0.46, 1, width, height);
  drawQuipBubble(ctx, f1, p2X, floorY - height * 0.46, -1, width, height);

  // 10. Floating Comic Impact Texts
  drawFloatingTexts(ctx, state, width, height);

  // 11. Impact Screen Flash
  if (state.flashAlpha > 0.01) {
    ctx.fillStyle = state.flashColor;
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillRect(-30, -30, width + 60, height + 60);
    ctx.globalAlpha = 1;
  }

  // 12. Subtle 2004 Camcorder / CRT Vignette
  drawCamcorderOverlay(ctx, width, height, state);

  ctx.restore();
}

function drawSkyAndCity(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: MatchState,
  beatBounce: number,
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  if (state.phase === 'dance' || state.phase === 'finisher') {
    skyGrad.addColorStop(0, '#090418');
    skyGrad.addColorStop(0.55, '#2b0b4d');
    skyGrad.addColorStop(1, '#9d174d');
  } else {
    skyGrad.addColorStop(0, '#120726');
    skyGrad.addColorStop(0.5, '#3b1254');
    skyGrad.addColorStop(0.85, '#c2410c');
    skyGrad.addColorStop(1, '#f59e0b');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Big Y2K Neon Sun / Moon disc
  const sunY = h * 0.3;
  const sunR = Math.min(w, h) * (0.14 + beatBounce * 0.008);
  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, '#fde047');
  sunGrad.addColorStop(0.6, '#fb7185');
  sunGrad.addColorStop(1, '#a855f7');
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  // Horizontal synthwave stripes cut across bottom of disc
  ctx.fillStyle = state.phase === 'dance' ? '#2b0b4d' : '#3b1254';
  for (let i = 0; i < 4; i++) {
    const sy = sunY + sunR * (0.15 + i * 0.2);
    ctx.fillRect(w * 0.5 - sunR, sy, sunR * 2, sunR * (0.04 + i * 0.015));
  }
  ctx.restore();

  // Skyline silhouettes
  ctx.fillStyle = '#0c0818';
  const buildings: readonly [number, number, number][] = [
    [0.0, 0.09, 0.28],
    [0.08, 0.07, 0.36],
    [0.14, 0.08, 0.23],
    [0.21, 0.1, 0.33],
    [0.3, 0.07, 0.2],
    [0.36, 0.09, 0.29],
    [0.44, 0.11, 0.25],
    [0.54, 0.08, 0.34],
    [0.61, 0.09, 0.22],
    [0.69, 0.1, 0.31],
    [0.78, 0.08, 0.26],
    [0.85, 0.09, 0.35],
    [0.93, 0.08, 0.24],
  ];
  const baseLine = h * 0.58;
  for (const [bx, bw, bh] of buildings) {
    const x = bx * w;
    const bwPx = bw * w;
    const bhPx = bh * h;
    ctx.fillRect(x, baseLine - bhPx, bwPx + 2, bhPx + 10);
    // Tiny lit windows
    ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
    for (let wy = baseLine - bhPx + 12; wy < baseLine - 18; wy += 16) {
      for (let wx = x + 8; wx < x + bwPx - 10; wx += 14) {
        if (((Math.floor(wx + wy) * 13) % 5) === 0) {
          ctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
    ctx.fillStyle = '#0c0818';
  }
}

function drawBackdropWall(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const wallTop = h * 0.45;
  const wallBottom = h * 0.72;

  // Brick back wall
  const brickGrad = ctx.createLinearGradient(0, wallTop, 0, wallBottom);
  brickGrad.addColorStop(0, '#2c1824');
  brickGrad.addColorStop(1, '#190f19');
  ctx.fillStyle = brickGrad;
  ctx.fillRect(0, wallTop, w, wallBottom - wallTop);

  // Brick mortar lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let y = wallTop + 12; y < wallBottom; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Chain-link fence top above wall
  const fenceTop = h * 0.34;
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = -h; x < w + h; x += 22) {
    ctx.moveTo(x, fenceTop);
    ctx.lineTo(x + (wallTop - fenceTop), wallTop);
    ctx.moveTo(x + (wallTop - fenceTop), fenceTop);
    ctx.lineTo(x, wallTop);
  }
  ctx.stroke();
  // Top fence rail
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, fenceTop);
  ctx.lineTo(w, fenceTop);
  ctx.stroke();
  ctx.restore();

  // Graffiti on the brick wall
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.font = `900 ${Math.round(h * 0.065)}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';

  // Left tag
  ctx.save();
  ctx.translate(w * 0.22, h * 0.57);
  ctx.rotate(-0.07);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText('COGITO ERGO DRIP', 0, 0);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('COGITO ERGO DRIP', 0, 0);
  ctx.restore();

  // Center tag
  ctx.save();
  ctx.translate(w * 0.5, h * 0.54);
  ctx.font = `900 ${Math.round(h * 0.08)}px Impact, "Arial Black", sans-serif`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText('AGORA CYPHER 2K4', 0, 0);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('AGORA CYPHER 2K4', 0, 0);
  ctx.restore();

  // Right tag
  ctx.save();
  ctx.translate(w * 0.79, h * 0.58);
  ctx.rotate(0.06);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText('NO FALLACIES', 0, 0);
  ctx.fillStyle = '#f472b6';
  ctx.fillText('NO FALLACIES', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawFloorAndMat(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: MatchState,
): void {
  const floorTop = h * 0.7;
  const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h);
  floorGrad.addColorStop(0, '#1e1b2e');
  floorGrad.addColorStop(0.35, '#141220');
  floorGrad.addColorStop(1, '#09090f');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorTop, w, h - floorTop);

  // Subtle basketball/street court line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, floorTop + 3);
  ctx.lineTo(w, floorTop + 3);
  ctx.stroke();

  // Cardboard Breakdance Mat in the center!
  const matTop = h * 0.745;
  const matBottom = h * 0.89;
  const topHalf = w * 0.29;
  const botHalf = w * 0.36;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - topHalf, matTop);
  ctx.lineTo(w * 0.5 + topHalf, matTop);
  ctx.lineTo(w * 0.5 + botHalf, matBottom);
  ctx.lineTo(w * 0.5 - botHalf, matBottom);
  ctx.closePath();

  const cardGrad = ctx.createLinearGradient(0, matTop, 0, matBottom);
  cardGrad.addColorStop(0, '#a16207');
  cardGrad.addColorStop(0.5, '#ca8a04');
  cardGrad.addColorStop(1, '#854d0e');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#422006';
  ctx.stroke();

  // Fold crease down the middle of the cardboard box
  ctx.strokeStyle = 'rgba(66, 32, 6, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, matTop);
  ctx.lineTo(w * 0.5, matBottom);
  ctx.stroke();

  // Duct tape corners
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(w * 0.5 - topHalf - 8, matTop - 4, 24, 9);
  ctx.fillRect(w * 0.5 + topHalf - 16, matTop - 4, 24, 9);
  ctx.fillRect(w * 0.5 - botHalf - 10, matBottom - 6, 28, 10);
  ctx.fillRect(w * 0.5 + botHalf - 18, matBottom - 6, 28, 10);

  // Glow ring during Dance-Off
  if (state.phase === 'dance' || state.phase === 'dance_intro' || state.phase === 'finisher') {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, (matTop + matBottom) * 0.52, w * 0.25, h * 0.048, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrowd(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: MatchState,
  beatBounce: number,
): void {
  const baseLine = h * 0.725;
  const excitement = Math.min(1, state.crowdEnergy + (state.phase === 'dance' ? 0.35 : 0));

  for (const person of crowdSeeds) {
    // Keep center slightly open for visibility
    const px = person.x * w;
    const bounce = Math.abs(Math.sin(state.beatPhase * Math.PI + person.phase)) * (5 + excitement * 14);
    const py = baseLine - bounce;
    const scale = (h / 540) * person.height;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#090714';
    // Torso
    ctx.beginPath();
    ctx.roundRect(-16, -48, 32, 50, 8);
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(0, -61, 13, 0, Math.PI * 2);
    ctx.fill();

    if (person.hat === 'cap') {
      ctx.fillRect(-13, -76, 26, 10);
      ctx.fillRect(2, -68, 17, 4);
    }

    // Raised cheering arms when hype is high
    if (excitement > 0.3 || beatBounce > 0.72) {
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#090714';
      const wave = Math.sin(state.songTime * 10 + person.phase) * 7;
      ctx.beginPath();
      ctx.moveTo(-13, -40);
      ctx.lineTo(-24, -68 + wave);
      ctx.moveTo(13, -40);
      ctx.lineTo(24, -68 - wave);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSpeakerStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kickPulse: number,
  dir: number,
): void {
  const scale = Math.min(w / 1100, h / 600);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * dir, scale);

  // Bottom sub cabinet
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-48, -125, 96, 125, 8);
  ctx.fill();
  ctx.stroke();

  // Top cabinet
  ctx.beginPath();
  ctx.roundRect(-42, -210, 84, 82, 8);
  ctx.fill();
  ctx.stroke();

  // Woofers thumping on kick!
  const pump = 1 + kickPulse * 0.14;
  for (const [wy, wr] of [
    [-62, 34],
    [-168, 25],
  ] as const) {
    ctx.save();
    ctx.translate(0, wy);
    ctx.scale(pump, pump);
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, 0, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(0, 0, wr * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Chrome rim sparkle
    if (kickPulse > 0.35) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${kickPulse * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wr + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawSpotlights(ctx: CanvasRenderingContext2D, w: number, h: number, state: MatchState): void {
  ctx.save();
  const isDance = state.phase === 'dance' || state.phase === 'dance_intro' || state.phase === 'finisher';
  const alpha = isDance ? 0.24 : 0.09;

  const sweep = Math.sin(state.songTime * 1.9) * w * 0.08;
  const leftTarget =
    state.spotlightOwner === 0 ? w * 0.36 : state.spotlightOwner === 1 ? w * 0.64 : w * 0.45 + sweep;
  const rightTarget =
    state.spotlightOwner === 0 ? w * 0.36 : state.spotlightOwner === 1 ? w * 0.64 : w * 0.55 - sweep;

  // Left cyan beam
  const g1 = ctx.createLinearGradient(w * 0.15, 0, leftTarget, h * 0.85);
  g1.addColorStop(0, `rgba(34, 211, 238, ${alpha * 1.3})`);
  g1.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.moveTo(w * 0.12, 0);
  ctx.lineTo(w * 0.2, 0);
  ctx.lineTo(leftTarget + w * 0.14, h * 0.86);
  ctx.lineTo(leftTarget - w * 0.14, h * 0.86);
  ctx.closePath();
  ctx.fill();

  // Right magenta beam
  const g2 = ctx.createLinearGradient(w * 0.85, 0, rightTarget, h * 0.85);
  g2.addColorStop(0, `rgba(236, 72, 153, ${alpha * 1.3})`);
  g2.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.moveTo(w * 0.8, 0);
  ctx.lineTo(w * 0.88, 0);
  ctx.lineTo(rightTarget + w * 0.14, h * 0.86);
  ctx.lineTo(rightTarget - w * 0.14, h * 0.86);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function getPoseAngles(pose: FighterPose, beatPhase: number, timerRatio: number): RigAngles {
  const b = Math.sin(beatPhase * Math.PI * 2);
  const bAbs = Math.abs(Math.sin(beatPhase * Math.PI));

  switch (pose) {
    case 'jab':
      return {
        bodyY: -4,
        bodyX: 28,
        torsoTilt: 0.24,
        headTilt: 0.08,
        lUpperArm: -0.4,
        lForearm: -0.8,
        rUpperArm: -1.45,
        rForearm: 0.1,
        lLeg: -0.25,
        rLeg: 0.32,
      };
    case 'windup':
      return {
        bodyY: 6,
        bodyX: -14,
        torsoTilt: -0.25,
        headTilt: -0.1,
        lUpperArm: 0.3,
        lForearm: -0.4,
        rUpperArm: -2.4,
        rForearm: -0.5,
        lLeg: 0.22,
        rLeg: -0.18,
        palmScale: 1.35,
      };
    case 'slap':
      return {
        bodyY: -8,
        bodyX: 48,
        torsoTilt: 0.35,
        headTilt: 0.12,
        lUpperArm: -0.9,
        lForearm: -0.3,
        rUpperArm: -1.3,
        rForearm: 0.15,
        lLeg: -0.34,
        rLeg: 0.4,
        palmScale: 1.7,
        slapArc: true,
      };
    case 'parry':
      return {
        bodyY: 6,
        bodyX: -6,
        torsoTilt: -0.08,
        headTilt: -0.05,
        lUpperArm: -1.1,
        lForearm: -1.2,
        rUpperArm: -1.2,
        rForearm: -1.1,
        lLeg: 0.22,
        rLeg: -0.22,
        shield: true,
      };
    case 'hit':
      return {
        bodyY: 4,
        bodyX: -24 * timerRatio,
        torsoTilt: -0.34,
        headTilt: -0.42,
        lUpperArm: 0.8,
        lForearm: 0.4,
        rUpperArm: 0.6,
        rForearm: 0.5,
        lLeg: 0.18,
        rLeg: -0.25,
      };
    case 'dance_toprock':
      return {
        bodyY: -bAbs * 14,
        bodyX: b * 14,
        torsoTilt: b * 0.14,
        headTilt: -b * 0.12,
        lUpperArm: -0.9 + b * 0.5,
        lForearm: -0.7,
        rUpperArm: -0.9 - b * 0.5,
        rForearm: -0.7,
        lLeg: b * 0.45,
        rLeg: -b * 0.45,
      };
    case 'dance_pop': {
      // Snappy quantized robot ticks
      const snap = Math.round(b * 2) / 2;
      return {
        bodyY: -Math.abs(snap) * 10,
        bodyX: snap * 10,
        torsoTilt: snap * 0.18,
        headTilt: -snap * 0.22,
        lUpperArm: -1.5 + snap * 0.7,
        lForearm: -1.2,
        rUpperArm: -0.6 - snap * 0.8,
        rForearm: -1.4,
        lLeg: 0.15,
        rLeg: -0.15,
      };
    }
    case 'dance_krump':
      return {
        bodyY: 10 - bAbs * 18,
        bodyX: b * 8,
        torsoTilt: 0.22 + b * 0.12,
        headTilt: 0.15,
        lUpperArm: -1.8 + b * 0.5,
        lForearm: -0.9,
        rUpperArm: -1.2 - b * 0.6,
        rForearm: -0.5,
        lLeg: -0.35 + b * 0.25,
        rLeg: 0.35 - b * 0.25,
      };
    case 'dance_freeze':
      return {
        bodyY: -18,
        bodyX: 0,
        torsoTilt: 0.45,
        headTilt: -0.2,
        lUpperArm: -2.6,
        lForearm: -0.2,
        rUpperArm: -0.8,
        rForearm: -0.7,
        lLeg: -0.7,
        rLeg: 0.85,
        invert: true,
      };
    case 'ko':
      return {
        bodyY: 56,
        bodyX: -20,
        torsoTilt: -1.45,
        headTilt: -0.3,
        lUpperArm: 0.9,
        lForearm: 0.3,
        rUpperArm: -0.6,
        rForearm: 0.2,
        lLeg: 0.3,
        rLeg: -0.1,
      };
    case 'victory':
      return {
        bodyY: -bAbs * 14,
        bodyX: 0,
        torsoTilt: 0,
        headTilt: b * 0.08,
        lUpperArm: -2.4,
        lForearm: -0.2,
        rUpperArm: -2.4,
        rForearm: -0.2,
        lLeg: 0.2,
        rLeg: -0.2,
      };
    case 'idle':
    default:
      return {
        bodyY: bAbs * 7,
        bodyX: 0,
        torsoTilt: 0.05 + b * 0.03,
        headTilt: b * 0.07,
        lUpperArm: -0.55 + b * 0.12,
        lForearm: -1.05,
        rUpperArm: -0.85 - b * 0.12,
        rForearm: -1.25,
        lLeg: 0.16,
        rLeg: -0.16,
      };
  }
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  x: number,
  floorY: number,
  facing: 1 | -1,
  w: number,
  h: number,
  beatPhase: number,
  beatSin: number,
): void {
  const scale = Math.min(w / 1080, h / 560) * 1.16;
  const timerRatio = fighter.poseDuration > 0 ? Math.max(0, fighter.poseTimer / fighter.poseDuration) : 0;
  const angles = getPoseAngles(fighter.pose, beatPhase, timerRatio);
  const { colors, outfit } = fighter.profile;

  ctx.save();
  ctx.translate(x + angles.bodyX * facing * scale, floorY);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6 * scale, 48 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scale * facing, scale);

  if (angles.invert) {
    // Breakdance Freeze upside-down pivot!
    ctx.translate(0, -78);
    ctx.rotate(Math.PI * 0.85);
    ctx.translate(0, 58);
  }

  ctx.translate(0, angles.bodyY - 96);
  ctx.rotate(angles.torsoTilt);

  // Hit white/red flash filter
  const isFlashing = fighter.hitFlash > 0.05;

  // Back arm
  drawArm(ctx, -18, -32, angles.lUpperArm, angles.lForearm, colors.secondary, colors.skin, 1, isFlashing);

  // Legs (Baggy 2000s jeans/shorts + chunky kicks)
  drawLeg(ctx, -14, 24, angles.lLeg, colors.secondary, '#f8fafc', colors.accent, isFlashing);
  drawLeg(ctx, 14, 24, angles.rLeg, colors.secondary, '#f8fafc', colors.accent, isFlashing);

  // Torso (Oversized 2000s drip)
  ctx.save();
  ctx.fillStyle = isFlashing ? '#ffffff' : colors.primary;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-29, -40, 58, 70, 12);
  ctx.fill();
  ctx.stroke();

  // Outfit details
  if (!isFlashing) {
    if (outfit.top === 'jersey') {
      ctx.fillStyle = colors.secondary;
      ctx.fillRect(-26, -38, 52, 66);
      ctx.fillStyle = colors.accent;
      ctx.font = '900 22px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('00', 0, 6);
    } else if (outfit.top === 'velour') {
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, -38);
      ctx.lineTo(14, 28);
      ctx.stroke();
    } else if (outfit.top === 'puffer') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 3;
      for (const py of [-22, -6, 10]) {
        ctx.beginPath();
        ctx.moveTo(-27, py);
        ctx.lineTo(27, py);
        ctx.stroke();
      }
    } else if (outfit.top === 'trackjacket') {
      ctx.fillStyle = colors.secondary;
      ctx.fillRect(-10, -38, 20, 66);
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(0, 28);
      ctx.stroke();
    }

    // Swinging 2000s Bling Chain + Medallion!
    const swing = angles.torsoTilt * 0.7 + beatSin * 0.14;
    ctx.save();
    ctx.translate(0, -34);
    ctx.rotate(swing);
    ctx.strokeStyle = colors.bling;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(0, 26, 14, 0);
    ctx.stroke();
    ctx.fillStyle = colors.bling;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#09090b';
    ctx.font = '900 12px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symbol =
      outfit.chain === 'question' ? '?' : outfit.chain === 'bolt' ? '⚡' : outfit.chain === 'clock' ? 'XII' : '♀';
    ctx.fillText(symbol, 0, 25);
    ctx.restore();
  }
  ctx.restore();

  // Head + Hair/Beard + Shades + Hat
  ctx.save();
  ctx.translate(0, -64);
  ctx.rotate(angles.headTilt);

  // Neck
  ctx.fillStyle = colors.skin;
  ctx.fillRect(-9, 10, 18, 18);

  // Face
  ctx.fillStyle = isFlashing ? '#ffffff' : colors.skin;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isFlashing) {
    // Character-specific facial hair & hair
    if (fighter.profile.id === 'socrates') {
      // Curly Greek beard
      ctx.fillStyle = colors.hair;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-10, 14, 10, 0, Math.PI * 2);
      ctx.arc(0, 19, 12, 0, Math.PI * 2);
      ctx.arc(10, 14, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (fighter.profile.id === 'nietzsche') {
      // Iconic giant handlebar mustache
      ctx.fillStyle = colors.hair;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-8, 12, 14, 7, -0.2, 0, Math.PI * 2);
      ctx.ellipse(10, 12, 14, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (fighter.profile.id === 'kant') {
      // 18th-century powdered side curls
      ctx.fillStyle = colors.hair;
      ctx.beginPath();
      ctx.arc(-24, 2, 9, 0, Math.PI * 2);
      ctx.arc(-22, 12, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (fighter.profile.id === 'beauvoir') {
      // Sleek bob + big hoop earring
      ctx.fillStyle = colors.hair;
      ctx.beginPath();
      ctx.arc(-10, -4, 21, Math.PI * 0.55, Math.PI * 1.65);
      ctx.fill();
      ctx.strokeStyle = colors.bling;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-14, 12, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Eyes / Mouth
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(10, -3, 3, 0, Math.PI * 2);
    ctx.arc(-2, -3, 3, 0, Math.PI * 2);
    ctx.fill();

    // Expressive mouth
    if (fighter.pose === 'slap' || fighter.pose === 'jab' || fighter.pose === 'hit') {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(6, 10, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.lineTo(12, 8);
      ctx.stroke();
    }

    // Shades (unless knocked off)
    if (!fighter.shadesKnocked && outfit.shades !== 'none') {
      ctx.save();
      if (outfit.shades === 'stunna') {
        ctx.fillStyle = '#09090b';
        ctx.strokeStyle = colors.bling;
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -9, 17, 10);
        ctx.strokeRect(-10, -9, 17, 10);
        ctx.fillRect(9, -9, 17, 10);
        ctx.strokeRect(9, -9, 17, 10);
      } else if (outfit.shades === 'visor') {
        ctx.fillStyle = 'rgba(236, 72, 153, 0.78)';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8, -10, 34, 11, 4);
        ctx.fill();
        ctx.stroke();
      } else if (outfit.shades === 'round') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-2, -4, 7.5, 0, Math.PI * 2);
        ctx.arc(14, -4, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2000s Hat (affected by hit knockback physics!)
    ctx.save();
    ctx.translate(fighter.hatOffset.x, fighter.hatOffset.y);
    ctx.rotate(fighter.hatOffset.rot);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    if (outfit.hat === 'fitted') {
      ctx.fillStyle = colors.secondary;
      ctx.beginPath();
      ctx.arc(0, -14, 24, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Sideways brim
      ctx.fillStyle = colors.accent;
      ctx.fillRect(-30, -16, 22, 6);
      ctx.strokeRect(-30, -16, 22, 6);
    } else if (outfit.hat === 'bucket') {
      ctx.fillStyle = colors.secondary;
      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.lineTo(-17, -34);
      ctx.lineTo(17, -34);
      ctx.lineTo(24, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-31, -10);
      ctx.lineTo(31, -10);
      ctx.lineTo(24, -16);
      ctx.lineTo(-24, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (outfit.hat === 'kangol') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(-2, -20, 26, 13, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (outfit.hat === 'beret') {
      ctx.fillStyle = colors.primary;
      ctx.beginPath();
      ctx.ellipse(-4, -22, 27, 12, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore(); // end head

  // Front arm (slap/jab arm)
  drawArm(
    ctx,
    16,
    -30,
    angles.rUpperArm,
    angles.rForearm,
    colors.primary,
    colors.skin,
    angles.palmScale ?? 1,
    isFlashing,
  );

  // Slap smear arc!
  if (angles.slapArc) {
    ctx.save();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(24, -46, 56, -1.1, 0.35);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(28, -46, 52, -0.95, 0.25);
    ctx.stroke();
    ctx.restore();
  }

  // Vinyl Logic Shield during Parry!
  if (angles.shield) {
    ctx.save();
    ctx.translate(34, -22);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.26)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Vinyl grooves
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  upperAng: number,
  foreAng: number,
  sleeveColor: string,
  skinColor: string,
  palmScale: number,
  flash: boolean,
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(upperAng);

  ctx.fillStyle = flash ? '#ffffff' : sleeveColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-7, 0, 14, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.translate(0, 32);
  ctx.rotate(foreAng);
  ctx.fillStyle = flash ? '#ffffff' : skinColor;
  ctx.beginPath();
  ctx.roundRect(-6, 0, 12, 28, 5);
  ctx.fill();
  ctx.stroke();

  // Open slapping palm / fist
  ctx.translate(0, 30);
  ctx.scale(palmScale, palmScale);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  ang: number,
  pantColor: string,
  shoeColor: string,
  shoeAccent: string,
  flash: boolean,
): void {
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(ang);

  // Baggy 2000s pant leg
  ctx.fillStyle = flash ? '#ffffff' : pantColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-12, 0, 24, 58, 7);
  ctx.fill();
  ctx.stroke();

  // Chunky 2000s sneaker
  ctx.fillStyle = flash ? '#ffffff' : shoeColor;
  ctx.beginPath();
  ctx.roundRect(-12, 54, 34, 17, 6);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = shoeAccent;
    ctx.fillRect(-8, 65, 28, 5);
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], w: number, h: number): void {
  for (const p of particles) {
    const px = p.x * w;
    const py = p.y * h;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.rot);
    ctx.globalAlpha = alpha;

    if (p.kind === 'page') {
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
      ctx.strokeRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
    } else if (p.kind === 'bling' || p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.35, -p.size * 0.35);
      ctx.lineTo(p.size, 0);
      ctx.lineTo(p.size * 0.35, p.size * 0.35);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.35, p.size * 0.35);
      ctx.lineTo(-p.size, 0);
      ctx.lineTo(-p.size * 0.35, -p.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawQuipBubble(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  x: number,
  y: number,
  dir: 1 | -1,
  w: number,
  h: number,
): void {
  if (fighter.quipTimer <= 0 || !fighter.lastQuip) return;
  const alpha = Math.min(1, fighter.quipTimer * 3);
  ctx.save();
  ctx.globalAlpha = alpha;

  const fontSize = Math.max(12, Math.round(h * 0.025));
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;

  const maxW = w * 0.31;
  const words = fighter.lastQuip.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW - 22 && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineH = fontSize * 1.2;
  const boxW = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 26);
  const boxH = lines.length * lineH + 18;
  const bx = Math.max(16, Math.min(w - boxW - 16, x - boxW * 0.5 + dir * 20));
  const by = Math.max(58, y - boxH);

  // Comic drop shadow
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(bx + 4, by + 4, boxW, boxH, 10);
  ctx.fill();

  // Bubble body
  ctx.fillStyle = '#fefce8';
  ctx.strokeStyle = fighter.profile.colors.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  // Tail
  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.moveTo(x - 8, by + boxH - 2);
  ctx.lineTo(x + dir * 10, by + boxH + 14);
  ctx.lineTo(x + 10, by + boxH - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#09090b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, idx) => {
    ctx.fillText(l, bx + boxW * 0.5, by + 10 + lineH * (idx + 0.5));
  });

  ctx.restore();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, state: MatchState, w: number, h: number): void {
  for (const ft of state.floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    const popScale = progress < 0.15 ? 0.5 + (progress / 0.15) * 0.7 : 1.05;
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 2.2);

    ctx.save();
    ctx.translate(ft.x * w, ft.y * h);
    ctx.scale(ft.scale * popScale, ft.scale * popScale);
    ctx.globalAlpha = alpha;

    const fontSize = Math.round(h * 0.052);
    ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = ft.stroke;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subtext) {
      ctx.font = `800 ${Math.round(fontSize * 0.45)}px "Trebuchet MS", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeText(ft.subtext, 0, fontSize * 0.68);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ft.subtext, 0, fontSize * 0.68);
    }

    ctx.restore();
  }
}

function drawCamcorderOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: MatchState): void {
  ctx.save();
  // Subtle edge vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 2004 MiniDV REC badge bottom-left of canvas
  const blink = Math.floor(state.songTime * 2) % 2 === 0;
  ctx.font = '700 12px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.textAlign = 'left';
  ctx.fillText('SP  00:12:04  AGORA-DV', 16, h - 14);
  if (blink) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(178, h - 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
