// Car classes with distinct silhouettes and the factory for race entrants.

import { DRIVER_COLORS, DRIVER_NAMES } from './config.js';
import { trackPointAt } from './tracks.js';

export const CAR_CLASSES = [
  {
    id: 'dart', name: 'DART', blurb: 'Featherweight sprinter',
    topSpeed: 398, accel: 285, grip: 5.6, brake: 340, steerRate: 3.1,
    length: 34, width: 15, stats: { speed: 0.82, accel: 0.95, grip: 0.45 },
  },
  {
    id: 'mule', name: 'MULE', blurb: 'Balanced all-rounder',
    topSpeed: 372, accel: 235, grip: 8.2, brake: 360, steerRate: 2.8,
    length: 36, width: 18, stats: { speed: 0.7, accel: 0.72, grip: 0.72 },
  },
  {
    id: 'ox', name: 'OX', blurb: 'Heavy top-speed hauler',
    topSpeed: 422, accel: 182, grip: 9.6, brake: 330, steerRate: 2.45,
    length: 40, width: 22, stats: { speed: 0.98, accel: 0.5, grip: 0.9 },
  },
];

export function createCar(driverIndex, classIndex, track, gridSlot) {
  const cls = CAR_CLASSES[classIndex];
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -1 : 1;
  const s = -40 - row * 52;
  const p = trackPointAt(track, s);
  const lateral = col * track.width * 0.24;
  return {
    driverIndex, classIndex, cls,
    name: DRIVER_NAMES[driverIndex], color: DRIVER_COLORS[driverIndex],
    isPlayer: driverIndex === 0,
    x: p.x + p.nx * lateral, y: p.y + p.ny * lateral,
    vx: 0, vy: 0, heading: Math.atan2(p.ty, p.tx),
    speed: 0, speedAbs: 0, steerVis: 0, braking: false, drifting: false,
    sIndex: p.index, s: ((s % track.length) + track.length) % track.length,
    lateral, sTotal: s, lap: 1, nextGate: 0,
    lapStart: 0, lapTimes: [], bestLap: Infinity, finishTime: null,
    boostMeter: 0, boostTimer: 0, offTrack: false, wrongWay: false,
    skill: 0.9 + ((driverIndex * 37) % 10) * 0.014,
    lineOffset: (driverIndex % 3 - 1) * 14,
    wobbleSeed: driverIndex * 1.7 + 0.4,
    skidTimer: 0, smokeTimer: 0, scrapeTimer: 0, streakTimer: 0, dustTimer: 0,
  };
}

export function gridOrder(playerClassIndex) {
  // Player starts mid-pack (slot 3 of 6) so the first lap has overtaking to do.
  const aiClasses = [1, 2, 0, 1, 2];
  const slots = [];
  let ai = 0;
  for (let slot = 0; slot < 6; slot++) {
    if (slot === 3) slots.push({ driver: 0, cls: playerClassIndex });
    else { slots.push({ driver: ai + 1, cls: aiClasses[ai] }); ai++; }
  }
  return slots;
}
