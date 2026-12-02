// Arcade car physics: velocity-vector driving, drift grip loss, boost, collisions.

import { clamp, wrapAngle } from './config.js';
import { locateOnTrack } from './tracks.js';

export function updateCarPhysics(car, input, track, dt, effects) {
  const cls = car.cls;
  const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
  let fwdSpeed = car.vx * fx + car.vy * fy;
  const speedAbs = Math.hypot(car.vx, car.vy);

  // Steering authority grows with speed, then softens at the very top end.
  const steerAuthority = clamp(speedAbs / 60, 0, 1) * (1 - clamp((speedAbs - 300) / 400, 0, 0.35));
  const direction = fwdSpeed < -4 ? -1 : 1;
  car.heading += input.steer * cls.steerRate * steerAuthority * direction * dt;
  car.steerVis = input.steer;

  const nfx = Math.cos(car.heading), nfy = Math.sin(car.heading);
  fwdSpeed = car.vx * nfx + car.vy * nfy;
  let latX = car.vx - nfx * fwdSpeed;
  let latY = car.vy - nfy * fwdSpeed;
  const latSpeed = Math.hypot(latX, latY);

  // Grip bleeds sideways velocity away; the handbrake slashes grip to start a drift.
  const gripRate = input.handbrake ? cls.grip * 0.16 : cls.grip;
  const keep = Math.exp(-gripRate * dt);
  latX *= keep; latY *= keep;

  car.drifting = input.handbrake && speedAbs > 90 && latSpeed > 34;
  applyDriftBoost(car, input, latSpeed, dt);

  const boostBonus = car.boostTimer > 0 ? 190 : 0;
  const topSpeed = (cls.topSpeed + boostBonus) * (car.offTrack ? 0.42 : 1);
  if (input.throttle > 0) {
    const taper = clamp(1 - fwdSpeed / (topSpeed + 60), 0.06, 1);
    const boostShove = car.boostTimer > 0 ? 1.35 : 1;
    fwdSpeed += cls.accel * boostShove * input.throttle * taper * dt;
  }
  car.braking = input.brake > 0 && fwdSpeed > 8;
  if (input.brake > 0) {
    if (fwdSpeed > 4) fwdSpeed -= cls.brake * input.brake * dt;
    else fwdSpeed = Math.max(fwdSpeed - 120 * dt, -95);
  }
  if (input.handbrake) fwdSpeed -= fwdSpeed * 0.42 * dt;
  fwdSpeed -= fwdSpeed * 0.16 * dt;
  if (car.offTrack) fwdSpeed -= fwdSpeed * 1.15 * dt;
  fwdSpeed = clamp(fwdSpeed, -110, topSpeed + 70);

  car.vx = nfx * fwdSpeed + latX;
  car.vy = nfy * fwdSpeed + latY;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fwdSpeed;
  car.speedAbs = Math.hypot(car.vx, car.vy);

  const located = locateOnTrack(track, car.x, car.y, car.sIndex);
  const previousS = car.s;
  car.sIndex = located.index;
  car.s = located.s;
  car.lateral = located.lateral;
  let delta = car.s - previousS;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.sTotal += delta;
  car.wrongWay = delta < -0.4 && car.speedAbs > 40;

  offTrackDrag(car, track, dt, effects);
  emitDriveEffects(car, latSpeed, dt, effects);
}

export function applyDriftBoost(car, input, latSpeed, dt) {
  if (car.drifting) {
    car.boostMeter = clamp(car.boostMeter + dt * (0.26 + latSpeed / 240), 0, 1);
    car.wasDrifting = true;
  } else if (car.wasDrifting) {
    car.wasDrifting = false;
    if (car.boostMeter > 0.18) {
      // A full-meter drift earns a long enough surge to feel on the next straight.
      car.boostTimer = 0.5 + car.boostMeter * 1.15;
      car.boostMeter = 0;
    }
  }
  if (car.boostTimer > 0) car.boostTimer -= dt;
}

export function offTrackDrag(car, track, dt, effects) {
  const half = track.width / 2;
  car.offTrack = Math.abs(car.lateral) > half + 4;
  const barrier = half + 34;
  if (Math.abs(car.lateral) > barrier) {
    // Soft barrier: push back onto the runoff, scrub speed, throw scrape sparks.
    const p = track.samples[car.sIndex];
    const side = Math.sign(car.lateral) || 1;
    car.x = p.x + p.nx * side * barrier;
    car.y = p.y + p.ny * side * barrier;
    const intoWall = car.vx * p.nx * side + car.vy * p.ny * side;
    if (intoWall > 0) {
      car.vx -= p.nx * side * intoWall * 1.35;
      car.vy -= p.ny * side * intoWall * 1.35;
    }
    car.vx *= 0.82; car.vy *= 0.82;
    car.scrapeTimer = 0.22;
    effects.sparks(car.x, car.y, 5);
    effects.shake = Math.max(effects.shake, car.isPlayer ? 3.2 : 0);
    effects.thud(car);
  }
  if (car.scrapeTimer > 0) car.scrapeTimer -= dt;
}

export function collideCars(cars, effects) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = (a.cls.width + b.cls.width) * 1.0;
      if (dist > 0.01 && dist < minDist) {
        const push = (minDist - dist) / 2;
        const ux = dx / dist, uy = dy / dist;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          const impulse = -rel * 0.62;
          a.vx -= ux * impulse; a.vy -= uy * impulse;
          b.vx += ux * impulse; b.vy += uy * impulse;
          a.vx *= 0.93; a.vy *= 0.93; b.vx *= 0.93; b.vy *= 0.93;
          effects.sparks((a.x + b.x) / 2, (a.y + b.y) / 2, 4);
          effects.thud(a.isPlayer || b.isPlayer ? a : null);
          if (a.isPlayer || b.isPlayer) effects.shake = Math.max(effects.shake, 2.4);
        }
      }
    }
  }
}

function emitDriveEffects(car, latSpeed, dt, effects) {
  car.skidTimer -= dt;
  car.smokeTimer -= dt;
  car.streakTimer -= dt;
  car.dustTimer -= dt;
  const rearX = car.x - Math.cos(car.heading) * car.cls.length * 0.42;
  const rearY = car.y - Math.sin(car.heading) * car.cls.length * 0.42;
  if ((car.drifting || latSpeed > 70) && car.skidTimer <= 0) {
    effects.skid(rearX, rearY, car.heading);
    car.skidTimer = 0.024;
  }
  if (car.drifting && car.smokeTimer <= 0) {
    effects.smoke(rearX, rearY);
    car.smokeTimer = 0.016;
  }
  // Speed feel: past ~90 km/h (173 px/s) the car streams streaks and kicks dust;
  // boost doubles the streak rate so the surge reads even in a still frame.
  if (car.speedAbs > 173 && car.streakTimer <= 0) {
    effects.streak(car);
    if (car.boostTimer > 0) effects.streak(car);
    car.streakTimer = car.boostTimer > 0 ? 0.03 : 0.055;
  }
  if (car.speedAbs > 173 && !car.offTrack && car.dustTimer <= 0) {
    effects.dust(rearX, rearY);
    car.dustTimer = 0.09;
  }
  if (car.offTrack && car.speedAbs > 70 && car.smokeTimer <= 0) {
    effects.dust(rearX, rearY);
    car.smokeTimer = 0.05;
  }
  if (car.boostTimer > 0) effects.boostFlame(rearX, rearY, car.heading);
}

export function headingTo(fromX, fromY, toX, toY) {
  return Math.atan2(toY - fromY, toX - fromX);
}

export function angleDifference(a, b) {
  return wrapAngle(a - b);
}
