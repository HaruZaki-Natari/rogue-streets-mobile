import asphaltUrl from '../assets/images/tex_ground_asphalt_1798132103857.jpg';
import sidewalkUrl from '../assets/images/tex_sidewalk_stone_1798132104194.jpg';
import brickUrl from '../assets/images/tex_downtown_brick_1798132101812.jpg';
import roofUrl from '../assets/images/tex_roof_tar_1798132104367.jpg';
import treesSheetUrl from '../assets/images/sprite_trees_sheet_1798132106091.jpg';
import vehiclesSheetUrl from '../assets/images/sprite_vehicles_sheet_1798132105722.jpg';

export interface SpriteSlice {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export interface SpriteAtlasState {
  ready: boolean;
  patterns: {
    asphalt: CanvasPattern | null;
    sidewalk: CanvasPattern | null;
    brick: CanvasPattern | null;
    roof: CanvasPattern | null;
  };
  trees: {
    tree: SpriteSlice | null;
    pine: SpriteSlice | null;
    autumn_tree: SpriteSlice | null;
    palm: SpriteSlice | null;
  };
  vehicles: {
    car: SpriteSlice | null;
    taxi: SpriteSlice | null;
    cop: SpriteSlice | null;
    armored_van: SpriteSlice | null;
  };
}

export const ATLAS: SpriteAtlasState = {
  ready: false,
  patterns: {
    asphalt: null,
    sidewalk: null,
    brick: null,
    roof: null,
  },
  trees: {
    tree: null,
    pine: null,
    autumn_tree: null,
    palm: null,
  },
  vehicles: {
    car: null,
    taxi: null,
    cop: null,
    armored_van: null,
  },
};

let initStarted = false;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function makePatternCanvas(img: HTMLImageElement, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, size, size);
  return c;
}

/**
 * Extracts a single sprite from a 2x2 sheet, removes flat pure-magenta (#FF00FF)
 * chroma background with anti-spill edge cleanup, and trims tightly to its
 * opaque pixel bounding box so sprites anchor accurately in world space.
 */
function extractChromaSprite(
  img: HTMLImageElement,
  col: number,
  row: number,
  seamInset: number,
  maxOutSize: number
): SpriteSlice {
  const qw = Math.floor(img.naturalWidth / 2);
  const qh = Math.floor(img.naturalHeight / 2);
  const sx = col * qw + seamInset;
  const sy = row * qh + seamInset;
  const sw = Math.max(8, qw - seamInset * 2);
  const sh = Math.max(8, qh - seamInset * 2);

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d', { willReadFrequently: true })!;
  wctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const id = wctx.getImageData(0, 0, sw, sh);
  const d = id.data;

  // Chroma-key pure magenta + anti-spill desaturation on boundary fringes
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const rbMin = Math.min(r, b);
    const magentaScore = rbMin - g;

    if (r > 160 && b > 160 && g < 115 && magentaScore > 65) {
      d[i + 3] = 0;
    } else if (magentaScore > 32 && rbMin > 120 && Math.abs(r - b) < 75) {
      // Soft feather + pink spill removal around dark pixel outlines
      const t = Math.min(1, (magentaScore - 32) / 55);
      d[i + 3] = Math.round(d[i + 3] * (1 - t));
      const clamp = Math.min(rbMin, g + 26);
      d[i] = Math.min(r, clamp);
      d[i + 2] = Math.min(b, clamp);
    }
  }
  wctx.putImageData(id, 0, 0);

  // Tight bounding-box crop
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (d[(y * sw + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return { canvas: work, w: sw, h: sh };
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const scale = Math.min(1, maxOutSize / Math.max(cw, ch));
  const outW = Math.max(1, Math.round(cw * scale));
  const outH = Math.max(1, Math.round(ch * scale));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(work, minX, minY, cw, ch, 0, 0, outW, outH);

  return { canvas: out, w: outW, h: outH };
}

export function initSpriteAtlas(): void {
  if (initStarted || typeof window === 'undefined') return;
  initStarted = true;

  const patCtx = document.createElement('canvas').getContext('2d');
  if (!patCtx) return;

  Promise.allSettled([
    loadImage(asphaltUrl),
    loadImage(sidewalkUrl),
    loadImage(brickUrl),
    loadImage(roofUrl),
    loadImage(treesSheetUrl),
    loadImage(vehiclesSheetUrl),
  ]).then((res) => {
    const [rAsph, rSide, rBrick, rRoof, rTrees, rVeh] = res;

    if (rAsph.status === 'fulfilled') {
      ATLAS.patterns.asphalt = patCtx.createPattern(makePatternCanvas(rAsph.value, 96), 'repeat');
    }
    if (rSide.status === 'fulfilled') {
      ATLAS.patterns.sidewalk = patCtx.createPattern(makePatternCanvas(rSide.value, 64), 'repeat');
    }
    if (rBrick.status === 'fulfilled') {
      ATLAS.patterns.brick = patCtx.createPattern(makePatternCanvas(rBrick.value, 96), 'repeat');
    }
    if (rRoof.status === 'fulfilled') {
      ATLAS.patterns.roof = patCtx.createPattern(makePatternCanvas(rRoof.value, 96), 'repeat');
    }
    if (rTrees.status === 'fulfilled') {
      const img = rTrees.value;
      // 14px seam inset cleanly removes the black quadrant divider crosshair
      ATLAS.trees.tree = extractChromaSprite(img, 0, 0, 14, 160);
      ATLAS.trees.pine = extractChromaSprite(img, 1, 0, 14, 160);
      ATLAS.trees.autumn_tree = extractChromaSprite(img, 0, 1, 14, 160);
      ATLAS.trees.palm = extractChromaSprite(img, 1, 1, 14, 160);
    }
    if (rVeh.status === 'fulfilled') {
      const img = rVeh.value;
      ATLAS.vehicles.car = extractChromaSprite(img, 0, 0, 10, 160);
      ATLAS.vehicles.taxi = extractChromaSprite(img, 1, 0, 10, 160);
      ATLAS.vehicles.cop = extractChromaSprite(img, 0, 1, 10, 160);
      ATLAS.vehicles.armored_van = extractChromaSprite(img, 1, 1, 10, 160);
    }

    ATLAS.ready = true;
  });
}
