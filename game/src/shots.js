// Deterministic screenshot staging: ?shot=cover|start|select|results&seed=7
// Runs the real simulation with an autopilot, then flags __shotReady for capture.

import { KMH_PER_PX, STEP, clamp } from './config.js';
import { aiInput, aiSteering } from './ai.js';
import { playerPosition } from './race.js';

export function stageShot(game, shotName) {
  if (shotName === 'select') {
    game.state.screen = 'select';
    game.state.selectedTrack = 0;
    game.state.selectedCar = 2; // Ox highlighted with its stat bars
    return finish(game, shotName);
  }
  if (shotName === 'start') {
    // Countdown beat: three red lights lit, camera zoomed onto the grid.
    game.startRace(0, 1);
    runUntil(game, () => game.state.race.countdown <= 1.05, 60 * 6);
    return finish(game, shotName);
  }
  if (shotName === 'results') {
    game.startRace(0, 1);
    runUntil(game, () => game.state.race.phase === 'done', 60 * 300);
    game.enterResults();
    return finish(game, shotName);
  }
  // Cover: lap 2, player firing out of the hairpin on boost with a rival alongside,
  // drift smoke still hanging and speed streaks streaming. Pass 1 finds the best
  // moment; if the strict predicate never fires, pass 2 replays to the best step.
  const first = driveCover(game, -1);
  if (!first.captured && first.bestStep > 0) driveCover(game, first.bestStep);
  return finish(game, shotName);
}

// Drives the cover race. With stopAtStep < 0 it runs until the capture predicate
// fires (or the race ends) while scoring every hairpin-exit moment; with a step
// budget it replays exactly that many steps and stops.
function driveCover(game, stopAtStep) {
  // Dart: its punchy acceleration is what carries the hairpin exit past 115 km/h
  // while the boost is still burning.
  game.startRace(0, 0);
  const race = game.state.race;
  const hairpinS = sharpestCornerS(race.track);
  const releaseAt = -60;
  let driftHold = false;
  let bestStep = -1;
  let bestScore = -1;
  const maxSteps = stopAtStep > 0 ? stopAtStep : 60 * 300;
  for (let step = 0; step < maxSteps; step++) {
    const player = race.player;
    const toHairpin = distanceAlong(race.track, player.s, hairpinS);
    if (toHairpin > 600 || toHairpin < -450) driftHold = false;
    if (player.lap >= 2 && toHairpin < 340 && toHairpin > releaseAt && player.drifting) driftHold = true;
    const pastExit = toHairpin < 0 && toHairpin > -420;
    game.step(STEP, (car, r) => {
      const cmd = aiInput(car, r.track, r.cars, car.isPlayer ? null : r.player, r.time);
      if (car.isPlayer && player.lap >= 2 && toHairpin < 340 && toHairpin > releaseAt) {
        // Sticky drift: once the slide starts, hold it to the release point so
        // the boost meter fills instead of leaking away mid-corner.
        if (driftHold || Math.abs(cmd.steer) > 0.2) {
          cmd.handbrake = true;
          cmd.throttle = 1;
          cmd.brake = 0;
          cmd.steer = clamp(cmd.steer * 1.15, -1, 1);
        }
      }
      if (car.isPlayer && toHairpin <= releaseAt && toHairpin > -450) {
        cmd.handbrake = false;
        cmd.throttle = 1;
        cmd.brake = 0;
        // Swing to the open side of any rival directly ahead so the exit stays clear.
        let steer = aiSteering(car, r.track, r.cars, r.time);
        for (const other of r.cars) {
          if (other === car) continue;
          const ahead = other.sTotal - car.sTotal;
          if (ahead > 0 && ahead < 90 && Math.abs(other.lateral - car.lateral) < 24) {
            steer = clamp(steer + (car.lateral <= other.lateral ? -0.55 : 0.55), -1, 1);
          }
        }
        cmd.steer = steer;
      }
      return cmd;
    });
    if (stopAtStep > 0) continue;
    if (race.phase === 'done') break;
    const kmh = Math.abs(player.speed) * KMH_PER_PX;
    const rivalDist = nearestRivalDist(race);
    const smoke = race.particles.filter((p) => p.kind === 'smoke').length;
    const streaks = race.particles.filter((p) => p.kind === 'streak').length;
    if (player.lap >= 2 && pastExit) {
      const score = (player.boostTimer > 0 ? 30 : 0)
        + (kmh >= 117 ? 15 : 0)
        + Math.min(kmh, 180) / 3
        + (rivalDist < 200 ? 20 : rivalDist < 300 ? 8 : 0)
        + Math.min(smoke, 10) + Math.min(streaks, 8) + 10;
      if (score > bestScore) { bestScore = score; bestStep = step + 1; }
      if (player.boostTimer > 0.12 && kmh >= 117 && rivalDist < 200 && smoke >= 3 && streaks >= 2) {
        return { captured: true, bestStep: step + 1, bestScore: score };
      }
    }
  }
  return { captured: stopAtStep > 0, bestStep, bestScore };
}

function nearestRivalDist(race) {
  const player = race.player;
  let best = Infinity;
  for (const car of race.cars) {
    if (car === player) continue;
    best = Math.min(best, Math.hypot(car.x - player.x, car.y - player.y));
  }
  return best;
}

function runUntil(game, predicate, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    if (predicate()) return true;
    game.step(STEP, autopilot);
  }
  return predicate();
}

function autopilot(car, race) {
  return aiInput(car, race.track, race.cars, car.isPlayer ? null : race.player, race.time);
}

function sharpestCornerS(track) {
  let best = track.samples[0];
  for (const p of track.samples) if (p.curvature > best.curvature) best = p;
  return best.s;
}

function distanceAlong(track, fromS, toS) {
  let d = toS - fromS;
  if (d > track.length / 2) d -= track.length;
  if (d < -track.length / 2) d += track.length;
  return d;
}

function finish(game, shotName) {
  game.render();
  const race = game.state.race;
  const player = race ? race.player : null;
  window.__shotState = {
    shot: shotName,
    screen: game.state.screen,
    phase: race ? race.phase : null,
    countdown: race ? Math.round(race.countdown * 100) / 100 : null,
    lap: player ? player.lap : null,
    pos: race ? playerPosition(race) : null,
    speedKmh: player ? Math.round(Math.abs(player.speed) * KMH_PER_PX) : null,
    checkpoint: player ? player.nextGate : null,
    drifting: player ? player.drifting : null,
    boost: player ? player.boostTimer > 0 : null,
    boostTimer: player ? Math.round(player.boostTimer * 100) / 100 : null,
    rivalDist: race ? Math.round(nearestRivalDist(race)) : null,
    camZoom: race && race.cam ? Math.round(race.cam.zoom * 100) / 100 : null,
    raceTime: race ? Math.round(race.time * 10) / 10 : null,
    smokeParticles: race ? race.particles.filter((p) => p.kind === 'smoke').length : 0,
    streakParticles: race ? race.particles.filter((p) => p.kind === 'streak').length : 0,
    flameParticles: race ? race.particles.filter((p) => p.kind === 'flame').length : 0,
  };
  window.__shotReady = true;
}
