// Decorative example only. Recorded traffic is rendered separately by telemetry.js.
const rings = document.querySelector('#gate-rings');
const streams = document.querySelector('#gate-streams');

function draw(parent, tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
}

// Tilted layers form the translucent edge of the gate.
for (let n = -12; n <= 12; n++) {
  const edge = Math.abs(n) === 12;
  draw(rings, 'ellipse', {
    cx: n * 1.8, rx: 89, ry: 172, fill: n === 0 ? 'url(#glass)' : 'none',
    stroke: 'url(#rim)', opacity: edge || !n ? 1 : .19,
    'stroke-width': edge ? 1.7 : .75
  });
}
for (const radius of [67, 74, 105, 110]) {
  draw(rings, 'ellipse', { rx: radius, ry: radius + 82, fill: 'none',
    stroke: 'var(--accent)', 'stroke-dasharray': radius === 105 ? '1 6' : '2 4',
    'stroke-width': radius === 105 ? 7 : 1, opacity: .5 });
}

for (const blocked of [false, true]) {
  const stroke = blocked ? 'var(--red)' : 'var(--accent)';
  for (let i = -15; i <= 15; i++) {
    const y = i * 4;
    const d = blocked
      ? 'M0 ' + (274 + y) + ' C160 ' + (184 + y) + ' 230 ' + (290 + y / 2) + ' 372 277'
      : 'M0 ' + (148 + y) + ' C176 ' + (310 + y) + ' 242 ' + (109 + y) + ' 430 ' + (132 + y / 5)
        + ' S630 ' + (223 + y) + ' 780 ' + (145 + y);
    draw(streams, 'path', { d, stroke, opacity: i ? .23 : .95, 'stroke-width': i ? .7 : 1.7 });
    if (i % 3 === 0) draw(streams, 'path', {
      d, stroke, pathLength: 100, 'stroke-width': 2.8, 'stroke-dasharray': '2 100',
      class: 'packet', style: 'animation-delay:' + (-.62 * (i + 15) % 2.45) + 's'
    });
  }
}

const scene = document.querySelector('.gate-scene');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let pending = false;
function positionScene() {
  pending = false;
  const progress = motion.matches ? 0 : Math.min(1, Math.max(0, scrollY / scene.clientHeight));
  scene.style.transform = 'translateY(' + progress * 15 + '%) scale(' + (1 - progress * .22) + ')';
  scene.style.opacity = 1 - progress ** 2;
}
window.addEventListener('scroll', () => {
  if (!pending) { pending = true; requestAnimationFrame(positionScene); }
}, { passive: true });
motion.addEventListener('change', positionScene);
positionScene();

// Carry the stream motif into the report and the assistant. These paths are
// decorative, so only the flight map changes color in response to events.
for (const ribbon of document.querySelectorAll('.ribbon')) {
  const reverse = ribbon.closest('#assistant');
  for (let i = -10; i <= 10; i++) {
    const y = i * 3;
    draw(ribbon, 'path', {
      d: 'M0 ' + (64 + y) + ' C155 ' + (115 - y) + ' 190 ' + (5 + y) + ' 320 60 S490 ' + (99 - y * 1.8) + ' 640 ' + (45 + y),
      fill: 'none', stroke: 'var(--accent)', opacity: i ? .28 : .9,
      'stroke-width': i ? .7 : 1.6,
      transform: reverse ? 'translate(0 120) scale(1 -1)' : ''
    });
  }
}
