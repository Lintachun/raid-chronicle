function buildTowerModel(THREE, opts) {
  'use strict';

  const group = new THREE.Group();
  const base = new THREE.Group();
  const floors = [];
  const n = opts.floors.length;
  const step = opts.step;
  const thickness = step * 0.89;
  const tau = 2 * Math.PI;
  const rimColors = { clear: 0xffe14a, escape: 0xff3358, none: 0x6f7896 };
  const shadow = 0x1a2034, iron = 0x39425e, steel = 0x556582, edge = 0x8593ab;
  const bronze = 0x9b714b, gold = 0xe4b966, slate = 0x4a536b;
  const lit = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  const dull = lit.clone();
  // 在線性色彩空間調暗整層，主牆的 0x39425e 會接近 0x262c40。
  dull.color.setHex(0xaeb0b3);
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const palette = new Map();

  // 窗燈與懸岩各用獨立的序列，調整層數不會改變岩盤。
  function sequence(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // 以正 Z 軸為零度，沿切線向右偏移 x。牆面、扶壁與棧橋共用此座標系。
  function polar(angle, radius, y, x = 0) {
    const s = Math.sin(angle), c = Math.cos(angle);
    return [radius * s + x * c, y, radius * c - x * s];
  }

  // 將同一部件的各色切面合成一份幾何，保留每個三角形的獨立法線。
  function batch() {
    const positions = [], colors = [];

    function triangle(a, b, c, hex) {
      positions.push(...a, ...b, ...c);
      if (hex === undefined) return;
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

    function join(lower, upper, hex) {
      for (let i = 0; i < lower.length; i++) {
        const j = (i + 1) % lower.length;
        quad(lower[i], lower[j], upper[j], upper[i], Array.isArray(hex) ? hex[i] : hex);
      }
    }

    // 旋轉剖面的各列依次為高度、半徑、與前一列之間的面色。
    function turn(sides, rows, offset = 0) {
      let ring;
      for (const [y, radius, color] of rows) {
        const next = Array.from({ length: sides }, (_, i) =>
          polar(offset + i * tau / sides, radius, y));
        if (ring) join(ring, next, color);
        else if (color !== undefined) cap(next, color, true);
        ring = next;
      }
      return ring;
    }

    // 削去外側兩角的支柱。每列指定高度、外緣、半寬及面色。
    function pier(angle, back, rows, shift = 0) {
      let last;
      for (const [y, front, width, color] of rows) {
        const cut = Math.min(width * 0.36, (front - back) * 0.45);
        const p = (r, x) => polar(angle, r, y, x + shift);
        const next = [
          p(front, cut - width), p(front, width - cut),
          p(front - cut, width), p(back, width),
          p(back, -width), p(front - cut, -width)
        ];
        if (last) join(last, next, color);
        else cap(next, color, true);
        last = next;
      }
      cap(last, rows[rows.length - 1][3]);
    }

    // 菱形銅飾的中央凸起，四面可分別接光。
    function boss(angle, front, y, w, h, rise, slope = 0) {
      const tip = polar(angle, front + rise, y);
      const corners = [polar(angle, front - slope * h, y - h), polar(angle, front, y, w),
        polar(angle, front + slope * h, y + h), polar(angle, front, y, -w)];
      for (let i = 0; i < 4; i++) {
        triangle(corners[i], corners[(i + 1) % 4], tip, i < 2 ? bronze : gold);
      }
    }

    function finish() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      if (colors.length) {
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
      }
      return geometry;
    }

    return { triangle, quad, cap, join, turn, pier, boss, finish };
  }

  function add(parent, name, geometry, material, radius = 1, height = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.scale.set(radius, height, radius);
    parent.add(mesh);
    return mesh;
  }

  function radiusAt(i) {
    const t = n > 1 ? i / (n - 1) : 0;
    return 1.25 + 2.55 * Math.pow(1 - Math.pow(t, 2.3), 0.72);
  }

  // 一般樓層共用單位半徑的基座。光帶剛好填滿上下兩道斜邊之間的空隙。
  const bandHeight = 0.078;
  function makeFoot(sides) {
    const b = batch();
    b.turn(sides, [[0, 1, shadow], [0.062, 1.01, slate]]);
    b.turn(sides, [
      [0.062 + bandHeight, 1.01], [0.174, 1.012, iron], [0.21, 0.986, steel]
    ]);
    return b.finish();
  }

  function makeRim(sides) {
    const b = batch();
    b.turn(sides, [[0, 1], [1, 1]]);
    return b.finish();
  }

  // 每五層放寬一圈步道。大型角樓與獨立的小燈柱交錯，露出後方的窗列。
  function makeGallery(b, sides, radius, outer, first) {
    b.turn(sides, [
      [0, radius, shadow], [0.066, outer - 0.052, shadow], [0.11, outer, bronze]
    ]);
    b.turn(sides, [
      [0.11 + bandHeight, outer], [0.23, outer + 0.015, slate],
      [0.258, outer - 0.016, gold], [0.258, radius * 0.986, steel]
    ]);

    for (let j = 0; j < sides; j += 3) {
      const angle = (j + first) * tau / sides;
      if (j % 6 === 0) {
        b.pier(angle, radius - 0.06, [
          [0.204, outer + 0.026, 0.152, shadow],
          [0.35, outer + 0.026, 0.152, bronze],
          [0.72, outer - 0.026, 0.097, steel],
          [0.79, outer + 0.012, 0.129, iron],
          [0.88, outer + 0.012, 0.129, bronze],
          [0.99, outer - 0.059, 0.08, 0xc8a276]
        ]);
        b.boss(angle, outer, 0.53, 0.052, 0.13, 0.045, -0.14);
      } else {
        b.pier(angle, outer - 0.206, [
          [0.25, outer - 0.035, 0.091, shadow],
          [0.44, outer - 0.059, 0.066, iron],
          [0.59, outer - 0.059, 0.066, 0xffcb7d],
          [0.666, outer - 0.095, 0.036, bronze]
        ]);
      }
    }
  }

  function makeWall(index, profile) {
    const { sides, radius, next, shoulder, gallery, bandRadius } = profile;
    const b = batch();
    const pitch = tau / sides;
    const first = Math.floor(index / 5) % 3;
    const rand = sequence(3011 + index * 7919);
    const foot = gallery ? 0.258 : 0.21;
    const head = 0.855;
    const mid = (foot + head) / 2;
    const lip = shoulder + (index % 2 ? 0.038 : 0.064);
    // 上下窗列與扶壁沿同一條斜線收窄，直到屋簷下緣。
    const wall = y => 0.986 * (radius + (shoulder - radius) * (y - foot) / (head - foot));
    if (gallery) makeGallery(b, sides, radius, bandRadius, first);
    b.turn(sides, [
      [mid - 0.034, wall(mid - 0.034)], [mid - 0.012, wall(mid) + 0.046, shadow],
      [mid + 0.012, wall(mid) + 0.046, slate], [mid + 0.034, wall(mid + 0.034), steel]
    ]);
    const roof = [
      [head, wall(head)], [0.91, lip, shadow], [0.967, lip, gallery ? bronze : slate],
      [1, lip - 0.019, gallery ? 0xc4a478 : steel]
    ];
    const span = shoulder - next;
    if (span > 0.12) {
      const paving = Array.from({ length: sides }, (_, j) => j % 6 === 0 ? slate : iron);
      roof.push([1, shoulder - span * 0.12, slate], [0.95, shoulder - span * 0.16, shadow],
        [0.95, next + span * 0.22, paving], [1, next + span * 0.18, steel],
        [1, next + span * 0.13, bronze]);
    }
    b.cap(b.turn(sides, roof), iron);

    const cos = Math.cos(pitch / 2), sin = Math.sin(pitch / 2);
    function bay(angle, low, high, color) {
      const at = (x, y, depth = 0) => polar(angle, wall(y) * cos - depth, y, wall(y) * sin * x);
      const panel = (w, bottom, top, d) => [
        at(-w, bottom, d), at(w, bottom, d), at(w, top, d), at(-w, top, d)
      ];
      const y = (low + high) / 2;
      const face = panel(1, low, high, 0);
      const mouth = panel(0.204, y - 0.10, y + 0.10, 0);
      const slit = panel(0.133, y - 0.075, y + 0.08, 0.026);
      b.join(face, mouth, color);
      b.join(mouth, slit, [steel, shadow, shadow, 0x27324a]);
      b.cap(slit, rand() < 0.105 ? 0xffc57a : 0x0b1021);
    }

    // 每三個窗間設一道折面扶壁，底寬頂窄。背面嵌入牆內。
    function rib(angle) {
      const width = Math.min(0.098, wall(head) * sin * 0.48);
      function row(y, r, w, reach) {
        return [polar(angle, r - 0.024, y, -w), polar(angle, r + reach, y, -w * 0.57),
          polar(angle, r + reach, y, w * 0.57), polar(angle, r - 0.024, y, w)];
      }
      const lower = row(foot, wall(foot), width, 0.157);
      const neck = row(head, wall(head), width * 0.61, 0.105);
      const top = row(0.944, shoulder, width * 0.87, 0.108);
      b.cap(lower, shadow, true);
      for (let k = 0; k < 3; k++) {
        b.quad(lower[k], lower[k + 1], neck[k + 1], neck[k], k === 1 ? steel : slate);
        b.quad(neck[k], neck[k + 1], top[k + 1], top[k], gallery ? bronze : iron);
      }
      b.cap(top, gallery ? gold : edge);
    }

    for (let j = 0; j < sides; j++) {
      const angle = (j + 0.5) * pitch;
      const accent = j % 3 === (first + 1) % 3;
      bay(angle, foot, mid - 0.034, accent ? 0x333c56 : iron);
      bay(angle, mid + 0.034, head, accent ? steel : 0x424e6a);
      if (j % 3 === first) rib(j * pitch);
    }
    return b.finish();
  }

  const feet = new Map(), bands = new Map();
  const galleryHull = n >= 5 ? new THREE.CylinderGeometry(1, 1, 1, 24) : null;
  for (let i = 0; i < n; i++) {
    const radius = radiusAt(i);
    const next = i + 1 < n ? radiusAt(i + 1) : radius;
    // 通常直接接到下一層。層數少、半徑差過大時，餘寬留作屋頂露台。
    const shoulder = Math.max(next, radius - 0.5);
    const sides = radius > 3.1 ? 48 : radius > 2.2 ? 36 : 24;
    const gallery = (i + 1) % 5 === 0;
    const bandRadius = gallery ? radius + 0.393 : radius * 1.01;
    const state = opts.floors[i].state;
    const metal = state === 'none' ? dull : lit;
    const tier = new THREE.Group();
    tier.name = '塔層 ' + (i + 1);
    tier.position.y = i * step;
    group.add(tier);

    if (!gallery) {
      if (!feet.has(sides)) feet.set(sides, makeFoot(sides));
      add(tier, '下緣護甲', feet.get(sides), metal, radius, thickness);
    }
    const body = makeWall(i, { sides, radius, next, shoulder, gallery, bandRadius });
    add(tier, gallery ? '環牆與衛廊' : '環牆', body, metal, 1, thickness);
    if (!bands.has(sides)) bands.set(sides, makeRim(sides));
    const rim = add(tier, '狀態光帶', bands.get(sides), new THREE.MeshBasicMaterial({
      color: rimColors[state], toneMapped: false
    }), bandRadius, thickness * bandHeight);
    rim.position.y = thickness * (gallery ? 0.11 : 0.062);

    const hull = gallery ? galleryHull : new THREE.CylinderGeometry(shoulder + 0.09, radius + 0.115, 1, 24);
    const pick = add(tier, '點選範圍', hull, hidden, gallery ? radius + 0.43 : 1, thickness);
    pick.position.y = thickness / 2;
    floors.push({ group: tier, pick, rim, radius });
  }

  // 觀測台的寬度隨屋面調整，高度以世界單位固定，不受樓層間距影響。
  function makeObservatory() {
    const b = batch();
    const platform = b.turn(32, [
      [0, 0.94, shadow], [0.057, 0.979, slate], [0.093, 0.979, bronze],
      [0.126, 0.935, gold], [0.126, 0.697, steel], [0.126, 0.667, bronze]
    ]);
    b.cap(platform, iron);

    // 架空的方位環，內壁及底面也有封面，可從環下看見中央燈芯。
    b.turn(32, [
      [0.387, 0.88], [0.427, 0.936, bronze], [0.504, 0.936, 0x416279],
      [0.538, 0.902, gold], [0.538, 0.693, steel], [0.49, 0.674, bronze],
      [0.387, 0.674, shadow], [0.387, 0.88, iron]
    ]);
    for (let j = 0; j < 8; j++) {
      const angle = j * tau / 8;
      const pivot = j % 4 === 2;
      b.pier(angle, pivot ? 0.572 : 0.72, [
        [0.092, 1.008, 0.101, shadow], [0.179, 1.008, 0.097, steel],
        [0.369, 0.918, 0.056, iron], [0.499, 0.966, 0.07, bronze],
        [0.56, 0.945, 0.067, gold], [pivot ? 0.761 : 0.648, 0.81, 0.03, steel]
      ]);
      if (pivot) b.boss(angle, 0.863, 0.678, 0.026, 0.077, 0.075, -0.672);
    }

    // 兩側軸承固定傾斜的黃銅測天環，矩形截面讓環的內外緣分別接光。
    function meridian(a) {
      function corner(r, h) {
        const z = r * Math.cos(a);
        return [r * Math.sin(a), 0.708 + 0.8 * h - 0.6 * z, 0.8 * z + 0.6 * h];
      }
      return [corner(0.627, 0.021), corner(0.627, -0.021),
        corner(0.592, -0.021), corner(0.592, 0.021)];
    }
    let previous = meridian(0);
    for (let j = 1; j <= 32; j++) {
      const section = meridian(j * tau / 32);
      b.join(previous, section, [gold, bronze, bronze, 0xffdc91]);
      previous = section;
    }

    const mast = b.turn(12, [
      [0.126, 0.413], [0.183, 0.413, bronze], [0.292, 0.258, slate],
      [0.395, 0.231, iron], [0.437, 0.246, gold], [0.5, 0.139, bronze],
      [0.668, 0.19, 0x64c2d4], [0.852, 0.142, 0xa3f1eb],
      [0.893, 0.178, bronze], [0.937, 0.17, gold], [1.023, 0.064, steel],
      [1.261, 0.029, iron], [1.295, 0.051, bronze], [1.332, 0.051, gold],
      [1.54, 0.006, gold]
    ]);
    b.cap(mast, gold);
    return b.finish();
  }
  const top = floors[n - 1];
  const summit = add(top.group, '環形觀測台', makeObservatory(), lit, top.radius);
  summit.position.y = thickness;

  function makeDeck() {
    const b = batch();
    // 下層露台的內側退至懸岩上方，在主碼頭下留出一圈有遮蔭的步道。
    const center = b.turn(48, [
      [-2.36, 4.69, shadow], [-2.22, 5.03, iron], [-2.13, 5.29, slate],
      [-2.058, 5.31, bronze], [-1.96, 5.62, shadow], [-1.86, 5.62, steel],
      [-1.825, 5.69, bronze], [-1.751, 5.69, 0xb49369], [-1.71, 5.62, edge],
      [-1.71, 4.94, slate], [-1.65, 4.88, steel], [-1.32, 4.88, shadow],
      [-1.26, 5.32, iron], [-1.15, 5.87, shadow], [-0.918, 5.87, iron],
      [-0.872, 6, bronze], [-0.784, 6, steel], [-0.717, 5.92, edge],
      [-0.717, 5.74, slate], [-0.762, 5.69, shadow], [-0.762, 5.02, iron],
      [-0.762, 4.96, bronze], [-0.762, 4.61, slate], [-0.53, 4.39, shadow],
      [-0.46, 4.39, bronze], [-0.46, 4.17, steel], [-0.25, 4.02, iron],
      [-0.193, 4.09, steel], [-0.104, 4.09, bronze], [-0.025, 3.94, edge]
    ], -Math.PI / 48);
    b.cap(center, slate);

    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16;
      if (i % 4 === 0) {
        // 棧橋的承重斜撐從下層露台向外伸出，兩側立柱夾住護欄。
        b.pier(a, 4.35, [
          [-2.53, 5.01, 0.24, shadow], [-1.77, 5.96, 0.33, iron],
          [-0.87, 7.46, 0.49, slate], [-0.72, 7.46, 0.49, shadow]
        ]);
        b.pier(a, 3.92, [
          [-0.8, 7.68, 0.64, shadow], [-0.685, 7.78, 0.64, bronze],
          [-0.437, 7.78, 0.64, iron], [-0.367, 7.698, 0.57, steel]
        ]);
        for (const side of [-1, 1]) {
          b.pier(a, 4.03, [
            [-0.392, 7.49, 0.087, shadow], [-0.243, 7.49, 0.087, slate],
            [-0.19, 7.46, 0.072, bronze]
          ], side * 0.51);
          for (const r of [4.62, 6.08, 7.53]) {
            b.pier(a, r - 0.22, [
              [-0.49, r + 0.04, 0.118, iron], [-0.121, r + 0.04, 0.118, steel],
              [-0.065, r, 0.079, gold]
            ], side * 0.51);
          }
        }
        continue;
      }

      // 繫泊塔分成上下兩段，收窄的支柱穿過下層步道，扣住岩盤。
      const tall = i % 2 === 1;
      const y = tall ? -0.04 : -0.243;
      b.pier(a, 4.68, [
        [tall ? -2.91 : -2.48, 5.01, 0.118, shadow],
        [-2.076, 5.68, 0.24, iron], [-1.88, 5.775, 0.291, steel],
        [-1.78, 5.775, 0.291, bronze], [-1.65, 5.53, 0.185, slate],
        [-1.38, 5.53, 0.185, iron], [-1.19, 5.98, 0.34, slate]
      ]);
      b.pier(a, tall ? 4.835 : 5.146, [
        [-1.39, 5.949, 0.306, shadow], [-1.267, 6.116, 0.401, bronze],
        [-0.836, 6.116, 0.401, steel], [-0.711, 6.182, 0.445, iron],
        [-0.638, 6.182, 0.445, edge], [y - 0.16, 5.939, 0.31, iron],
        [y - 0.084, 5.939, 0.31, gold], [y, 5.825, 0.222, steel]
      ]);
      b.boss(a, 6.116, -1.051, 0.137, 0.212, 0.126);
    }
    return b.finish();
  }

  function makeRock() {
    const rand = sequence(7193);
    const b = batch();
    const rockColors = [0x303950, 0x434961, 0x3a4055, 0x535970, 0x272d41, 0x606378];
    const shade = () => rockColors[Math.floor(rand() * rockColors.length)];

    // 每束岩柱的肩部、斷裂處與尖端略有錯位，外圈往中心內傾。
    function shard(x, z, radius, tipY, sides) {
      const drift = Math.min(radius, 0.93);
      const dx = (rand() - 0.5) * drift - x * 0.102;
      const dz = (rand() - 0.5) * drift - z * 0.102;
      const tip = [x + dx, tipY, z + dz];
      const phase = rand() * tau;
      function section(t, scale) {
        return Array.from({ length: sides }, (_, i) => {
          const angle = phase + (i + rand() * 0.35) * tau / sides;
          const depth = t * (0.86 + rand() * 0.28);
          const r = radius * scale * (0.8 + rand() * 0.32);
          return [x + dx * depth + Math.sin(angle) * r,
            -1.9 + (tipY + 1.9) * depth, z + dz * depth + Math.cos(angle) * r];
        });
      }
      const root = section(0, 1);
      const shoulder = section(0.27 + rand() * 0.14, 0.83 + rand() * 0.17);
      const end = section(0.65 + rand() * 0.12, 0.27 + rand() * 0.25);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        b.quad(shoulder[i], shoulder[j], root[j], root[i], shade());
        b.triangle(end[i], end[j], shoulder[j], shade());
        b.triangle(end[i], shoulder[j], shoulder[i], shade());
        b.triangle(tip, end[j], end[i], shade());
      }
    }

    // 根部埋入下層碼頭。主岩錐最深，外側三圈的長度及粗細逐圈遞減。
    shard(0, 0, 3.78, -8.5, 19);
    function belt(count, distance, width, depth, spread, sides) {
      for (let i = 0; i < count; i++) {
        const a = (i + rand() * 0.58) * tau / count;
        const r = distance + (rand() - 0.5) * 0.34;
        shard(r * Math.sin(a), r * Math.cos(a), width * (0.62 + rand() * 0.38),
          -depth - rand() * spread, sides);
      }
    }
    belt(11, 1.86, 1.55, 6.23, 1.85, 8);
    belt(21, 3.08, 1.27, 4.53, 2.17, 7);
    belt(36, 4.21, 0.945, 3.26, 2.05, 6);
    return b.finish();
  }

  base.name = '空港與懸岩';
  group.add(base);
  add(base, '環形碼頭', makeDeck(), lit);
  add(base, '懸岩', makeRock(), lit);
  return { group, floors, base, height: (n - 1) * step + thickness };
}
