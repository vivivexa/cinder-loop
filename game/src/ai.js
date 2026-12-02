// AI drivers: spline following, curvature braking, overtaking, rubber-banding.

import { clamp } from './config.js';
import { angleDifference, headingTo } from './physics.js';
import { maxCurvatureAhead, trackPointAt } from './tracks.js';

export function rubberBandFactor(car, player) {
  const gap = car.sTotal - player.sTotal;
  // Behind the player: a gentle lift. Ahead: a gentle cap. The field stays close.
  return clamp(1 - gap / 2600, 0.9, 1.09);
}

export function aiTargetSpeed(car, track, player, raceTime) {
  const cls = car.cls;
  const lookAhead = 130 + car.speedAbs * 0.55;
  const worst = maxCurvatureAhead(track, car.s, lookAhead);
  const latGrip = cls.grip * 46;
  const cornerSpeed = worst > 0.0004 ? Math.sqrt(latGrip / worst) : cls.topSpeed;
  const band = player ? rubberBandFactor(car, player) : 1;
  const wobble = 1 + Math.sin(raceTime * 0.35 + car.wobbleSeed) * 0.012;
  return clamp(Math.min(cornerSpeed, cls.topSpeed) * car.skill * band * wobble, 78, cls.topSpeed * 1.04);
}

export function aiSteering(car, track, cars, raceTime) {
  const lookAhead = 46 + car.speedAbs * 0.32;
  let targetS = car.s + lookAhead;
  let lateralAim = car.lineOffset + Math.sin(raceTime * 0.22 + car.wobbleSeed) * 5;

  // Overtake: if a slower car sits just ahead, swing to the open side.
  for (const other of cars) {
    if (other === car) continue;
    const ahead = other.sTotal - car.sTotal;
    if (car.speedAbs > 110 && ahead > 6 && ahead < 62 && Math.abs(other.lateral - car.lateral) < 17) {
      lateralAim = other.lateral > 0 ? -track.width * 0.3 : track.width * 0.3;
      targetS = car.s + lookAhead + 26;
    }
  }
  const target = trackPointAt(track, targetS);
  const aimX = target.x + target.nx * clamp(lateralAim, -track.width * 0.36, track.width * 0.36);
  const aimY = target.y + target.ny * clamp(lateralAim, -track.width * 0.36, track.width * 0.36);
  const desired = headingTo(car.x, car.y, aimX, aimY);
  const diff = angleDifference(desired, car.heading);
  return clamp(diff * 2.1, -1, 1);
}

export function aiInput(car, track, cars, player, raceTime) {
  // Recovery: a car that has spun or stalled aims at a near centreline point and drives out.
  if (car.speedAbs < 30 && raceTime > 1) {
    const near = trackPointAt(track, car.s + 36);
    const desired = headingTo(car.x, car.y, near.x, near.y);
    const diff = angleDifference(desired, car.heading);
    return { steer: clamp(diff * 2.4, -1, 1), throttle: 1, brake: 0, handbrake: false };
  }
  const steer = aiSteering(car, track, cars, raceTime);
  const targetSpeed = aiTargetSpeed(car, track, player, raceTime);
  const speed = car.speedAbs;
  let throttle = 0, brake = 0;
  if (speed < targetSpeed - 6) throttle = 1;
  else if (speed > targetSpeed + 14) brake = clamp((speed - targetSpeed) / 90, 0.25, 1);
  else throttle = 0.45;
  const handbrake = Math.abs(steer) > 0.92 && speed > targetSpeed * 1.12;
  return { steer, throttle, brake, handbrake };
}
