// The two charts, as plain SVG.

const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/** A circle that fills up. `tone` picks the colour in style.css. */
export function progressRing({ fraction, tone, label, value, caption }) {
  const r = 52;
  const length = TAU * r;
  const chart = svg(
    'svg',
    { viewBox: '0 0 120 120', class: `ring tone-${tone}`, role: 'img', 'aria-label': label },
    svg('circle', { cx: 60, cy: 60, r, class: 'ring-track' })
  );
  if (fraction > 0) {
    chart.append(
      svg('circle', {
        cx: 60,
        cy: 60,
        r,
        class: 'ring-fill',
        transform: 'rotate(-90 60 60)',
        'stroke-dasharray': `${length * fraction} ${length}`,
      })
    );
  }
  chart.append(
    svg('text', { x: 60, y: 60, class: 'ring-value' }, value),
    svg('text', { x: 60, y: 77, class: 'ring-caption' }, caption)
  );
  return chart;
}

/** A pie with a hole. Exact figures belong in the list next to it. */
export function breakdownPie(parts, describe) {
  const total = parts.reduce((sum, part) => sum + part.seconds, 0);
  const chart = svg('svg', {
    viewBox: '0 0 120 120',
    class: parts.length === 1 ? 'pie whole' : 'pie',
    'aria-hidden': 'true',
  });
  const [outer, inner] = [56, 32];
  const point = (radius, angle) => `${60 + radius * Math.cos(angle)} ${60 + radius * Math.sin(angle)}`;
  let angle = -Math.PI / 2;

  parts.forEach((part, index) => {
    // A full circle has the same start and end point, which draws nothing.
    const sweep = Math.min((part.seconds / total) * TAU, TAU - 0.0001);
    const large = sweep > Math.PI ? 1 : 0;
    const end = angle + sweep;
    const d = [
      `M ${point(outer, angle)} A ${outer} ${outer} 0 ${large} 1 ${point(outer, end)}`,
      `L ${point(inner, end)} A ${inner} ${inner} 0 ${large} 0 ${point(inner, angle)} Z`,
    ].join(' ');
    chart.append(
      svg('path', { class: `slice ${sliceClass(part, index)}`, d }, svg('title', {}, describe(part)))
    );
    angle = end;
  });
  return chart;
}

export const sliceClass = (part, index) => (part.other ? 'series-other' : `series-${index + 1}`);
