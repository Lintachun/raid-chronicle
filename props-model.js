function buildPropModels(THREE) {
  'use strict';

  const tau = 2 * Math.PI;
  const shadow = 0x1a2034, iron = 0x39425e, steel = 0x556582, edge = 0x8593ab;
  const bronze = 0x9b714b, gold = 0xe4b966, slate = 0x4a536b;
  const violet = 0x3b2a5c, crimson = 0xff3358;
  const lit = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const palette = new Map();

  function sequence(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // 正面為 +Z，x 為沿圓周切線的偏移。
  function polar(angle, radius, y, x = 0) {
    const s = Math.sin(angle), c = Math.cos(angle);
    return [radius * s + x * c, y, radius * c - x * s];
  }

  // 同材質的切面共用一個網格，三角形各自保留顏色與法線。
  function batch() {
    const positions = [], colors = [];

    function triangle(a, b, c, hex) {
      positions.push(...a, ...b, ...c);
      if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex));
      const v = palette.get(hex);
      for (let i = 0; i < 3; i++) colors.push(v.r, v.g, v.b);
    }

    function quad(a, b, c, d, hex) {
      triangle(a, b, c, hex);
      triangle(a, c, d, hex);
    }

    function cap(points, hex, bottom = false) {
      for (let i = 1; i < points.length - 1; i++) {
        if (bottom) triangle(points[0], points[i + 1], points[i], hex);
        else triangle(points[0], points[i], points[i + 1], hex);
      }
    }

    function fan(points, tip, hex, bottom = false) {
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        triangle(bottom ? b : a, bottom ? a : b, tip, Array.isArray(hex) ? hex[i] : hex);
      }
    }

    function join(lower, upper, hex) {
      for (let i = 0; i < lower.length; i++) {
        const j = (i + 1) % lower.length;
        quad(lower[i], lower[j], upper[j], upper[i], Array.isArray(hex) ? hex[i] : hex);
      }
    }

    // 剖面依序給高度、半徑及與前一圈之間的面色。at 可改變旋轉軸。
    function turn(sides, rows, offset = 0, at = polar) {
      let ring;
      for (const [y, radius, color] of rows) {
        const next = Array.from({ length: sides }, (_, i) =>
          at(offset + i * tau / sides, radius, y));
        if (ring) join(ring, next, color);
        else if (color !== undefined) cap(next, color, true);
        ring = next;
      }
      return ring;
    }

    function add(group, name, material = lit) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      group.add(mesh);
    }

    return { quad, cap, fan, join, turn, add };
  }

  function boss() {
    const group = new THREE.Group();
    group.name = '星蝕守衛';
    const b = batch(), light = batch();

    // 紫晶核心的赤道留出一道光縫，轉到背面也能看見。
    const facets = Array.from({ length: 16 }, (_, i) => i % 2 ? violet : 0x563b80);
    b.turn(16, [
      [-0.54, 0.19, shadow], [-0.41, 0.38, violet], [-0.23, 0.507, facets],
      [-0.075, 0.551, violet], [-0.025, 0.56, bronze], [-0.025, 0.532, shadow]
    ]);
    light.turn(16, [[-0.025, 0.532], [0.025, 0.532, crimson]]);
    b.cap(b.turn(16, [
      [0.025, 0.532], [0.025, 0.56, shadow], [0.075, 0.551, gold],
      [0.23, 0.507, facets], [0.41, 0.38, 0x664694], [0.54, 0.19, violet]
    ]), iron);

    // 每道肋骨外懸一片有中脊的弧甲，兩者間保留透空的弧縫。
    function armor(angle, rows) {
      let ring;
      for (const [y, inner, outer, width, color] of rows) {
        const p = (r, x) => polar(angle, r, y, x * width);
        const bevel = (outer - inner) * 0.38;
        const next = [p(outer - bevel, -1), p(outer, 0), p(outer - bevel, 1),
          p(inner, 0.7), p(inner, -0.7)];
        if (ring) b.join(ring, next, color);
        else b.cap(next, bronze, true);
        ring = next;
      }
      b.cap(ring, gold);
    }

    for (const step of [1, 2, 4, 5]) {
      const angle = step * tau / 6;
      const rib = [steel, slate, shadow, shadow, iron];
      armor(angle, [
        [-0.59, 0.12, 0.24, 0.063], [-0.4, 0.356, 0.486, 0.108, rib],
        [-0.18, 0.487, 0.594, 0.078, rib], [0, 0.523, 0.643, 0.125, bronze],
        [0.18, 0.487, 0.594, 0.078, gold], [0.4, 0.356, 0.486, 0.108, rib],
        [0.59, 0.12, 0.24, 0.063, rib]
      ]);
      armor(angle, [
        [-0.654, 0.536, 0.561, 0.012], [-0.48, 0.645, 0.724, 0.055, bronze],
        [-0.18, 0.773, 0.894, 0.121, [iron, steel, bronze, violet, gold]],
        [0.115, 0.818, 0.971, 0.184, [steel, edge, bronze, violet, gold]],
        [0.192, 0.801, 0.946, 0.164, [gold, bronze, gold, bronze, gold]],
        [0.372, 0.747, 0.874, 0.102, [0x634997, violet, slate, iron, steel]],
        [0.50, 0.727, 0.818, 0.068, [iron, slate, steel, shadow, edge]],
        [0.659, 0.709, 0.724, 0.008, gold]
      ]);
    }

    // 中軸上下兩端收成菱錐，銅箍壓住四道肋骨。
    const foot = b.turn(8, [[-0.681, 0.158]]);
    b.fan(foot, [0, -0.963, 0], [bronze, gold, bronze, gold, bronze, gold, bronze, gold], true);
    b.turn(8, [
      [-0.681, 0.158], [-0.624, 0.242, iron], [-0.565, 0.242, gold],
      [-0.49, 0.183, bronze]
    ]);
    const crown = b.turn(8, [
      [0.49, 0.183], [0.565, 0.242, bronze], [0.624, 0.242, gold],
      [0.695, 0.138, steel], [0.748, 0.16, bronze], [0.789, 0.16, gold]
    ]);
    b.fan(crown, [0, 0.963, 0], 0xffda87);

    // 鏡座沿 +Z 軸旋成。紅色虹膜向前隆起，中央留一道深色直瞳。
    function lens(a, r, z) {
      return [Math.sin(a) * r, -Math.cos(a) * r, z];
    }
    b.turn(12, [
      [0.33, 0.31], [0.47, 0.378, iron], [0.535, 0.378, steel],
      [0.59, 0.321, bronze], [0.594, 0.276, gold], [0.563, 0.244, shadow],
      [0.581, 0.205, 0x0b1021]
    ], 0, lens);
    const iris = light.turn(12, [[0.581, 0.205], [0.625, 0.18, 0xbd123b]], 0, lens);
    const pupil = iris.map(([x, y]) => [x * 0.28, y * 0.81, 0.692]);
    light.join(iris, pupil, [0xff795b, crimson, crimson, 0xff4762, 0xff6780, 0xffb795,
      0xff6780, crimson, crimson, crimson, 0xff4762, 0xff795b]);
    b.cap(pupil, 0x100c22);
    const back = b.turn(8, [
      [0.33, 0.3], [0.49, 0.363, iron], [0.546, 0.301, steel],
      [0.582, 0.28, gold], [0.582, 0.22, bronze], [0.555, 0.197, shadow]
    ], 0, (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, -z]);
    b.fan(back, [0, 0, -0.692], [0x815fb8, violet, 0x593884, violet,
      0x593884, violet, 0x815fb8, 0xa083c5]);

    b.add(group, '懸甲與紫晶核心');
    light.add(group, '虹膜與赤道光帶', glow);
    return group;
  }

  function trophy(rank) {
    const group = new THREE.Group();
    group.name = '第 ' + rank + ' 名獎盃';
    const [metal, bright, shade] = [
      [0xffe14a, 0xffefa1, 0xc88530],
      [0xc9d2e3, 0xf1f8ff, 0x7f91af],
      [0xb07a4f, 0xe4ac76, 0x814a32]
    ][rank - 1];
    const base = batch(), cup = batch();
    const phase = Math.PI / 12;
    const flutes = Array.from({ length: 12 }, (_, i) => i % 2 ? metal : bright);
    base.turn(8, [[0, 0.212, shadow], [0.034, 0.212, steel]], Math.PI / 8);
    cup.turn(8, [[0.034, 0.212], [0.056, 0.194, metal]], Math.PI / 8);
    const foot = base.turn(8, [
      [0.056, 0.194], [0.064, 0.187, slate],
      [0.14, 0.187, shadow], [0.164, 0.163, iron]
    ], Math.PI / 8);
    base.cap(foot, slate);

    // 杯耳沿高度改變內外輪廓，耳孔從正反兩側都能看穿。
    function handle(angle, rows) {
      let ring;
      for (const [y, inner, outer, w] of rows) {
        const p = (r, x) => polar(angle, r, y, x);
        const next = [p(inner, -w), p(outer, -w), p(outer, w), p(inner, w)];
        if (ring) cup.join(ring, next, [metal, bright, metal, shade]);
        else cup.cap(next, shade, true);
        ring = next;
      }
      cup.cap(ring, bright);
    }

    const stem = rank === 1 ? 0.39 : rank === 2 ? 0.318 : 0.266;
    cup.turn(12, [
      [0.162, 0.14], [0.19, 0.14, metal], [0.21, 0.097, bright],
      [0.235, 0.052, shade], [stem, 0.062, metal], [stem + 0.045, 0.127, shade]
    ], phase);

    if (rank === 1) {
      cup.turn(8, [[0.259, 0.051], [0.3, 0.099, shade], [0.34, 0.054, bright]]);
      for (const a of [tau / 4, -tau / 4]) {
        handle(a, [
          [0.457, 0.115, 0.157, 0.032], [0.549, 0.217, 0.291, 0.039],
          [0.729, 0.337, 0.406, 0.043], [0.746, 0.232, 0.407, 0.044],
          [0.817, 0.231, 0.396, 0.043], [0.924, 0.39, 0.403, 0.012]
        ]);
      }
      const lip = cup.turn(12, [
        [0.435, 0.127], [0.545, 0.212, flutes], [0.775, 0.266, metal],
        [0.802, 0.282, shade], [0.842, 0.282, bright]
      ], phase);
      // 冠口的尖齒與內壁同時收邊，從高處仍能看見杯腹。
      const peaks = lip.map(([x, y, z], i) => [x, i % 2 ? 0.984 : 0.853, z]);
      const inner = peaks.map(([x, y, z]) => [0.86 * x, y, 0.86 * z]);
      cup.join(lip, peaks, metal);
      cup.join(peaks, inner, bright);
      const floor = cup.turn(12, [[0.575, 0.17]], phase);
      cup.join(inner, floor, shade);
      cup.cap(floor, gold);
    } else if (rank === 2) {
      for (const a of [tau / 4, -tau / 4]) {
        handle(a, [
          [0.438, 0.13, 0.186, 0.035], [0.512, 0.265, 0.324, 0.035],
          [0.657, 0.274, 0.335, 0.035], [0.665, 0.205, 0.335, 0.035],
          [0.719, 0.217, 0.313, 0.035]
        ]);
      }
      cup.cap(cup.turn(12, [
        [0.363, 0.127], [0.455, 0.175, flutes], [0.706, 0.235, metal],
        [0.755, 0.269, shade], [0.825, 0.269, metal], [0.825, 0.226, bright],
        [0.744, 0.207, shade], [0.467, 0.144, shade]
      ], phase), steel);
    } else {
      cup.cap(cup.turn(12, [
        [0.311, 0.127], [0.372, 0.211, flutes], [0.543, 0.282, metal],
        [0.578, 0.27, shade], [0.603, 0.294, bright], [0.657, 0.294, metal],
        [0.657, 0.248, bright], [0.539, 0.236, shade], [0.395, 0.176, shade]
      ], phase), metal);
    }

    // 杯腹前後各嵌一枚與塔身呼應的菱形徽章。
    const [y, r, w, h, slope] = [
      [0.66, 0.239, 0.072, 0.1, 0.235], [0.58, 0.205, 0.058, 0.082, 0.239],
      [0.457, 0.246, 0.053, 0.065, 0.415]
    ][rank - 1];
    for (const a of [0, Math.PI]) {
      const p = (x, dy) => polar(a, (r + dy * slope) * Math.cos(phase) - 0.002, y + dy, x);
      const badge = [p(0, -h), p(w, 0), p(0, h), p(-w, 0)];
      base.fan(badge, polar(a, r + 0.028, y), [shadow, iron, slate, iron]);
    }

    // 底座和獎盃分開保留底色，讓沒有場景光源的頒獎台也能顯示名次。
    const stone = lit.clone(), alloy = lit.clone();
    stone.emissive.setHex(0x161b2b);
    alloy.emissive.setHex(metal);
    alloy.emissiveIntensity = 0.4;
    base.add(group, '玄鐵底座與徽章', stone);
    cup.add(group, '獎盃', alloy);
    return group;
  }

  function makeCliff(b, rand) {
    const pick = colors => colors[Math.floor(rand() * colors.length)];
    const rock = [0x303950, 0x434961, 0x3a4055, 0x535970, 0x272d41, 0x606378];
    const moss = [0x5f9a54, 0x72a65b, 0x558b56, 0x8ba956];
    const grass = pick(moss);
    const sides = 11 + Math.floor(rand() * 5);
    const phase = rand() * tau;
    const rim = Array.from({ length: sides }, (_, i) => {
      const a = phase + (i + rand() * 0.39) * tau / sides;
      return polar(a, i % 4 ? 1.15 + rand() * 0.19 : 1.35, 0);
    });
    const ring = (scale, y, spread) => rim.map(([x, , z]) =>
      [x * scale, y - rand() * spread, z * scale]);
    const turf = ring(0.956, 0, 0), lip = ring(1, -0.055, 0.045);
    const soil = ring(0.976, -0.14, 0.111), ledge = ring(0.946, -0.29, 0.095);
    const colors = () => rim.map(() => pick(rock));
    b.fan(turf, [0.1, 0, -0.18], turf.map((p, i) => i % 3 ? grass : pick(moss)));
    b.join(lip, turf, turf.map(() => pick(moss)));
    b.join(soil, lip, turf.map(() => pick([0x386744, 0x427b49, 0x4a8143])));
    b.join(ledge, soil, turf.map(() => pick([0x645249, 0x594446, 0x775b49])));

    // 中央岩錐封住草皮底部。外側岩束向內傾，斷口與尖端各自錯開。
    const shoulder = ring(0.706, -0.494, 0.28), end = ring(0.34, -1.17, 0.38);
    b.join(shoulder, ledge, colors());
    b.join(end, shoulder, colors());
    b.fan(end, [rand() * 0.46 - 0.23, -2.13 - rand() * 0.14, rand() * 0.38 - 0.19],
      colors(), true);

    function shard(a, distance, width, depth) {
      const [x, , z] = polar(a, distance, 0);
      const dx = -x * 0.31 + (rand() - 0.5) * 0.23;
      const dz = -z * 0.31 + (rand() - 0.5) * 0.23;
      const start = tau * rand();
      function section(t, scale) {
        return Array.from({ length: 6 }, (_, i) => {
          const angle = start + (i + rand() * 0.31) * tau / 6;
          const r = width * scale * (0.75 + rand() * 0.25);
          return [x + dx * t + Math.sin(angle) * r,
            -0.28 - depth * t * (0.86 + rand() * 0.27), z + dz * t + Math.cos(angle) * r];
        });
      }
      const root = section(0, 0.65), ridge = section(0.27, 1), neck = section(0.69, 0.51);
      b.fan(root, [x, -0.23, z], slate);
      b.join(ridge, root, ridge.map(() => pick(rock)));
      b.join(neck, ridge, neck.map(() => pick(rock)));
      b.fan(neck, [x + dx, -0.28 - depth, z + dz], neck.map(() => pick(rock)), true);
    }
    for (let i = 0; i < sides; i++) {
      const a = phase + (i + rand() * 0.44) * tau / sides;
      shard(a, 0.802, 0.345 + 0.075 * rand(), 1.02 + 0.68 * rand());
      shard(a + Math.PI / sides, 0.944, 0.207 + 0.057 * rand(), 0.46 + 0.74 * rand());
    }
  }

  function makeGrove(b, rand, count) {
    // 雙樹分列左右，密林則交錯排列前後兩排樹冠。
    const start = tau * (count === 2 ? 0.16 + rand() * 0.11 : rand());
    for (let i = 0; i < count; i++) {
      const angle = start + (i + rand() * 0.22) * tau / count - (count === 5 ? 0.36 : 0);
      const [x, , z] = polar(angle, i ? 0.53 + 0.22 * rand() : 0.32, 0);
      const height = i ? 0.61 + 0.39 * rand() : 1.08 + 0.19 * rand();
      const width = height * (0.255 + 0.057 * rand());
      const phase = rand() * tau;
      const at = (a, r, y) => [x + r * Math.sin(a), height * y, z + r * Math.cos(a)];
      b.turn(5, [[0, width * 0.17], [0.32, width * 0.13, 0x67453a]], phase, at);
      // 樹冠分層交錯，向上的新葉逐層變亮。
      const leaves = rand() < 0.5 ? [0x1b5146, 0x2a7257, 0x60a671] :
        [0x204a48, 0x28665e, 0x4a9584];
      for (let j = 0; j < 3; j++) {
        const y = 0.16 + j * 0.2, r = width * (1 - 0.19 * j);
        const skirt = b.turn(7, [[y, r * 0.78, 0x193f3b], [y + 0.047, r, leaves[j]]],
          phase + j * 0.44, at);
        b.fan(skirt, at(0, 0, y + 0.44), leaves[j]);
      }
    }
  }

  function makeRuin(b, rand, tall) {
    const sides = tall ? 8 : 10, pitch = tau / sides;
    const radius = tall ? 0.439 : 0.527;
    const height = tall ? 1.036 : 0.876;
    const offset = (tall ? -2.14 : 0.7) + (rand() - 0.5) * 0.75;
    const stone = [0x74798a, 0x636d80, 0x59657c];
    const floor = b.turn(sides, [
      [0, radius + 0.109], [0.115, radius + 0.109, iron],
      [0.166, radius + 0.07, steel], [0.223, radius + 0.07, bronze],
      [0.246, radius, edge]
    ], offset - pitch / 2);
    b.cap(floor, shadow);

    // 塌牆沿斜面斷開，完整的牆段保留內壁、凹窗與殘存的城垛。
    for (let i = 0; i < sides; i++) {
      const angle = offset + i * pitch;
      const gap = Math.min(i, sides - i);
      const broken = gap <= (tall ? 1 : 2);
      const h = broken ? 0.302 + gap * 0.146 + rand() * 0.09 : height;
      const r = radius * Math.cos(pitch / 2), w = radius * Math.sin(pitch / 2);
      const p = (x, y, d = 0) => polar(angle, r - d, y, w * x);
      function row(y, overhang, slope = 0, span = 1) {
        const k = span * (1 + overhang / r), back = span * (1 - 0.122 / r);
        return [p(-k, y - slope, -overhang), p(k, y + slope, -overhang),
          p(back, y + slope, 0.122), p(-back, y - slope, 0.122)];
      }
      const low = row(0.246, 0), top = row(h, 0, broken ? (rand() - 0.5) * 0.109 : 0);
      const color = stone[i % 3];
      if (broken) {
        b.join(low, top, [color, slate, iron, steel]);
        b.cap(top, edge);
        continue;
      }
      for (let j = 1; j <= 3; j++) {
        const k = (j + 1) % 4;
        b.quad(low[j], low[k], top[k], top[j], iron);
      }
      const opening = (x, y, d) => [p(-x, h - 0.248 - y, d), p(x, h - 0.248 - y, d),
        p(x, h - 0.248 + y, d), p(-x, h - 0.248 + y, d)];
      const mouth = opening(0.309, 0.149, 0), slit = opening(0.239, 0.124, 0.071);
      b.join([low[0], low[1], top[1], top[0]], mouth, color);
      b.join(mouth, slit, [edge, slate, shadow, iron]);
      b.cap(slit, 0x101427);
      const eave = row(h + 0.045, 0.058), walk = row(h + 0.108, 0.058);
      b.join(top, eave, bronze);
      b.join(eave, walk, steel);
      b.cap(walk, edge);
      if (rand() < 0.77) {
        const merlon = row(h + 0.197 + rand() * 0.044, 0.055, 0.016, 0.55);
        b.join(row(h + 0.108, 0.055, 0, 0.55), merlon, slate);
        b.cap(merlon, edge);
      }
    }
  }

  function isle(seed) {
    const group = new THREE.Group();
    const b = batch();
    const rand = sequence(Math.imul(seed, 0x846ca68b));
    const variant = (seed % 6 + 6) % 6;
    makeCliff(b, rand);
    if (variant < 2) makeRuin(b, rand, variant === 1);
    else makeGrove(b, rand, variant);

    const count = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const [x, , z] = polar((i + rand() * 0.55) * tau / count, 0.84 + rand() * 0.12, 0);
      const width = 0.061 + rand() * 0.108;
      const at = (a, r, y) => [x + r * Math.sin(a), y, z + r * Math.cos(a)];
      const rock = b.turn(5, [[-0.03, width], [width * 0.52, width * 0.79, slate]], i, at);
      b.fan(rock, [x + 0.031, width * 0.88, z], steel);
    }
    group.name = variant < 2 ? '斷塔浮島' : '松林浮島';
    b.add(group, '草坡與懸岩');
    return group;
  }

  return { boss, trophy, isle };
}
