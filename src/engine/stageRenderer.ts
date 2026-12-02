import type { StageSlot, StageState } from '../types';

const SVG_NS = 'http://www.w3.org/2000/svg';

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

function buildSharedDefs(): SVGDefsElement {
  const defs = el('defs');

  // Diagonal coral hatch pattern (matching reference site's isometric cubes & strip end-cap)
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

  // Teal hatch pattern for suffix blocks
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

  // Dark hatch pattern for fixed stem blocks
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

  // Arrowhead marker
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

/** Draws a tactile 3D isometric prism block centered at (u, v) on top of the strip */
function drawIsoCube(opts: {
  u: number;
  v: number;
  du: number;
  dv: number;
  height: number;
  originX: number;
  originY: number;
  text: string;
  sub?: string;
  variant?: 'none' | 'coral' | 'dark' | 'teal';
  delayMs?: number;
}): SVGGElement {
  const { u, v, du, dv, height, originX, originY, text, variant = 'coral', delayMs = 0 } = opts;
  const g = el('g', {
    class: 'iso-block is-entering',
    style: `animation-delay: ${delayMs}ms`,
  });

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

  const topFill =
    variant === 'dark'
      ? '#2a2b2f'
      : 'var(--iso-top)';

  const leftFill = variant === 'dark' ? '#1c1d21' : 'var(--iso-left)';
  const strokeColor = variant === 'dark' ? '#454852' : 'var(--iso-stroke)';

  // Front-left face (p00 -> p10 -> t10 -> t00)
  g.appendChild(
    el('polygon', {
      points: pts([p00, p10, t10, t00]),
      fill: leftFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  // Front-right hatched face (p10 -> p11 -> t11 -> t10)
  g.appendChild(
    el('polygon', {
      points: pts([p10, p11, t11, t10]),
      fill: rightFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  // Top diamond face
  g.appendChild(
    el('polygon', {
      points: pts([t00, t10, t11, t01]),
      fill: topFill,
      stroke: strokeColor,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    })
  );

  // Center text on top face
  const cx = (t00[0] + t11[0]) / 2;
  const cy = (t00[1] + t11[1]) / 2;
  const fontSize = text.length >= 4 ? 14 : text.length === 3 ? 16 : 20;
  const textNode = el(
    'text',
    {
      x: cx,
      y: cy,
      class: variant === 'dark' ? 'iso-text-white' : 'iso-text-main',
      'font-size': fontSize,
    },
    text
  );
  g.appendChild(textNode);

  return g;
}

/** Mode 1: Isometric Morpheme Strip (inspired by Algo Lab's Memory & Pointers strip!) */
function renderStripMode(svg: SVGSVGElement, state: StageState): void {
  const slots: StageSlot[] = state.slots ?? [];
  const count = Math.max(slots.length, 2);
  const slotU = 74;
  const padU = 14;
  const stripLength = count * slotU + padU * 2;
  const stripWidth = 86;
  const stripDepth = 22;

  // Center the strip horizontally in viewBox 0 0 760 440
  const totalSpanX = (stripLength + stripWidth) * 0.866;
  const originX = Math.max(100, (760 - totalSpanX) / 2 + 12);
  const originY = 195 - (count - 3) * 10;

  const baseG = el('g', { class: 'iso-base' });

  const b00 = isoProject(0, 0, originX, originY);
  const b10 = isoProject(stripLength, 0, originX, originY);
  const b11 = isoProject(stripLength, stripWidth, originX, originY);
  const b01 = isoProject(0, stripWidth, originX, originY);

  const d00: [number, number] = [b00[0], b00[1] + stripDepth];
  const d10: [number, number] = [b10[0], b10[1] + stripDepth];
  const d11: [number, number] = [b11[0], b11[1] + stripDepth];

  // Dark front beveled face
  baseG.appendChild(
    el('polygon', {
      points: pts([b00, b10, d10, d00]),
      fill: '#1e293b',
      stroke: 'var(--iso-stroke)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    })
  );

  // Coral-hatched right end cap
  baseG.appendChild(
    el('polygon', {
      points: pts([b10, b11, d11, d10]),
      fill: 'url(#coralHatch)',
      stroke: 'var(--iso-stroke)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    })
  );

  // Top deck of the strip
  baseG.appendChild(
    el('polygon', {
      points: pts([b00, b10, b11, b01]),
      fill: 'var(--iso-top)',
      stroke: 'var(--iso-stroke)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    })
  );

  svg.appendChild(baseG);

  const slotTopCenters: Array<[number, number]> = [];

  // Draw recessed slot outlines, front labels, raised cubes, and callout pins
  slots.forEach((slot, idx) => {
    const su = padU + idx * slotU + 7;
    const sv = 11;
    const sdu = slotU - 14;
    const sdv = stripWidth - 22;

    const s00 = isoProject(su, sv, originX, originY);
    const s10 = isoProject(su + sdu, sv, originX, originY);
    const s11 = isoProject(su + sdu, sv + sdv, originX, originY);
    const s01 = isoProject(su, sv + sdv, originX, originY);

    svg.appendChild(
      el('polygon', {
        points: pts([s00, s10, s11, s01]),
        fill: 'var(--iso-slot-fill)',
        stroke: 'var(--iso-slot-stroke)',
        'stroke-width': 1.4,
        'stroke-linejoin': 'round',
      })
    );

    // Label printed on the dark front edge
    const edgeMidU = su + sdu / 2;
    const edgePt = isoProject(edgeMidU, 0, originX, originY);
    const edgeLabel = el(
      'text',
      {
        x: edgePt[0],
        y: edgePt[1] + stripDepth * 0.56,
        fill: '#f8fafc',
        'font-size': 10.5,
        'font-weight': 700,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        transform: `rotate(30, ${edgePt[0]}, ${edgePt[1] + stripDepth * 0.56})`,
      },
      slot.label
    );
    svg.appendChild(edgeLabel);

    const centerTop: [number, number] = [(s00[0] + s11[0]) / 2, (s00[1] + s11[1]) / 2];

    if (slot.raised && slot.value) {
      const cubeHeight = 32;
      svg.appendChild(
        drawIsoCube({
          u: su + 3,
          v: sv + 3,
          du: sdu - 6,
          dv: sdv - 6,
          height: cubeHeight,
          originX,
          originY,
          text: slot.value,
          variant: slot.highlight ?? 'coral',
          delayMs: idx * 75,
        })
      );
      slotTopCenters.push([centerTop[0], centerTop[1] - cubeHeight]);
    } else {
      if (slot.value) {
        svg.appendChild(
          el(
            'text',
            {
              x: centerTop[0],
              y: centerTop[1],
              fill: 'var(--ink-3)',
              'font-size': 15,
              'font-weight': 700,
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
              class: 'jp',
            },
            slot.value
          )
        );
      }
      slotTopCenters.push(centerTop);
    }

    // Optional callout pin hanging below the strip (like Algo Lab's q/x/p pins!)
    if (slot.pin) {
      const anchorX = edgePt[0];
      const anchorY = edgePt[1] + stripDepth + 2;
      const pinY = anchorY + 34;
      const pinG = el('g', { class: 'iso-label-tag', style: `animation-delay: ${idx * 90 + 120}ms` });
      pinG.appendChild(
        el('line', {
          x1: anchorX,
          y1: anchorY,
          x2: anchorX,
          y2: pinY - 12,
          stroke: 'var(--ink-3)',
          'stroke-width': 1.4,
        })
      );
      pinG.appendChild(el('circle', { cx: anchorX, cy: anchorY, r: 2.5, fill: 'var(--ink-3)' }));

      const pillW = Math.max(54, slot.pin.length * 12 + 20);
      pinG.appendChild(
        el('rect', {
          x: anchorX - pillW / 2,
          y: pinY - 12,
          width: pillW,
          height: 24,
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
            'font-size': 11.5,
            'font-weight': 700,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            class: 'jp',
          },
          slot.pin
        )
      );
      svg.appendChild(pinG);
    }
  });

  // Curved pointer arrow above the blocks
  if (state.arrow && slotTopCenters[state.arrow.from] && slotTopCenters[state.arrow.to]) {
    const [x1, y1] = slotTopCenters[state.arrow.from];
    const [x2, y2] = slotTopCenters[state.arrow.to];
    const midX = (x1 + x2) / 2;
    const ctrlY = Math.min(y1, y2) - 56;

    svg.appendChild(el('circle', { cx: x1, cy: y1 - 8, r: 3.5, fill: 'var(--ink)' }));
    svg.appendChild(
      el('path', {
        d: `M ${x1} ${y1 - 8} Q ${midX} ${ctrlY} ${x2} ${y2 - 12}`,
        fill: 'none',
        stroke: 'var(--ink)',
        'stroke-width': 2.2,
        'marker-end': 'url(#arrowCoral)',
        class: 'iso-arrow',
      })
    );

    if (state.arrow.label) {
      const labelW = Math.max(76, state.arrow.label.length * 11 + 22);
      const pillY = ctrlY + 14;
      const badgeG = el('g', { class: 'iso-label-tag' });
      badgeG.appendChild(
        el('rect', {
          x: midX - labelW / 2,
          y: pillY - 13,
          width: labelW,
          height: 25,
          rx: 8,
          fill: 'var(--paper-raised)',
          stroke: 'var(--coral-300)',
          'stroke-width': 1.4,
        })
      );
      badgeG.appendChild(
        el(
          'text',
          {
            x: midX,
            y: pillY,
            fill: 'var(--coral-ink)',
            'font-size': 11.5,
            'font-weight': 700,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            class: 'jp',
          },
          state.arrow.label
        )
      );
      svg.appendChild(badgeG);
    }
  }
}

/** Mode 2: Isometric 5-Pad Gojuon Vowel Rail (あ段・い段・う段・え段・お段) */
function renderGojuonMode(svg: SVGSVGElement, state: StageState): void {
  const gData = state.gojuon;
  if (!gData) return;

  const colNames = ['あ段', 'い段', 'う段', 'え段', 'お段'];
  const originX = 115;
  const originY = 210;
  const padSize = 68;
  const gap = 14;

  // Stem pedestal on the left
  if (gData.stem) {
    svg.appendChild(
      drawIsoCube({
        u: -85,
        v: 4,
        du: 62,
        dv: 62,
        height: 26,
        originX,
        originY,
        text: gData.stem,
        variant: 'dark',
      })
    );
    const stemTagPt = isoProject(-54, -10, originX, originY);
    svg.appendChild(
      el(
        'text',
        {
          x: stemTagPt[0],
          y: stemTagPt[1] + 22,
          fill: 'var(--ink-3)',
          'font-size': 11.5,
          'font-weight': 700,
          'text-anchor': 'middle',
        },
        '词干 (固定)'
      )
    );
  }

  const padCenters: Array<[number, number]> = [];

  // 5 isometric vowel pads
  gData.rowKana.forEach((kana, idx) => {
    const u = idx * (padSize + gap);
    const v = 0;
    const isActive = idx === gData.activeVowel;
    const isSource = gData.fromVowel === idx;

    const p00 = isoProject(u, v, originX, originY);
    const p10 = isoProject(u + padSize, v, originX, originY);
    const p11 = isoProject(u + padSize, v + padSize, originX, originY);
    const p01 = isoProject(u, v + padSize, originX, originY);
    const depth = 12;

    const padG = el('g', { class: 'iso-pad' });
    padG.appendChild(
      el('polygon', {
        points: pts([p00, p10, [p10[0], p10[1] + depth], [p00[0], p00[1] + depth]]),
        fill: isActive ? 'var(--coral-deep)' : 'var(--paper-sunk-strong)',
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.5,
      })
    );
    padG.appendChild(
      el('polygon', {
        points: pts([p10, p11, [p11[0], p11[1] + depth], [p10[0], p10[1] + depth]]),
        fill: isActive ? 'url(#coralHatch)' : 'var(--iso-right)',
        stroke: 'var(--iso-stroke)',
        'stroke-width': 1.5,
      })
    );
    padG.appendChild(
      el('polygon', {
        points: pts([p00, p10, p11, p01]),
        fill: isActive ? 'var(--coral-100)' : isSource ? 'var(--coral-50)' : 'var(--iso-top)',
        stroke: isActive ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': isActive ? 2.2 : 1.5,
      })
    );

    const cx = (p00[0] + p11[0]) / 2;
    const cy = (p00[1] + p11[1]) / 2;
    padCenters.push([cx, cy]);

    if (!isActive) {
      padG.appendChild(
        el(
          'text',
          {
            x: cx,
            y: cy,
            fill: isSource ? 'var(--coral)' : 'var(--ink-2)',
            'font-size': 18,
            'font-weight': 700,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            class: 'jp',
          },
          kana
        )
      );
    }

    // Vowel column name underneath
    const lblPt = isoProject(u + padSize / 2, -16, originX, originY);
    padG.appendChild(
      el(
        'text',
        {
          x: lblPt[0],
          y: lblPt[1] + 22,
          fill: isActive ? 'var(--coral)' : 'var(--ink-3)',
          'font-size': 11.5,
          'font-weight': isActive ? 800 : 600,
          'text-anchor': 'middle',
        },
        colNames[idx]
      )
    );

    svg.appendChild(padG);

    if (isActive) {
      svg.appendChild(
        drawIsoCube({
          u: u + 5,
          v: v + 5,
          du: padSize - 10,
          dv: padSize - 10,
          height: 34,
          originX,
          originY,
          text: kana,
          variant: 'coral',
          delayMs: 60,
        })
      );
    }
  });

  // Curved shift arrow from fromVowel -> activeVowel
  if (gData.fromVowel !== undefined && gData.fromVowel !== gData.activeVowel) {
    const [fx, fy] = padCenters[gData.fromVowel];
    const [tx, ty] = padCenters[gData.activeVowel];
    const midX = (fx + tx) / 2;
    const ctrlY = Math.min(fy, ty) - 96;
    svg.appendChild(
      el('path', {
        d: `M ${fx} ${fy - 8} Q ${midX} ${ctrlY} ${tx} ${ty - 42}`,
        fill: 'none',
        stroke: 'var(--coral)',
        'stroke-width': 2.5,
        'stroke-dasharray': '5 4',
        'marker-end': 'url(#arrowAccent)',
        class: 'iso-arrow',
      })
    );
  }

  // Optional suffix block & final result banner at bottom-right
  if (gData.suffix && gData.result) {
    const rx = 565;
    const ry = 104;
    const resG = el('g', { class: 'iso-label-tag' });
    resG.appendChild(
      el('rect', {
        x: rx - 92,
        y: ry - 26,
        width: 184,
        height: 52,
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
          y: ry - 8,
          fill: 'var(--ink-3)',
          'font-size': 11,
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
          y: ry + 12,
          fill: 'var(--coral)',
          'font-size': 18,
          'font-weight': 800,
          'text-anchor': 'middle',
          class: 'jp',
        },
        gData.result
      )
    );
    svg.appendChild(resG);
  } else if (gData.note) {
    const noteW = Math.max(220, gData.note.length * 13 + 34);
    const noteG = el('g', { class: 'iso-label-tag' });
    noteG.appendChild(
      el('rect', {
        x: 565 - noteW / 2,
        y: 66,
        width: noteW,
        height: 32,
        rx: 9,
        fill: 'var(--paper-raised)',
        stroke: 'var(--coral-300)',
        'stroke-width': 1.3,
      })
    );
    noteG.appendChild(
      el(
        'text',
        {
          x: 565,
          y: 82,
          fill: 'var(--ink-2)',
          'font-size': 12,
          'font-weight': 600,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        gData.note
      )
    );
    svg.appendChild(noteG);
  }
}

/** Mode 3: 3-Group Classification Pedestals */
function renderClassifyMode(svg: SVGSVGElement, state: StageState): void {
  const cData = state.classify;
  if (!cData) return;

  const cardW = 196;
  const cardH = 198;
  const gap = 24;
  const startX = (760 - (cardW * 3 + gap * 2)) / 2;
  const baseY = 108;

  cData.cards.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    const y = card.active ? baseY - 10 : baseY + 6;
    const g = el('g', {
      class: 'iso-block is-entering',
      style: `animation-delay: ${i * 70}ms; opacity: ${card.active ? 1 : 0.45}`,
    });

    // Isometric 3D shadow offset
    g.appendChild(
      el('rect', {
        x: x + 6,
        y: y + 8,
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
        y,
        width: cardW,
        height: cardH,
        rx: 14,
        fill: 'var(--paper-raised)',
        stroke: card.active ? 'var(--coral)' : 'var(--iso-stroke)',
        'stroke-width': card.active ? 2.2 : 1.6,
      })
    );

    // Header pill
    g.appendChild(
      el('rect', {
        x: x + 14,
        y: y + 14,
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
          y: y + 28,
          fill: card.active ? 'var(--coral-ink)' : 'var(--ink-2)',
          'font-size': 12.5,
          'font-weight': 800,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        card.title
      )
    );

    // Big Japanese example
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: y + 84,
          fill: 'var(--ink)',
          'font-size': 22,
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
          y: y + 116,
          fill: 'var(--ink-3)',
          'font-size': 12,
          'font-weight': 600,
          'text-anchor': 'middle',
        },
        card.reading
      )
    );

    // Rule footer bar
    g.appendChild(
      el('rect', {
        x: x + 18,
        y: y + 142,
        width: cardW - 36,
        height: 36,
        rx: 9,
        fill: card.active ? 'var(--ink)' : 'var(--paper-sunk)',
      })
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + cardW / 2,
          y: y + 160,
          fill: card.active ? 'var(--paper)' : 'var(--ink-2)',
          'font-size': 12.5,
          'font-weight': 700,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        card.rule
      )
    );

    svg.appendChild(g);
  });

  if (cData.footer) {
    svg.appendChild(
      el(
        'text',
        {
          x: 380,
          y: 368,
          fill: 'var(--ink-3)',
          'font-size': 12.5,
          'font-weight': 700,
          'text-anchor': 'middle',
        },
        cData.footer
      )
    );
  }
}

/** Mode 4: 2x2 Tactile Isometric Comparison Matrix */
function renderMatrixMode(svg: SVGSVGElement, state: StageState): void {
  const m = state.matrix;
  if (!m) return;

  svg.appendChild(
    el(
      'text',
      {
        x: 380,
        y: 52,
        fill: 'var(--ink-2)',
        'font-size': 14,
        'font-weight': 700,
        'text-anchor': 'middle',
      },
      m.title
    )
  );

  const w = 270;
  const h = 112;
  const gapX = 28;
  const gapY = 24;
  const startX = (760 - (w * 2 + gapX)) / 2;
  const startY = 84;

  m.tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (w + gapX);
    const y = startY + row * (h + gapY) + (tile.active ? -4 : 0);

    const g = el('g', {
      class: 'iso-block is-entering',
      style: `animation-delay: ${idx * 65}ms; opacity: ${tile.active ? 1 : 0.56}`,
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
          y: y + 28,
          fill: 'var(--ink)',
          'font-size': 16,
          'font-weight': 800,
          class: 'jp',
        },
        tile.endings
      )
    );

    if (tile.tag) {
      const tw = tile.tag.length * 11 + 18;
      g.appendChild(
        el('rect', {
          x: x + w - tw - 14,
          y: y + 12,
          width: tw,
          height: 22,
          rx: 6,
          fill: tile.active ? 'var(--coral-100)' : 'var(--paper-sunk)',
        })
      );
      g.appendChild(
        el(
          'text',
          {
            x: x + w - tw / 2 - 14,
            y: y + 23,
            fill: tile.active ? 'var(--coral-ink)' : 'var(--ink-3)',
            'font-size': 11,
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
          y: y + 62,
          fill: tile.active ? 'var(--coral)' : 'var(--ink-2)',
          'font-size': 21,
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
          y: y + 92,
          fill: 'var(--ink-3)',
          'font-size': 13,
          'font-weight': 600,
          class: 'jp',
        },
        tile.example
      )
    );

    svg.appendChild(g);
  });
}

export function renderStageSvg(svg: SVGSVGElement, state: StageState): void {
  svg.replaceChildren();
  svg.setAttribute('viewBox', '0 0 760 400');
  svg.appendChild(buildSharedDefs());

  if (state.mode === 'strip') {
    renderStripMode(svg, state);
  } else if (state.mode === 'gojuon') {
    renderGojuonMode(svg, state);
  } else if (state.mode === 'classify') {
    renderClassifyMode(svg, state);
  } else {
    renderMatrixMode(svg, state);
  }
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
