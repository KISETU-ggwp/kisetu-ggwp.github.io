// Decorative page backgrounds. The pages "zoom in" from the whole world to a single link:
//   globe (home)       a rotating sphere of points meshed into a network
//   self  (intro)      one gold node among drifting points: me, inside the network
//   flow  (works)      bands of particles streaming left to right: information taking shape
//   grid  (skills)     a lattice traced by pulses, lighting nodes like a circuit
//   link  (contact)    two gold nodes joined by arcs, pulses travelling both ways
// The page picks one with <canvas class="bg-canvas" data-scene="...">.
// Plain Canvas 2D, no libraries. Shared look: white points and lines, gold (--accent) pulses.
(function () {
  'use strict';

  const canvas = document.querySelector('.bg-canvas');
  const ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const CARD_WIDTH = 760;       // the content card's max width (css .card)
  const MIN_SIDE = 160;         // side margin needed to place a motif beside the card
  const LEVELS = 5;             // brightness steps, so each step is one stroke/fill call
  const TAU = Math.PI * 2;

  const view = {
    width: 0,
    height: 0,
    side: 0,                    // free width on each side of the card
    wide: false,                // true when the side margins can hold a motif
    small: false,
    still: false,               // reduced motion: draw one frame, no pulses
    intensity: 1,               // multiplies every alpha; text-heavy pages are dimmer
    accent: '#ffd700'
  };

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const lerp = (a, b, t) => a + (b - a) * t;

  function setAlpha(alpha) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * view.intensity));
  }

  // ---------------------------------------------------------------------------
  // Shared drawing

  // pos holds x, y, depth (0 back .. 1 front) per node. Links are index pairs.
  // Points are drawn for the first `count` nodes. Grouping by depth level keeps
  // the number of canvas calls constant, whatever the number of nodes.
  function drawGraph(pos, count, links, style) {
    const level = depth => Math.min(LEVELS - 1, Math.max(0, Math.floor(depth * LEVELS)));
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = style.lineWidth || 0.7;

    if (links && links.length) {
      for (let l = 0; l < LEVELS; l++) {
        ctx.beginPath();
        for (let k = 0; k < links.length; k += 2) {
          const a = links[k] * 3;
          const b = links[k + 1] * 3;
          if (level((pos[a + 2] + pos[b + 2]) / 2) !== l) continue;
          ctx.moveTo(pos[a], pos[a + 1]);
          ctx.lineTo(pos[b], pos[b + 1]);
        }
        setAlpha(lerp(style.line[0], style.line[1], l / (LEVELS - 1)));
        ctx.stroke();
      }
    }

    for (let l = 0; l < LEVELS; l++) {
      const size = lerp(style.size[0], style.size[1], l / (LEVELS - 1));
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        if (level(pos[i * 3 + 2]) !== l) continue;
        ctx.rect(pos[i * 3] - size / 2, pos[i * 3 + 1] - size / 2, size, size);
      }
      setAlpha(lerp(style.point[0], style.point[1], l / (LEVELS - 1)));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A gold pulse: a short trail from (x0, y0) and a glowing head at (x, y).
  function drawSpark(x0, y0, x, y, alpha) {
    ctx.strokeStyle = view.accent;
    ctx.fillStyle = view.accent;
    ctx.lineWidth = 1.1;
    setAlpha(alpha * 0.55);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x, y);
    ctx.stroke();
    setAlpha(alpha * 0.25);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, TAU);
    ctx.fill();
    setAlpha(alpha);
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // A gold node with a soft halo; `pulse` (0..1) briefly enlarges the halo.
  function drawBeacon(x, y, size, pulse) {
    ctx.fillStyle = view.accent;
    setAlpha(0.12 + 0.2 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, size * (4 + 3 * pulse), 0, TAU);
    ctx.fill();
    setAlpha(0.35);
    ctx.beginPath();
    ctx.arc(x, y, size * 2, 0, TAU);
    ctx.fill();
    setAlpha(1);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Gold pulses hopping from node to node along a graph.
  //   neighbors(node) -> node indices; start() -> node; choose(pulse, candidates) -> node
  //   onArrive(node, now) runs at each node reached; flat: ignore depth for brightness.
  function createWalker(options) {
    let pulses = [];
    let lastSpawn = 0;

    function spawn(now) {
      lastSpawn = now;
      const from = options.start();
      const first = options.neighbors(from);
      if (!first.length) return;
      pulses.push({
        from,
        to: options.choose ? options.choose({ from, to: from }, first) : pick(first),
        t: 0,
        hops: Math.round(rand(options.hops[0], options.hops[1]))
      });
    }

    return {
      reset() {
        pulses = [];
      },
      // Fire several pulses at once (used by the console command kofuna.pulse()).
      burst(amount) {
        for (let i = 0; i < amount; i++) spawn(lastSpawn);
      },
      step(now, delta, pos) {
        if (now - lastSpawn > options.every && pulses.length < options.max) spawn(now);
        pulses = pulses.filter(pulse => {
          pulse.t += delta / options.hopMs;
          while (pulse.t >= 1) {
            if (options.onArrive) options.onArrive(pulse.to, now);
            if (--pulse.hops <= 0) return false;
            const candidates = options.neighbors(pulse.to).filter(node => node !== pulse.from);
            if (!candidates.length) return false;
            const next = options.choose ? options.choose(pulse, candidates) : pick(candidates);
            pulse.from = pulse.to;
            pulse.to = next;
            pulse.t -= 1;
          }
          const a = pulse.from * 3;
          const b = pulse.to * 3;
          const depth = lerp(pos[a + 2], pos[b + 2], pulse.t);
          drawSpark(
            pos[a], pos[a + 1],
            lerp(pos[a], pos[b], pulse.t), lerp(pos[a + 1], pos[b + 1], pulse.t),
            options.flat ? 0.95 : 0.15 + 0.85 * depth * depth
          );
          return true;
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Scenes. Each has setup() (on load and resize) and frame(now, delta).

  function globeScene() {
    const TILT = 0.38;          // axis tilt toward the viewer (radians)
    const SPIN = 0.00006;       // radians per ms, about 105 s per turn
    const LINK_FACTOR = 1.25;   // link points closer than this times the mean spacing
    let count = 0;
    let points = null;          // unit-sphere coordinates
    let pos = null;
    let links = null;
    let neighbors = [];
    let radius = 0;
    let centerX = 0;
    let centerY = 0;
    let angle = 0;              // accumulated, so the speed can change without a jump
    let speed = 1;

    const walker = createWalker({
      max: 14, every: 260, hopMs: 420, hops: [3, 7],
      start: () => Math.floor(Math.random() * count),
      neighbors: node => neighbors[node]
    });

    // Fibonacci lattice with a little jitter: evenly spread, but not visibly regular.
    function build(n) {
      count = n;
      points = new Float32Array(n * 3);
      pos = new Float32Array(n * 3);
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + 0.5) / n + (Math.random() - 0.5) * 0.6 / n;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = i * golden + (Math.random() - 0.5) * 0.35;
        points[i * 3] = Math.cos(theta) * r;
        points[i * 3 + 1] = y;
        points[i * 3 + 2] = Math.sin(theta) * r;
      }
      const limit = (Math.sqrt(4 * Math.PI / n) * LINK_FACTOR) ** 2;
      const pairs = [];
      neighbors = Array.from({ length: n }, () => []);
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          const dx = points[a * 3] - points[b * 3];
          const dy = points[a * 3 + 1] - points[b * 3 + 1];
          const dz = points[a * 3 + 2] - points[b * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < limit) {
            neighbors[a].push(b);
            neighbors[b].push(a);
            pairs.push(a, b);
          }
        }
      }
      links = Uint16Array.from(pairs);
      walker.reset();
    }

    function project(angle) {
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const cosT = Math.cos(TILT);
      const sinT = Math.sin(TILT);
      for (let i = 0; i < count; i++) {
        const x = points[i * 3];
        const y = points[i * 3 + 1];
        const z = points[i * 3 + 2];
        // Spin around the vertical axis, then tilt toward the viewer (orthographic).
        const x1 = x * cosA + z * sinA;
        const z1 = z * cosA - x * sinA;
        const y2 = y * cosT - z1 * sinT;
        const z2 = y * sinT + z1 * cosT;
        pos[i * 3] = centerX + x1 * radius;
        pos[i * 3 + 1] = centerY - y2 * radius;
        pos[i * 3 + 2] = (z2 + 1) / 2;
      }
    }

    return {
      setup() {
        const n = view.small ? 650 : 1100;
        if (n !== count) build(n);
        // Large enough to show around the content card on wide screens.
        radius = Math.min(view.width * 0.46, view.height * 0.62);
        centerX = view.width / 2;
        centerY = view.height * 0.56;
      },
      frame(now, delta) {
        angle += delta * SPIN * speed;
        project(view.still ? 0.6 : angle);
        drawGraph(pos, count, links, { lineWidth: 0.7, line: [0.06, 0.32], point: [0.25, 0.9], size: [0.6, 1.5] });
        if (!view.still) walker.step(now, delta, pos);
      },
      // Console commands (js/console.js): kofuna.spin(n) and kofuna.pulse().
      controls: {
        spin(multiplier) {
          speed = multiplier;
        },
        pulse() {
          if (count) walker.burst(40);
        }
      }
    };
  }

  function selfScene() {
    let count = 0;
    let base = null;            // resting x, y, then drift amplitude x, y, speed, phase
    let pos = null;
    let adjacency = [];
    let links = [];
    let linkDistance = 0;
    let hubX = 0;
    let hubY = 0;

    const distanceFromHub = node => Math.hypot(pos[node * 3] - hubX, pos[node * 3 + 1] - hubY);
    const walker = createWalker({
      max: 8, every: 520, hopMs: 560, hops: [3, 6], flat: true,
      start: () => 0,
      neighbors: node => adjacency[node] || [],
      // Pulses spread outward from the gold node, like news travelling from it.
      choose: (pulse, candidates) => {
        const here = distanceFromHub(pulse.to);
        const outward = candidates.filter(node => distanceFromHub(node) > here);
        return pick(outward.length ? outward : candidates);
      }
    });

    return {
      setup() {
        count = view.small ? 70 : 120;
        linkDistance = view.small ? 95 : 125;
        // The gold node sits in the left margin beside the card when there is room.
        hubX = view.wide ? view.side / 2 : view.width / 2;
        hubY = view.height * (view.wide ? 0.5 : 0.42);
        base = new Float32Array(count * 6);
        pos = new Float32Array(count * 3);
        for (let i = 1; i < count; i++) {
          let x;
          let y;
          if (i < count * 0.4) {
            // A cluster around the gold node...
            const angle = rand(0, TAU);
            const r = 40 + Math.pow(Math.random(), 1.4) * 260;
            x = hubX + Math.cos(angle) * r;
            y = hubY + Math.sin(angle) * r;
          } else {
            // ...within a network that fills the screen.
            x = rand(-40, view.width + 40);
            y = rand(-40, view.height + 40);
          }
          base.set([x, y, rand(6, 18), rand(6, 18), rand(0.00012, 0.00032), rand(0, TAU)], i * 6);
          pos[i * 3 + 2] = rand(0.25, 1);
        }
        pos[2] = 1;
        walker.reset();
      },
      frame(now, delta) {
        const t = view.still ? 0 : now;
        pos[0] = hubX;
        pos[1] = hubY;
        for (let i = 1; i < count; i++) {
          const b = i * 6;
          pos[i * 3] = base[b] + Math.sin(t * base[b + 4] + base[b + 5]) * base[b + 2];
          pos[i * 3 + 1] = base[b + 1] + Math.cos(t * base[b + 4] * 0.8 + base[b + 5]) * base[b + 3];
        }
        // The points move, so the links are found again every frame (about 7k checks).
        links = [];
        adjacency = Array.from({ length: count }, () => []);
        for (let a = 0; a < count; a++) {
          for (let b = a + 1; b < count; b++) {
            const limit = a === 0 ? linkDistance * 1.6 : linkDistance;
            if (Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1]) < limit) {
              links.push(a, b);
              adjacency[a].push(b);
              adjacency[b].push(a);
            }
          }
        }
        drawGraph(pos, count, links, { lineWidth: 0.7, line: [0.05, 0.3], point: [0.25, 0.9], size: [0.9, 2] });
        if (!view.still) walker.step(now, delta, pos);
        drawBeacon(hubX, hubY, 3.2, view.still ? 0 : (Math.sin(now * 0.002) + 1) / 2);
      }
    };
  }

  function flowScene() {
    let bands = [];
    let particles = [];
    let pos = null;             // heads, then tails
    let links = null;

    function bandY(band, x, t) {
      return band.y + Math.sin(x * band.freq + t * band.drift + band.phase) * band.amp;
    }

    return {
      setup() {
        const bandCount = view.small ? 4 : 5;
        bands = Array.from({ length: bandCount }, (_, i) => ({
          y: view.height * (i + 0.5) / bandCount + rand(-20, 20),
          amp: rand(18, 42),
          freq: rand(0.003, 0.007),
          drift: rand(0.00015, 0.0004),
          phase: rand(0, TAU),
          thickness: rand(10, 24)
        }));
        const n = view.small ? 170 : 340;
        particles = Array.from({ length: n }, () => {
          const offset = rand(-1, 1);
          return {
            band: pick(bands),
            x: rand(-20, view.width + 20),
            speed: rand(18, 42),        // px per second
            offset,
            depth: 1 - Math.abs(offset) * 0.75,
            gold: Math.random() < 0.06
          };
        });
        pos = new Float32Array(n * 2 * 3);
        links = new Uint16Array(n * 2);
        for (let i = 0; i < n; i++) {
          links[i * 2] = i;
          links[i * 2 + 1] = n + i;
        }
      },
      frame(now, delta) {
        const n = particles.length;
        const t = view.still ? 0 : now;
        for (let i = 0; i < n; i++) {
          const p = particles[i];
          p.x += p.speed * delta / 1000;
          if (p.x > view.width + 30) p.x = -30;
          const tailX = p.x - p.speed * 0.9;
          const shift = p.offset * p.band.thickness;
          pos.set([p.x, bandY(p.band, p.x, t) + shift, p.depth], i * 3);
          pos.set([tailX, bandY(p.band, tailX, t) + shift, p.depth], (n + i) * 3);
        }
        drawGraph(pos, n, links, { lineWidth: 0.8, line: [0.04, 0.25], point: [0.2, 0.8], size: [0.8, 1.6] });
        for (let i = 0; i < n; i++) {
          if (!particles[i].gold) continue;
          drawSpark(pos[(n + i) * 3], pos[(n + i) * 3 + 1], pos[i * 3], pos[i * 3 + 1], 0.9);
        }
      }
    };
  }

  function gridScene() {
    const GLOW_MS = 2600;
    let cols = 0;
    let rows = 0;
    let pos = null;
    let links = null;
    let lit = null;             // time each node was last reached

    const neighbors = node => {
      const c = node % cols;
      const r = (node - c) / cols;
      const list = [];
      if (c > 0) list.push(node - 1);
      if (c < cols - 1) list.push(node + 1);
      if (r > 0) list.push(node - cols);
      if (r < rows - 1) list.push(node + cols);
      return list;
    };
    const walker = createWalker({
      max: 10, every: 380, hopMs: 240, hops: [8, 16], flat: true,
      start: () => Math.floor(Math.random() * cols * rows),
      neighbors,
      // Mostly keep going straight, so the paths read like circuit traces.
      choose: (pulse, candidates) => {
        const straight = pulse.to + (pulse.to - pulse.from);
        return pulse.to !== pulse.from && candidates.includes(straight) && Math.random() < 0.65
          ? straight
          : pick(candidates);
      },
      onArrive: (node, now) => {
        lit[node] = now;
      }
    });

    return {
      setup() {
        const spacing = view.small ? 40 : 48;
        cols = Math.ceil(view.width / spacing) + 1;
        rows = Math.ceil(view.height / spacing) + 1;
        const offsetX = (view.width - (cols - 1) * spacing) / 2;
        const offsetY = (view.height - (rows - 1) * spacing) / 2;
        const n = cols * rows;
        pos = new Float32Array(n * 3);
        lit = new Float64Array(n).fill(-Infinity);
        const pairs = [];
        for (let i = 0; i < n; i++) {
          pos.set([offsetX + (i % cols) * spacing, offsetY + Math.floor(i / cols) * spacing, rand(0.3, 0.8)], i * 3);
          for (const other of neighbors(i)) if (other > i) pairs.push(i, other);
        }
        links = Uint16Array.from(pairs);
        walker.reset();
      },
      frame(now, delta) {
        drawGraph(pos, cols * rows, links, { lineWidth: 0.6, line: [0.03, 0.09], point: [0.2, 0.55], size: [1, 1.6] });
        if (view.still) return;
        ctx.fillStyle = view.accent;
        for (let i = 0; i < lit.length; i++) {
          const age = now - lit[i];
          if (age > GLOW_MS) continue;
          const glow = 1 - age / GLOW_MS;
          setAlpha(glow * 0.25);
          ctx.beginPath();
          ctx.arc(pos[i * 3], pos[i * 3 + 1], 5, 0, TAU);
          ctx.fill();
          setAlpha(glow * 0.9);
          ctx.fillRect(pos[i * 3] - 1.5, pos[i * 3 + 1] - 1.5, 3, 3);
        }
        ctx.globalAlpha = 1;
        walker.step(now, delta, pos);
      }
    };
  }

  function linkScene() {
    const SAMPLES = 48;
    const TRAVEL_MS = 2400;
    let ends = [];              // [you, me]
    let arcs = [];              // sampled polylines, x y pairs
    let stars = null;
    let starBase = null;
    let starCount = 0;
    let pulses = [];
    let lastSpawn = 0;
    let arrived = [-Infinity, -Infinity];

    function pointOn(arc, t) {
      const f = Math.max(0, Math.min(1, t)) * (SAMPLES - 1);
      const i = Math.min(SAMPLES - 2, Math.floor(f));
      const k = f - i;
      return [lerp(arc[i * 2], arc[i * 2 + 2], k), lerp(arc[i * 2 + 1], arc[i * 2 + 3], k)];
    }

    return {
      setup() {
        // "You" and "me": left and right of the card when there is room, else top and bottom.
        ends = view.wide
          ? [[view.side / 2, view.height * 0.5], [view.width - view.side / 2, view.height * 0.5]]
          : [[view.width / 2, Math.max(110, view.height * 0.15)], [view.width / 2, view.height * 0.9]];
        const [[ax, ay], [bx, by]] = ends;
        const length = Math.hypot(bx - ax, by - ay);
        const normalX = -(by - ay) / length;
        const normalY = (bx - ax) / length;
        arcs = [];
        for (let k = -3; k <= 3; k++) {
          const bend = (k * 0.06 + rand(-0.01, 0.01)) * length;
          const cx = (ax + bx) / 2 + normalX * bend * 2;
          const cy = (ay + by) / 2 + normalY * bend * 2;
          const arc = new Float32Array(SAMPLES * 2);
          for (let s = 0; s < SAMPLES; s++) {
            const t = s / (SAMPLES - 1);
            arc[s * 2] = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * cx + t * t * bx;
            arc[s * 2 + 1] = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * cy + t * t * by;
          }
          arcs.push(arc);
        }
        starCount = view.small ? 50 : 90;
        stars = new Float32Array(starCount * 3);
        starBase = Array.from({ length: starCount }, () => [rand(0, TAU), rand(0.0004, 0.0012)]);
        for (let i = 0; i < starCount; i++) {
          stars[i * 3] = rand(0, view.width);
          stars[i * 3 + 1] = rand(0, view.height);
        }
        pulses = [];
      },
      frame(now, delta) {
        for (let i = 0; i < starCount; i++) {
          stars[i * 3 + 2] = view.still ? 0.4 : (Math.sin(now * starBase[i][1] + starBase[i][0]) + 1) / 2;
        }
        drawGraph(stars, starCount, null, { point: [0.05, 0.35], size: [0.8, 1.6] });

        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 0.8;
        arcs.forEach((arc, index) => {
          setAlpha(index === 3 ? 0.22 : 0.12);
          ctx.beginPath();
          ctx.moveTo(arc[0], arc[1]);
          for (let s = 1; s < SAMPLES; s++) ctx.lineTo(arc[s * 2], arc[s * 2 + 1]);
          ctx.stroke();
        });
        ctx.globalAlpha = 1;

        if (!view.still) {
          if (now - lastSpawn > 420 && pulses.length < 10) {
            lastSpawn = now;
            pulses.push({ arc: pick(arcs), forward: Math.random() < 0.5, t: 0 });
          }
          pulses = pulses.filter(pulse => {
            pulse.t += delta / TRAVEL_MS;
            if (pulse.t >= 1) {
              arrived[pulse.forward ? 1 : 0] = now;
              return false;
            }
            const along = pulse.forward ? pulse.t : 1 - pulse.t;
            const behind = pulse.forward ? pulse.t - 0.06 : 1 - pulse.t + 0.06;
            const [x, y] = pointOn(pulse.arc, along);
            const [x0, y0] = pointOn(pulse.arc, behind);
            drawSpark(x0, y0, x, y, 0.95);
            return true;
          });
        }

        ends.forEach(([x, y], i) => {
          const flash = view.still ? 0 : Math.max(0, 1 - (now - arrived[i]) / 600);
          drawBeacon(x, y, 3.4, flash);
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Runner

  const SCENES = { globe: globeScene, self: selfScene, flow: flowScene, grid: gridScene, link: linkScene };
  const INTENSITY = { globe: 1, self: 0.8, flow: 0.75, grid: 0.75, link: 0.9 };
  const name = Object.prototype.hasOwnProperty.call(SCENES, canvas.dataset.scene) ? canvas.dataset.scene : 'globe';
  const scene = SCENES[name]();
  view.intensity = INTENSITY[name];

  // Read by js/console.js. isStill() tells the commands that motion is turned off.
  window.portfolioBg = {
    scene: name,
    controls: scene.controls || null,
    isStill: () => motion.matches
  };

  let frame = 0;
  let previous = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.side = Math.max(0, (view.width - Math.min(CARD_WIDTH, view.width - 40)) / 2);
    view.wide = view.side >= MIN_SIDE;
    view.small = view.width < 600;
    view.accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || view.accent;
    scene.setup();
  }

  function render(now) {
    const delta = previous ? Math.min(now - previous, 64) : 16;
    previous = now;
    ctx.clearRect(0, 0, view.width, view.height);
    scene.frame(now, delta);
    frame = requestAnimationFrame(render);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }

  function start() {
    stop();
    view.still = motion.matches;
    if (view.still) {
      ctx.clearRect(0, 0, view.width, view.height);
      scene.frame(0, 0);
    } else if (!document.hidden) {
      frame = requestAnimationFrame(render);
    }
  }

  function init() {
    resize();
    canvas.classList.add('is-ready');
    start();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        start();
      }, 150);
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    motion.addEventListener('change', start);
  }

  // Start after the page itself has finished loading, so the content paints first.
  function schedule() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(init, { timeout: 1500 });
    } else {
      setTimeout(init, 200);
    }
  }

  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }
})();
