// Race HUD: lap/position/time strip, speed gauge, boost meter, position tower, banners.

import { KMH_PER_PX, PALETTES, RACE_LAPS, VIEW_H, VIEW_W, clamp, formatRaceTime } from './config.js';
import { gapToLeader, playerPosition, standings } from './race.js';
import { trackPointAt } from './tracks.js';

export function drawHud(ctx, race) {
  const player = race.player;
  drawTopStrip(ctx, race);
  drawMinimap(ctx, race);
  drawSpeedGauge(ctx, player);
  drawBoostMeter(ctx, player);
  drawPositionTower(ctx, race);
  drawNextGateArrow(ctx, race);
  drawRaceBanner(ctx, race);
  drawCountdownLights(ctx, race);
  if (player.wrongWay && race.phase === 'race') drawWrongWay(ctx);
}

// Whole-circuit inset: the chase camera crops the world, so the map carries the
// full track shape, every car, the finish, and the next checkpoint.
function drawMinimap(ctx, race) {
  const { track } = race;
  const pal = PALETTES[track.def.biome];
  const x = 14, y = 64, w = 216, h = 160;
  ctx.save();
  panel(ctx, x, y, w, h, 10);
  const { minX, maxX, minY, maxY } = track.bounds;
  const scale = Math.min((w - 24) / (maxX - minX), (h - 34) / (maxY - minY));
  const ox = x + w / 2 - ((minX + maxX) / 2) * scale;
  const oy = y + (h + 10) / 2 - ((minY + maxY) / 2) * scale;
  const px = (wx) => ox + wx * scale;
  const py = (wy) => oy + wy * scale;
  const path = () => {
    ctx.beginPath();
    track.samples.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  path(); ctx.strokeStyle = 'rgba(244,234,216,0.9)'; ctx.lineWidth = 7; ctx.stroke();
  path(); ctx.strokeStyle = pal.asphalt; ctx.lineWidth = 4.4; ctx.stroke();
  // Finish tick + next checkpoint.
  const start = track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start.x) - 3.4, py(start.y) - 3.4, 6.8, 6.8);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px(start.x) - 3.4, py(start.y) - 3.4, 6.8, 6.8);
  const player = race.player;
  if (player.finishTime === null) {
    const gateS = player.nextGate < track.gates.length ? track.gates[player.nextGate] : track.length;
    const gp = trackPointAt(track, gateS);
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath(); ctx.arc(px(gp.x), py(gp.y), 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Cars: rivals as colour dots, player ringed and larger.
  for (const car of race.cars) {
    if (car.isPlayer) continue;
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(px(car.x), py(car.y), 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', x + 10, y + h - 8);
  ctx.restore();
}

// When the next gate is off-camera, an edge chevron points the way to it.
function drawNextGateArrow(ctx, race) {
  if (race.phase !== 'race' && race.phase !== 'finishing') return;
  const player = race.player;
  if (player.finishTime !== null) return;
  const gateS = player.nextGate < race.track.gates.length ? race.track.gates[player.nextGate] : race.track.length;
  const gp = trackPointAt(race.track, gateS);
  const cam = race.cam || { x: VIEW_W / 2, y: VIEW_H / 2, zoom: 1 };
  const sx = (gp.x - cam.x) * cam.zoom + VIEW_W / 2;
  const sy = (gp.y - cam.y) * cam.zoom + VIEW_H / 2;
  const m = 48;
  if (sx >= m && sx <= VIEW_W - m && sy >= m && sy <= VIEW_H - m) return;
  const cx = clamp(sx, m, VIEW_W - m);
  const cy = clamp(sy, m + 30, VIEW_H - m);
  const ang = Math.atan2(sy - cy, sx - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffe45e';
  ctx.strokeStyle = 'rgba(20,12,6,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-ang);
  ctx.fillStyle = '#ffe45e';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeText(player.nextGate < race.track.gates.length ? `CP${player.nextGate + 1}` : 'FINISH', 0, 26);
  ctx.fillText(player.nextGate < race.track.gates.length ? `CP${player.nextGate + 1}` : 'FINISH', 0, 26);
  ctx.restore();
}

function panel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(16,12,10,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawTopStrip(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  panel(ctx, 336, 10, 608, 46, 10);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE_LAPS)}/${RACE_LAPS}`, 440, 34);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`POS ${pos}/6`, 620, 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatRaceTime(race.time), 782, 34);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const gap = gapToLeader(race);
  ctx.fillText(pos === 1 ? 'LEADER' : `+${gap.toFixed(1)}s`, 880, 34);
  ctx.restore();
}

export function drawSpeedGauge(ctx, player) {
  const kmh = Math.round(Math.abs(player.speed) * KMH_PER_PX);
  const cx = 1182, cy = 476, r = 62;
  ctx.save();
  const boosting = player.boostTimer > 0;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,12,10,0.62)';
  ctx.fill();
  ctx.strokeStyle = boosting ? '#ff5a26' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = boosting ? 4.5 : 1;
  ctx.stroke();
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(cx, cy, r, start, start + sweep); ctx.stroke();
  const frac = clamp(kmh / 240, 0, 1);
  // Boost burns orange-red so the surge state reads without reading numbers.
  ctx.strokeStyle = boosting ? '#ff4a1f' : '#ffb03a';
  ctx.beginPath(); ctx.arc(cx, cy, r, start, start + sweep * frac); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 39px system-ui, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20,12,6,0.8)';
  ctx.strokeText(String(kmh), cx, cy + 3);
  ctx.fillStyle = boosting ? '#ffe9d9' : '#ffffff';
  ctx.fillText(String(kmh), cx, cy + 3);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = boosting ? '#ffb03a' : 'rgba(255,255,255,0.8)';
  ctx.fillText(boosting ? 'km/h BOOST' : 'km/h', cx, cy + 26);
  ctx.restore();
}

export function drawBoostMeter(ctx, player) {
  const x = 26, y = 646, w = 190, h = 20;
  ctx.save();
  panel(ctx, x - 8, y - 26, w + 16, h + 36, 9);
  ctx.fillStyle = player.boostTimer > 0 ? '#ffb03a' : '#ffffff';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.boostTimer > 0 ? 'BOOST!' : 'BOOST — drift to charge', x, y - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y, w, h);
  const fill = player.boostTimer > 0 ? 1 : player.boostMeter;
  ctx.fillStyle = player.boostTimer > 0 ? '#ff5a26' : '#ffb03a';
  ctx.fillRect(x, y, w * clamp(fill, 0, 1), h);
  ctx.restore();
}

export function drawPositionTower(ctx, race) {
  const order = standings(race);
  const x = 1096, y = 70, w = 168, rowH = 24;
  ctx.save();
  panel(ctx, x, y, w, rowH * 6 + 14, 9);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  order.forEach((car, i) => {
    const ry = y + 8 + i * rowH;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.85)';
      ctx.fillRect(x + 5, ry, w - 10, rowH - 3);
    }
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 12, ry + 5, 12, 11);
    ctx.fillStyle = car.isPlayer ? '#241a08' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}  ${car.name}`, x + 30, ry + rowH / 2);
    ctx.textAlign = 'right';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(car.finishTime !== null ? 'FIN' : `L${Math.min(car.lap, RACE_LAPS)}`, x + w - 10, ry + rowH / 2);
    ctx.font = '800 13px system-ui, sans-serif';
  });
  ctx.restore();
}

export function drawRaceBanner(ctx, race) {
  if (race.bannerTimer <= 0 || !race.banner) return;
  const alpha = clamp(race.bannerTimer / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20,12,6,0.75)';
  ctx.strokeText(race.banner, VIEW_W / 2, 150);
  ctx.fillStyle = race.banner.includes('FINAL') ? '#ffb03a' : '#ffffff';
  ctx.fillText(race.banner, VIEW_W / 2, 150);
  ctx.restore();
}

function drawCountdownLights(ctx, race) {
  if (race.phase !== 'countdown') return;
  const lit = race.countdown > 2.4 ? 1 : race.countdown > 1.6 ? 2 : race.countdown > 0.8 ? 3 : 0;
  ctx.save();
  panel(ctx, VIEW_W / 2 - 132, 88, 264, 78, 12);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 70 + i * 70, 127, 26, 0, Math.PI * 2);
    ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GET READY', VIEW_W / 2, 188);
  ctx.restore();
}

function drawWrongWay(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = '#ff3b30';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,12,6,0.8)';
  ctx.strokeText('⚠ WRONG WAY ⚠', VIEW_W / 2, 210);
  ctx.fillText('⚠ WRONG WAY ⚠', VIEW_W / 2, 210);
  ctx.restore();
}

export function drawTouchPedals(ctx, input) {
  const pedals = [
    { id: 'left', label: '◀', x: 24, y: 548 },
    { id: 'right', label: '▶', x: 108, y: 548 },
    { id: 'drift', label: 'DRIFT', x: 960, y: 548 },
    { id: 'brake', label: 'BRAKE', x: 1044, y: 548 },
    { id: 'gas', label: 'GAS', x: 1128, y: 548 },
  ];
  ctx.save();
  for (const p of pedals) {
    const active = input.pedals[p.id];
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, 76, 62, 12);
    ctx.fillStyle = active ? 'rgba(255,176,58,0.85)' : 'rgba(16,12,10,0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    ctx.fillStyle = active ? '#241a08' : '#ffffff';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label, p.x + 38, p.y + 32);
  }
  ctx.restore();
  return pedals;
}
