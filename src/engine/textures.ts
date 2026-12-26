import * as THREE from 'three';
import libraryWalkDetail from '../world/libraryWalkDetail.json';

/**
 * Collection of procedural canvas textures tailored to
 * UC San Diego's real architectural materials.
 */
export interface UcsdTextureSet {
  /** Sunlit La Jolla board-formed Brutalist concrete (Geisel, Muir, York, ramps) */
  boardFormedConcrete: THREE.CanvasTexture;
  /** Warm tan/beige aggregate stucco with expansion joints (Price Center, Revelle) */
  tanStucco: THREE.CanvasTexture;
  /** Geisel reflective bronze-tinted continuous window bands with mullions */
  darkBronzeGlass: THREE.CanvasTexture;
  /** Nighttime emissive mask for Geisel bronze glass */
  darkBronzeGlassEmissive: THREE.CanvasTexture;
  /** Cool coastal blue-silver glass curtain wall (Jacobs, CSE, Rady, Sixth) */
  modernGlassCurtain: THREE.CanvasTexture;
  /** Nighttime emissive mask for modern glass curtain walls */
  modernGlassCurtainEmissive: THREE.CanvasTexture;
  /** Warm cedar wood paneling paired with Sixth Teal (#00859b) architectural accents */
  sixthTimberTeal: THREE.CanvasTexture;
  /** Library Walk reddish-brown & charcoal-grey interlocking pavers */
  libraryWalkPavers: THREE.CanvasTexture;
  libraryWalkConcrete: THREE.CanvasTexture;
  /** Ridge Walk light coastal sandstone-concrete scored bays with slate trim */
  ridgeWalkPavers: THREE.CanvasTexture;
  /** Alexis Smith's Snake Path alternating slate & obsidian scale mosaic tiles */
  snakeMosaic: THREE.CanvasTexture;
  /** Weathered dark asphalt with crisp double-yellow centerlines & white edges */
  asphaltRoad: THREE.CanvasTexture;
  asphaltWalk: THREE.CanvasTexture;
  /** Peeling silvery-grey & warm cinnamon UCSD eucalyptus bark streaks */
  eucalyptusBark: THREE.CanvasTexture;
  /** Salt-bleached marine concrete & weathered timber planks for Scripps Pier */
  pierConcreteTimber: THREE.CanvasTexture;
  /** Warm golden-ochre La Jolla sedimentary coastal cliff strata */
  coastalSandstone: THREE.CanvasTexture;
  /** Irrigated coastal California campus lawn */
  campusGrass: THREE.CanvasTexture;
  terrainRelief: THREE.CanvasTexture;
  /** Broom-finished campus concrete walkway with expansion seams */
  sidewalkConcrete: THREE.CanvasTexture;
  geiselConcrete: THREE.CanvasTexture;
  priceWestStone: THREE.CanvasTexture;
  priceEastStucco: THREE.CanvasTexture;
  catalystPanels: THREE.CanvasTexture;
}

/** Deterministic PRNG so procedural campus textures are consistent across runs. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(
  width: number,
  height: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural texture.');
  }
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function addNoiseOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rng: () => number,
  alphaScale: number
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rng() - 0.5) * alphaScale;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function makeBoardFormedConcrete(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1970); // Geisel opened 1970

  ctx.fillStyle = '#c1bbb0';
  ctx.fillRect(0, 0, size, size);

  const plankHeight = 32;
  const plankCount = size / plankHeight;

  for (let row = 0; row < plankCount; row++) {
    const y = row * plankHeight;
    const toneShift = Math.floor((rng() - 0.5) * 16);
    const r = 192 + toneShift;
    const g = 186 + toneShift;
    const b = 175 + toneShift;
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, y, size, plankHeight);

    // Subtle horizontal wooden formwork grain streaks
    for (let s = 0; s < 14; s++) {
      const sy = y + rng() * (plankHeight - 2);
      const alpha = 0.04 + rng() * 0.07;
      ctx.fillStyle = rng() > 0.5 ? `rgba(85, 76, 65, ${alpha})` : `rgba(245, 240, 232, ${alpha})`;
      ctx.fillRect(0, sy, size, 1 + rng() * 1.5);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(72, 66, 58, 0.35)';
    ctx.fillRect(0, y, size, 1.5);
    ctx.fillStyle = 'rgba(240, 236, 228, 0.25)';
    ctx.fillRect(0, y + 1.5, size, 1);
  }

  // Vertical pour joint lines
  for (const vx of [0, 256]) {
    ctx.fillStyle = 'rgba(65, 60, 54, 0.28)';
    ctx.fillRect(vx, 0, 2, size);
  }

  // Classic Brutalist tie-rod cone holes
  const holeCols = [64, 192, 320, 448];
  const holeRows = [64, 192, 320, 448];
  for (const hx of holeCols) {
    for (const hy of holeRows) {
      ctx.fillStyle = 'rgba(55, 50, 44, 0.55)';
      ctx.beginPath();
      ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(235, 230, 220, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx, hy + 0.8, 4.5, 0, Math.PI);
      ctx.stroke();
    }
  }

  addNoiseOverlay(ctx, size, size, rng, 18);
  return finalizeTexture(canvas);
}

function makeTanStucco(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1989);

  ctx.fillStyle = '#d5c3a5';
  ctx.fillRect(0, 0, size, size);

  // Trowel mottling patches
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const radius = 14 + rng() * 34;
    const warm = rng() > 0.5;
    ctx.fillStyle = warm ? 'rgba(226, 210, 184, 0.14)' : 'rgba(176, 155, 126, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine sand aggregate flecks
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(130, 112, 88, 0.18)' : 'rgba(248, 242, 230, 0.2)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Architectural control/expansion joints
  ctx.fillStyle = 'rgba(105, 88, 68, 0.34)';
  for (const pos of [0, 256]) {
    ctx.fillRect(0, pos, size, 2);
    ctx.fillRect(pos, 0, 2, size);
  }
  ctx.fillStyle = 'rgba(246, 238, 225, 0.26)';
  for (const pos of [2, 258]) {
    ctx.fillRect(0, pos, size, 1.5);
    ctx.fillRect(pos, 0, 1.5, size);
  }

  addNoiseOverlay(ctx, size, size, rng, 14);
  return finalizeTexture(canvas);
}

function makeDarkBronzeGlassPair(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: aCanvas, ctx: aCtx } = createCanvas(size, size);
  const { canvas: eCanvas, ctx: eCtx } = createCanvas(size, size);
  const rng = mulberry32(1971);

  // Dark bronze-tinted background with vertical coastal sky sheen
  const bgGrad = aCtx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0, '#3e3328');
  bgGrad.addColorStop(0.45, '#2b221a');
  bgGrad.addColorStop(1, '#1f1812');
  aCtx.fillStyle = bgGrad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW;
      const y = r * cellH;
      const pad = 4;
      const paneW = cellW - pad * 2;
      const paneH = cellH - pad * 2;

      // Subtle glass tint variation per bay
      const tintShift = Math.floor((rng() - 0.5) * 14);
      const paneGrad = aCtx.createLinearGradient(x, y, x + paneW, y + paneH);
      paneGrad.addColorStop(0, `rgb(${68 + tintShift}, ${56 + tintShift}, ${44 + tintShift})`);
      paneGrad.addColorStop(0.55, `rgb(${44 + tintShift}, ${35 + tintShift}, ${27 + tintShift})`);
      paneGrad.addColorStop(1, `rgb(${30 + tintShift}, ${24 + tintShift}, ${18 + tintShift})`);
      aCtx.fillStyle = paneGrad;
      aCtx.fillRect(x + pad, y + pad, paneW, paneH);

      // Diagonal reflection streak
      aCtx.fillStyle = 'rgba(218, 198, 172, 0.08)';
      aCtx.beginPath();
      aCtx.moveTo(x + pad, y + pad);
      aCtx.lineTo(x + pad + paneW * 0.65, y + pad);
      aCtx.lineTo(x + pad + paneW * 0.2, y + pad + paneH);
      aCtx.lineTo(x + pad, y + pad + paneH);
      aCtx.closePath();
      aCtx.fill();

      // Faint interior bookshelf / ceiling slab hint
      aCtx.fillStyle = 'rgba(20, 15, 11, 0.25)';
      aCtx.fillRect(x + pad, y + pad + paneH * 0.72, paneW, paneH * 0.28);

      // Nighttime emissive window glow (~68% lit study bays)
      const litRoll = rng();
      if (litRoll < 0.68) {
        const isWarmStudy = litRoll < 0.56;
        const glowGrad = eCtx.createLinearGradient(x + pad, y + pad, x + pad, y + pad + paneH);
        if (isWarmStudy) {
          const intensity = 0.65 + rng() * 0.35;
          glowGrad.addColorStop(0, `rgba(255, 224, 156, ${intensity})`);
          glowGrad.addColorStop(0.65, `rgba(245, 178, 86, ${intensity * 0.85})`);
          glowGrad.addColorStop(1, `rgba(120, 74, 30, ${intensity * 0.55})`);
        } else {
          const intensity = 0.5 + rng() * 0.3;
          glowGrad.addColorStop(0, `rgba(215, 236, 255, ${intensity})`);
          glowGrad.addColorStop(1, `rgba(110, 155, 195, ${intensity * 0.55})`);
        }
        eCtx.fillStyle = glowGrad;
        eCtx.fillRect(x + pad + 1, y + pad + 1, paneW - 2, paneH - 2);
      }
    }
  }

  // Anodized dark bronze vertical mullions & horizontal transoms
  aCtx.fillStyle = '#171310';
  for (let c = 0; c <= cols; c++) {
    aCtx.fillRect(c * cellW - 2.5, 0, 5, size);
  }
  for (let r = 0; r <= rows; r++) {
    aCtx.fillRect(0, r * cellH - 3, size, 6);
  }

  // Highlight lip on mullions
  aCtx.fillStyle = 'rgba(130, 108, 84, 0.32)';
  for (let c = 0; c < cols; c++) {
    aCtx.fillRect(c * cellW + 2.5, 0, 1, size);
  }

  addNoiseOverlay(aCtx, size, size, rng, 10);
  return {
    albedo: finalizeTexture(aCanvas),
    emissive: finalizeTexture(eCanvas),
  };
}

function makeModernGlassCurtainPair(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: aCanvas, ctx: aCtx } = createCanvas(size, size);
  const { canvas: eCanvas, ctx: eCtx } = createCanvas(size, size);
  const rng = mulberry32(2005);

  aCtx.fillStyle = '#38576d';
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;
  const spandrelH = Math.floor(cellH * 0.28);

  for (let r = 0; r < rows; r++) {
    const rowY = r * cellH;
    //Opaque spandrel band at bottom of floor
    aCtx.fillStyle = '#243846';
    aCtx.fillRect(0, rowY + cellH - spandrelH, size, spandrelH);

    for (let c = 0; c < cols; c++) {
      const x = c * cellW;
      const paneH = cellH - spandrelH - 6;
      const paneW = cellW - 6;

      const shift = Math.floor((rng() - 0.5) * 18);
      const grad = aCtx.createLinearGradient(x, rowY, x + paneW, rowY + paneH);
      grad.addColorStop(0, `rgb(${94 + shift}, ${138 + shift}, ${166 + shift})`);
      grad.addColorStop(0.5, `rgb(${62 + shift}, ${96 + shift}, ${122 + shift})`);
      grad.addColorStop(1, `rgb(${44 + shift}, ${70 + shift}, ${92 + shift})`);
      aCtx.fillStyle = grad;
      aCtx.fillRect(x + 3, rowY + 3, paneW, paneH);

      // Coastal sky reflection streak
      aCtx.fillStyle = 'rgba(210, 236, 255, 0.14)';
      aCtx.beginPath();
      aCtx.moveTo(x + 3, rowY + 3);
      aCtx.lineTo(x + 3 + paneW * 0.55, rowY + 3);
      aCtx.lineTo(x + 3 + paneW * 0.15, rowY + 3 + paneH);
      aCtx.lineTo(x + 3, rowY + 3 + paneH);
      aCtx.closePath();
      aCtx.fill();

      // Nighttime office / dorm window glow (~58% lit)
      const roll = rng();
      if (roll < 0.58) {
        const isWarm = roll < 0.4;
        const lum = 0.55 + rng() * 0.45;
        eCtx.fillStyle = isWarm
          ? `rgba(255, 214, 146, ${lum})`
          : `rgba(176, 224, 255, ${lum * 0.9})`;
        eCtx.fillRect(x + 4, rowY + 4, paneW - 2, paneH - 2);
      }
    }
  }

  // Brushed aluminum curtain-wall mullions
  aCtx.fillStyle = '#8b99a4';
  for (let c = 0; c <= cols; c++) {
    aCtx.fillRect(c * cellW - 2, 0, 4, size);
  }
  for (let r = 0; r <= rows; r++) {
    aCtx.fillRect(0, r * cellH - 2, size, 4);
  }
  aCtx.fillStyle = '#53626d';
  for (let r = 0; r < rows; r++) {
    aCtx.fillRect(0, r * cellH + cellH - spandrelH - 1, size, 2);
  }

  addNoiseOverlay(aCtx, size, size, rng, 10);
  return {
    albedo: finalizeTexture(aCanvas),
    emissive: finalizeTexture(eCanvas),
  };
}

function makeSixthTimberTeal(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(2020); // North Torrey Pines Living and Learning Neighborhood (Sixth)

  // Warm cedar background
  ctx.fillStyle = '#9a643d';
  ctx.fillRect(0, 0, size, size);

  // Vertical cedar slats across top 76% of texture
  const timberH = Math.floor(size * 0.76);
  const slatW = 16;
  const slatCount = size / slatW;

  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    const shift = Math.floor((rng() - 0.5) * 26);
    ctx.fillStyle = `rgb(${156 + shift}, ${102 + Math.floor(shift * 0.7)}, ${62 + Math.floor(shift * 0.5)})`;
    ctx.fillRect(x, 0, slatW - 2, timberH);

    // Wood grain lines
    for (let g = 0; g < 6; g++) {
      const gx = x + 1 + rng() * (slatW - 4);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(84, 48, 24, 0.16)' : 'rgba(220, 175, 130, 0.12)';
      ctx.fillRect(gx, 0, 1.2, timberH);
    }

    // Shadow reveal gap between cedar slats
    ctx.fillStyle = '#3b2415';
    ctx.fillRect(x + slatW - 2, 0, 2, timberH);
  }

  // Horizontal dark bronze reveal trim
  ctx.fillStyle = '#252a2e';
  ctx.fillRect(0, timberH, size, 8);

  // Sixth Teal (#00859b) architectural accent fascia band
  const tealY = timberH + 8;
  const tealH = size - tealY;
  const tealGrad = ctx.createLinearGradient(0, tealY, 0, size);
  tealGrad.addColorStop(0, '#0095ad');
  tealGrad.addColorStop(0.5, '#00859b');
  tealGrad.addColorStop(1, '#006f82');
  ctx.fillStyle = tealGrad;
  ctx.fillRect(0, tealY, size, tealH);

  // Architectural panel seams in the teal fascia
  ctx.fillStyle = 'rgba(10, 42, 48, 0.45)';
  for (let px = 0; px < size; px += 128) {
    ctx.fillRect(px, tealY, 2, tealH);
  }
  ctx.fillStyle = 'rgba(140, 232, 245, 0.22)';
  ctx.fillRect(0, tealY + 1, size, 2);

  addNoiseOverlay(ctx, size, size, rng, 12);
  return finalizeTexture(canvas);
}

function makeLibraryWalkPavers(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1995);

  // Sand/mortar joint base
  ctx.fillStyle = '#5c554f';
  ctx.fillRect(0, 0, size, size);

  const paverW = 32;
  const paverH = 16;
  const rows = size / paverH;
  const cols = size / paverW;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (paverW / 2);
    // Alternating subtle bands of red brick and charcoal pavers
    const bandCharcoal = r % 8 === 0 || r % 8 === 7;

    for (let c = -1; c <= cols; c++) {
      const x = c * paverW + offset;
      const y = r * paverH;
      const isCharcoal = bandCharcoal || rng() < 0.16;
      const v = Math.floor((rng() - 0.5) * 20);

      if (isCharcoal) {
        ctx.fillStyle = `rgb(${84 + v}, ${86 + v}, ${90 + v})`;
      } else {
        ctx.fillStyle = `rgb(${144 + v}, ${76 + Math.floor(v * 0.6)}, ${62 + Math.floor(v * 0.5)})`;
      }
      ctx.fillRect(x + 1.5, y + 1.5, paverW - 3, paverH - 3);

      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(255, 245, 235, 0.11)';
      ctx.fillRect(x + 1.5, y + 1.5, paverW - 3, 1.5);
    }
  }

  addNoiseOverlay(ctx, size, size, rng, 14);
  return finalizeTexture(canvas);
}

export function makeLibraryWalkConcrete(appearance = libraryWalkDetail): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1996);

  // A tile covers half the promenade width and one bay of transverse pavers.
  ctx.fillStyle = appearance.pavementColor;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = appearance.bandColor;
  ctx.fillRect(0, 0, size, appearance.bandWidth / 4.5 * size);
  const rowHeight = size / 30;
  const brickWidth = size / 16;
  ctx.strokeStyle = 'rgba(65, 62, 58, 0.19)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 30; row++) {
    const y = row * rowHeight;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    for (let column = 0; column < 16; column++) {
      const x = (column + (row % 2) * 0.5) * brickWidth;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowHeight);
    }
    ctx.stroke();
  }

  addNoiseOverlay(ctx, size, size, rng, 7);
  return finalizeTexture(canvas);
}

function makeRidgeWalkPavers(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1960);

  // Light coastal sandstone / warm architectural broom-finished concrete base
  ctx.fillStyle = '#d3c7b4';
  ctx.fillRect(0, 0, size, size);

  // Scored concrete bay slabs (8 bands along V x 4 wide panels across promenade width)
  const bayCols = 4;
  const bayRows = 8;
  const edgeMargin = 38;
  const innerW = size - edgeMargin * 2;
  const panelW = innerW / bayCols;
  const panelH = size / bayRows;

  // Slate/warm granite border channels along east & west edges of Ridge Walk
  for (const edgeX of [0, size - edgeMargin]) {
    ctx.fillStyle = '#7b7770';
    ctx.fillRect(edgeX, 0, edgeMargin, size);
    for (let r = 0; r < bayRows * 2; r++) {
      const shade = Math.floor((rng() - 0.5) * 16);
      ctx.fillStyle = `rgb(${120 + shade}, ${114 + shade}, ${106 + shade})`;
      ctx.fillRect(edgeX + 2, r * (panelH * 0.5) + 1.5, edgeMargin - 4, panelH * 0.5 - 3);
    }
  }

  for (let r = 0; r < bayRows; r++) {
    const isAccentHeader = r % 4 === 0;
    for (let c = 0; c < bayCols; c++) {
      const x = edgeMargin + c * panelW;
      const y = r * panelH;
      const tone = Math.floor((rng() - 0.5) * 10);

      if (isAccentHeader) {
        // Subtle darker warm-taupe/slate header band across the promenade
        ctx.fillStyle = `rgb(${178 + tone}, ${167 + tone}, ${152 + tone})`;
      } else {
        // Warm bright sandstone concrete slabs
        ctx.fillStyle = `rgb(${214 + tone}, ${203 + tone}, ${184 + tone})`;
      }
      ctx.fillRect(x + 1.5, y + 1.5, panelW - 3, panelH - 3);

      // Subtle broom-finish lines across slab
      ctx.fillStyle = 'rgba(255, 252, 244, 0.14)';
      ctx.fillRect(x + 1.5, y + 1.5, panelW - 3, 2);
      ctx.fillStyle = 'rgba(85, 78, 68, 0.22)';
      ctx.fillRect(x, y, panelW, 1.5);
      ctx.fillRect(x, y, 1.5, panelH);
    }
  }

  // Central bronze-slate graduation stone spine seam highlight
  ctx.fillStyle = 'rgba(110, 102, 92, 0.24)';
  ctx.fillRect(size * 0.5 - 2, 0, 4, size);

  addNoiseOverlay(ctx, size, size, rng, 10);
  return finalizeTexture(canvas);
}

function makeSnakeMosaic(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1992); // Alexis Smith Snake Path (1992)

  ctx.fillStyle = '#474c52';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  const half = step / 2;

  for (let row = -1; row <= size / half + 1; row++) {
    for (let col = -1; col <= size / step + 1; col++) {
      const cx = col * step + (row % 2 === 0 ? 0 : half);
      const cy = row * half;

      const roll = rng();
      let fill: string;
      if ((row + col) % 3 === 0) {
        // Obsidian dark slate scale
        const v = Math.floor((rng() - 0.5) * 14);
        fill = `rgb(${36 + v}, ${40 + v}, ${45 + v})`;
      } else if (roll < 0.32) {
        // Terracotta / rust-slate scale accent
        const v = Math.floor((rng() - 0.5) * 16);
        fill = `rgb(${112 + v}, ${62 + Math.floor(v * 0.6)}, ${52 + Math.floor(v * 0.5)})`;
      } else {
        // Charcoal grey slate scale
        const v = Math.floor((rng() - 0.5) * 18);
        fill = `rgb(${64 + v}, ${70 + v}, ${76 + v})`;
      }

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx, cy - half + 1.5);
      ctx.lineTo(cx + half - 1.5, cy);
      ctx.lineTo(cx, cy + half - 1.5);
      ctx.lineTo(cx - half + 1.5, cy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(180, 184, 188, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  addNoiseOverlay(ctx, size, size, rng, 15);
  return finalizeTexture(canvas);
}

function makeAsphaltRoad(marked = true): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(2001);

  // Weathered dark asphalt
  ctx.fillStyle = '#2c2f34';
  ctx.fillRect(0, 0, size, size);

  // Subtle tire wear lanes
  const wearGradL = ctx.createLinearGradient(size * 0.15, 0, size * 0.42, 0);
  wearGradL.addColorStop(0, 'rgba(20, 22, 26, 0)');
  wearGradL.addColorStop(0.5, 'rgba(18, 20, 24, 0.26)');
  wearGradL.addColorStop(1, 'rgba(20, 22, 26, 0)');
  ctx.fillStyle = wearGradL;
  ctx.fillRect(0, 0, size, size);

  const wearGradR = ctx.createLinearGradient(size * 0.58, 0, size * 0.85, 0);
  wearGradR.addColorStop(0, 'rgba(20, 22, 26, 0)');
  wearGradR.addColorStop(0.5, 'rgba(18, 20, 24, 0.26)');
  wearGradR.addColorStop(1, 'rgba(20, 22, 26, 0)');
  ctx.fillStyle = wearGradR;
  ctx.fillRect(0, 0, size, size);

  // Fine mineral asphalt speckle
  for (let i = 0; i < 6000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(90, 95, 102, 0.24)' : 'rgba(15, 17, 20, 0.28)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }

  if (marked) {
    // Crisp white outer edge lines
    ctx.fillStyle = '#dcdde0';
    ctx.fillRect(22, 0, 8, size);
    ctx.fillRect(size - 30, 0, 8, size);

    // Crisp double-yellow centerlines
    ctx.fillStyle = '#e5aa2b';
    ctx.fillRect(size / 2 - 11, 0, 7, size);
    ctx.fillRect(size / 2 + 4, 0, 7, size);

    // Subtle weathered breaks on paint lines
    for (let i = 0; i < 160; i++) {
      const y = rng() * size;
      ctx.fillStyle = 'rgba(42, 45, 50, 0.28)';
      ctx.fillRect(size / 2 - 12, y, 24, 1 + rng() * 2);
    }

  }
  addNoiseOverlay(ctx, size, size, rng, 16);
  return finalizeTexture(canvas);
}

function makeEucalyptusBark(): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const { canvas, ctx } = createCanvas(width, height);
  const rng = mulberry32(1960);

  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, width, height);

  // Vertical peeling silvery-grey and warm cinnamon streaks
  for (let i = 0; i < 75; i++) {
    const x = rng() * width;
    const w = 6 + rng() * 18;
    const y = rng() * height;
    const h = 80 + rng() * 260;

    const roll = rng();
    if (roll < 0.42) {
      ctx.fillStyle = 'rgba(176, 173, 166, 0.65)'; // silvery ash
    } else if (roll < 0.72) {
      ctx.fillStyle = 'rgba(128, 86, 60, 0.58)'; // warm cinnamon inner bark
    } else {
      ctx.fillStyle = 'rgba(208, 196, 176, 0.52)'; // bleached cream peel
    }

    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, (rng() - 0.5) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark vertical peel shadows
  for (let i = 0; i < 45; i++) {
    const x = rng() * width;
    ctx.fillStyle = 'rgba(42, 34, 28, 0.34)';
    ctx.fillRect(x, rng() * height, 1.5, 40 + rng() * 140);
  }

  addNoiseOverlay(ctx, width, height, rng, 14);
  return finalizeTexture(canvas);
}

function makePierConcreteTimber(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1988); // Ellen Browning Scripps Memorial Pier (1988 rebuild)

  // Salt-bleached coastal concrete base
  ctx.fillStyle = '#b8b3a8';
  ctx.fillRect(0, 0, size, size);

  // Horizontal weathered driftwood timber planks
  const plankH = 24;
  const rows = Math.floor(size / plankH);
  for (let r = 0; r < rows; r++) {
    const y = r * plankH;
    const isConcreteBand = r % 6 === 0;

    if (isConcreteBand) {
      ctx.fillStyle = '#bcb8ae';
      ctx.fillRect(0, y, size, plankH);
    } else {
      const v = Math.floor((rng() - 0.5) * 22);
      ctx.fillStyle = `rgb(${144 + v}, ${129 + v}, ${112 + v})`;
      ctx.fillRect(0, y, size, plankH - 2);

      // Sun-bleached wood grain
      for (let g = 0; g < 8; g++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(224, 218, 206, 0.16)' : 'rgba(68, 56, 44, 0.18)';
        ctx.fillRect(0, y + rng() * (plankH - 3), size, 1.2);
      }

      // Plank gap
      ctx.fillStyle = '#332d26';
      ctx.fillRect(0, y + plankH - 2, size, 2);
    }

    // Marine deck bolts
    for (let bx = 32; bx < size; bx += 128) {
      ctx.fillStyle = 'rgba(54, 46, 40, 0.6)';
      ctx.beginPath();
      ctx.arc(bx, y + plankH * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  addNoiseOverlay(ctx, size, size, rng, 16);
  return finalizeTexture(canvas);
}

function makeCoastalSandstone(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(1916);

  ctx.fillStyle = '#c59965';
  ctx.fillRect(0, 0, size, size);

  // Sedimentary cliff strata bands
  let y = 0;
  while (y < size) {
    const bandH = 20 + rng() * 52;
    const roll = rng();
    if (roll < 0.35) {
      ctx.fillStyle = '#cfa777';
    } else if (roll < 0.7) {
      ctx.fillStyle = '#b4834f';
    } else {
      ctx.fillStyle = '#d9ba8b';
    }
    ctx.fillRect(0, y, size, bandH);

    ctx.fillStyle = 'rgba(92, 62, 34, 0.24)';
    ctx.fillRect(0, y, size, 1.5);
    y += bandH;
  }

  // Diagonal cliff fracture veins
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 180, sy + 80 + rng() * 240);
    ctx.stroke();
  }

  addNoiseOverlay(ctx, size, size, rng, 20);
  return finalizeTexture(canvas);
}

function makeCampusGrass(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(42);

  ctx.fillStyle = '#537c3e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 270; i++) {
    const x = rng() * size, y = rng() * size, radius = 18 + rng() * 94;
    const tone = i % 3 ? 'rgba(38, 69, 29,' : 'rgba(127, 140, 72,';
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox + radius < 0 || x + ox - radius > size || y + oy + radius < 0 || y + oy - radius > size) continue;
      const gradient = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, radius);
      gradient.addColorStop(0, tone + '0.38)');
      gradient.addColorStop(1, tone + '0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x + ox - radius, y + oy - radius, radius * 2, radius * 2);
    }
  }

  const blades = ['#789450', '#638649', '#55783d', '#466b37', '#3f6232'];
  for (let i = 0; i < 51000; i++) {
    const x = rng() * size, y = rng() * size;
    const lean = (rng() - .5) * 9, length = 2 + rng() * 9;
    ctx.fillStyle = blades[Math.floor(rng() * blades.length)];
    ctx.beginPath();
    ctx.moveTo(x - .6, y);
    ctx.quadraticCurveTo(x, y - length * .6, x + lean, y - length);
    ctx.lineTo(x + .7, y);
    ctx.fill();
  }
  addNoiseOverlay(ctx, size, size, rng, 13);
  return finalizeTexture(canvas);
}

function makeTerrainRelief(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(233);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 36000; i++) {
    const x = rng() * size, y = rng() * size;
    const value = Math.floor(88 + rng() * 80);
    ctx.fillStyle = `rgb(${value},${value},${value})`;
    ctx.beginPath();
    ctx.ellipse(x, y, .7 + rng() * 4.5, .6 + rng() * 2.5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = finalizeTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function makeSidewalkConcrete(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = createCanvas(size, size);
  const rng = mulberry32(77);

  ctx.fillStyle = '#cdc7bc';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal broom finish
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(90, 85, 78, 0.06)';
    ctx.fillRect(0, y, size, 1);
  }

  // Expansion joint grid
  ctx.fillStyle = 'rgba(98, 92, 84, 0.42)';
  ctx.fillRect(0, 0, size, 2);
  ctx.fillRect(0, size / 2, size, 3);
  ctx.fillRect(0, 0, 2, size);
  ctx.fillRect(size / 2, 0, 3, size);

  addNoiseOverlay(ctx, size, size, rng, 12);
  return finalizeTexture(canvas);
}

/**
 * Generates and caches the full procedural UCSD texture set.
 */
function loadFacadeTexture(filename: string, fallback: THREE.CanvasTexture): Promise<THREE.CanvasTexture> {
  return new Promise((resolve) => {
    const source = new Image();
    source.onload = () => {
      const { canvas, ctx } = createCanvas(512, 512);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      resolve(finalizeTexture(canvas));
    };
    source.onerror = () => resolve(fallback.clone());
    source.src = `/textures/campus/${filename}.webp`;
  });
}

export async function createTextureSet(): Promise<UcsdTextureSet> {
  const bronze = makeDarkBronzeGlassPair();
  const curtain = makeModernGlassCurtainPair();
  const concrete = makeBoardFormedConcrete();
  const stucco = makeTanStucco();
  const timber = makeSixthTimberTeal();
  const [geiselConcrete, priceWestStone, priceEastStucco, catalystPanels] = await Promise.all([
    loadFacadeTexture('geisel-concrete', concrete),
    loadFacadeTexture('price-west-stone', stucco),
    loadFacadeTexture('price-east-stucco', stucco),
    loadFacadeTexture('catalyst-panels', timber),
  ]);

  return {
    boardFormedConcrete: concrete,
    tanStucco: stucco,
    darkBronzeGlass: bronze.albedo,
    darkBronzeGlassEmissive: bronze.emissive,
    modernGlassCurtain: curtain.albedo,
    modernGlassCurtainEmissive: curtain.emissive,
    sixthTimberTeal: timber,
    libraryWalkPavers: makeLibraryWalkPavers(),
    libraryWalkConcrete: makeLibraryWalkConcrete(),
    ridgeWalkPavers: makeRidgeWalkPavers(),
    snakeMosaic: makeSnakeMosaic(),
    asphaltRoad: makeAsphaltRoad(),
    asphaltWalk: makeAsphaltRoad(false),
    eucalyptusBark: makeEucalyptusBark(),
    pierConcreteTimber: makePierConcreteTimber(),
    coastalSandstone: makeCoastalSandstone(),
    campusGrass: makeCampusGrass(),
    terrainRelief: makeTerrainRelief(),
    sidewalkConcrete: makeSidewalkConcrete(),
    geiselConcrete,
    priceWestStone,
    priceEastStucco,
    catalystPanels,
  };
}

/**
 * Disposes all GPU texture resources allocated by `createTextureSet()`.
 */
export function disposeTextureSet(set: UcsdTextureSet): void {
  const textures: THREE.CanvasTexture[] = [
    set.boardFormedConcrete,
    set.tanStucco,
    set.darkBronzeGlass,
    set.darkBronzeGlassEmissive,
    set.modernGlassCurtain,
    set.modernGlassCurtainEmissive,
    set.sixthTimberTeal,
    set.libraryWalkPavers,
    set.libraryWalkConcrete,
    set.ridgeWalkPavers,
    set.snakeMosaic,
    set.asphaltRoad,
    set.asphaltWalk,
    set.eucalyptusBark,
    set.pierConcreteTimber,
    set.coastalSandstone,
    set.campusGrass,
    set.terrainRelief,
    set.sidewalkConcrete,
    set.geiselConcrete,
    set.priceWestStone,
    set.priceEastStucco,
    set.catalystPanels,
  ];
  for (const tex of textures) {
    tex.dispose();
  }
}
