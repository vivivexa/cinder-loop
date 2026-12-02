// Shared constants and biome palettes for CINDER LOOP.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const TRACK_WIDTH = 86;
export const RACE_LAPS = 3;
export const FIELD_SIZE = 6;
export const KMH_PER_PX = 0.52;
export const CHAMPIONSHIP_POINTS = [10, 8, 6, 4, 2, 1];

export const PALETTES = {
  desert: {
    ground: '#e8c98f', groundDark: '#dcb877', infield: '#e2bf7e',
    asphalt: '#5a3a30', asphaltEdge: '#6e4638', kerbA: '#f4ead8', kerbB: '#c1442e',
    line: '#f7e9c8', accent: '#c1442e', sky: '#f6d9a0', decor: '#7a8c46',
    banner: '#c1442e', hud: '#2b1a12',
  },
  lagoon: {
    ground: '#e9ddba', groundDark: '#ddd0a4', infield: '#3fa7a0',
    asphalt: '#4c4a55', asphaltEdge: '#5d5a68', kerbA: '#f6f1e2', kerbB: '#e07a4a',
    line: '#fdf6dd', accent: '#e07a4a', sky: '#f2b880', decor: '#3e7d5a',
    banner: '#14666b', hud: '#17303a',
  },
  aurora: {
    ground: '#26355e', groundDark: '#1e2b4d', infield: '#eef3fb',
    asphalt: '#3d4a6b', asphaltEdge: '#4d5d84', kerbA: '#eef3fb', kerbB: '#5ec8a8',
    line: '#dfeaff', accent: '#5ec8a8', sky: '#101c3a', decor: '#2e5d4e',
    banner: '#3d2b6b', hud: '#0d1730',
  },
};

export const DRIVER_NAMES = ['YOU', 'RUE', 'KODA', 'MIRA', 'SOL', 'PIP'];
export const DRIVER_COLORS = ['#ffd23e', '#e2452f', '#2f7fe2', '#39b56b', '#a05ce2', '#f2f2f2'];

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
