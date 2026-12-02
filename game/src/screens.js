// Menu screens: title with attract mode, track/car select, pause, results, champion.

import { PALETTES, VIEW_H, VIEW_W, formatRaceTime } from './config.js';
import { CAR_CLASSES } from './cars.js';
import { drawCarBody, drawMiniTrack } from './render.js';
import { championshipTable } from './race.js';

export function drawTitleScreen(ctx, race, time) {
  ctx.save();
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, 'rgba(20,10,4,0.55)');
  shade.addColorStop(0.5, 'rgba(20,10,4,0.12)');
  shade.addColorStop(1, 'rgba(20,10,4,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(30,16,6,0.85)';
  ctx.strokeText('CINDER LOOP', VIEW_W / 2, 168);
  ctx.fillText('CINDER LOOP', VIEW_W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 30px system-ui, sans-serif';
  ctx.fillText('a racing game', VIEW_W / 2, 212);
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER / TAP START', VIEW_W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Arrows / WASD drive · SPACE drift → boost · P pause · R restart · M mute', VIEW_W / 2, 600);
  ctx.fillText('3 tracks · 3 laps · 6 racers · brake early for the hairpin!', VIEW_W / 2, 628);
  ctx.restore();
}

export function selectLayout() {
  return {
    trackCards: [0, 1, 2].map((i) => ({ x: 120 + i * 360, y: 120, w: 320, h: 240 })),
    carCards: [0, 1, 2].map((i) => ({ x: 120 + i * 360, y: 420, w: 320, h: 190 })),
    startButton: { x: 490, y: 640, w: 300, h: 56 },
  };
}

export function drawSelectScreen(ctx, state) {
  const { tracksBuilt, selectedTrack, selectedCar, championship } = state;
  ctx.save();
  ctx.fillStyle = '#191008';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR RACE', VIEW_W / 2, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('← → track · ↑ ↓ car · ENTER start · finish a track to unlock the next', VIEW_W / 2, 96);
  const layout = selectLayout();
  tracksBuilt.forEach((track, i) => {
    const card = layout.trackCards[i];
    const locked = i >= championship.unlocked;
    const selected = i === selectedTrack;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 14);
    ctx.fillStyle = selected ? '#3a2413' : '#241812';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    const pal = PALETTES[track.def.biome];
    ctx.fillStyle = pal.ground;
    ctx.beginPath();
    ctx.roundRect(card.x + 14, card.y + 12, card.w - 28, 140, 10);
    ctx.fill();
    drawMiniTrack(ctx, track, card.x + card.w / 2, card.y + 82, card.w - 70, 118, pal);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(track.def.name, card.x + card.w / 2, card.y + 182);
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(track.def.blurb, card.x + card.w / 2, card.y + 206);
    if (locked) {
      // Locked tracks stay in full colour so their shape still sells the next race;
      // a small badge + the unlock requirement carry the locked state.
      ctx.fillStyle = 'rgba(16,12,10,0.82)';
      ctx.beginPath();
      ctx.arc(card.x + card.w - 36, card.y + 36, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText('🔒', card.x + card.w - 36, card.y + 43);
      ctx.fillStyle = '#ffb03a';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(`Finish ${tracksBuilt[i - 1].def.name} to unlock`, card.x + card.w / 2, card.y + 228);
    }
    if (i < championship.completedTracks) {
      ctx.fillStyle = '#39b56b';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.fillText('✓ DONE', card.x + card.w / 2, card.y + 228);
    }
  });
  CAR_CLASSES.forEach((cls, i) => {
    const card = layout.carCards[i];
    const selected = i === selectedCar;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 14);
    ctx.fillStyle = selected ? '#3a2413' : '#241812';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    const preview = {
      x: card.x + card.w / 2, y: card.y + 46, heading: -0.35,
      cls: { ...cls, length: cls.length * 2.2, width: cls.width * 2.2 },
      color: ['#ffd23e', '#e2452f', '#2f7fe2'][i], braking: false, isPlayer: false,
    };
    drawCarBody(ctx, preview);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(cls.name, card.x + card.w / 2, card.y + 102);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(cls.blurb, card.x + card.w / 2, card.y + 122);
    const bars = [['SPEED', cls.stats.speed], ['ACCEL', cls.stats.accel], ['GRIP', cls.stats.grip]];
    bars.forEach(([label, value], r) => {
      const bx = card.x + 92, by = card.y + 134 + r * 17;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(label, bx - 8, by + 9);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(bx, by, 180, 9);
      ctx.fillStyle = '#ffb03a';
      ctx.fillRect(bx, by, 180 * value, 9);
    });
    ctx.textAlign = 'center';
  });
  const btn = layout.startButton;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fillStyle = '#c1442e';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('START RACE ▸', VIEW_W / 2, btn.y + 38);
  ctx.restore();
}

export function drawPauseScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,5,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 320);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('P resume · R restart race · ESC back to select', VIEW_W / 2, 366);
  ctx.restore();
}

export function drawResultsScreen(ctx, race, championship, isFinalTrack) {
  ctx.save();
  ctx.fillStyle = 'rgba(14,9,5,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('RACE RESULTS', VIEW_W / 2, 84);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(race.track.def.name, VIEW_W / 2, 116);
  const x0 = 240, y0 = 150, rowH = 44, w = 800;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('POS', x0 + 18, y0);
  ctx.fillText('DRIVER', x0 + 96, y0);
  ctx.fillText('TIME', x0 + 330, y0);
  ctx.fillText('BEST LAP', x0 + 500, y0);
  ctx.fillText('GAP', x0 + 650, y0);
  ctx.textAlign = 'right';
  ctx.fillText('PTS', x0 + w - 18, y0);
  race.results.forEach((row, i) => {
    const ry = y0 + 14 + i * rowH;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.9)';
      ctx.beginPath();
      ctx.roundRect(x0, ry, w, rowH - 6, 8);
      ctx.fill();
    }
    ctx.fillStyle = row.isPlayer ? '#241a08' : '#ffffff';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(row.position), x0 + 24, ry + 28);
    ctx.fillStyle = row.color;
    ctx.fillRect(x0 + 70, ry + 12, 18, 14);
    ctx.fillStyle = row.isPlayer ? '#241a08' : '#ffffff';
    ctx.fillText(row.name, x0 + 96, ry + 28);
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(row.time !== null ? formatRaceTime(row.time) : 'DNF', x0 + 330, ry + 28);
    ctx.fillText(formatRaceTime(row.bestLap), x0 + 500, ry + 28);
    ctx.fillText(row.gap, x0 + 650, ry + 28);
    ctx.textAlign = 'right';
    ctx.fillText(`+${row.points}`, x0 + w - 18, ry + 28);
  });
  const table = championshipTable(championship);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('CHAMPIONSHIP', VIEW_W / 2, 500);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(table.map((t, i) => `${i + 1}. ${t.name} ${t.points}`).join('   ·   '), VIEW_W / 2, 532);
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffb03a';
  ctx.fillText(isFinalTrack ? 'ENTER — final standings' : 'ENTER — next track', VIEW_W / 2, 600);
  ctx.restore();
}

export function drawChampionScreen(ctx, championship) {
  const table = championshipTable(championship);
  const champion = table[0];
  ctx.save();
  ctx.fillStyle = '#191008';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('🏆 CHAMPION 🏆', VIEW_W / 2, 190);
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(champion.isPlayer ? 'YOU WIN THE CINDER CUP!' : `${champion.name} WINS THE CINDER CUP`, VIEW_W / 2, 262);
  ctx.font = '700 21px system-ui, sans-serif';
  table.forEach((row, i) => {
    ctx.fillStyle = row.isPlayer ? '#ffd23e' : '#ffffff';
    ctx.fillText(`${i + 1}.  ${row.name}  —  ${row.points} pts  ·  ${row.wins} wins`, VIEW_W / 2, 330 + i * 36);
  });
  ctx.fillStyle = '#ffb03a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('ENTER — back to title', VIEW_W / 2, 600);
  ctx.restore();
}
