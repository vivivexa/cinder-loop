// CINDER LOOP: a racing game — main loop and screen state machine.

import { KMH_PER_PX, STEP, VIEW_H, VIEW_W, clamp, mulberry32 } from './config.js';
import { TRACKS, buildTrackSpline } from './tracks.js';
import { aiInput, aiSteering, aiTargetSpeed } from './ai.js';
import { collideCars, updateCarPhysics } from './physics.js';
import {
  applyChampionshipResult, createChampionship, createRace, playerPosition, updateRaceProgress,
} from './race.js';
import { drawWorld } from './render.js';
import { drawHud, drawTouchPedals } from './hud.js';
import {
  drawChampionScreen, drawPauseScreen, drawResultsScreen, drawSelectScreen, drawTitleScreen, selectLayout,
} from './screens.js';
import { createAudioEngine } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);
const rng = mulberry32(seed);

const audio = createAudioEngine();
const input = createInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
  };
});

const state = {
  screen: 'title',
  tracksBuilt: TRACKS.map((t) => buildTrackSpline(t)),
  selectedTrack: 0,
  selectedCar: 1,
  championship: createChampionship(),
  race: null,
  raceTrackIndex: 0,
  resultsApplied: false,
  titleTime: 0,
  lastCountdownBeep: 4,
};

function makeEffects(race) {
  return {
    shake: 0,
    skid(x, y, heading) {
      race.skids.push({ x, y, heading, alpha: 0.8 });
      if (race.skids.length > 1100) race.skids.splice(0, 120);
    },
    smoke(x, y) {
      // Twin puffs off both rear tyres: drift smoke has to read at thumbnail size.
      for (const side of [-6, 6]) {
        race.particles.push({
          kind: 'smoke', x: x + side * 0.4, y: y + side * 0.25,
          vx: (rng() - 0.5) * 26, vy: -16 - rng() * 18,
          size: 11 + rng() * 10, life: 1.25, maxLife: 1.25,
        });
      }
    },
    dust(x, y) {
      race.particles.push({
        kind: 'dust', x, y, vx: (rng() - 0.5) * 52, vy: (rng() - 0.5) * 52,
        size: 9 + rng() * 9, life: 0.85, maxLife: 0.85,
      });
    },
    streak(car) {
      // A wind line beside the car: near-static in the world, so the car visibly
      // streams past it. Longer and warmer while boosting.
      const sp = car.speedAbs || 1;
      const dx = car.vx / sp, dy = car.vy / sp;
      const side = (rng() - 0.5) * car.cls.width * 3.2;
      const along = (rng() - 0.5) * 36;
      race.particles.push({
        kind: 'streak',
        x: car.x - dy * side + dx * along,
        y: car.y + dx * side + dy * along,
        vx: car.vx * 0.08, vy: car.vy * 0.08,
        dirx: dx, diry: dy,
        len: 38 + clamp(sp / 8, 0, 48) + (car.boostTimer > 0 ? 28 : 0),
        boost: car.boostTimer > 0,
        size: 2, life: 0.42, maxLife: 0.42,
      });
    },
    sparks(x, y, count) {
      for (let i = 0; i < count; i++) {
        race.particles.push({
          kind: 'spark', x, y, vx: (rng() - 0.5) * 260, vy: (rng() - 0.5) * 260,
          size: 2, life: 0.28, maxLife: 0.28,
        });
      }
    },
    boostFlame(x, y, heading) {
      race.particles.push({
        kind: 'flame', x, y, heading,
        vx: -Math.cos(heading) * 110, vy: -Math.sin(heading) * 110,
        size: 9, life: 0.3, maxLife: 0.3,
      });
    },
    thud(car) { if (car) audio.thud(); },
  };
}

const events = {
  checkpoint(n) {
    state.race.banner = `CHECKPOINT ${n}!`;
    state.race.bannerTimer = 1.1;
    audio.checkpoint();
  },
  lap(n) {
    state.race.banner = n >= 3 ? 'FINAL LAP!' : `LAP ${n}`;
    state.race.bannerTimer = 1.5;
    audio.lap();
  },
  playerFinished() {
    state.race.banner = 'FINISH!';
    state.race.bannerTimer = 2;
    audio.finishJingle();
  },
};

function startRace(trackIndex, carIndex) {
  state.raceTrackIndex = trackIndex;
  state.race = createRace(TRACKS[trackIndex], carIndex);
  state.resultsApplied = false;
  state.lastCountdownBeep = 4;
  state.screen = 'race';
}

function enterResults() {
  if (!state.resultsApplied && state.race.results) {
    applyChampionshipResult(state.championship, state.race, state.raceTrackIndex);
    state.resultsApplied = true;
  }
  state.screen = 'results';
}

// Chase camera: eases from a whole-grid 1.8x on the countdown to a speed-scaled
// follow (1.0 at rest, ~1.55 at full pace) centred on the player with lookahead.
// Updated inside the fixed step so staged screenshots inherit the settled framing.
function updateCamera(race, dt) {
  const cam = race.cam || (race.cam = { x: VIEW_W / 2, y: VIEW_H / 2, zoom: 1 });
  let tx, ty, tz;
  if (race.phase === 'countdown') {
    tx = race.cars.reduce((sum, c) => sum + c.x, 0) / race.cars.length + 34;
    ty = race.cars.reduce((sum, c) => sum + c.y, 0) / race.cars.length;
    tz = 1.8;
  } else {
    const p = race.player;
    const kmh = Math.abs(p.speed) * KMH_PER_PX;
    tz = 1 + clamp(kmh / 165, 0, 1) * 0.55;
    const sp = p.speedAbs || 1;
    const look = clamp(p.speedAbs * 0.16, 0, 95);
    tx = p.x + (p.vx / sp) * look;
    ty = p.y + (p.vy / sp) * look;
  }
  const vw = VIEW_W / tz, vh = VIEW_H / tz;
  tx = clamp(tx, vw / 2 - 90, VIEW_W - vw / 2 + 90);
  ty = clamp(ty, vh / 2 - 70, VIEW_H - vh / 2 + 70);
  const kp = 1 - Math.exp(-4.5 * dt);
  const kz = 1 - Math.exp(-2.4 * dt);
  cam.x += (tx - cam.x) * kp;
  cam.y += (ty - cam.y) * kp;
  cam.zoom += (tz - cam.zoom) * kz;
}

function stepRace(dt, inputFor) {
  const race = state.race;
  if (!race) return;
  const effects = makeEffects(race);
  updateCamera(race, dt);
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const beepStage = race.countdown > 2.4 ? 3 : race.countdown > 1.6 ? 2 : race.countdown > 0.8 ? 1 : 0;
    if (beepStage < state.lastCountdownBeep && beepStage > 0) audio.countdownBeep(false);
    state.lastCountdownBeep = beepStage;
    if (race.countdown <= 0) {
      race.phase = 'race';
      race.banner = 'GO!';
      race.bannerTimer = 1.2;
      audio.countdownBeep(true);
    }
    return;
  }
  const commands = race.cars.map((car) => inputFor(car, race));
  race.cars.forEach((car, i) => {
    if (car.finishTime !== null) {
      updateCarPhysics(car, aiInput(car, race.track, race.cars, null, race.time), race.track, dt, effects);
    } else {
      updateCarPhysics(car, commands[i], race.track, dt, effects);
    }
  });
  collideCars(race.cars, effects);
  race.shake = Math.max(race.shake * Math.exp(-7 * dt), effects.shake);
  updateRaceProgress(race, dt, events);
  if (race.bannerTimer > 0) race.bannerTimer -= dt;
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const skid of race.skids) skid.alpha = Math.max(0.2, skid.alpha - dt * 0.008);
}

function playerInputFor(car, race) {
  if (car.isPlayer) return input.driveCommand();
  return aiInput(car, race.track, race.cars, race.player, race.time);
}

function attractInputFor(car, race) {
  return aiInput(car, race.track, race.cars, null, race.time);
}

function step(dt, inputFor) {
  if (state.screen === 'title') {
    state.titleTime += dt;
    if (!state.race || state.race.phase === 'done') {
      state.race = createRace(TRACKS[0], 1);
      state.race.phase = 'race';
      state.race.countdown = 0;
    }
    stepRace(dt, inputFor || attractInputFor);
    return;
  }
  if (state.screen === 'race') {
    stepRace(dt, inputFor || playerInputFor);
    if (state.race.phase === 'done') enterResults();
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') {
    if (state.race) drawWorld(ctx, state.race, { shake: 0, cam: { x: VIEW_W / 2, y: VIEW_H / 2, zoom: 1 } });
    drawTitleScreen(ctx, state.race, state.titleTime);
  } else if (state.screen === 'select') {
    drawSelectScreen(ctx, state);
  } else if (state.screen === 'race' || state.screen === 'pause') {
    const race = state.race;
    drawWorld(ctx, race, { shake: race.shake, cam: race.cam });
    drawHud(ctx, race);
    const rects = drawTouchPedals(ctx, input);
    input.setPedalRects(rects);
    if (state.screen === 'pause') drawPauseScreen(ctx);
  } else if (state.screen === 'results') {
    drawResultsScreen(ctx, state.race, state.championship, state.raceTrackIndex >= 2);
  } else if (state.screen === 'champion') {
    drawChampionScreen(ctx, state.championship);
  }
  exposeRaceState();
}

function exposeRaceState() {
  const race = state.race;
  const player = race ? race.player : null;
  window.__raceState = {
    screen: state.screen,
    phase: race ? race.phase : null,
    lap: player ? player.lap : null,
    pos: race ? playerPosition(race) : null,
    speedKmh: player ? Math.round(Math.abs(player.speed) * KMH_PER_PX) : null,
    checkpoint: player ? player.nextGate : null,
    playerS: player ? Math.round(player.s) : null,
    playerSTotal: player ? Math.round(player.sTotal) : null,
    trackLength: race ? Math.round(race.track.length) : null,
    nextGateS: race && player
      ? Math.round(player.nextGate < race.track.gates.length ? race.track.gates[player.nextGate] : race.track.length)
      : null,
    finished: player ? player.finishTime !== null : false,
    steerHint: race && player ? Math.round(aiSteering(player, race.track, race.cars, race.time) * 100) / 100 : 0,
    offTrack: player ? player.offTrack : false,
    boost: player ? player.boostTimer > 0 : false,
    drifting: player ? player.drifting : false,
    camZoom: race && race.cam ? Math.round(race.cam.zoom * 100) / 100 : null,
    brakeHint: race && player ? player.speedAbs > aiTargetSpeed(player, race.track, null, race.time) + 16 : false,
    unlocked: state.championship.unlocked,
    muted: audio.muted,
    selectedTrack: state.selectedTrack,
    selectedCar: state.selectedCar,
  };
}

function handleMenus() {
  const menu = input.menuDirection();
  const clicks = input.takeClicks();
  if (input.wasPressed('m')) audio.setMuted(!audio.muted);
  if (clicks.length > 0) audio.ensureStarted();
  if (state.screen === 'title') {
    if (menu.confirm || clicks.length > 0) state.screen = 'select';
  } else if (state.screen === 'select') {
    if (menu.left) state.selectedTrack = (state.selectedTrack + 2) % 3;
    if (menu.right) state.selectedTrack = (state.selectedTrack + 1) % 3;
    if (menu.up) state.selectedCar = (state.selectedCar + 2) % 3;
    if (menu.down) state.selectedCar = (state.selectedCar + 1) % 3;
    const layout = selectLayout();
    for (const click of clicks) {
      layout.trackCards.forEach((card, i) => {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          state.selectedTrack = i;
        }
      });
      layout.carCards.forEach((card, i) => {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          state.selectedCar = i;
        }
      });
      const btn = layout.startButton;
      if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
        tryStartSelected();
      }
    }
    if (menu.confirm) tryStartSelected();
  } else if (state.screen === 'race') {
    if (input.wasPressed('p')) state.screen = 'pause';
    if (input.wasPressed('r')) startRace(state.raceTrackIndex, state.selectedCar);
  } else if (state.screen === 'pause') {
    if (input.wasPressed('p')) state.screen = 'race';
    if (input.wasPressed('r')) startRace(state.raceTrackIndex, state.selectedCar);
    if (input.wasPressed('escape')) state.screen = 'select';
  } else if (state.screen === 'results') {
    if (menu.confirm || clicks.length > 0) {
      if (state.raceTrackIndex >= 2) state.screen = 'champion';
      else {
        state.selectedTrack = state.raceTrackIndex + 1;
        state.screen = 'select';
      }
    }
  } else if (state.screen === 'champion') {
    if (menu.confirm || clicks.length > 0) {
      state.championship = createChampionship();
      state.race = null;
      state.screen = 'title';
    }
  }
  input.endFrame();
}

function tryStartSelected() {
  if (state.selectedTrack >= state.championship.unlocked) return;
  audio.ensureStarted();
  startRace(state.selectedTrack, state.selectedCar);
}

const game = { state, step, render, startRace, enterResults };

if (shotName) {
  stageShot(game, shotName);
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    accumulator += Math.min((now - last) / 1000, 0.1);
    last = now;
    handleMenus();
    while (accumulator >= STEP) {
      step(STEP);
      accumulator -= STEP;
    }
    if (state.race && state.screen === 'race') {
      const p = state.race.player;
      audio.updateEngine(Math.abs(p.speed) * KMH_PER_PX, p.drifting, state.race.phase === 'race');
    }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
