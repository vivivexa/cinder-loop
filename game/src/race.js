// Race state: grid, countdown, checkpoint/lap progress, standings, championship points.

import { CHAMPIONSHIP_POINTS, FIELD_SIZE, RACE_LAPS } from './config.js';
import { createCar, gridOrder } from './cars.js';
import { buildTrackSpline } from './tracks.js';

export function createRace(trackDef, playerClassIndex) {
  const track = buildTrackSpline(trackDef);
  const slots = gridOrder(playerClassIndex);
  const cars = slots.map((slot, i) => createCar(slot.driver, slot.cls, track, i));
  cars.sort((a, b) => a.driverIndex - b.driverIndex);
  return {
    track, cars, player: cars[0],
    time: 0, countdown: 3.6, phase: 'countdown',
    banner: '', bannerTimer: 0, finishedCount: 0,
    skids: [], particles: [], shake: 0,
    cam: { x: 640, y: 360, zoom: 1 },
    results: null,
  };
}

export function updateRaceProgress(race, dt, events) {
  race.time += dt;
  const { track } = race;
  for (const car of race.cars) {
    if (car.finishTime !== null) continue;
    // Gates must be crossed in order; the lap only counts after gate 3.
    const gateS = car.nextGate < track.gates.length ? track.gates[car.nextGate] : track.length;
    const lapBase = (car.lap - 1) * track.length;
    if (car.sTotal >= lapBase + gateS && Math.abs(car.lateral) < track.width * 0.85) {
      if (car.nextGate < track.gates.length) {
        car.nextGate++;
        if (car.isPlayer) events.checkpoint(car.nextGate);
      } else {
        const lapTime = race.time - car.lapStart;
        car.lapTimes.push(lapTime);
        if (lapTime < car.bestLap) car.bestLap = lapTime;
        car.lapStart = race.time;
        car.nextGate = 0;
        if (car.lap >= RACE_LAPS) {
          car.finishTime = race.time;
          race.finishedCount++;
          if (car.isPlayer) events.playerFinished();
        } else {
          car.lap++;
          if (car.isPlayer) events.lap(car.lap);
        }
      }
    }
  }
  if (race.player.finishTime !== null && race.phase === 'race') {
    race.phase = 'finishing';
    race.finishGrace = 2.2;
  }
  if (race.phase === 'finishing') {
    race.finishGrace -= dt;
    if (race.finishGrace <= 0) {
      race.results = standings(race).map((car, i) => ({
        position: i + 1, name: car.name, color: car.color, isPlayer: car.isPlayer,
        time: car.finishTime, bestLap: car.bestLap,
        points: CHAMPIONSHIP_POINTS[i] || 0, gap: gapText(race, car),
      }));
      race.phase = 'done';
    }
  }
}

export function standings(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.sTotal - a.sTotal;
  });
}

export function playerPosition(race) {
  return standings(race).findIndex((c) => c.isPlayer) + 1;
}

export function gapToLeader(race) {
  const order = standings(race);
  const leader = order[0];
  const player = race.player;
  if (leader === player) return 0;
  const distanceGap = leader.sTotal - player.sTotal;
  const speed = Math.max(player.speedAbs, 60);
  return distanceGap / speed;
}

function gapText(race, car) {
  const order = standings(race);
  const leader = order[0];
  if (car === leader) return '—';
  if (car.finishTime !== null && leader.finishTime !== null) {
    return `+${(car.finishTime - leader.finishTime).toFixed(1)}s`;
  }
  const dist = leader.sTotal - car.sTotal;
  return `+${(dist / Math.max(car.speedAbs, 60)).toFixed(1)}s`;
}

export function createChampionship() {
  return {
    points: new Array(FIELD_SIZE).fill(0),
    wins: new Array(FIELD_SIZE).fill(0),
    completedTracks: 0, unlocked: 1,
  };
}

export function applyChampionshipResult(championship, race, trackIndex) {
  const order = standings(race);
  order.forEach((car, i) => {
    championship.points[car.driverIndex] += CHAMPIONSHIP_POINTS[i] || 0;
    if (i === 0) championship.wins[car.driverIndex]++;
  });
  championship.completedTracks = Math.max(championship.completedTracks, trackIndex + 1);
  championship.unlocked = Math.min(3, Math.max(championship.unlocked, trackIndex + 2));
}

export function championshipTable(championship) {
  const names = ['YOU', 'RUE', 'KODA', 'MIRA', 'SOL', 'PIP'];
  return names
    .map((name, i) => ({ name, points: championship.points[i], wins: championship.wins[i], isPlayer: i === 0 }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins);
}
