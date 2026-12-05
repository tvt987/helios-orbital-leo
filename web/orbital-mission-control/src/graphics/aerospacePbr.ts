import * as THREE from 'three';
import type { PbrGeneratorOptions, PbrTextureStack } from './proceduralPbrFoundry';

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function valueNoise(u: number, v: number, freq: number, seed: number): number {
  const period = Math.max(1, Math.round(freq));
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fade(fx - x0);
  const ty = fade(fy - y0);
  const v00 = hash2D(x0, y0, period, seed);
  const v10 = hash2D(x0 + 1, y0, period, seed);
  const v01 = hash2D(x0, y0 + 1, period, seed);
  const v11 = hash2D(x0 + 1, y0 + 1, period, seed);
  return (v00 + (v10 - v00) * tx) + ((v01 + (v11 - v01) * tx) - (v00 + (v10 - v00) * tx)) * ty;
}

function worleyCrease(u: number, v: number, cells: number, seed: number): { f1: number; edge: number; id: number } {
  const period = Math.max(1, Math.round(cells));
  const fx = u * period;
  const fy = v * period;
  const cx = Math.floor(fx);
  const cy = Math.floor(fy);
  let d1 = 9.0;
  let d2 = 9.0;
  let id = 0.5;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const gx = cx + ox;
      const gy = cy + oy;
      const jx = hash2D(gx, gy, period, seed + 19);
      const jy = hash2D(gx, gy, period, seed + 61);
      const d = Math.hypot(gx + jx - fx, gy + jy - fy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash2D(gx, gy, period, seed + 107);
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return { f1: Math.min(1, d1), edge: Math.min(1, d2 - d1), id };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function createRgba(size: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(size * size * 4));
}

function buildNormalFromHeight(height: Float32Array, size: number, strength: number): Uint8Array<ArrayBuffer> {
  const out = createRgba(size);
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  const sample = (x: number, y: number) => {
    const wx = isPow2 ? x & mask : ((x % size) + size) % size;
    const wy = isPow2 ? y & mask : ((y % size) + size) % size;
    return height[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      out[idx] = clampByte(nx * inv * 0.5 + 0.5);
      out[idx + 1] = clampByte(ny * inv * 0.5 + 0.5);
      out[idx + 2] = clampByte(nz * inv * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function makeTex(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  rx: number,
  ry: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Aerospace Crinkled Gold-Kapton Multi-Layer Insulation (MLI) Foil PBR Stack.
 * Caps normalStrength <= 0.65 per Wave 11 Field-Hardening Rule 2.
 */
export function createGoldKaptonMliPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 1408;
  const rx = options.repeatX ?? 2;
  const ry = options.repeatY ?? 2;
  const normalStrength = Math.min(options.normalStrength ?? 0.62, 0.65);

  const albedo = createRgba(size);
  const rough = createRgba(size);
  const metal = createRgba(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w1 = worleyCrease(u, v, 10, seed);
      const w2 = worleyCrease(u + 0.29, v + 0.41, 20, seed + 47);
      const fine = valueNoise(u, v, 36, seed + 91);

      // Quilted blanket tape seams along 2x2 Kapton blanket panels
      const seamU = Math.min((u * 2) % 1, 1 - ((u * 2) % 1));
      const seamV = Math.min((v * 2) % 1, 1 - ((v * 2) % 1));
      const tapeSeam = seamU < 0.022 || seamV < 0.022 ? 1.0 : 0.0;

      const crease = clamp01(1.0 - Math.min(w1.edge * 3.4, 1.0));
      const facet = w1.id * 0.52 + w2.id * 0.34 + fine * 0.14;

      // Rich aerospace polyimide gold-amber with deeper amber folds
      const r = clamp01(0.84 + facet * 0.15 - crease * 0.18 - tapeSeam * 0.10);
      const g = clamp01(0.61 + facet * 0.15 - crease * 0.20 - tapeSeam * 0.09);
      const b = clamp01(0.16 + facet * 0.08 - crease * 0.09 - tapeSeam * 0.04);

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r);
      albedo[idx + 1] = clampByte(g);
      albedo[idx + 2] = clampByte(b);
      albedo[idx + 3] = 255;

      const rg = clamp01(0.20 + crease * 0.22 + (1 - facet) * 0.10 + tapeSeam * 0.14);
      const rb = clampByte(rg);
      rough[idx] = rough[idx + 1] = rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      const mb = clampByte(clamp01(0.94 - crease * 0.08 - tapeSeam * 0.14));
      metal[idx] = metal[idx + 1] = metal[idx + 2] = mb;
      metal[idx + 3] = 255;

      height[y * size + x] = clamp01(0.55 + (w1.edge * 0.28 + w2.edge * 0.16) - crease * 0.35 - tapeSeam * 0.28);
    }
  }

  const normalRgba = buildNormalFromHeight(height, size, normalStrength);
  const map = makeTex(albedo, size, THREE.SRGBColorSpace, rx, ry);
  const normalMap = makeTex(normalRgba, size, THREE.NoColorSpace, rx, ry);
  const roughnessMap = makeTex(rough, size, THREE.NoColorSpace, rx, ry);
  const metalnessMap = makeTex(metal, size, THREE.NoColorSpace, rx, ry);
  const all = [map, normalMap, roughnessMap, metalnessMap];
  options.registry?.trackMany(all);

  const stack: PbrTextureStack = {
    id: 'gold-kapton-mli',
    size,
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    setRepeat(nx: number, ny: number) {
      all.forEach((t) => t.repeat.set(nx, ny));
      return stack;
    },
    dispose() {
      all.forEach((t) => t.dispose());
    },
  };
  return stack;
}

/**
 * Aerospace Monocrystalline Silicon / Triple-Junction GaAs Solar Wing PBR Stack
 * with silver interconnect busbars, fine collector fingers, and anti-reflective blue sheen.
 */
export function createSolarPhotovoltaicPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 2550;
  const rx = options.repeatX ?? 3;
  const ry = options.repeatY ?? 2;
  const normalStrength = Math.min(options.normalStrength ?? 0.45, 0.65);

  const albedo = createRgba(size);
  const rough = createRgba(size);
  const metal = createRgba(size);
  const height = new Float32Array(size * size);

  const cols = 4;
  const rows = 8;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const cellY = Math.floor(v * rows);
    const lv = (v * rows) % 1;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cellX = Math.floor(u * cols);
      const lu = (u * cols) % 1;

      const border = lu < 0.035 || lu > 0.965 || lv < 0.045 || lv > 0.955;
      // Corner chamfer crop typical of monocrystalline solar wafers
      const cornerCut =
        (lu < 0.11 && lv < 0.14) ||
        (lu > 0.89 && lv < 0.14) ||
        (lu < 0.11 && lv > 0.86) ||
        (lu > 0.89 && lv > 0.86);
      const busbar = Math.abs(lu - 0.30) < 0.018 || Math.abs(lu - 0.70) < 0.018;
      const finger = !border && ((lv * 10) % 1) < 0.06;

      const cellVar = hash2D(cellX, cellY, 16, seed) * 0.05;
      const idx = (y * size + x) * 4;

      if (border || cornerCut) {
        // Silver-white Tedlar substrate & cell-interconnect frame
        albedo[idx] = clampByte(0.74);
        albedo[idx + 1] = clampByte(0.79);
        albedo[idx + 2] = clampByte(0.86);
        albedo[idx + 3] = 255;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.32);
        rough[idx + 3] = 255;
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.85);
        metal[idx + 3] = 255;
        height[y * size + x] = 0.25;
      } else if (busbar) {
        // Metallic silver busbar trace
        albedo[idx] = clampByte(0.82);
        albedo[idx + 1] = clampByte(0.87);
        albedo[idx + 2] = clampByte(0.92);
        albedo[idx + 3] = 255;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.18);
        rough[idx + 3] = 255;
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.96);
        metal[idx + 3] = 255;
        height[y * size + x] = 0.78;
      } else {
        // Deep sapphire-indigo anti-reflective photovoltaic silicon crystal
        const sheen = finger ? 0.11 : 0.0;
        albedo[idx] = clampByte(0.05 + cellVar * 0.6 + sheen);
        albedo[idx + 1] = clampByte(0.12 + cellVar * 0.9 + sheen);
        albedo[idx + 2] = clampByte(0.28 + cellVar * 1.4 + sheen * 1.1);
        albedo[idx + 3] = 255;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.13 + cellVar * 0.4);
        rough[idx + 3] = 255;
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.45 + sheen * 1.6);
        metal[idx + 3] = 255;
        height[y * size + x] = finger ? 0.68 : 0.62;
      }
    }
  }

  const normalRgba = buildNormalFromHeight(height, size, normalStrength);
  const map = makeTex(albedo, size, THREE.SRGBColorSpace, rx, ry);
  const normalMap = makeTex(normalRgba, size, THREE.NoColorSpace, rx, ry);
  const roughnessMap = makeTex(rough, size, THREE.NoColorSpace, rx, ry);
  const metalnessMap = makeTex(metal, size, THREE.NoColorSpace, rx, ry);
  const all = [map, normalMap, roughnessMap, metalnessMap];
  options.registry?.trackMany(all);

  const stack: PbrTextureStack = {
    id: 'solar-photovoltaic-array',
    size,
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    setRepeat(nx: number, ny: number) {
      all.forEach((t) => t.repeat.set(nx, ny));
      return stack;
    },
    dispose() {
      all.forEach((t) => t.dispose());
    },
  };
  return stack;
}
