import type { StageSlot, StageState } from '../types';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface StageRenderOptions {
  animate?: boolean;
  replay?: boolean;
  contextKey?: string;
}

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  text?: string
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function setAttrs(node: Element, attrs: Record<string, string | number>): void {
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
}

/**
 * Isometric projection helper:
 * Converts (u, v) grid coordinates into 2D SVG (x, y) isometric coordinates.
 * u goes down-right (+x, +y), v goes up-right (+x, -y).
 */
function isoProject(u: number, v: number, originX = 240, originY = 230): [number, number] {
  const cos30 = 0.866;
  const sin30 = 0.5;
  const x = originX + (u + v) * cos30;
  const y = originY + (u - v) * sin30;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function pts(points: Array<[number, number]>): string {
  return points.map(([x, y]) => `${x},${y}`).join(' ');
}

/** Estimates SVG pill/badge width based on CJK vs ASCII character widths. */
function estimateTextPillWidth(text: string, minWidth = 54, padding = 20, cjkUnit = 11.5): number {
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 127 ? cjkUnit : cjkUnit * 0.58;
  }
  return Math.max(minWidth, Math.round(width + padding));
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildSharedDefs(): SVGDefsElement {
  const defs = el('defs');

  const coralHatch = el('pattern', {
    id: 'coralHatch',
    width: 7,
    height: 7,
    patternUnits: 'userSpaceOnUse',
    patternTransform: 'rotate(42)',
  });
  coralHatch.appendChild(el('rect', { width: 7, height: 7, fill: 'var(--coral-100)' }));
  coralHatch.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: 'var(--coral)', 'stroke-width': 3.2 }));
  defs.appendChild(coralHatch);

  const tealHatch = el('pattern', {
    id: 'tealHatch',
    width: 7,
    height: 7,
    patternUnits: 'userSpaceOnUse',
    patternTransform: 'rotate(42)',
  });
  tealHatch.appendChild(el('rect', { width: 7, height: 7, fill: 'var(--teal-100)' }));
  tealHatch.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: 'var(--teal)', 'stroke-width': 3 }));
  defs.appendChild(tealHatch);

  const darkHatch = el('pattern', {
    id: 'darkHatch',
    width: 7,
    height: 7,
    patternUnits: 'userSpaceOnUse',
    patternTransform: 'rotate(42)',
  });
  darkHatch.appendChild(el('rect', { width: 7, height: 7, fill: 'var(--paper-sunk)' }));
  darkHatch.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: 'var(--ink-3)', 'stroke-width': 2.5 }));
  defs.appendChild(darkHatch);

  const marker = el('marker', {
    id: 'arrowCoral',
    viewBox: '0 0 10 10',
    refX: 8,
    refY: 5,
    markerWidth: 7,
    markerHeight: 7,
    orient: 'auto-start-reverse',
  });
  marker.appendChild(el('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: 'var(--ink)' }));
  defs.appendChild(marker);

  const markerCoral = el('marker', {
    id: 'arrowAccent',
    viewBox: '0 0 10 10',
    refX: 8,
    refY: 5,
    markerWidth: 7,
    markerHeight: 7,
    orient: 'auto-start-reverse',
  });
  markerCoral.appendChild(el('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: 'var(--coral)' }));
  defs.appendChild(markerCoral);

  return defs;
}

/** Draws a tactile 3D isometric prism block at (u, v) relative to (originX, originY). */
function drawIsoCube(opts: {
  u: number;
  v: number;
  du: number;
  dv: number;
  height: number;
  originX: number;
  originY: number;
  text: string;
  variant?: 'none' | 'coral' | 'dark' | 'teal';
  className?: string;
}): SVGGElement {
  const { u, v, du, dv, height, originX, originY, text, variant = 'coral', className = 'iso-block' } = opts;
  const g = el('g', { class: className });

  const p00 = isoProject(u, v, originX, originY);
  const p10 = isoProject(u + du, v, originX, originY);
  const p11 = isoProject(u + du, v + dv, originX, originY);
  const p01 = isoProject(u, v + dv, originX, originY);

  const lift = (p: [number, number]): [number, number] => [p[0], p[1] - height];
  const t00 = lift(p00);
  const t10 = lift(p10);
  const t11 = lift(p11);
  const t01 = lift(p01);

  const rightFill =
    variant === 'coral'
      ? 'url(#coralHatch)'
      : variant === 'teal'
      ? 'url(#tealHatch)'
      : variant === 'dark'
      ? 'url(#darkHatch)'
      : 'var(--iso-right)';

  const topFill = variant === 'dark' ? 'var(--iso-dark-top)' : 'var(--iso-top)';
  const leftFill = variant === 'dark' ? 'var(--iso-dark-left)' : 'var(--iso-left)';
  const strokeColor = variant === 'dark' ? 'var(--iso-dark-stroke)' : 'var(--iso-stroke)';

  g.appendChild(
    el('polygon', {
      points: pts([p00, p10, t10, t00]),
      fill: leftFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  g.appendChild(
    el('polygon', {
      points: pts([p10, p11, t11, t10]),
      fill: rightFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  g.appendChild(
    el('polygon', {
      points: pts([t00, t10, t11, t01]),
      fill: topFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  const cx = (t00[0] + t11[0]) / 2;
  const cy = (t00[1] + t11[1]) / 2;
  const len = text.length;
  const fontSize = len >= 6 ? 13 : len >= 4 ? 15.5 : len === 3 ? 18 : 22;
  g.appendChild(
    el(
      'text',
      {
        x: cx,
        y: cy,
        class: variant === 'dark' ? 'iso-text-white' : 'iso-text-main',
        'font-size': fontSize,
      },
      text
    )
  );

  return g;
}

/** Smoothly draws an SVG path from start to tip using real path length. */
function animateStrokeReveal(pathEl: SVGPathElement, delayMs: number, durMs: number, animate: boolean): void {
  if (!animate || typeof pathEl.getTotalLength !== 'function') return;
  const len = Math.max(40, Math.ceil(pathEl.getTotalLength()));
  const originalDash = pathEl.getAttribute('stroke-dasharray');
  if (!originalDash) {
    pathEl.setAttribute('stroke-dasharray', String(len));
    pathEl.setAttribute('stroke-dashoffset', String(len));
    pathEl.style.transition = `stroke-dashoffset ${durMs}ms var(--ease-out) ${delayMs}ms`;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pathEl.setAttribute('stroke-dashoffset', '0');
      });
    });
  } else {
    pathEl.style.opacity = '0';
    pathEl.style.strokeDashoffset = String(len);
    pathEl.style.transition = `opacity 180ms ease ${delayMs}ms, stroke-dashoffset ${durMs}ms var(--ease-out) ${delayMs}ms`;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pathEl.style.opacity = '1';
        pathEl.style.strokeDashoffset = '0';
      });
    });
  }
}

/* ==========================================================================
   Persistent Scene Director State
   ========================================================================== */
interface StripActor {
  id: string;
  el: SVGGElement;
  u: number;
  startU: number;
  targetU: number;
  lift: number;
  startLift: number;
  targetLift: number;
  opacity: number;
  startOpacity: number;
  targetOpacity: number;
  hopAmp: number;
  delayMs: number;
  durMs: number;
  leaving: boolean;
  sig: string;
}

interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface GojuonSceneState {
  stemText: string;
  activeVowel: number;
  cubeU: number;
  cubeLift: number;
  pads: Array<{
    frontEl: SVGPolygonElement;
    rightEl: SVGPolygonElement;
    topEl: SVGPolygonElement;
    textEl: SVGTextElement;
    labelEl: SVGTextElement;
  }>;
  cubeEl: SVGGElement;
  cubeTextEl: SVGTextElement;
  fxGroup: SVGGElement;
  stemGroup: SVGGElement;
}

interface SceneController {
  mode: StageState['mode'] | null;
  contextKey: string;
  rafId: number | null;
  viewBox: ViewBoxRect;
  // Strip mode state
  stripLayerBase?: SVGGElement;
  stripLayerSlots?: SVGGElement;
  stripLayerActors?: SVGGElement;
  stripLayerFx?: SVGGElement;
  stripLength: number;
  stripActors: Map<string, StripActor>;
  // Gojuon mode state
  gojuon?: GojuonSceneState;
  // Classify / matrix persistent layers
  cards?: SVGGElement[];
  footerEl?: SVGTextElement | null;
}

const SCENES = new WeakMap<SVGSVGElement, SceneController>();

function cancelSceneRaf(scene: SceneController): void {
  if (scene.rafId !== null) {
    cancelAnimationFrame(scene.rafId);
    scene.rafId = null;
  }
}

function getOrCreateScene(svg: SVGSVGElement): SceneController {
  let scene = SCENES.get(svg);
  if (!scene) {
    scene = {
      mode: null,
      contextKey: '',
      rafId: null,
      viewBox: { x: 0, y: 0, w: 500, h: 300 },
      stripLength: 260,
      stripActors: new Map(),
    };
    SCENES.set(svg, scene);
  }
  return scene;
}

function setSvgViewBox(svg: SVGSVGElement, vb: ViewBoxRect): void {
  svg.setAttribute('viewBox', `${Math.round(vb.x)} ${Math.round(vb.y)} ${Math.round(vb.w)} ${Math.round(vb.h)}`);
}

/* ==========================================================================
   Mode 1: Persistent Keyed Isometric Morpheme Strip
   ========================================================================== */
const STRIP_ORIGIN_X = 160;
const STRIP_ORIGIN_Y = 185;
const STRIP_SLOT_U = 78;
const STRIP_PAD_U = 14;
const STRIP_WIDTH = 90;
const STRIP_DEPTH = 25;

function updateStripDeckGeometry(baseG: SVGGElement, stripLength: number): void {
  const b00 = isoProject(0, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const b10 = isoProject(stripLength, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const b11 = isoProject(stripLength, STRIP_WIDTH, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const b01 = isoProject(0, STRIP_WIDTH, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);

  const d00: [number, number] = [b00[0], b00[1] + STRIP_DEPTH];
  const d10: [number, number] = [b10[0], b10[1] + STRIP_DEPTH];
  const d11: [number, number] = [b11[0], b11[1] + STRIP_DEPTH];

  const [frontPoly, capPoly, topPoly] = Array.from(baseG.children) as SVGPolygonElement[];
  frontPoly.setAttribute('points', pts([b00, b10, d10, d00]));
  capPoly.setAttribute('points', pts([b10, b11, d11, d10]));
  topPoly.setAttribute('points', pts([b00, b10, b11, b01]));
}

function buildStripSlotActorEl(slot: StageSlot, slotIdx: number): SVGGElement {
  const su = 0; // local u; world u applied via transform!
  const sv = 11;
  const sdu = STRIP_SLOT_U - 14;
  const sdv = STRIP_WIDTH - 22;

  const g = el('g', { class: 'iso-actor', 'data-actor-id': slot.id ?? `slot-${slotIdx}` });
  const s00 = isoProject(su, sv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const s11 = isoProject(su + sdu, sv + sdv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const centerTop: [number, number] = [(s00[0] + s11[0]) / 2, (s00[1] + s11[1]) / 2];

  const edgeMidU = su + sdu / 2;
  const edgePt = isoProject(edgeMidU, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  g.appendChild(
    el(
      'text',
      {
        x: edgePt[0],
        y: edgePt[1] + STRIP_DEPTH * 0.56,
        fill: '#f8fafc',
        'font-size': 12,
        'font-weight': 700,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        transform: `rotate(30, ${edgePt[0]}, ${edgePt[1] + STRIP_DEPTH * 0.56})`,
      },
      slot.label
    )
  );

  if (slot.raised && slot.value) {
    g.appendChild(
      drawIsoCube({
        u: su + 3,
        v: sv + 3,
        du: sdu - 6,
        dv: sdv - 6,
        height: 32,
        originX: STRIP_ORIGIN_X,
        originY: STRIP_ORIGIN_Y,
        text: slot.value,
        variant: slot.highlight ?? 'coral',
        className: 'iso-block',
      })
    );
  } else if (slot.value) {
    g.appendChild(
      el(
        'text',
        {
          x: centerTop[0],
          y: centerTop[1],
          fill: 'var(--ink-3)',
          'font-size': 17,
          'font-weight': 700,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          class: 'jp',
        },
        slot.value
      )
    );
  }

  if (slot.pin) {
    const anchorX = edgePt[0];
    const anchorY = edgePt[1] + STRIP_DEPTH + 2;
    const pinY = anchorY + 36;
    const pinG = el('g', { class: 'iso-label-tag' });
    pinG.appendChild(
      el('line', {
        x1: anchorX,
        y1: anchorY,
        x2: anchorX,
        y2: pinY - 13,
        stroke: 'var(--ink-3)',
        'stroke-width': 1.5,
      })
    );
    pinG.appendChild(el('circle', { cx: anchorX, cy: anchorY, r: 2.5, fill: 'var(--ink-3)' }));

    const pillW = estimateTextPillWidth(slot.pin, 60, 22, 12.5);
    pinG.appendChild(
      el('rect', {
        x: anchorX - pillW / 2,
        y: pinY - 13,
        width: pillW,
        height: 26,
        rx: 7,
        fill: slot.highlight === 'coral' ? 'var(--coral)' : 'var(--ink)',
      })
    );
    pinG.appendChild(
      el(
        'text',
        {
          x: anchorX,
          y: pinY,
          fill: '#ffffff',
          'font-size': 12.5,
          'font-weight': 700,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          class: 'jp',
        },
        slot.pin
      )
    );
    g.appendChild(pinG);
  }

  return g;
}

function applyStripActorTransform(actor: StripActor, u: number, lift: number, opacity: number): void {
  actor.u = u;
  actor.lift = lift;
  actor.opacity = opacity;
  const dx = Math.round(u * 0.866 * 10) / 10;
  const dy = Math.round((u * 0.5 - lift) * 10) / 10;
  actor.el.setAttribute('transform', `translate(${dx}, ${dy})`);
  actor.el.style.opacity = String(Math.max(0, Math.min(1, opacity)));
}

function renderStripMode(
  svg: SVGSVGElement,
  scene: SceneController,
  state: StageState,
  animate: boolean,
  isSameModeAndContext: boolean
): void {
  const slots: StageSlot[] = state.slots ?? [];
  const count = Math.max(slots.length, 2);
  const targetStripLength = count * STRIP_SLOT_U + STRIP_PAD_U * 2;

  if (!isSameModeAndContext || !scene.stripLayerBase) {
    svg.replaceChildren();
    svg.appendChild(buildSharedDefs());
    scene.stripActors.clear();

    const baseG = el('g', { class: 'iso-base' });
    baseG.appendChild(
      el('polygon', { fill: 'var(--iso-strip-front)', stroke: 'var(--iso-stroke)', 'stroke-width': 2, 'stroke-linejoin': 'round' })
    );
    baseG.appendChild(
      el('polygon', { fill: 'url(#coralHatch)', stroke: 'var(--iso-stroke)', 'stroke-width': 2, 'stroke-linejoin': 'round' })
    );
    baseG.appendChild(
      el('polygon', { fill: 'var(--iso-top)', stroke: 'var(--iso-stroke)', 'stroke-width': 2, 'stroke-linejoin': 'round' })
    );
    scene.stripLength = targetStripLength;
    updateStripDeckGeometry(baseG, targetStripLength);

    scene.stripLayerBase = baseG;
    scene.stripLayerSlots = el('g', { 'data-layer': 'strip-slots' });
    scene.stripLayerActors = el('g', { 'data-layer': 'strip-actors' });
    scene.stripLayerFx = el('g', { 'data-layer': 'strip-fx' });

    svg.appendChild(scene.stripLayerBase);
    svg.appendChild(scene.stripLayerSlots);
    svg.appendChild(scene.stripLayerActors);
    svg.appendChild(scene.stripLayerFx);
  }

  // Update recessed slot pads on deck
  const slotsLayer = scene.stripLayerSlots!;
  slotsLayer.replaceChildren();
  const sv = 11;
  const sdu = STRIP_SLOT_U - 14;
  const sdv = STRIP_WIDTH - 22;

  const slotTopCenters: Array<[number, number]> = [];
  slots.forEach((slot, idx) => {
    const su = STRIP_PAD_U + idx * STRIP_SLOT_U + 7;
    const s00 = isoProject(su, sv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
    const s10 = isoProject(su + sdu, sv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
    const s11 = isoProject(su + sdu, sv + sdv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
    const s01 = isoProject(su, sv + sdv, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);

    slotsLayer.appendChild(
      el('polygon', {
        points: pts([s00, s10, s11, s01]),
        fill: 'var(--iso-slot-fill)',
        stroke: 'var(--iso-slot-stroke)',
        'stroke-width': 1.4,
        'stroke-linejoin': 'round',
      })
    );

    const centerTop: [number, number] = [(s00[0] + s11[0]) / 2, (s00[1] + s11[1]) / 2];
    slotTopCenters.push(slot.raised && slot.value ? [centerTop[0], centerTop[1] - 32] : centerTop);
  });

  // Compute target viewBox bounds
  const b00 = isoProject(0, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const b11 = isoProject(targetStripLength, STRIP_WIDTH, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const b01 = isoProject(0, STRIP_WIDTH, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  const d10 = isoProject(targetStripLength, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
  d10[1] += STRIP_DEPTH;

  let minX = b00[0] - 24;
  let maxX = b11[0] + 24;
  let minY = b01[1] - 46;
  let maxY = d10[1] + 20;

  slots.forEach((slot, idx) => {
    if (!slot.pin) return;
    const su = STRIP_PAD_U + idx * STRIP_SLOT_U + 7;
    const edgePt = isoProject(su + sdu / 2, 0, STRIP_ORIGIN_X, STRIP_ORIGIN_Y);
    const pillW = estimateTextPillWidth(slot.pin, 60, 22, 12.5);
    const anchorX = edgePt[0];
    const pinY = edgePt[1] + STRIP_DEPTH + 38;
    minX = Math.min(minX, anchorX - pillW / 2 - 10);
    maxX = Math.max(maxX, anchorX + pillW / 2 + 10);
    maxY = Math.max(maxY, pinY + 20);
  });

  // Fx arrow above blocks
  const fxLayer = scene.stripLayerFx!;
  fxLayer.replaceChildren();
  if (state.arrow && slotTopCenters[state.arrow.from] && slotTopCenters[state.arrow.to]) {
    const [x1, y1] = slotTopCenters[state.arrow.from];
    const [x2, y2] = slotTopCenters[state.arrow.to];
    const midX = (x1 + x2) / 2;
    const ctrlY = Math.min(y1, y2) - 58;
    minY = Math.min(minY, ctrlY - 12);

    fxLayer.appendChild(el('circle', { cx: x1, cy: y1 - 8, r: 3.5, fill: 'var(--ink)' }));
    const arrowPath = el('path', {
      d: `M ${x1} ${y1 - 8} Q ${midX} ${ctrlY} ${x2} ${y2 - 12}`,
      fill: 'none',
      stroke: 'var(--ink)',
      'stroke-width': 2.2,
      'marker-end': 'url(#arrowCoral)',
    });
    fxLayer.appendChild(arrowPath);
    animateStrokeReveal(arrowPath, 200, 380, animate);

    if (state.arrow.label) {
      const labelW = estimateTextPillWidth(state.arrow.label, 84, 24, 12.5);
      const pillY = ctrlY + 14;
      minX = Math.min(minX, midX - labelW / 2 - 10);
      maxX = Math.max(maxX, midX + labelW / 2 + 10);
      minY = Math.min(minY, pillY - 22);
      const badgeG = el('g', {
        class: animate ? 'iso-label-tag' : '',
        style: animate ? 'animation-delay: 280ms' : '',
      });
      badgeG.appendChild(
        el('rect', {
          x: midX - labelW / 2,
          y: pillY - 14,
          width: labelW,
          height: 28,
          rx: 8,
          fill: 'var(--paper-raised)',
          stroke: 'var(--coral-300)',
          'stroke-width': 1.5,
        })
      );
      badgeG.appendChild(
        el(
          'text',
          {
            x: midX,
            y: pillY,
            fill: 'var(--coral-ink)',
            'font-size': 13,
            'font-weight': 700,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            class: 'jp',
          },
          state.arrow.label
        )
      );
      fxLayer.appendChild(badgeG);
    }
  }

  // Reconcile actors by id
  const actorsLayer = scene.stripLayerActors!;
  const seenIds = new Set<string>();

  slots.forEach((slot, idx) => {
    const actorId = slot.id ?? `slot-${idx}`;
    seenIds.add(actorId);
    const targetU = STRIP_PAD_U + idx * STRIP_SLOT_U + 7;
    const sig = `${slot.label}|${slot.value ?? ''}|${slot.highlight ?? ''}|${Boolean(slot.raised)}|${slot.pin ?? ''}`;
    const existing = scene.stripActors.get(actorId);

    if (existing && !existing.leaving) {
      const changed = existing.sig !== sig;
      if (changed) {
        const freshEl = buildStripSlotActorEl(slot, idx);
        existing.el.replaceWith(freshEl);
        existing.el = freshEl;
        existing.sig = sig;
      }
      existing.startU = existing.u;
      existing.targetU = targetU;
      existing.startLift = existing.lift;
      existing.targetLift = 0;
      existing.startOpacity = existing.opacity;
      existing.targetOpacity = 1;
      existing.hopAmp = changed || Math.abs(existing.u - targetU) > 4 ? 16 : 0;
      existing.delayMs = 0;
      existing.durMs = 420;
      applyStripActorTransform(existing, existing.startU, existing.startLift, existing.startOpacity);
    } else {
      if (existing) {
        existing.el.remove();
        scene.stripActors.delete(actorId);
      }
      const groupEl = buildStripSlotActorEl(slot, idx);
      actorsLayer.appendChild(groupEl);
      const actor: StripActor = {
        id: actorId,
        el: groupEl,
        u: targetU,
        startU: isSameModeAndContext ? targetU + 14 : targetU,
        targetU,
        lift: animate ? 28 : 0,
        startLift: animate ? 28 : 0,
        targetLift: 0,
        opacity: animate ? 0 : 1,
        startOpacity: animate ? 0 : 1,
        targetOpacity: 1,
        hopAmp: 0,
        delayMs: isSameModeAndContext ? idx * 55 : idx * 75,
        durMs: 440,
        leaving: false,
        sig,
      };
      scene.stripActors.set(actorId, actor);
      applyStripActorTransform(actor, actor.startU, actor.startLift, actor.startOpacity);
    }
  });

  // Mark removed actors as leaving
  for (const [id, actor] of scene.stripActors.entries()) {
    if (!seenIds.has(id)) {
      actor.leaving = true;
      actor.startU = actor.u;
      actor.targetU = actor.u;
      actor.startLift = actor.lift;
      actor.targetLift = -18;
      actor.startOpacity = actor.opacity;
      actor.targetOpacity = 0;
      actor.hopAmp = 0;
      actor.delayMs = 0;
      actor.durMs = 220;
    }
  }

  const contentW = maxX - minX;
  const contentH = maxY - minY;
  const boxW = Math.max(430, contentW);
  const boxH = Math.max(255, contentH);
  const targetVb: ViewBoxRect = {
    x: (minX + maxX) / 2 - boxW / 2,
    y: (minY + maxY) / 2 - boxH / 2,
    w: boxW,
    h: boxH,
  };

  if (!animate || !isSameModeAndContext) {
    scene.viewBox = targetVb;
    scene.stripLength = targetStripLength;
    updateStripDeckGeometry(scene.stripLayerBase!, targetStripLength);
    setSvgViewBox(svg, targetVb);
  }

  if (!animate) {
    for (const [id, actor] of scene.stripActors.entries()) {
      if (actor.leaving) {
        actor.el.remove();
        scene.stripActors.delete(id);
      } else {
        applyStripActorTransform(actor, actor.targetU, actor.targetLift, actor.targetOpacity);
      }
    }
    return;
  }

  // Run 60fps tween loop
  const startTime = performance.now();
  const startStripLen = scene.stripLength;
  const startVb = { ...scene.viewBox };

  const tick = (now: number) => {
    const elapsed = now - startTime;
    const baseT = Math.min(1, elapsed / 420);
    const eased = easeOutCubic(baseT);

    if (isSameModeAndContext) {
      scene.stripLength = lerp(startStripLen, targetStripLength, eased);
      updateStripDeckGeometry(scene.stripLayerBase!, scene.stripLength);
      scene.viewBox = {
        x: lerp(startVb.x, targetVb.x, eased),
        y: lerp(startVb.y, targetVb.y, eased),
        w: lerp(startVb.w, targetVb.w, eased),
        h: lerp(startVb.h, targetVb.h, eased),
      };
      setSvgViewBox(svg, scene.viewBox);
    }

    let anyPending = baseT < 1;
    for (const [id, actor] of scene.stripActors.entries()) {
      const localElapsed = Math.max(0, elapsed - actor.delayMs);
      const rawT = Math.min(1, localElapsed / actor.durMs);
      if (rawT < 1) anyPending = true;
      const moveT = actor.leaving ? easeOutCubic(rawT) : easeOutBack(rawT);
      const fadeT = easeOutCubic(rawT);
      const hop = actor.hopAmp > 0 ? Math.sin(Math.PI * rawT) * actor.hopAmp : 0;
      const curU = lerp(actor.startU, actor.targetU, fadeT);
      const curLift = lerp(actor.startLift, actor.targetLift, moveT) + hop;
      const curOp = lerp(actor.startOpacity, actor.targetOpacity, fadeT);
      applyStripActorTransform(actor, curU, curLift, curOp);

      if (actor.leaving && rawT >= 1) {
        actor.el.remove();
        scene.stripActors.delete(id);
      }
    }

    if (anyPending) {
      scene.rafId = requestAnimationFrame(tick);
    } else {
      scene.rafId = null;
    }
  };

  scene.rafId = requestAnimationFrame(tick);
}

/* ==========================================================================
   Mode 2: Persistent Gojuon 5-Pad Vowel Rail + Hopping Cube
   ========================================================================== */
const GX_ORIGIN_X = 115;
const GX_ORIGIN_Y = 175;
const GX_PAD_SIZE = 68;
const GX_GAP = 14;

function renderGojuonMode(
  svg: SVGSVGElement,
  scene: SceneController,
  state: StageState,
  animate: boolean,
  replay: boolean,
  isSameModeAndContext: boolean
): void {
  const gData = state.gojuon;
  if (!gData) return;

  const colNames = ['あ段', 'い段', 'う段', 'え段', 'お段'];
  let gx = scene.gojuon;

  if (!isSameModeAndContext || !gx) {
    svg.replaceChildren();
    svg.appendChild(buildSharedDefs());

    const stemGroup = el('g', { 'data-layer': 'gojuon-stem' });
    const padsGroup = el('g', { 'data-layer': 'gojuon-pads' });
    const cubeLayer = el('g', { 'data-layer': 'gojuon-cube' });
    const fxGroup = el('g', { 'data-layer': 'gojuon-fx' });

    const pads: GojuonSceneState['pads'] = [];
    gData.rowKana.forEach((kana, idx) => {
      const u = idx * (GX_PAD_SIZE + GX_GAP);
      const v = 0;
      const p00 = isoProject(u, v, GX_ORIGIN_X, GX_ORIGIN_Y);
      const p10 = isoProject(u + GX_PAD_SIZE, v, GX_ORIGIN_X, GX_ORIGIN_Y);
      const p11 = isoProject(u + GX_PAD_SIZE, v + GX_PAD_SIZE, GX_ORIGIN_X, GX_ORIGIN_Y);
      const p01 = isoProject(u, v + GX_PAD_SIZE, GX_ORIGIN_X, GX_ORIGIN_Y);
      const depth = 12;

      const padG = el('g', { class: 'iso-pad' });
      const frontEl = el('polygon', {
        points: pts([p00, p10, [p10[0], p10[1] + depth], [p00[0], p00[1] + depth]]),
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.5,
      });
      const rightEl = el('polygon', {
        points: pts([p10, p11, [p11[0], p11[1] + depth], [p10[0], p10[1] + depth]]),
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.5,
      });
      const topEl = el('polygon', {
        points: pts([p00, p10, p11, p01]),
        stroke: 'var(--iso-stroke)',
      });
      const cx = (p00[0] + p11[0]) / 2;
      const cy = (p00[1] + p11[1]) / 2;
      const textEl = el(
        'text',
        {
          x: cx,
          y: cy,
          'font-size': 21,
          'font-weight': 700,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          class: 'jp',
        },
        kana
      );
      const lblPt = isoProject(u + GX_PAD_SIZE / 2, -16, GX_ORIGIN_X, GX_ORIGIN_Y);
      const labelEl = el(
        'text',
        {
          x: lblPt[0],
          y: lblPt[1] + 24,
          'font-size': 13.5,
          'text-anchor': 'middle',
        },
        colNames[idx]
      );

      padG.appendChild(frontEl);
      padG.appendChild(rightEl);
      padG.appendChild(topEl);
      padG.appendChild(textEl);
      padG.appendChild(labelEl);
      padsGroup.appendChild(padG);
      pads.push({ frontEl, rightEl, topEl, textEl, labelEl });
    });

    // Build sliding vowel cube at local u = 0
    const cubeEl = drawIsoCube({
      u: 5,
      v: 5,
      du: GX_PAD_SIZE - 10,
      dv: GX_PAD_SIZE - 10,
      height: 34,
      originX: GX_ORIGIN_X,
      originY: GX_ORIGIN_Y,
      text: gData.rowKana[gData.activeVowel],
      variant: 'coral',
      className: 'iso-puck',
    });
    const cubeTextEl = cubeEl.querySelector('text')!;
    cubeLayer.appendChild(cubeEl);

    svg.appendChild(stemGroup);
    svg.appendChild(padsGroup);
    svg.appendChild(fxGroup);
    svg.appendChild(cubeLayer);

    gx = {
      stemText: '',
      activeVowel: gData.fromVowel ?? gData.activeVowel,
      cubeU: (gData.fromVowel ?? gData.activeVowel) * (GX_PAD_SIZE + GX_GAP),
      cubeLift: 0,
      pads,
      cubeEl,
      cubeTextEl,
      fxGroup,
      stemGroup,
    };
    scene.gojuon = gx;
  }

  // Update stem pedestal if changed
  if (gx.stemText !== gData.stem) {
    gx.stemText = gData.stem;
    gx.stemGroup.replaceChildren();
    if (gData.stem) {
      const stemCube = drawIsoCube({
        u: -85,
        v: 4,
        du: 62,
        dv: 62,
        height: 26,
        originX: GX_ORIGIN_X,
        originY: GX_ORIGIN_Y,
        text: gData.stem,
        variant: 'dark',
        className: animate ? 'iso-block is-entering' : 'iso-block',
      });
      gx.stemGroup.appendChild(stemCube);
      const stemTagPt = isoProject(-54, -10, GX_ORIGIN_X, GX_ORIGIN_Y);
      gx.stemGroup.appendChild(
        el(
          'text',
          {
            x: stemTagPt[0],
            y: stemTagPt[1] + 24,
            fill: 'var(--ink-3)',
            'font-size': 13,
            'font-weight': 700,
            'text-anchor': 'middle',
          },
          '词干 (固定)'
        )
      );
    }
  }

  // Update pads styling & collect pad centers
  const padCenters: Array<[number, number]> = [];
  gData.rowKana.forEach((kana, idx) => {
    const pad = gx!.pads[idx];
    const isActive = idx === gData.activeVowel;
    const isSource = gData.fromVowel === idx;
    const u = idx * (GX_PAD_SIZE + GX_GAP);
    const p00 = isoProject(u, 0, GX_ORIGIN_X, GX_ORIGIN_Y);
    const p11 = isoProject(u + GX_PAD_SIZE, GX_PAD_SIZE, GX_ORIGIN_X, GX_ORIGIN_Y);
    padCenters.push([(p00[0] + p11[0]) / 2, (p00[1] + p11[1]) / 2]);

    setAttrs(pad.frontEl, { fill: isActive ? 'var(--coral-deep)' : 'var(--paper-sunk-strong)' });
    setAttrs(pad.rightEl, { fill: isActive ? 'url(#coralHatch)' : 'var(--iso-right)' });
    setAttrs(pad.topEl, {
      fill: isActive ? 'var(--coral-100)' : isSource ? 'var(--coral-50)' : 'var(--iso-top)',
      stroke: isActive ? 'var(--coral)' : 'var(--iso-stroke)',
      'stroke-width': isActive ? 2.2 : 1.5,
    });
    pad.textEl.textContent = kana;
    pad.textEl.style.opacity = isActive ? '0' : '1';
    setAttrs(pad.textEl, { fill: isSource ? 'var(--coral)' : 'var(--ink-2)' });
    setAttrs(pad.labelEl, {
      fill: isActive ? 'var(--coral)' : 'var(--ink-3)',
      'font-weight': isActive ? 800 : 600,
    });
  });

  // Update fx layer (arrow + banner)
  const fxGroup = gx.fxGroup;
  fxGroup.replaceChildren();
  if (gData.fromVowel !== undefined && gData.fromVowel !== gData.activeVowel) {
    const [fx, fy] = padCenters[gData.fromVowel];
    const [tx, ty] = padCenters[gData.activeVowel];
    const midX = (fx + tx) / 2;
    const ctrlY = Math.min(fy, ty) - 96;
    const arrowPath = el('path', {
      d: `M ${fx} ${fy - 8} Q ${midX} ${ctrlY} ${tx} ${ty - 42}`,
      fill: 'none',
      stroke: 'var(--coral)',
      'stroke-width': 2.5,
      'stroke-dasharray': '5 4',
      'marker-end': 'url(#arrowAccent)',
    });
    fxGroup.appendChild(arrowPath);
    animateStrokeReveal(arrowPath, 220, 420, animate);
  }

  let maxX = 535;
  if (gData.suffix && gData.result) {
    const rx = 475;
    const ry = 76;
    const resW = estimateTextPillWidth(gData.result, 196, 44, 17);
    maxX = Math.max(maxX, rx + resW / 2 + 16);
    const resG = el('g', {
      class: animate ? 'iso-label-tag' : '',
      style: animate ? 'animation-delay: 260ms' : '',
    });
    resG.appendChild(
      el('rect', {
        x: rx - resW / 2,
        y: ry - 28,
        width: resW,
        height: 56,
        rx: 12,
        fill: 'var(--paper-raised)',
        stroke: 'var(--coral-300)',
        'stroke-width': 1.8,
      })
    );
    resG.appendChild(
      el(
        'text',
        {
          x: rx,
          y: ry - 10,
          fill: 'var(--ink-3)',
          'font-size': 12.5,
          'font-weight': 700,
          'text-anchor': 'middle',
        },
        `接后缀「${gData.suffix}」→`
      )
    );
    resG.appendChild(
      el(
        'text',
        {
          x: rx,
          y: ry + 13,
          fill: 'var(--coral)',
          'font-size': 20,
          'font-weight': 800,
          'text-anchor': 'middle',
          class: 'jp',
        },
        gData.result
      )
    );
    fxGroup.appendChild(resG);
  } else if (gData.note) {
    const rx = 465;
    const noteW = estimateTextPillWidth(gData.note, 230, 38, 13.5);
    maxX = Math.max(maxX, rx + noteW / 2 + 16);
    const noteG = el('g', {
      class: animate ? 'iso-label-tag' : '',
      style: animate ? 'animation-delay: 240ms' : '',
    });
    noteG.appendChild(
      el('rect', {
        x: rx - noteW / 2,
        y: 54,
        width: noteW,
        height: 36,
        rx: 9,
        fill: 'var(--paper-raised)',
        stroke: 'var(--coral-300)',
        'stroke-width': 1.4,
      })
    );
    noteG.appendChild(
      el(
        'text',
        {
          x: rx,
          y: 72,
          fill: 'var(--ink-2)',
          'font-size': 13.5,
          'font-weight': 600,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        gData.note
      )
    );
    fxGroup.appendChild(noteG);
  }

  const minX = gData.stem ? 22 : 95;
  const vb: ViewBoxRect = { x: minX, y: 32, w: Math.round(maxX - minX), h: 372 };
  scene.viewBox = vb;
  setSvgViewBox(svg, vb);

  // Animate sliding & hopping vowel cube!
  const targetU = gData.activeVowel * (GX_PAD_SIZE + GX_GAP);
  const startIdx = replay && gData.fromVowel !== undefined ? gData.fromVowel : gx.activeVowel;
  const startU = replay && gData.fromVowel !== undefined ? startIdx * (GX_PAD_SIZE + GX_GAP) : gx.cubeU;
  const startKana = gData.rowKana[startIdx] ?? gData.rowKana[gData.activeVowel];
  const targetKana = gData.rowKana[gData.activeVowel];
  const isHopping = Math.abs(targetU - startU) > 4;
  const startLift = !isSameModeAndContext && !isHopping && animate ? 30 : gx.cubeLift;

  const setCubeTransform = (u: number, lift: number, opacity = 1) => {
    gx!.cubeU = u;
    gx!.cubeLift = lift;
    const dx = Math.round(u * 0.866 * 10) / 10;
    const dy = Math.round((u * 0.5 - lift) * 10) / 10;
    gx!.cubeEl.setAttribute('transform', `translate(${dx}, ${dy})`);
    gx!.cubeEl.style.opacity = String(opacity);
  };

  if (!animate) {
    gx.activeVowel = gData.activeVowel;
    gx.cubeTextEl.textContent = targetKana;
    setCubeTransform(targetU, 0, 1);
    return;
  }

  gx.cubeTextEl.textContent = isHopping ? startKana : targetKana;
  setCubeTransform(startU, startLift, !isSameModeAndContext && !isHopping ? 0 : 1);

  const dur = isHopping ? 520 : 380;
  const startTime = performance.now();
  let swapped = !isHopping;

  const tick = (now: number) => {
    const rawT = Math.min(1, (now - startTime) / dur);
    const moveT = easeOutCubic(rawT);
    const liftT = isHopping ? Math.sin(Math.PI * rawT) * 38 : lerp(startLift, 0, easeOutBack(rawT));
    const curU = lerp(startU, targetU, moveT);
    const curOp = !isSameModeAndContext && !isHopping ? easeOutCubic(rawT) : 1;

    if (!swapped && rawT >= 0.45) {
      swapped = true;
      gx!.cubeTextEl.textContent = targetKana;
    }

    setCubeTransform(curU, liftT, curOp);

    if (rawT < 1) {
      scene.rafId = requestAnimationFrame(tick);
    } else {
      gx!.activeVowel = gData.activeVowel;
      gx!.cubeTextEl.textContent = targetKana;
      setCubeTransform(targetU, 0, 1);
      scene.rafId = null;
    }
  };

  scene.rafId = requestAnimationFrame(tick);
}

/* ==========================================================================
   Mode 3: Persistent 3-Group Classification Pedestals
   ========================================================================== */
function renderClassifyMode(
  svg: SVGSVGElement,
  scene: SceneController,
  state: StageState,
  animate: boolean,
  isSameModeAndContext: boolean
): void {
  const cData = state.classify;
  if (!cData) return;

  const cardW = 216;
  const cardH = 212;
  const gap = 18;
  const viewW = 720;
  const startX = (viewW - (cardW * 3 + gap * 2)) / 2;
  const baseY = 42;

  const vb: ViewBoxRect = { x: 0, y: 12, w: viewW, h: cData.footer ? 304 : 268 };
  scene.viewBox = vb;
  setSvgViewBox(svg, vb);

  if (isSameModeAndContext && scene.cards && scene.cards.length === cData.cards.length) {
    cData.cards.forEach((card, i) => {
      const g = scene.cards![i];
      const dy = card.active ? -10 : 6;
      g.setAttribute('transform', `translate(0, ${dy})`);
      g.style.opacity = String(card.active ? 1 : 0.45);
      const [shadowRect, mainRect, pillRect, pillText, exText, rdText, footRect, footText] = Array.from(
        g.children
      ) as SVGElement[];
      setAttrs(shadowRect, { fill: card.active ? 'url(#coralHatch)' : 'var(--paper-sunk-strong)' });
      setAttrs(mainRect, {
        stroke: card.active ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': card.active ? 2.2 : 1.6,
      });
      setAttrs(pillRect, { fill: card.active ? 'var(--coral-100)' : 'var(--paper-sunk)' });
      setAttrs(pillText, { fill: card.active ? 'var(--coral-ink)' : 'var(--ink-2)' });
      pillText.textContent = card.title;
      exText.textContent = card.example;
      rdText.textContent = card.reading;
      setAttrs(footRect, { fill: card.active ? 'var(--ink)' : 'var(--paper-sunk)' });
      setAttrs(footText, { fill: card.active ? 'var(--paper)' : 'var(--ink-2)' });
      footText.textContent = card.rule;
    });
    if (scene.footerEl && cData.footer) {
      scene.footerEl.textContent = cData.footer;
    }
    return;
  }

  svg.replaceChildren();
  svg.appendChild(buildSharedDefs());
  scene.cards = [];

  cData.cards.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    const dy = card.active ? -10 : 6;
    const g = el('g', {
      class: animate ? 'iso-card is-entering' : 'iso-card',
      transform: `translate(0, ${dy})`,
      style: `${animate ? `animation-delay: ${i * 70}ms;` : ''} opacity: ${card.active ? 1 : 0.45}`,
    });

    g.appendChild(
      el('rect', {
        x: x + 6,
        y: baseY + 8,
        width: cardW,
        height: cardH,
        rx: 14,
        fill: card.active ? 'url(#coralHatch)' : 'var(--paper-sunk-strong)',
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.6,
      })
    );
    g.appendChild(
      el('rect', {
        x,
        y: baseY,
        width: cardW,
        height: cardH,
        rx: 14,
        fill: 'var(--paper-raised)',
        stroke: card.active ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': card.active ? 2.2 : 1.6,
      })
    );
    g.appendChild(
      el('rect', {
        x: x + 14,
        y: baseY + 14,
        width: cardW - 28,
        height: 28,
        rx: 8,
        fill: card.active ? 'var(--coral-100)' : 'var(--paper-sunk)',
      })
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: baseY + 28,
          fill: card.active ? 'var(--coral-ink)' : 'var(--ink-2)',
          'font-size': 14.5,
          'font-weight': 800,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        card.title
      )
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: baseY + 88,
          fill: 'var(--ink)',
          'font-size': 25,
          'font-weight': 800,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          class: 'jp',
        },
        card.example
      )
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: baseY + 122,
          fill: 'var(--ink-3)',
          'font-size': 13.5,
          'font-weight': 600,
          'text-anchor': 'middle',
        },
        card.reading
      )
    );
    g.appendChild(
      el('rect', {
        x: x + 16,
        y: baseY + 150,
        width: cardW - 32,
        height: 40,
        rx: 9,
        fill: card.active ? 'var(--ink)' : 'var(--paper-sunk)',
      })
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: baseY + 170,
          fill: card.active ? 'var(--paper)' : 'var(--ink-2)',
          'font-size': 14,
          'font-weight': 700,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        card.rule
      )
    );

    svg.appendChild(g);
    scene.cards!.push(g);
  });

  scene.footerEl = null;
  if (cData.footer) {
    const fEl = el(
      'text',
      {
        x: viewW / 2,
        y: 294,
        fill: 'var(--ink-3)',
        'font-size': 14,
        'font-weight': 700,
        'text-anchor': 'middle',
      },
      cData.footer
    );
    svg.appendChild(fEl);
    scene.footerEl = fEl;
  }
}

/* ==========================================================================
   Mode 4: Persistent 2x2 Tactile Isometric Comparison Matrix
   ========================================================================== */
function renderMatrixMode(
  svg: SVGSVGElement,
  scene: SceneController,
  state: StageState,
  animate: boolean,
  isSameModeAndContext: boolean
): void {
  const m = state.matrix;
  if (!m) return;

  const viewW = 700;
  const w = 314;
  const h = 124;
  const gapX = 22;
  const gapY = 18;
  const startX = (viewW - (w * 2 + gapX)) / 2;
  const startY = 58;

  const vb: ViewBoxRect = { x: 0, y: 8, w: viewW, h: 336 };
  scene.viewBox = vb;
  setSvgViewBox(svg, vb);

  if (isSameModeAndContext && scene.cards && scene.cards.length === m.tiles.length) {
    m.tiles.forEach((tile, idx) => {
      const g = scene.cards![idx];
      const dy = tile.active ? -4 : 0;
      g.setAttribute('transform', `translate(0, ${dy})`);
      g.style.opacity = String(tile.active ? 1 : 0.56);
      const children = Array.from(g.children) as SVGElement[];
      const shadowRect = children[0];
      const mainRect = children[1];
      setAttrs(shadowRect, { fill: tile.active ? 'url(#coralHatch)' : 'var(--paper-sunk-strong)' });
      setAttrs(mainRect, {
        stroke: tile.active ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': tile.active ? 2.2 : 1.5,
      });
      const targetIdx = tile.tag ? 5 : 3;
      if (tile.tag) {
        setAttrs(children[3], { fill: tile.active ? 'var(--coral-100)' : 'var(--paper-sunk)' });
        setAttrs(children[4], { fill: tile.active ? 'var(--coral-ink)' : 'var(--ink-3)' });
      }
      setAttrs(children[targetIdx], { fill: tile.active ? 'var(--coral)' : 'var(--ink-2)' });
    });
    return;
  }

  svg.replaceChildren();
  svg.appendChild(buildSharedDefs());
  scene.cards = [];

  svg.appendChild(
    el(
      'text',
      {
        x: viewW / 2,
        y: 34,
        fill: 'var(--ink-2)',
        'font-size': 16,
        'font-weight': 700,
        'text-anchor': 'middle',
      },
      m.title
    )
  );

  m.tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (w + gapX);
    const y = startY + row * (h + gapY);
    const dy = tile.active ? -4 : 0;

    const g = el('g', {
      class: animate ? 'iso-card is-entering' : 'iso-card',
      transform: `translate(0, ${dy})`,
      style: `${animate ? `animation-delay: ${idx * 65}ms;` : ''} opacity: ${tile.active ? 1 : 0.56}`,
    });

    g.appendChild(
      el('rect', {
        x: x + 5,
        y: y + 6,
        width: w,
        height: h,
        rx: 12,
        fill: tile.active ? 'url(#coralHatch)' : 'var(--paper-sunk-strong)',
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.5,
      })
    );

    g.appendChild(
      el('rect', {
        x,
        y,
        width: w,
        height: h,
        rx: 12,
        fill: 'var(--paper-raised)',
        stroke: tile.active ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': tile.active ? 2.2 : 1.5,
      })
    );

    g.appendChild(
      el(
        'text',
        {
          x: x + 18,
          y: y + 30,
          fill: 'var(--ink)',
          'font-size': 18,
          'font-weight': 800,
          class: 'jp',
        },
        tile.endings
      )
    );

    if (tile.tag) {
      const tw = estimateTextPillWidth(tile.tag, 48, 20, 12.5);
      g.appendChild(
        el('rect', {
          x: x + w - tw - 14,
          y: y + 12,
          width: tw,
          height: 24,
          rx: 6,
          fill: tile.active ? 'var(--coral-100)' : 'var(--paper-sunk)',
        })
      );
      g.appendChild(
        el(
          'text',
          {
            x: x + w - tw / 2 - 14,
            y: y + 24,
            fill: tile.active ? 'var(--coral-ink)' : 'var(--ink-3)',
            'font-size': 12.5,
            'font-weight': 700,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
          },
          tile.tag
        )
      );
    }

    g.appendChild(
      el(
        'text',
        {
          x: x + 18,
          y: y + 68,
          fill: tile.active ? 'var(--coral)' : 'var(--ink-2)',
          'font-size': 24,
          'font-weight': 800,
          class: 'jp',
        },
        `→ ${tile.target}`
      )
    );

    g.appendChild(
      el(
        'text',
        {
          x: x + 18,
          y: y + 102,
          fill: 'var(--ink-3)',
          'font-size': 15,
          'font-weight': 600,
          class: 'jp',
        },
        tile.example
      )
    );

    svg.appendChild(g);
    scene.cards!.push(g);
  });
}

export function renderStageSvg(svg: SVGSVGElement, state: StageState, opts: StageRenderOptions = {}): void {
  const scene = getOrCreateScene(svg);
  cancelSceneRaf(scene);

  const animate = (opts.animate ?? true) && !prefersReducedMotion();
  const replay = Boolean(opts.replay) && animate;
  const ctxKey = opts.contextKey ?? '';
  const isSameModeAndContext = !replay && scene.mode === state.mode && (!ctxKey || scene.contextKey === ctxKey);

  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', state.badge);

  if (state.mode === 'strip') {
    renderStripMode(svg, scene, state, animate, isSameModeAndContext);
  } else if (state.mode === 'gojuon') {
    renderGojuonMode(svg, scene, state, animate, replay, isSameModeAndContext);
  } else if (state.mode === 'classify') {
    renderClassifyMode(svg, scene, state, animate, isSameModeAndContext);
  } else {
    renderMatrixMode(svg, scene, state, animate, isSameModeAndContext);
  }

  scene.mode = state.mode;
  scene.contextKey = ctxKey;
}

/** Generates the subtle isometric background grid SVG matching Algo Lab */
export function buildStageGridMarkup(): string {
  const lines: string[] = [];
  const step = 36;
  for (let i = -12; i <= 32; i++) {
    const x1 = i * step;
    lines.push(`<line x1="${x1}" y1="0" x2="${x1 + 700}" y2="404" />`);
    lines.push(`<line x1="${x1}" y1="404" x2="${x1 + 700}" y2="0" />`);
  }
  return `<svg class="stage-grid" viewBox="0 0 900 404" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g stroke="var(--grid-line)" stroke-width="1" opacity="0.65">${lines.join('')}</g>
  </svg>`;
}
