// 3D scenes for Training (one scene per lesson). Units: 1 unit = 1 ft (visual only, not for fabrication).
// buildScene(THREE, id) -> { root, parts, pickables, target, radius, groundY }

function makeKit(THREE) {
  const V = THREE.Vector3, root = new THREE.Group(), parts = {}, pickables = [], up = new V(0, 1, 0);
  const info = { target: new V(0, 2, 0), radius: 14, groundY: 0 };
  const K = { THREE, root, parts, pickables, info };
  K.part = (id, name, cat, color, desc, ex = [0, 0, 0]) => {
    const g = new THREE.Group(); root.add(g);
    parts[id] = { id, name, cat, color, desc, group: g, mats: [], explode: new V(ex[0], ex[1], ex[2]) };
  };
  K.mat = (id, color, o = {}) => {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 0.4, roughness: 0.5 }, o));
    m.userData.base = { opacity: m.opacity, emissive: m.emissive.clone(), color: m.color.clone() };
    parts[id].mats.push(m); return m;
  };
  K.steel = (id, color) => K.mat(id, color, { metalness: 0.65, roughness: 0.42 });
  K.matte = (id, color) => K.mat(id, color, { metalness: 0.05, roughness: 0.85 });
  K.add = (id, mesh) => { mesh.userData.partId = id; parts[id].group.add(mesh); pickables.push(mesh); return mesh; };
  K.box = (id, w, h, d, x, y, z, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); return K.add(id, me); };
  K.seg = (id, a, b, r, m, rs = 10) => {
    const A = new V(a[0], a[1], a[2]), B = new V(b[0], b[1], b[2]), dir = B.clone().sub(A), len = dir.length();
    if (len < 1e-6) return null;
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, rs), m);
    me.position.copy(A.clone().add(B).multiplyScalar(0.5)); me.quaternion.setFromUnitVectors(up, dir.normalize());
    return K.add(id, me);
  };
  K.cyl = (id, r, h, x, y, z, m, rs = 20, rot) => {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, rs), m); me.position.set(x, y, z);
    if (rot === "x") me.rotation.x = Math.PI / 2; if (rot === "z") me.rotation.z = Math.PI / 2;
    return K.add(id, me);
  };
  K.glass = (id, w, h, d, x, y, z, color, op = 0.16) => {
    const m = K.mat(id, color, { transparent: true, opacity: op, roughness: 0.9, metalness: 0, depthWrite: false });
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); K.add(id, me);
    const ed = new THREE.LineSegments(new THREE.EdgesGeometry(me.geometry), new THREE.LineBasicMaterial({ color: 0x9ec5ff, transparent: true, opacity: 0.55 }));
    ed.position.copy(me.position); parts[id].group.add(ed); return me;
  };
  // wide-flange along axis "x" (beam) or "y" (column). d depth, bf flange width, tf flange thk, tw web thk
  K.ibeam = (id, axis, len, d, bf, tf, tw, cx, cy, cz, m) => {
    if (axis === "x") {
      K.box(id, len, tf, bf, cx, cy + d / 2 - tf / 2, cz, m); K.box(id, len, tf, bf, cx, cy - d / 2 + tf / 2, cz, m); K.box(id, len, d - 2 * tf, tw, cx, cy, cz, m);
    } else if (axis === "z") {
      K.box(id, bf, tf, len, cx, cy + d / 2 - tf / 2, cz, m); K.box(id, bf, tf, len, cx, cy - d / 2 + tf / 2, cz, m); K.box(id, tw, d - 2 * tf, len, cx, cy, cz, m);
    } else {
      K.box(id, tf, len, bf, cx - (d / 2 - tf / 2), cy, cz, m); K.box(id, tf, len, bf, cx + (d / 2 - tf / 2), cy, cz, m); K.box(id, d - 2 * tf, len, tw, cx, cy, cz, m);
    }
  };
  K.rect = (id, y, x0, x1, z0, z1, r, m) => { // horizontal rectangle loop of bars at height y
    K.seg(id, [x0, y, z0], [x1, y, z0], r, m, 8); K.seg(id, [x1, y, z0], [x1, y, z1], r, m, 8);
    K.seg(id, [x1, y, z1], [x0, y, z1], r, m, 8); K.seg(id, [x0, y, z1], [x0, y, z0], r, m, 8);
  };
  K.dim = (id, a, b, m, t = 0.14) => { // dimension line with end ticks
    K.seg(id, a, b, 0.018, m, 6);
    const vert = Math.abs(a[1] - b[1]) > 1e-6;
    [a, b].forEach(p => vert ? K.seg(id, [p[0] - t, p[1], p[2]], [p[0] + t, p[1], p[2]], 0.018, m, 6) : K.seg(id, [p[0], p[1] - t, p[2]], [p[0], p[1] + t, p[2]], 0.018, m, 6));
  };
  return K;
}

const BLUE = "#6b8cff";
const CONC = "#9aa7c7";

// ---------- shared pieces ----------
function footingAssembly(K, ox = 0) {
  K.part("conc", "Concrete footing", "CONCRETE", "#7aa2ff", "Footing 7 ft x 7 ft x 24 in deep. Cover is measured from this face.", [ox * 0, -2.6, 0]);
  K.part("pier", "Column / pier", "CONCRETE", "#7aa2ff", "The column on the footing. Its bars continue into the footing as dowels.", [0, 2.6, 0]);
  K.part("chairs", "Chairs", "ACCESSORIES", "#94a3b8", "Small supports that keep the bottom bars 3 in above the soil.", [0, -1.2, 0]);
  K.part("botx", "Bottom bars, direction 1", "REBAR", "#f97316", "(9) #6 each way, hooks turned up. This direction sits on the chairs.", [0, -0.2, 0]);
  K.part("boty", "Bottom bars, direction 2", "REBAR", "#fb923c", "Second direction, sits on top of direction 1.", [0, 0.85, 0]);
  K.part("dowels", "Dowels", "REBAR", "#fbbf24", "(8) #8 bars with a hook foot on the bottom mat. Same as the column bars.", [0, 2.1, 0]);
  K.part("ties", "Column ties", "REBAR", "#34d399", "#3 ties at 12 in. Closer near the footing top and near beams.", [2.6, 2.1, 0]);
  K.glass("conc", 7, 2, 7, ox, 1, 0, BLUE); K.glass("pier", 1.7, 3.4, 1.7, ox, 3.7, 0, BLUE);
  const mc = K.matte("chairs", "#94a3b8");
  [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4], [0, 0], [0, -2.4], [0, 2.4], [-2.4, 0], [2.4, 0]].forEach(([x, z]) => K.box("chairs", 0.22, 0.25, 0.22, ox + x, 0.125, z, mc));
  const mx = K.mat("botx", "#f97316"), my = K.mat("boty", "#fb923c"), n = 9, span = 5.6, r = 0.045;
  for (let i = 0; i < n; i++) {
    const p = -span / 2 + (span / (n - 1)) * i;
    K.seg("botx", [ox - 3.2, 0.32, p], [ox + 3.2, 0.32, p], r, mx); K.seg("botx", [ox - 3.2, 0.32, p], [ox - 3.2, 0.95, p], r, mx); K.seg("botx", [ox + 3.2, 0.32, p], [ox + 3.2, 0.95, p], r, mx);
    K.seg("boty", [ox + p, 0.41, -3.2], [ox + p, 0.41, 3.2], r, my); K.seg("boty", [ox + p, 0.41, -3.2], [ox + p, 1.04, -3.2], r, my); K.seg("boty", [ox + p, 0.41, 3.2], [ox + p, 1.04, 3.2], r, my);
  }
  const md = K.mat("dowels", "#fbbf24"), o = 0.58;
  [[-o, -o], [0, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [0, o], [o, o]].forEach(([x, z]) => {
    K.seg("dowels", [ox + x, 0.5, z], [ox + x, 5.2, z], 0.06, md);
    const dx = Math.sign(x), dz = Math.sign(z), l = Math.hypot(dx, dz) || 1;
    K.seg("dowels", [ox + x, 0.5, z], [ox + x + (dx / l) * 0.9, 0.5, z + (dz / l) * 0.9], 0.06, md);
  });
  const mt = K.mat("ties", "#34d399");
  for (let y = 2.35; y <= 4.9; y += 0.5) K.rect("ties", y, ox - 0.66, ox + 0.66, -0.66, 0.66, 0.032, mt);
}

function baseAssembly(K, ox, withCol, colH) {
  const S = (id, c) => K.steel(id, c);
  K.glass("found", 5, 1.6, 5, ox, -0.8, 0, BLUE);
  K.box("grout", 2.1, 0.1, 2.1, ox, 0.05, 0, S("grout", "#8d8d86"));
  K.box("plate", 1.8, 0.14, 1.8, ox, 0.17, 0, S("plate", "#8b97a8"));
  const mr = S("rods", "#d4a017"), mn = S("nuts", "#c9b458"), mw = S("nuts", "#a8a29e");
  [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]].forEach(([x, z]) => {
    K.seg("rods", [ox + x, -1.1, z], [ox + x, 0.75, z], 0.05, mr);
    K.cyl("nuts", 0.13, 0.025, ox + x, 0.255, z, mw); K.cyl("nuts", 0.1, 0.1, ox + x, 0.32, z, mn, 6); K.cyl("nuts", 0.1, 0.1, ox + x, 0.07, z, mn, 6);
  });
  if (withCol) K.ibeam("col", "y", colH - 0.24, 1.17, 1.0, 0.07, 0.05, ox, 0.24 + (colH - 0.24) / 2, 0, S("col", "#7da4c7"));
}

function shearTab(K, ox, sgn, by) {
  const d = 1.17, ms = K.steel("shear", "#5b8fd6"), mb = K.steel("bolts", "#f97316");
  const px = ox + sgn * (d / 2 + 0.2);
  K.box("shear", 0.4, 0.62, 0.03, px, by + 0.05, -0.045, ms);
  [0.2, 0, -0.2].forEach(dy => {
    K.seg("bolts", [px, by + 0.05 + dy, -0.12], [px, by + 0.05 + dy, 0.09], 0.035, mb, 12);
    K.cyl("bolts", 0.075, 0.04, px, by + 0.05 + dy, 0.105, mb, 6, "x"); K.cyl("bolts", 0.07, 0.04, px, by + 0.05 + dy, -0.14, mb, 6, "x");
  });
}

// ---------- scenes ----------
const S = {};

S.a1 = K => {
  K.part("soil", "Soil", "SITE", "#a3865a", "Ground under the footing. Cover rules are different where concrete touches soil.", [0, -1.5, 0]);
  K.part("footing", "Footing (given by the engineer)", "CONCRETE", "#7aa2ff", "The engineer gives the shape and size. We add the steel.", [0, 0, 0]);
  K.part("pier", "Column", "CONCRETE", "#a5b4fc", "Sits on the footing. Its steel must also be detailed.", [0, 2.2, 0]);
  K.box("soil", 12, 0.6, 12, 0, -0.3, 0, K.matte("soil", "#7a6240"));
  K.box("footing", 7, 2, 7, 0, 1, 0, K.matte("footing", CONC));
  K.box("pier", 1.7, 3.4, 1.7, 0, 3.7, 0, K.matte("pier", "#b7c2e0"));
  K.info.target.set(0, 2.4, 0); K.info.radius = 17;
};

S.a2 = K => {
  const L = [["l1", "CONC layer", "#6b8cff", "Concrete outline lives here."], ["l2", "REBAR layer", "#f97316", "All bars live here."], ["l3", "DIM layer", "#22c55e", "Dimensions live here."], ["l4", "TEXT layer", "#e2e8f0", "Notes and tags live here."]];
  L.forEach(([id, n, c, d], i) => {
    K.part(id, n, "LAYER", c, d, [0, i * 1.1 - 1.6, 0]);
    K.glass(id, 8, 0.06, 6, 0, i * 1.6, 0, c, 0.18);
    const m = K.mat(id, c);
    if (i === 0) K.rect(id, i * 1.6 + 0.08, -2.5, 2.5, -1.8, 1.8, 0.04, m);
    if (i === 1) for (let k = -4; k <= 4; k++) K.seg(id, [k * 0.5, i * 1.6 + 0.08, -1.5], [k * 0.5, i * 1.6 + 0.08, 1.5], 0.04, m);
    if (i === 2) { K.dim(id, [-2.5, i * 1.6 + 0.08, 2.4], [2.5, i * 1.6 + 0.08, 2.4], m); K.dim(id, [3.1, i * 1.6 + 0.08, -1.8], [3.1, i * 1.6 + 0.08, 1.8], m); }
    if (i === 3) [-1, 0, 1].forEach(k => K.box(id, 3 - Math.abs(k) * 0.6, 0.04, 0.2, -1, i * 1.6 + 0.08, k * 0.6, m));
  });
  K.info.target.set(0, 2.4, 0); K.info.radius = 15;
};

S.a3 = K => {
  K.part("outline", "Footing outline", "DRAWN WITH POLYLINE", "#6b8cff", "7 ft x 7 ft square. Type the lengths, do not click by eye.", [0, 0, 0]);
  K.part("cover", "Cover line (OFFSET)", "OFFSET", "#f97316", "OFFSET the outline inward by the cover (3 in) to get this line.", [0, 0.9, 0]);
  K.part("centre", "Centre lines", "LINE + OSNAP", "#22d3ee", "Drawn from midpoint to midpoint with OSNAP on.", [0, 1.8, 0]);
  K.part("dims", "Dimensions", "DIM", "#22c55e", "Dimensions show the exact length of the outline.", [0, 2.7, 0]);
  K.glass("outline", 7, 0.1, 7, 0, 0.05, 0, "#6b8cff", 0.25);
  const mo = K.mat("cover", "#f97316"); K.rect("cover", 0.14, -3.2, 3.2, -3.2, 3.2, 0.04, mo);
  const mc = K.mat("centre", "#22d3ee");
  for (let a = -4; a < 4; a += 0.8) { K.box("centre", 0.5, 0.03, 0.03, a + 0.25, 0.15, 0, mc); K.box("centre", 0.03, 0.03, 0.5, 0, 0.15, a + 0.25, mc); }
  const md = K.mat("dims", "#22c55e");
  K.dim("dims", [-3.5, 0.15, 4.2], [3.5, 0.15, 4.2], md); K.dim("dims", [4.2, 0.15, -3.5], [4.2, 0.15, 3.5], md);
  K.info.target.set(0, 0.5, 0); K.info.radius = 14;
};

S.a4 = K => {
  K.part("sheet", "Plan sheet", "DRAWING", "#cbd5e1", "Shows where each footing is.", [0, 1.5, -1]);
  K.part("sched", "Footing schedule", "TABLE", "#facc15", "Gives size and bars for F1, F2 and F3.", [0, 0.8, 2.5]);
  K.part("f1", "Footing F1", "CONCRETE", "#60a5fa", "F1: 6 ft square.", [0, 0.8, 0]);
  K.part("f2", "Footing F2", "CONCRETE", "#a78bfa", "F2: 5 ft square. Not the same as F1.", [0, 1.6, 0]);
  K.part("f3", "Footing F3", "CONCRETE", "#34d399", "F3: 8 ft x 4 ft.", [0, 2.4, 0]);
  K.box("sheet", 16, 5, 0.1, 0, 3.2, -6.5, K.matte("sheet", "#d6deef"));
  K.box("f1", 6, 1.2, 6, -6, 0.6, 0, K.matte("f1", "#5b88d6")); K.box("f2", 5, 1.2, 5, 0.5, 0.6, 0, K.matte("f2", "#8e7cd8")); K.box("f3", 8, 1.2, 4, 7.5, 0.6, 0, K.matte("f3", "#2fb88a"));
  K.box("sched", 7, 0.1, 3.4, 0.5, 0.05, 6, K.matte("sched", "#3b3a2a"));
  const mt = K.mat("sched", "#facc15");
  for (let r = 0; r < 4; r++) K.box("sched", 6.6, 0.04, 0.07, 0.5, 0.12, 4.7 + r * 0.85, mt);
  for (let c = 0; c < 4; c++) K.box("sched", 0.07, 0.04, 3.2, -2.6 + c * 1.75, 0.12, 6, mt);
  K.info.target.set(0.5, 1.5, 0); K.info.radius = 27;
};

S.a5 = K => {
  // all 11 standard bar sizes: diameter in inches and weight in lb per foot
  const sizes = [[3, 0.375, 0.376, "#fde68a"], [4, 0.5, 0.668, "#fcd34d"], [5, 0.625, 1.043, "#fbbf24"], [6, 0.75, 1.502, "#fb923c"], [7, 0.875, 2.044, "#f97316"], [8, 1.0, 2.670, "#ea580c"],
    [9, 1.128, 3.400, "#f43f5e"], [10, 1.27, 4.303, "#ec4899"], [11, 1.41, 5.313, "#d946ef"], [14, 1.693, 7.650, "#a855f7"], [18, 2.257, 13.600, "#8b5cf6"]];
  K.part("gnd", "Table", "SURFACE", "#334155", "Just a surface to stand the bars on.", [0, -0.8, 0]);
  const gap = 1.75, x0 = -(sizes.length - 1) * gap / 2;
  K.box("gnd", sizes.length * gap + 1, 0.1, 2.4, 0, -0.05, 0, K.matte("gnd", "#1c2547"));
  sizes.forEach(([n, d, w, c], i) => {
    const id = "b" + n;
    K.part(id, "#" + n + " bar", "DIAMETER " + d + " IN", c, "#" + n + " bar: diameter " + d + " in. Weight " + w + " lb per foot.", [0, i * 0.35, 0]);
    const r = d / 12 / 2 * 7, x = x0 + i * gap;
    K.cyl(id, r, 5, x, 2.5, 0, K.mat(id, c), 28);
    K.cyl(id, r * 0.78, 0.02, x, 5.02, 0, K.mat(id, "#fff7e0"), 28);
  });
  K.info.target.set(0, 2.5, 0); K.info.radius = 21;
};

S.a6 = K => {
  K.part("conc", "Concrete beam", "CONCRETE", "#7aa2ff", "A beam piece. Cover is the concrete between the bar and the face.", [0, -1.2, 0]);
  K.part("bar", "Bar with 90 degree hook", "REBAR", "#f97316", "Main bar. The hook tail is 12 bar diameters long.", [0, 0.4, 0]);
  K.part("tie", "Tie with 135 degree hooks", "REBAR", "#34d399", "Ties close around the main bars. Hooks bend in 135 degrees.", [0, 1.6, 0]);
  K.part("cover", "Cover", "DIMENSION", "#22d3ee", "The gap between the bar and the outside face.", [0, 2.6, 0]);
  K.glass("conc", 6, 2, 1.8, 0, 1, 0, BLUE);
  const mb = K.mat("bar", "#f97316"), mt = K.mat("tie", "#34d399"), mc = K.mat("cover", "#22d3ee");
  [-0.5, 0, 0.5].forEach(z => K.seg("bar", [-2.7, 0.42, z], [2.7, 0.42, z], 0.06, mb));
  K.seg("bar", [2.7, 0.42, 0], [2.7, 1.3, 0], 0.06, mb);
  const y0 = 0.3, y1 = 1.7, z0 = -0.62, z1 = 0.62;
  K.seg("tie", [0, y0, z0], [0, y0, z1], 0.035, mt, 8); K.seg("tie", [0, y0, z1], [0, y1, z1], 0.035, mt, 8); K.seg("tie", [0, y1, z1], [0, y1, z0], 0.035, mt, 8); K.seg("tie", [0, y1, z0], [0, y0, z0], 0.035, mt, 8);
  K.seg("tie", [0, y1, z0], [0, y1 - 0.28, z0 + 0.28], 0.035, mt, 8); K.seg("tie", [0, y1, z1], [0, y1 - 0.28, z1 - 0.28], 0.035, mt, 8);
  K.seg("cover", [-1.5, 0, 0.95], [-1.5, 0.36, 0.95], 0.025, mc, 6); K.box("cover", 0.3, 0.02, 0.02, -1.5, 0, 0.95, mc); K.box("cover", 0.3, 0.02, 0.02, -1.5, 0.36, 0.95, mc);
  K.info.target.set(0, 1, 0); K.info.radius = 11;
};

S.a7 = K => { footingAssembly(K, 0); K.info.target.set(0, 2.9, 0); K.info.radius = 18; };

S.a8 = K => {
  K.part("base", "Footing below", "CONCRETE", "#7aa2ff", "Dowels start here and lap with the column bars.", [0, -2, 0]);
  K.part("col", "Column", "CONCRETE", "#7aa2ff", "Column 20 in x 20 in, 8 ft tall for this lift.", [0, 0, 0]);
  K.part("bars", "Column bars", "REBAR", "#f97316", "8 vertical bars. Extra length sticks out for the next floor.", [1.2, 0.8, 0]);
  K.part("lap", "Dowels (lap zone)", "REBAR", "#fbbf24", "Footing dowels lap with the column bars by the lap length.", [-1.4, -0.6, 0]);
  K.part("ties", "Ties", "REBAR", "#34d399", "Close spacing near the ends, wider in the middle.", [2.6, 0, 0]);
  K.glass("base", 4, 1, 4, 0, -0.5, 0, BLUE); K.glass("col", 1.6, 8, 1.6, 0, 4, 0, BLUE, 0.12);
  const mb = K.mat("bars", "#f97316"), md = K.mat("lap", "#fbbf24"), mt = K.mat("ties", "#34d399"), o = 0.58;
  const pos = [[-o, -o], [0, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [0, o], [o, o]];
  pos.forEach(([x, z]) => {
    K.seg("bars", [x, 1.0, z], [x, 9.2, z], 0.06, mb);
    const ix = x - Math.sign(x) * 0.15, iz = z - Math.sign(z) * 0.15;
    K.seg("lap", [ix, -0.8, iz], [ix, 3.2, iz], 0.06, md);
  });
  for (let y = 1.2; y <= 7.8; y += (y < 3.2 || y > 6.2) ? 0.25 : 0.55) K.rect("ties", y, -0.66, 0.66, -0.66, 0.66, 0.03, mt);
  K.info.target.set(0, 3.8, 0); K.info.radius = 17;
};

S.a9 = K => {
  K.part("conc", "Beam and columns", "CONCRETE", "#7aa2ff", "A beam between two columns.", [0, -2, 0]);
  K.part("bot", "Bottom bars", "REBAR", "#f97316", "Carry the middle of the beam. Hook into the columns.", [0, -0.8, 0]);
  K.part("top", "Top bars at supports", "REBAR", "#fb923c", "Carry the ends over the columns.", [0, 1.4, 0]);
  K.part("stir", "Stirrups", "REBAR", "#34d399", "Closer near the supports (4 in), wider at mid-span (8 in).", [0, 0.2, 2.2]);
  K.glass("conc", 9, 1.8, 1, 0, 1.5, 0, BLUE, 0.1); K.glass("conc", 1, 4.6, 1, -4.6, 0.7, 0, BLUE, 0.14); K.glass("conc", 1, 4.6, 1, 4.6, 0.7, 0, BLUE, 0.14);
  const mb = K.mat("bot", "#f97316"), mt = K.mat("top", "#fb923c"), ms = K.mat("stir", "#34d399");
  [-0.28, 0, 0.28].forEach(z => { K.seg("bot", [-4.4, 0.85, z], [4.4, 0.85, z], 0.06, mb); K.seg("bot", [-4.4, 0.85, z], [-4.4, 1.6, z], 0.06, mb); K.seg("bot", [4.4, 0.85, z], [4.4, 1.6, z], 0.06, mb); });
  [-0.28, 0.28].forEach(z => { K.seg("top", [-4.4, 2.15, z], [-1.5, 2.15, z], 0.06, mt); K.seg("top", [1.5, 2.15, z], [4.4, 2.15, z], 0.06, mt); });
  for (let x = -3.9; x <= 3.9; x += (Math.abs(x) > 2.3 ? 0.33 : 0.66)) {
    const y0 = 0.72, y1 = 2.28, z = 0.38;
    K.seg("stir", [x, y0, -z], [x, y0, z], 0.03, ms, 8); K.seg("stir", [x, y0, z], [x, y1, z], 0.03, ms, 8); K.seg("stir", [x, y1, z], [x, y1, -z], 0.03, ms, 8); K.seg("stir", [x, y1, -z], [x, y0, -z], 0.03, ms, 8);
  }
  K.info.target.set(0, 1.5, 0); K.info.radius = 16;
};

S.a10 = K => {
  K.part("slab", "Slab", "CONCRETE", "#7aa2ff", "A flat floor slab.", [0, -1.6, 0]);
  K.part("chairs", "Chairs", "ACCESSORIES", "#94a3b8", "Hold the bars at the right height.", [0, -0.8, 0]);
  K.part("bot", "Bottom bars", "REBAR", "#f97316", "Run both ways near the bottom of the slab.", [0, 0, 0]);
  K.part("top", "Top bars", "REBAR", "#fb923c", "Sit near the top, over the supports.", [0, 1.4, 0]);
  K.part("open", "Opening", "OPENING", "#0b1020", "A hole in the slab. Bars here must be cut.", [0, 0.7, 0]);
  K.part("trim", "Trim bars", "REBAR", "#ef4444", "Extra bars around the opening to replace the cut ones.", [0, 2.2, 0]);
  K.glass("slab", 10, 0.5, 8, 0, 0.25, 0, BLUE, 0.12);
  const mb = K.mat("bot", "#f97316"), mt = K.mat("top", "#fb923c"), mr = K.mat("trim", "#ef4444"), mc = K.matte("chairs", "#94a3b8");
  K.box("open", 2, 0.52, 2, 0, 0.25, 0, K.matte("open", "#0b1020"));
  for (let p = -4.5; p <= 4.5; p += 1.0) {
    if (Math.abs(p) > 1.15) { K.seg("bot", [p, 0.14, -3.7], [p, 0.14, 3.7], 0.04, mb); } else { K.seg("bot", [p, 0.14, -3.7], [p, 0.14, -1.25], 0.04, mb); K.seg("bot", [p, 0.14, 1.25], [p, 0.14, 3.7], 0.04, mb); }
  }
  for (let q = -3.5; q <= 3.5; q += 1.0) {
    if (Math.abs(q) > 1.15) { K.seg("bot", [-4.7, 0.2, q], [4.7, 0.2, q], 0.04, mb); } else { K.seg("bot", [-4.7, 0.2, q], [-1.25, 0.2, q], 0.04, mb); K.seg("bot", [1.25, 0.2, q], [4.7, 0.2, q], 0.04, mb); }
  }
  [-4.5, -3, 3, 4.5].forEach(p => { K.seg("top", [p, 0.38, -3.7], [p, 0.38, 3.7], 0.04, mt); });
  [[-3.5], [3.5]].forEach(([q]) => K.seg("top", [-4.7, 0.34, q], [4.7, 0.34, q], 0.04, mt));
  [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4]].forEach(([x, z]) => K.box("chairs", 0.2, 0.12, 0.2, x, 0.06, z, mc));
  [-1.25, 1.25].forEach(v => { K.seg("trim", [v, 0.3, -1.9], [v, 0.3, 1.9], 0.06, mr); K.seg("trim", [-1.9, 0.3, v], [1.9, 0.3, v], 0.06, mr); });
  K.info.target.set(0, 0.5, 0); K.info.radius = 16;
};

S.a11 = K => {
  K.part("lapA", "Bar A", "REBAR", "#f97316", "First bar of the splice.", [0, 0.8, 0]);
  K.part("lapB", "Bar B", "REBAR", "#fbbf24", "Second bar. It overlaps bar A by the lap length.", [0, -0.2, 0]);
  K.part("dim", "Lap length", "DIMENSION", "#22c55e", "From the notes. Do not guess it.", [0, 1.6, 0]);
  K.part("cpl", "Mechanical coupler", "ALTERNATIVE", "#22d3ee", "Joins two bars end to end. Use only when the drawings show it.", [0, 0, 1.5]);
  K.part("cbar", "Bars joined by the coupler", "REBAR", "#fb923c", "Two bars that meet end to end inside the coupler.", [0, 0, 1.5]);
  K.part("stag", "Staggered laps", "GOOD PRACTICE", "#a78bfa", "Laps in different places so not all bars splice at one section.", [0, 0, -1.5]);
  const mA = K.mat("lapA", "#f97316"), mB = K.mat("lapB", "#fbbf24"), mD = K.mat("dim", "#22c55e"), mC = K.steel("cpl", "#22d3ee"), mS = K.mat("stag", "#a78bfa");
  K.seg("lapA", [-6, 0.5, 0], [1.6, 0.5, 0], 0.07, mA); K.seg("lapB", [-1.6, 0.8, 0], [6, 0.8, 0], 0.07, mB);
  K.dim("dim", [-1.6, 1.4, 0], [1.6, 1.4, 0], mD);
  const mCb = K.mat("cbar", "#fb923c"); K.seg("cbar", [-6, 0.6, 3], [-0.3, 0.6, 3], 0.07, mCb); K.seg("cbar", [0.3, 0.6, 3], [6, 0.6, 3], 0.07, mCb); K.cyl("cpl", 0.14, 0.9, 0, 0.6, 3, mC, 16, "z");
  [[-3, 0], [-1.5, 0.5], [0, 1]].forEach(([s, k]) => { const z = -2.6 - k * 0.5; K.seg("stag", [-6, 0.5, z], [s + 1.4, 0.5, z], 0.06, mS); K.seg("stag", [s - 1.4 + 1.4, 0.7, z], [6, 0.7, z], 0.06, mS); });
  K.info.target.set(0, 0.8, 0); K.info.radius = 15;
};

S.a12 = K => {
  footingAssembly(K, 0);
  K.part("gb", "Grade beam", "CONCRETE", "#7aa2ff", "A beam that ties the footing to the next one.", [6, 0, 0]);
  K.part("gbbars", "Beam bars and stirrups", "REBAR", "#f97316", "Checked against the beam schedule.", [6, 1.5, 0]);
  K.part("check", "Check mark", "FINAL CHECK", "#22c55e", "Everything checked and reviewed before sending.", [0, 3.4, 0]);
  K.glass("gb", 6, 1.8, 1.4, 6.5, 1.1, 0, BLUE, 0.1);
  const mb = K.mat("gbbars", "#f97316"), ms = K.mat("gbbars", "#34d399");
  [-0.35, 0.35].forEach(z => { K.seg("gbbars", [3.6, 0.5, z], [9.3, 0.5, z], 0.06, mb); K.seg("gbbars", [3.6, 1.7, z], [9.3, 1.7, z], 0.06, mb); });
  for (let x = 3.9; x < 9.2; x += 0.5) { const z = 0.5; K.seg("gbbars", [x, 0.4, -z], [x, 0.4, z], 0.03, ms, 8); K.seg("gbbars", [x, 0.4, z], [x, 1.8, z], 0.03, ms, 8); K.seg("gbbars", [x, 1.8, z], [x, 1.8, -z], 0.03, ms, 8); K.seg("gbbars", [x, 1.8, -z], [x, 0.4, -z], 0.03, ms, 8); }
  const mk = K.mat("check", "#22c55e", { emissive: new K.THREE.Color("#0f7a3a") });
  K.seg("check", [-0.7, 7.1, 0], [-0.2, 6.6, 0], 0.09, mk); K.seg("check", [-0.2, 6.6, 0], [0.9, 7.9, 0], 0.09, mk);
  K.info.target.set(2.8, 3.2, 0); K.info.radius = 24;
};

// ----- Tekla -----
S.t1 = K => {
  K.part("grid", "Grid", "REFERENCE", "#22d3ee", "Grid lines place everything in the model.", [0, -0.3, 0]);
  K.part("col", "Columns", "STEEL", "#7da4c7", "Two W columns standing on the grid.", [0, 0.3, 0]);
  K.part("beam", "Beam", "STEEL", "#38bdf8", "One beam joining the columns. Drawings come from this model.", [0, 1.5, 0]);
  const mg = K.mat("grid", "#22d3ee");
  [-3, 3].forEach(x => K.box("grid", 0.04, 0.03, 8, x, 0.01, 0, mg)); [-3, 3].forEach(z => K.box("grid", 8, 0.03, 0.04, 0, 0.01, z, mg));
  const mc = K.steel("col", "#7da4c7"), mb = K.steel("beam", "#38bdf8");
  [-3, 3].forEach(x => K.ibeam("col", "y", 6, 1.0, 0.9, 0.06, 0.045, x, 3, -3, mc));
  K.ibeam("beam", "x", 5.3, 0.75, 0.5, 0.045, 0.03, 0, 5.7, -3, mb);
  K.info.target.set(0, 3, -1); K.info.radius = 17;
};

S.t2 = K => {
  K.part("gx", "Grid lines (letters)", "GRID", "#22d3ee", "Lines A, B, C...", [0, 0, 0]);
  K.part("gz", "Grid lines (numbers)", "GRID", "#818cf8", "Lines 1, 2, 3...", [0, 0, 0]);
  K.part("l1", "Level 1", "LEVEL", "#22c55e", "Height of the first floor.", [0, -0.5, 0]);
  K.part("l2", "Level 2", "LEVEL", "#f59e0b", "Height of the second floor.", [0, 1.2, 0]);
  K.part("cols", "Column positions", "MARKERS", "#f97316", "Columns sit where grid lines cross.", [0, 0.6, 0]);
  const mx = K.mat("gx", "#22d3ee"), mz = K.mat("gz", "#818cf8"), mc = K.mat("cols", "#f97316");
  [-3, -1, 1, 3].forEach(z => K.box("gx", 8.6, 0.04, 0.05, 0, 0.05, z, mx)); [-3, 0, 3].forEach(x => K.box("gz", 0.05, 0.04, 6.6, x, 0.05, 0, mz));
  K.glass("l1", 9, 0.05, 7, 0, 0, 0, "#22c55e", 0.1); K.glass("l2", 9, 0.05, 7, 0, 4, 0, "#f59e0b", 0.12);
  [-3, 0, 3].forEach(x => [-3, -1, 1, 3].forEach(z => K.box("cols", 0.12, 4, 0.12, x, 2, z, mc)));
  K.info.target.set(0, 2, 0); K.info.radius = 17;
};

S.t3 = K => {
  K.part("w", "W shape (wide flange)", "A992", "#38bdf8", "W14x90: about 14 in deep, 90 lb per foot.", [0, 0.8, 0]);
  K.part("hss", "HSS (tube)", "A500", "#a78bfa", "Hollow tube shape.", [0, 0.4, 0]);
  K.part("ang", "L (angle)", "A36", "#34d399", "Two legs at 90 degrees.", [0, 0.8, 0]);
  K.part("chan", "C (channel)", "A36", "#f59e0b", "Web with two flanges on one side.", [0, 0.4, 0]);
  K.part("pl", "PL (plate)", "A36", "#94a3b8", "Flat plate cut to size.", [0, 0.8, 0]);
  const mw = K.steel("w", "#38bdf8"), mh = K.steel("hss", "#a78bfa"), ma = K.steel("ang", "#34d399"), mc = K.steel("chan", "#f59e0b"), mp = K.steel("pl", "#94a3b8");
  K.ibeam("w", "y", 3.2, 1.17, 1.0, 0.07, 0.05, -5, 1.6, 0, mw);
  const h = 3.2, t = 0.07;
  K.box("hss", 1, h, t, -2.4, 1.6, 0.465, mh); K.box("hss", 1, h, t, -2.4, 1.6, -0.465, mh); K.box("hss", t, h, 0.86, -2.865, 1.6, 0, mh); K.box("hss", t, h, 0.86, -1.935, 1.6, 0, mh);
  K.box("ang", 1, h, 0.1, 0.3, 1.6, 0.45, ma); K.box("ang", 0.1, h, 1, -0.15, 1.6, 0, ma);
  K.box("chan", 0.07, h, 1.0, 2.5 - 0.5, 1.6, 0, mc); K.box("chan", 0.7, h, 0.07, 2.5 - 0.15, 1.6, 0.465, mc); K.box("chan", 0.7, h, 0.07, 2.5 - 0.15, 1.6, -0.465, mc);
  K.box("pl", 1.4, h, 0.18, 5, 1.6, 0, mp);
  K.info.target.set(0, 1.6, 0); K.info.radius = 16;
};

S.t4 = K => {
  K.part("col", "Columns", "STEEL", "#7da4c7", "Four columns on the grid.", [0, 0.6, 0]);
  K.part("bx", "Beams (long side)", "STEEL", "#38bdf8", "Beams spanning between the columns.", [0, 1.8, 0]);
  K.part("bz", "Beams (short side)", "STEEL", "#818cf8", "Beams across the short direction.", [0, 2.6, 0]);
  K.part("base", "Base plates", "PLATE", "#94a3b8", "Plates under each column.", [0, -0.8, 0]);
  const mc = K.steel("col", "#7da4c7"), mx = K.steel("bx", "#38bdf8"), mz = K.steel("bz", "#818cf8"), mp = K.steel("base", "#94a3b8");
  [-4, 4].forEach(x => [-3, 3].forEach(z => { K.ibeam("col", "y", 6, 1.0, 0.9, 0.06, 0.045, x, 3, z, mc); K.box("base", 1.5, 0.12, 1.5, x, 0.06, z, mp); }));
  [-3, 3].forEach(z => K.ibeam("bx", "x", 7, 0.7, 0.5, 0.04, 0.03, 0, 5.65, z, mx));
  [-4, 4].forEach(x => K.ibeam("bz", "z", 5.4, 0.7, 0.5, 0.04, 0.03, x, 5.65, 0, mz));
  K.info.target.set(0, 3, 0); K.info.radius = 20;
};

S.t5 = K => {
  K.part("found", "Concrete foundation", "CONCRETE", "#7aa2ff", "Holds the anchor rods.", [0, -2.6, 0]);
  K.part("grout", "Grout", "GROUT", "#a8a29e", "Fills the gap under the plate.", [0, -0.9, 0]);
  K.part("rods", "Anchor rods (F1554)", "ANCHOR RODS", "#fbbf24", "Set in the concrete before the pour.", [0, -1.6, 0]);
  K.part("plate", "Base plate", "PLATE", "#94a3b8", "Spreads the column load into the concrete.", [0, 0, 0]);
  K.part("nuts", "Nuts and washers", "HARDWARE", "#fcd34d", "Hold the plate and set its level.", [0, 0.9, 0]);
  K.part("col", "Column", "STEEL", "#22d3ee", "Welded to the base plate.", [0, 1.8, 0]);
  baseAssembly(K, 0, true, 3.6); K.info.target.set(0, 1.3, 0); K.info.radius = 12;
};

S.t6 = K => {
  K.part("col", "Column", "STEEL", "#7da4c7", "Supporting column.", [-1.2, 0, 0]);
  K.part("beam", "Beam", "STEEL", "#38bdf8", "Beam connected to the column.", [2.4, 0, 0]);
  K.part("shear", "Shear tab", "PLATE", "#5b8fd6", "Plate welded to the column. The beam web bolts to it.", [0, 0, 1.4]);
  K.part("bolts", "Bolts", "BOLTS", "#f97316", "Three bolts through the tab and the web.", [0, 0, 2.6]);
  K.part("weld", "Weld", "WELD", "#ef4444", "Fillet weld joining the tab to the column.", [0, 0, 1.0]);
  K.ibeam("col", "y", 5, 1.17, 1.0, 0.07, 0.05, 0, 2.5, 0, K.steel("col", "#7da4c7"));
  K.ibeam("beam", "x", 3.4, 0.75, 0.5, 0.045, 0.03, 0.585 + 0.04 + 1.7, 3.0, 0, K.steel("beam", "#8fb4d9"));
  shearTab(K, 0, 1, 3.0);
  const mw = K.mat("weld", "#ef4444"); K.seg("weld", [0.585, 2.7, -0.06], [0.585, 3.4, -0.06], 0.035, mw, 8);
  K.info.target.set(1.2, 3, 0); K.info.radius = 10;
};

S.t7 = K => {
  K.part("base", "Base plate", "PLATE", "#94a3b8", "Flat plate on the ground.", [0, -0.6, 0]);
  K.part("plate", "Vertical plate", "PLATE", "#5b8fd6", "Plate with the bolt group.", [0, 0.6, 0]);
  K.part("bolts", "Bolt group", "A325 BOLTS", "#f97316", "6 bolts, 2 columns of 3. Spacing 3 x diameter.", [0, 0.6, 1.8]);
  K.part("edge", "Edge distance and spacing", "DIMENSION", "#22d3ee", "Keep these at or above the table values.", [0, 1.2, 1.2]);
  K.part("weld", "Fillet weld", "WELD", "#ef4444", "Joins the plate to the base plate.", [0, 0, -1.4]);
  K.box("base", 4.4, 0.12, 3, 0, 0.06, 0, K.steel("base", "#8b97a8")); K.box("plate", 2.4, 3, 0.12, 0, 1.62, 0, K.steel("plate", "#5b8fd6"));
  const mb = K.steel("bolts", "#f97316"), md = K.mat("edge", "#22d3ee");
  [-0.6, 0.6].forEach(x => [-0.9, 0.35, 1.6].forEach(dy => { const y = 1.0 + dy; K.cyl("bolts", 0.06, 0.4, x, y, 0, mb, 12, "x"); K.cyl("bolts", 0.14, 0.07, x, y, 0.1, mb, 6, "x"); K.cyl("bolts", 0.13, 0.07, x, y, -0.1, mb, 6, "x"); }));
  K.dim("edge", [-1.2, 0.25, 0.2], [-0.6, 0.25, 0.2], md, 0.1); K.dim("edge", [0.6, 1.0, 0.2], [0.6, 2.25, 0.2], md, 0.1);
  const mw = K.mat("weld", "#ef4444"); K.seg("weld", [-1.2, 0.15, 0.09], [1.2, 0.15, 0.09], 0.045, mw, 8); K.seg("weld", [-1.2, 0.15, -0.09], [1.2, 0.15, -0.09], 0.045, mw, 8);
  K.info.target.set(0, 1.4, 0); K.info.radius = 11;
};

S.t8 = K => {
  K.part("col", "Columns", "STEEL", "#7da4c7", "Two columns.", [0, 0, 0]);
  K.part("beam", "Beam", "STEEL", "#38bdf8", "Top beam.", [0, 1.8, 0]);
  K.part("brace", "X braces", "STEEL", "#f97316", "Resist wind and side loads.", [0, 0, 1.6]);
  K.part("gus", "Gusset plates", "PLATE", "#facc15", "Join the braces to the frame.", [0, 0, 2.6]);
  K.part("purlin", "Purlins", "SECONDARY", "#34d399", "Carry the roof covering.", [0, 3.2, 0]);
  const mc = K.steel("col", "#7da4c7"), mb = K.steel("beam", "#38bdf8"), mx = K.steel("brace", "#f97316"), mg = K.steel("gus", "#facc15"), mp = K.steel("purlin", "#34d399");
  [-4, 4].forEach(x => K.ibeam("col", "y", 6, 1.0, 0.9, 0.06, 0.045, x, 3, 0, mc));
  K.ibeam("beam", "x", 7.2, 0.7, 0.5, 0.04, 0.03, 0, 6.2, 0, mb);
  K.seg("brace", [-3.6, 0.3, 0.15], [3.6, 5.8, 0.15], 0.09, mx, 4); K.seg("brace", [3.6, 0.3, -0.15], [-3.6, 5.8, -0.15], 0.09, mx, 4);
  [[-3.6, 0.3], [3.6, 0.3], [-3.6, 5.8], [3.6, 5.8]].forEach(([x, y]) => K.box("gus", 0.9, 0.9, 0.06, x, y, 0, mg));
  [-3, -1, 1, 3].forEach(x => K.box("purlin", 0.14, 0.3, 7, x, 6.7, 0, mp));
  K.info.target.set(0, 3.2, 0); K.info.radius = 19;
};

S.t9 = K => {
  K.part("b1", "Mark B1 (4 equal beams)", "ASSEMBLY MARK", "#38bdf8", "Four equal beams share one mark: B1.", [0, 1.4, 0]);
  K.part("g1", "Mark G1 (2 girders)", "ASSEMBLY MARK", "#a78bfa", "Two equal girders: G1.", [0, -0.2, 0]);
  K.part("b2", "Mark B2 (different size)", "ASSEMBLY MARK", "#f59e0b", "A different size beam is a different part, so it gets its own mark.", [0, 2.8, 0]);
  K.part("c1", "Mark C1 (columns)", "ASSEMBLY MARK", "#34d399", "Four equal columns: C1.", [0, -1.2, 0]);
  const m1 = K.steel("b1", "#38bdf8"), mg = K.steel("g1", "#a78bfa"), m2 = K.steel("b2", "#f59e0b"), mc = K.steel("c1", "#34d399");
  [-3.2, 3.2].forEach(x => { K.ibeam("g1", "z", 12, 0.75, 0.5, 0.045, 0.03, x, 3, 0, mg); [-5.6, 5.6].forEach(z => K.ibeam("c1", "y", 2.6, 0.9, 0.8, 0.05, 0.04, x, 1.3, z, mc)); });
  [-3, -1, 1, 3].forEach(z => K.ibeam("b1", "x", 5.9, 0.5, 0.4, 0.035, 0.025, 0, 3.15, z, m1));
  K.ibeam("b2", "x", 5.9, 0.8, 0.45, 0.04, 0.03, 0, 3.0, 5, m2);
  K.info.target.set(0, 2.4, 0); K.info.radius = 22;
};

S.t10 = K => {
  K.part("col", "Column", "STEEL", "#7da4c7", "A steel column.", [-1.6, 0, 0]);
  K.part("beam", "Beam through the column", "STEEL", "#38bdf8", "Wrongly placed, it runs through the column.", [1.6, 0, 0]);
  K.part("clash", "Clash", "FOUND BY CLASH CHECK", "#ef4444", "The space both parts take. Fix the model until this is gone.", [0, 1.4, 0]);
  K.part("pipe", "Pipe", "OTHER TRADE", "#94a3b8", "A pipe that also hits the beam.", [0, -1.4, 1.5]);
  K.ibeam("col", "y", 6, 1.17, 1.0, 0.07, 0.05, 0, 3, 0, K.steel("col", "#7da4c7"));
  K.ibeam("beam", "x", 6, 0.75, 0.5, 0.045, 0.03, 0, 3.4, 0, K.steel("beam", "#38bdf8"));
  K.glass("clash", 1.17, 0.8, 1.0, 0, 3.4, 0, "#ef4444", 0.55);
  K.cyl("pipe", 0.22, 6, 2.2, 3.4, 0, K.steel("pipe", "#94a3b8"), 20, "x");
  K.info.target.set(0, 3.2, 0); K.info.radius = 13;
};

S.t11 = K => {
  const sh = [["ga", "GA drawing", "#60a5fa", "Layout of the whole floor.", -6], ["asm", "Assembly drawing", "#a78bfa", "One shop piece, for example beam B1.", 0], ["one", "Single part drawing", "#34d399", "One plate or one piece.", 6]];
  sh.forEach(([id, n, c, d, x]) => {
    K.part(id, n, "DRAWING", c, d, [0, 0, -1.2]);
    K.box(id, 5, 3.4, 0.07, x, 3, -1.5, K.matte(id, "#dbe4f5"));
    const m = K.mat(id, c); K.box(id, 4.6, 0.04, 0.09, x, 4.55, -1.48, m); K.box(id, 4.6, 0.04, 0.09, x, 1.55, -1.48, m);
    K.box(id, 0.04, 3, 0.09, x - 2.3, 3.05, -1.48, m); K.box(id, 0.04, 3, 0.09, x + 2.3, 3.05, -1.48, m);
    K.box(id, 1.4, 0.5, 0.1, x + 1.5, 1.85, -1.47, m);
    K.box(id, 2.4, 0.08, 0.1, x, 3.7, -1.46, m); K.box(id, 1.6, 0.08, 0.1, x - 0.4, 3.3, -1.46, m);
  });
  K.part("model", "Model beam", "3D MODEL", "#38bdf8", "Drawings come from this model.", [0, 1.2, 1.4]);
  K.ibeam("model", "x", 7, 0.75, 0.5, 0.045, 0.03, 0, 0.6, 2.2, K.steel("model", "#38bdf8"));
  K.info.target.set(0, 2.3, 0); K.info.radius = 20;
};

S.t12 = K => {
  K.part("found", "Foundations", "CONCRETE", "#7aa2ff", "Two pads.", [0, -2.2, 0]);
  K.part("plate", "Base plates", "PLATE", "#94a3b8", "Under each column.", [0, -0.5, 0]);
  K.part("rods", "Anchor rods", "ANCHOR RODS", "#fbbf24", "Four per column.", [0, -1.2, 0]);
  K.part("col", "Columns", "STEEL", "#7da4c7", "Two columns.", [0, 0, 0]);
  K.part("beam", "Beam", "STEEL", "#38bdf8", "The main beam.", [0, 1.8, 0]);
  K.part("conn", "Connections", "BOLTS AND PLATES", "#f97316", "Shear tabs and bolts at both ends.", [0, 1.8, 2]);
  K.part("brace", "Brace", "STEEL", "#a78bfa", "One diagonal brace.", [0, 0.6, -2]);
  [-4, 4].forEach(x => {
    K.glass("found", 3, 1.2, 3, x, -0.6, 0, BLUE); K.box("plate", 1.5, 0.12, 1.5, x, 0.06, 0, K.steel("plate", "#8b97a8"));
    [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([a, b]) => K.seg("rods", [x + a, -0.9, b], [x + a, 0.5, b], 0.04, K.steel("rods", "#d4a017")));
    K.ibeam("col", "y", 5.9, 1.0, 0.9, 0.06, 0.045, x, 3.05, 0, K.steel("col", "#7da4c7"));
    K.box("conn", 0.35, 0.6, 0.03, x + (x < 0 ? 0.7 : -0.7), 5.15, 0, K.steel("conn", "#5b8fd6"));
    [0.15, -0.15].forEach(dy => K.cyl("conn", 0.04, 0.2, x + (x < 0 ? 0.7 : -0.7), 5.15 + dy, 0, K.steel("conn", "#f97316"), 10, "x"));
  });
  K.ibeam("beam", "x", 6.4, 0.7, 0.5, 0.04, 0.03, 0, 5.4, 0, K.steel("beam", "#38bdf8"));
  K.seg("brace", [-3.6, 0.4, 0.4], [3.6, 5.0, 0.4], 0.07, K.steel("brace", "#a78bfa"), 4);
  K.info.target.set(0, 2.8, 0); K.info.radius = 21;
};

export function buildScene(THREE, id) {
  const K = makeKit(THREE);
  (S[id] || S.a7)(K);
  return { root: K.root, parts: K.parts, pickables: K.pickables, target: K.info.target, radius: K.info.radius, groundY: K.info.groundY - 0.05 };
}
