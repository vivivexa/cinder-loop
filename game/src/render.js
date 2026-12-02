// Canvas rendering of the circuit: ground, road, gantry, gates, cars, particles.

import { KMH_PER_PX, PALETTES, VIEW_H, VIEW_W, clamp } from './config.js';
import { trackPointAt } from './tracks.js';

export function drawWorld(ctx, race, view) {
  const { track } = race;
  const pal = PALETTES[track.def.biome];
  ctx.save();
  if (view.shake > 0.05) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  // Chase camera: world point (cam.x, cam.y) lands at screen centre, scaled by zoom.
  const cam = view.cam || { x: VIEW_W / 2, y: VIEW_H / 2, zoom: view.zoom || 1 };
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, track, pal);
  drawTrackSurface(ctx, track, pal);
  drawLandmarks(ctx, track, pal);
  drawSkidMarks(ctx, race);
  drawCheckpointGates(ctx, race, pal);
  drawStartLine(ctx, track, pal);
  drawFinishGantry(ctx, track, pal);
  drawBrakeChevrons(ctx, track, pal);
  drawParticles(ctx, race);
  drawSpeedTrails(ctx, race);
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCarBody(ctx, car);
  ctx.restore();
}

function drawGround(ctx, track, pal) {
  // Oversized fill: the chase camera can see past the world edges at high zoom.
  const grad = ctx.createLinearGradient(0, -320, 0, VIEW_H + 320);
  grad.addColorStop(0, pal.sky);
  grad.addColorStop(0.35, pal.ground);
  grad.addColorStop(1, pal.groundDark);
  ctx.fillStyle = grad;
  ctx.fillRect(-460, -340, VIEW_W + 920, VIEW_H + 680);
  // Infield tint: fill the loop interior so the circuit shape pops.
  ctx.beginPath();
  track.samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = pal.infield;
  ctx.globalAlpha = track.def.biome === 'lagoon' ? 0.95 : 0.4;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (track.def.biome === 'lagoon') drawLagoonRipples(ctx, track);
  if (track.def.biome === 'aurora') drawAuroraBands(ctx);
  for (const d of track.decor) drawDecor(ctx, d, track.def.biome, pal);
}

function drawLagoonRipples(ctx, track) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const x = 480 + i * 52, y = 330 + Math.sin(i * 1.7) * 26;
    ctx.beginPath();
    ctx.arc(x, y, 16 + (i % 3) * 7, 0.3, 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAuroraBands(ctx) {
  ctx.save();
  const bands = ['rgba(94,230,168,0.30)', 'rgba(140,110,255,0.24)', 'rgba(94,200,230,0.20)'];
  bands.forEach((color, i) => {
    ctx.beginPath();
    ctx.moveTo(-460, 26 + i * 18);
    for (let x = -460; x <= VIEW_W + 460; x += 80) {
      ctx.lineTo(x, 26 + i * 18 + Math.sin(x / 150 + i * 2) * 12);
    }
    ctx.lineTo(VIEW_W + 460, -340);
    ctx.lineTo(-460, -340);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 173) % (VIEW_W + 600)) - 300, y = (i * 61) % 90;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawDecor(ctx, d, biome, pal) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);
  ctx.scale(d.size, d.size);
  if (biome === 'desert') {
    if (d.kind === 0) { // cactus
      ctx.fillStyle = pal.decor;
      ctx.fillRect(-3, -12, 6, 24);
      ctx.fillRect(-10, -6, 5, 10);
      ctx.fillRect(5, -2, 5, 9);
    } else if (d.kind === 1) { // rock
      ctx.fillStyle = '#a87c58';
      ctx.beginPath();
      ctx.moveTo(-9, 6); ctx.lineTo(-4, -6); ctx.lineTo(5, -8); ctx.lineTo(10, 5);
      ctx.closePath(); ctx.fill();
    } else { // scrub
      ctx.strokeStyle = '#8a9550';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(i * 4, -6 - Math.abs(i)); ctx.stroke();
      }
    }
  } else if (biome === 'lagoon') {
    if (d.kind === 0) { // palm
      ctx.strokeStyle = '#8a6b42'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(3, 0, 6, -8); ctx.stroke();
      ctx.strokeStyle = pal.decor; ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const a = -0.4 - i * 0.55;
        ctx.beginPath(); ctx.moveTo(6, -8);
        ctx.quadraticCurveTo(6 + Math.cos(a) * 10, -8 + Math.sin(a) * 8, 6 + Math.cos(a) * 17, -8 + Math.sin(a) * 13 + 4);
        ctx.stroke();
      }
    } else if (d.kind === 1) { // boat hull
      ctx.fillStyle = '#b5563c';
      ctx.beginPath();
      ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.lineTo(8, 7); ctx.lineTo(-8, 7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f6f1e2'; ctx.fillRect(-1, -9, 2, 9);
    } else { // beach umbrella
      ctx.fillStyle = '#e07a4a';
      ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f6f1e2';
      ctx.beginPath(); ctx.arc(0, 0, 6, Math.PI, 0); ctx.fill();
    }
  } else { // aurora snow pines and drifts
    if (d.kind === 0) {
      ctx.fillStyle = pal.decor;
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(9, 2); ctx.lineTo(-9, 2); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(11, 9); ctx.lineTo(-11, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(4, -9); ctx.lineTo(-4, -9); ctx.closePath(); ctx.fill();
    } else if (d.kind === 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#7d8db3';
      ctx.beginPath();
      ctx.moveTo(-8, 6); ctx.lineTo(-2, -7); ctx.lineTo(6, -5); ctx.lineTo(9, 6);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawTrackSurface(ctx, track, pal) {
  const path = () => {
    ctx.beginPath();
    track.samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Runoff shoulder, then alternating kerbs, then asphalt.
  path(); ctx.strokeStyle = pal.groundDark; ctx.lineWidth = track.width + 30; ctx.stroke();
  path(); ctx.strokeStyle = pal.kerbA; ctx.lineWidth = track.width + 13; ctx.stroke();
  path(); ctx.strokeStyle = pal.kerbB; ctx.lineWidth = track.width + 13;
  ctx.setLineDash([26, 26]); ctx.stroke(); ctx.setLineDash([]);
  path(); ctx.strokeStyle = pal.asphaltEdge; ctx.lineWidth = track.width + 4; ctx.stroke();
  path(); ctx.strokeStyle = pal.asphalt; ctx.lineWidth = track.width; ctx.stroke();
  // Racing-line sheen + dashed centre line.
  path(); ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = track.width * 0.52; ctx.stroke();
  path(); ctx.strokeStyle = pal.line; ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  drawApexKerbs(ctx, track, pal);
}

// Corners get heavy red/white kerbing so braking zones read at a glance.
function drawApexKerbs(ctx, track, pal) {
  const samples = track.samples;
  const off = track.width / 2 + 7;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineWidth = 11;
  for (let i = 0; i < samples.length; i += 2) {
    const a = samples[i];
    if (a.curvature < 0.0125) continue;
    const b = samples[(i + 2) % samples.length];
    ctx.strokeStyle = Math.floor(a.s / 24) % 2 === 0 ? pal.kerbB : pal.kerbA;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * off, a.y + a.ny * side * off);
      ctx.lineTo(b.x + b.nx * side * off, b.y + b.ny * side * off);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawStartLine(ctx, track, pal) {
  const p = trackPointAt(track, 0);
  const half = track.width / 2;
  const cols = 8, rows = 2, cellW = track.width / cols, cellH = 9;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#141414' : '#f8f8f8';
      ctx.fillRect(-cellH + r * cellH, -half + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

export function drawFinishGantry(ctx, track, pal) {
  const p = trackPointAt(track, 0);
  const half = track.width / 2 + 14;
  const ax = p.x + p.nx * -half, ay = p.y + p.ny * -half;
  const bx = p.x + p.nx * half, by = p.y + p.ny * half;
  ctx.save();
  ctx.strokeStyle = '#2c2c34';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(ax - 4, ay - 4, 8, 8);
  ctx.fillRect(bx - 4, by - 4, 8, 8);
  // Checker banner stretched across the road.
  const angle = Math.atan2(by - ay, bx - ax);
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  const bannerW = half * 2, bannerH = 30;
  ctx.fillStyle = pal.banner;
  ctx.fillRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH);
  // Checker strips along both long edges, solid centre band for the FINISH text.
  const sq = 8;
  for (let x = -bannerW / 2; x < bannerW / 2; x += sq) {
    const dark = (((x / sq) | 0) % 2 === 0);
    ctx.fillStyle = dark ? '#141414' : '#f8f8f8';
    ctx.fillRect(x, -bannerH / 2, sq, sq);
    ctx.fillStyle = dark ? '#f8f8f8' : '#141414';
    ctx.fillRect(x, bannerH / 2 - sq, sq, sq);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ FINISH ★', 0, 1);
  // Flags on the posts.
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.moveTo(-bannerW / 2, -bannerH / 2); ctx.lineTo(-bannerW / 2 + 16, -bannerH / 2 + 4); ctx.lineTo(-bannerW / 2, -bannerH / 2 + 9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(bannerW / 2, -bannerH / 2); ctx.lineTo(bannerW / 2 - 16, -bannerH / 2 + 4); ctx.lineTo(bannerW / 2, -bannerH / 2 + 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawCheckpointGates(ctx, race, pal) {
  const { track } = race;
  const half = track.width / 2 + 6;
  track.gates.forEach((gateS, i) => {
    const p = trackPointAt(track, gateS);
    const isNext = race.player.nextGate === i && race.player.finishTime === null;
    const ax = p.x + p.nx * -half, ay = p.y + p.ny * -half;
    const bx = p.x + p.nx * half, by = p.y + p.ny * half;
    ctx.save();
    ctx.strokeStyle = isNext ? '#ffe45e' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = isNext ? 5 : 3;
    ctx.setLineDash(isNext ? [] : [7, 7]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = isNext ? '#ffe45e' : '#cfd6e4';
    ctx.beginPath(); ctx.arc(ax, ay, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isNext ? '#ffe45e' : 'rgba(255,255,255,0.75)';
    ctx.fillText(`CP${i + 1}`, p.x + p.nx * (half + 14), p.y + p.ny * (half + 14));
    ctx.restore();
  });
}

export function drawBrakeChevrons(ctx, track, pal) {
  ctx.save();
  for (const markerS of track.brakeMarkers) {
    const p = trackPointAt(track, markerS - 26);
    const side = p.curvature > 0 ? 1 : 1;
    const x = p.x + p.nx * (track.width / 2 + 16) * side;
    const y = p.y + p.ny * (track.width / 2 + 16) * side;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.fillStyle = pal.accent;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 9 - 4, -8); ctx.lineTo(k * 9 + 5, 0); ctx.lineTo(k * 9 - 4, 8);
      ctx.lineTo(k * 9 - 1, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

// Trackside landmarks: a grandstand at the finish, a gate arch over the sharpest
// corner, and one infield feature per biome. Drawn under the cars, over the road.
export function drawLandmarks(ctx, track, pal) {
  drawFinishGrandstand(ctx, track, pal);
  drawApexGate(ctx, track, pal);
  if (track.def.biome === 'desert') drawOasis(ctx, track, pal);
  else if (track.def.biome === 'lagoon') drawLighthouse(ctx, track, pal);
  else drawIgloo(ctx, track, pal);
}

function drawFinishGrandstand(ctx, track, pal) {
  const p = trackPointAt(track, 12);
  const { cx, cy } = track.bounds;
  const outward = (p.x - cx) * p.nx + (p.y - cy) * p.ny >= 0 ? 1 : -1;
  const gx = p.x + p.nx * outward * (track.width / 2 + 56);
  const gy = p.y + p.ny * outward * (track.width / 2 + 56);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  if (outward < 0) ctx.scale(1, -1);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.roundRect(-88, -20, 176, 48, 6); ctx.fill();
  ctx.fillStyle = '#7a4a30';
  ctx.beginPath(); ctx.roundRect(-86, -24, 172, 46, 6); ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-86, -24, 172, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ ${track.def.name} ★`, 0, -17);
  // Crowd speckles in three rows (deterministic hash, no per-frame flicker).
  const crowd = ['#f2f2f2', '#ffd23e', '#e2452f', '#2f7fe2', '#39b56b', '#f6c177'];
  for (let i = 0; i < 72; i++) {
    ctx.fillStyle = crowd[i % crowd.length];
    ctx.fillRect(-79 + ((i * 37) % 156), -8 + ((i * 53) % 24), 3.4, 3.4);
  }
  ctx.fillStyle = '#5d3822';
  ctx.fillRect(-86, 14, 172, 8);
  // Flag poles along the roof.
  [-78, -26, 26, 78].forEach((fx, i) => {
    ctx.strokeStyle = '#3a3a42';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, -24); ctx.lineTo(fx, -42); ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? pal.accent : '#f8f8f8';
    ctx.beginPath();
    ctx.moveTo(fx, -42); ctx.lineTo(fx + 15, -37); ctx.lineTo(fx, -32);
    ctx.closePath(); ctx.fill();
  });
  ctx.restore();
}

function drawApexGate(ctx, track, pal) {
  let apex = track.samples[0];
  for (const p of track.samples) if (p.curvature > apex.curvature) apex = p;
  const half = track.width / 2 + 12;
  const ax = apex.x - apex.nx * half, ay = apex.y - apex.ny * half;
  const bx = apex.x + apex.nx * half, by = apex.y + apex.ny * half;
  const stone = track.def.biome === 'aurora' ? '#bcd8f2' : track.def.biome === 'lagoon' ? '#8a5a3c' : '#9a7d5f';
  const stoneDark = track.def.biome === 'aurora' ? '#8fb4dc' : track.def.biome === 'lagoon' ? '#6e452c' : '#77603f';
  ctx.save();
  // Lintel first (cars pass over it visually), then the two pillars.
  ctx.strokeStyle = stoneDark;
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = stone;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.save();
  ctx.translate(apex.x, apex.y);
  ctx.rotate(Math.atan2(apex.ty, apex.tx));
  ctx.fillRect(-8, -8, 16, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲', 0, 1);
  ctx.restore();
  for (const [px, py] of [[ax, ay], [bx, by]]) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(apex.ty, apex.tx));
    ctx.fillStyle = stone;
    ctx.fillRect(-10, -12, 20, 24);
    ctx.strokeStyle = stoneDark;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-10, -12, 20, 24);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(-12, -15, 24, 5);
    ctx.restore();
  }
  ctx.restore();
}

function drawPalm(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.quadraticCurveTo(3, 0, 7, -9); ctx.stroke();
  ctx.strokeStyle = '#3e7d5a';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    const a = -0.3 - i * 0.52;
    ctx.beginPath(); ctx.moveTo(7, -9);
    ctx.quadraticCurveTo(7 + Math.cos(a) * 11, -9 + Math.sin(a) * 9, 7 + Math.cos(a) * 19, -9 + Math.sin(a) * 14 + 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOasis(ctx, track, pal) {
  const { cx, cy } = track.bounds;
  const ox = cx - 30, oy = cy + 6;
  ctx.save();
  ctx.fillStyle = '#e8d9a8';
  ctx.beginPath(); ctx.ellipse(ox, oy, 76, 38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3fa7c8';
  ctx.beginPath(); ctx.ellipse(ox, oy, 64, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6fc3dd';
  ctx.beginPath(); ctx.ellipse(ox - 12, oy - 6, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + 14, oy + 4, 15, 0.4, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(ox - 26, oy + 8, 10, 0.4, 2.2); ctx.stroke();
  drawPalm(ctx, ox - 58, oy - 22, 1.25);
  drawPalm(ctx, ox + 52, oy - 26, 1.05);
  drawPalm(ctx, ox + 30, oy + 24, 0.9);
  ctx.fillStyle = '#a87c58';
  ctx.beginPath();
  ctx.moveTo(ox - 44, oy + 26); ctx.lineTo(ox - 36, oy + 14); ctx.lineTo(ox - 24, oy + 18); ctx.lineTo(ox - 22, oy + 28);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, track, pal) {
  const { cx, cy } = track.bounds;
  const ox = cx + 110, oy = cy - 30;
  ctx.save();
  ctx.fillStyle = '#e9ddba';
  ctx.beginPath(); ctx.ellipse(ox, oy + 14, 40, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,170,0.3)';
  ctx.beginPath();
  ctx.moveTo(ox, oy - 26); ctx.lineTo(ox + 86, oy - 44); ctx.lineTo(ox + 86, oy - 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6f1e2';
  ctx.beginPath();
  ctx.moveTo(ox - 10, oy + 14); ctx.lineTo(ox - 6, oy - 22); ctx.lineTo(ox + 6, oy - 22); ctx.lineTo(ox + 10, oy + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.fillRect(ox - 8, oy + 2, 16, 7);
  ctx.fillRect(ox - 6.6, oy - 12, 13.2, 6);
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(ox - 7, oy - 30, 14, 8);
  ctx.fillStyle = '#ffe45e';
  ctx.beginPath(); ctx.arc(ox, oy - 26, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawIgloo(ctx, track, pal) {
  const { cx, cy } = track.bounds;
  const ox = cx - 60, oy = cy + 10;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ox, oy + 12, 30, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#c9d8ee';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox, oy + 12, 30, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ox - 30, oy + 2); ctx.lineTo(ox + 30, oy + 2); ctx.stroke();
  ctx.fillStyle = '#dfeaff';
  ctx.fillRect(ox + 16, oy + 2, 18, 12);
  ctx.strokeStyle = '#3a3a42';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ox, oy - 18); ctx.lineTo(ox, oy - 36); ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(ox, oy - 36); ctx.lineTo(ox + 16, oy - 31); ctx.lineTo(ox, oy - 26);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawSkidMarks(ctx, race) {
  ctx.save();
  ctx.strokeStyle = 'rgba(16,12,9,0.62)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (const skid of race.skids) {
    ctx.globalAlpha = skid.alpha;
    ctx.beginPath();
    ctx.moveTo(skid.x, skid.y);
    ctx.lineTo(skid.x + Math.cos(skid.heading) * 7, skid.y + Math.sin(skid.heading) * 7);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(ctx, race) {
  ctx.save();
  for (const p of race.particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'smoke') {
      ctx.globalAlpha = 0.42 * t;
      ctx.fillStyle = '#ece7db';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.7 - t * 0.7), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'dust') {
      // Bigger, paler puffs so the dust trail survives a still frame.
      ctx.globalAlpha = 0.55 * t;
      ctx.fillStyle = '#ecd9a8';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.3 * t;
      ctx.fillStyle = '#fff6dd';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'streak') {
      // Dark under-stroke first: the white/warm line then reads on sand and asphalt alike.
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.3 * t;
      ctx.strokeStyle = '#241a08';
      ctx.lineWidth = p.boost ? 6.4 : 5.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.dirx * p.len, p.y - p.diry * p.len);
      ctx.stroke();
      ctx.globalAlpha = (p.boost ? 0.95 : 0.78) * t;
      ctx.strokeStyle = p.boost ? '#ffcf7a' : '#ffffff';
      ctx.lineWidth = p.boost ? 4.4 : 3.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.dirx * p.len, p.y - p.diry * p.len);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#ffb03a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
    } else if (p.kind === 'flame') {
      // Layered exhaust flame: orange body, amber mid, pale core, blue base.
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.heading || 0);
      ctx.globalAlpha = 0.85 * t;
      ctx.fillStyle = '#ff7a26';
      ctx.beginPath(); ctx.ellipse(-7, 0, 13 * t + 3, 5 * t + 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath(); ctx.ellipse(-5, 0, 8 * t + 2, 3.2 * t + 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe45e';
      ctx.beginPath(); ctx.ellipse(-3, 0, 4.5 * t + 1, 1.8 * t + 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57c8ff';
      ctx.beginPath(); ctx.ellipse(0, 0, 2.4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// Deterministic motion lines + dust plume behind fast cars. Particles alone can
// thin out between spawns; these trails guarantee speed reads in a frozen frame
// (cover shot, thumbnails) for the player and any fast rival past ~90 km/h.
export function drawSpeedTrails(ctx, race) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const car of race.cars) {
    const speedAbs = car.speedAbs || 0;
    if (speedAbs * KMH_PER_PX < 90) continue;
    const boosting = car.boostTimer > 0;
    const dx = speedAbs > 1 ? car.vx / speedAbs : Math.cos(car.heading);
    const dy = speedAbs > 1 ? car.vy / speedAbs : Math.sin(car.heading);
    const px = -dy, py = dx;
    const L = car.cls.length * (car.isPlayer ? 1.356 : 1.2);
    const W = car.cls.width * (car.isPlayer ? 1.356 : 1.2);
    const len = Math.min(34 + speedAbs * 0.3, 118) * (boosting ? 1.4 : 1);
    // Dust plume: three fading puffs trailing the centre line.
    for (let i = 0; i < 3; i++) {
      const d = L * 0.55 + i * 20;
      ctx.globalAlpha = [0.34, 0.24, 0.15][i];
      ctx.fillStyle = '#ecd9a8';
      ctx.beginPath();
      ctx.ellipse(car.x - dx * d, car.y - dy * d, 9 + i * 4.5, 6 + i * 3, Math.atan2(dy, dx), 0, Math.PI * 2);
      ctx.fill();
    }
    // Three motion lines: dark under-stroke, then white (warm on boost).
    for (const off of [-W * 0.55, 0, W * 0.55]) {
      const sx = car.x - dx * L * 0.35 + px * off;
      const sy = car.y - dy * L * 0.35 + py * off;
      const ex = sx - dx * len * (off === 0 ? 1 : 0.82);
      const ey = sy - dy * len * (off === 0 ? 1 : 0.82);
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#241a08';
      ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.globalAlpha = boosting ? 0.88 : 0.62;
      ctx.strokeStyle = boosting ? '#ffcf7a' : '#ffffff';
      ctx.lineWidth = boosting ? 3.8 : 2.9;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawCarBody(ctx, car) {
  // Drawn 20% larger than the physics footprint so cars stay readable in thumbnails.
  // The player gets a further +13% (1.356x total) so the eye lands on it first.
  const scale = car.isPlayer ? 1.356 : 1.2;
  const L = car.cls.length * scale, W = car.cls.width * scale;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow sells height and speed.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(3, 4, L * 0.54, W * 0.62, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.heading);
  // Wheels.
  ctx.fillStyle = '#141414';
  const wy = W / 2 - 1.5;
  [[L * 0.3, -wy], [L * 0.3, wy], [-L * 0.32, -wy], [-L * 0.32, wy]].forEach(([wx, wyy]) => {
    ctx.fillRect(wx - 5.5, wyy - 2.7, 11, 5.4);
  });
  // Body silhouette per class: Dart slim dart, Mule rounded middle, Ox wide box.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  if (car.cls.id === 'dart') {
    ctx.moveTo(L / 2, 0); ctx.lineTo(L * 0.2, -W * 0.42); ctx.lineTo(-L / 2, -W * 0.3);
    ctx.lineTo(-L / 2, W * 0.3); ctx.lineTo(L * 0.2, W * 0.42); ctx.closePath();
  } else if (car.cls.id === 'ox') {
    ctx.moveTo(L / 2, -W * 0.46); ctx.lineTo(L / 2, W * 0.46); ctx.lineTo(-L / 2, W / 2);
    ctx.lineTo(-L / 2, -W / 2); ctx.closePath();
  } else {
    ctx.moveTo(L / 2, -W * 0.3); ctx.lineTo(L * 0.28, -W / 2); ctx.lineTo(-L / 2, -W * 0.42);
    ctx.lineTo(-L / 2, W * 0.42); ctx.lineTo(L * 0.28, W / 2); ctx.lineTo(L / 2, W * 0.3); ctx.closePath();
  }
  ctx.fill();
  if (car.isPlayer) {
    // Double outline: dark halo under a thick white edge (>=5px on screen at
    // cover zoom) so the player separates from asphalt, sand and rivals alike.
    ctx.strokeStyle = '#241a08';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5.2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  if (car.cls.id === 'dart') {
    // Slim canopy, twin nose stripes, front wing, big rear wing with endplates.
    ctx.fillStyle = 'rgba(18,24,38,0.9)';
    ctx.beginPath();
    ctx.ellipse(-L * 0.1, 0, L * 0.16, W * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-L * 0.02, -3.4, L * 0.42, 2.2);
    ctx.fillRect(-L * 0.02, 1.2, L * 0.42, 2.2);
    ctx.fillStyle = '#22222a';
    ctx.fillRect(L * 0.4, -W * 0.52, 4, W * 1.04);
    ctx.fillRect(-L / 2 - 3, -W * 0.74, 5.5, W * 1.48);
    ctx.fillRect(-L / 2 - 4, -W * 0.74, 8, 3);
    ctx.fillRect(-L / 2 - 4, W * 0.74 - 3, 8, 3);
  } else if (car.cls.id === 'ox') {
    // Boxy hauler: glass cab up front, strapped cargo box on the roof.
    ctx.fillStyle = 'rgba(18,24,38,0.9)';
    ctx.fillRect(L * 0.2, -W * 0.34, L * 0.16, W * 0.68);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-L * 0.38, -W * 0.33, L * 0.46, W * 0.66);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-L * 0.38, -W * 0.33, L * 0.46, W * 0.66);
    ctx.beginPath();
    ctx.moveTo(-L * 0.38, 0); ctx.lineTo(L * 0.08, 0);
    ctx.moveTo(-L * 0.15, -W * 0.33); ctx.lineTo(-L * 0.15, W * 0.33);
    ctx.stroke();
  } else {
    // Mule: central canopy under a bold double racing stripe, small rear spoiler.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-L / 2 + 2, -5, L - 6, 3.2);
    ctx.fillRect(-L / 2 + 2, 1.8, L - 6, 3.2);
    ctx.fillStyle = 'rgba(18,24,38,0.88)';
    ctx.beginPath();
    ctx.ellipse(-L * 0.04, 0, L * 0.2, W * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22222a';
    ctx.fillRect(-L / 2 - 1.5, -W * 0.4, 4, W * 0.8);
  }
  if (car.isPlayer) {
    // Signature silhouette, player only: a wide yellow-black rear wing with
    // endplates plus a centre fin, readable from directly above at 320px.
    // Drawn over the class rear wing so every player class carries the mark.
    const wingW = W * 1.95, wingX = -L / 2 - 4.5, wingD = 7.5;
    ctx.fillStyle = '#241a08';
    ctx.fillRect(-L / 2 + 1, -2, L * 0.3, 4); // centre fin root
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(wingX, -wingW / 2, wingD, wingW);
    ctx.fillStyle = '#241a08';
    for (const fy of [-0.32, 0, 0.32]) {
      ctx.save();
      ctx.translate(wingX + wingD / 2, fy * wingW);
      ctx.rotate(0.5);
      ctx.fillRect(-wingD * 0.9, -2.1, wingD * 1.8, 4.2);
      ctx.restore();
    }
    ctx.fillRect(wingX - 3, -wingW / 2 - 1, 13, 4.4); // endplates
    ctx.fillRect(wingX - 3, wingW / 2 - 3.4, 13, 4.4);
    ctx.strokeStyle = '#241a08';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(wingX, -wingW / 2, wingD, wingW);
    // White nose chevron: direction + identity in one mark.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(L * 0.46, 0); ctx.lineTo(L * 0.3, -W * 0.2); ctx.lineTo(L * 0.34, 0); ctx.lineTo(L * 0.3, W * 0.2);
    ctx.closePath(); ctx.fill();
  }
  // Brake lights.
  if (car.braking) {
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(-L / 2 - 1.5, -W * 0.38, 3.4, 4.6);
    ctx.fillRect(-L / 2 - 1.5, W * 0.38 - 4.6, 3.4, 4.6);
  }
  ctx.restore();
  if (car.isPlayer) {
    // Ring + forward chevron + YOU tag: the player must be caught in <2s at 320px.
    ctx.save();
    ctx.strokeStyle = 'rgba(36,26,8,0.45)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(car.x, car.y, L * 0.8, W * 1.28, car.heading, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.ellipse(car.x, car.y, L * 0.8, W * 1.28, car.heading, 0, Math.PI * 2);
    ctx.stroke();
    // Forward chevron just ahead of the nose, inside the ring's heading axis.
    ctx.save();
    ctx.translate(car.x + Math.cos(car.heading) * L * 0.92, car.y + Math.sin(car.heading) * L * 0.92);
    ctx.rotate(car.heading);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#241a08';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(-6, -7); ctx.lineTo(-2.5, 0); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.translate(car.x, car.y - 58);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#241a08';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-35, -20, 70, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 27); ctx.lineTo(-11, 12); ctx.lineTo(11, 12); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#241a08';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YOU', 0, -3);
    ctx.restore();
  }
}

export function drawMiniTrack(ctx, track, cx, cy, w, h, pal) {
  const xs = track.samples.map((p) => p.x), ys = track.samples.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
  ctx.save();
  ctx.translate(cx - ((minX + maxX) / 2) * scale, cy - ((minY + maxY) / 2) * scale);
  ctx.scale(scale, scale);
  ctx.beginPath();
  track.samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.strokeStyle = pal.asphalt;
  ctx.lineWidth = 26;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(start.x, start.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
