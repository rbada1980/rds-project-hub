// Training for Freshers - Manager page
// Interactive 3D models (Three.js, loaded from /vendor/three.min.js so it also works on the offline LAN site)
// + two separate courses: AutoCAD (rebar) and Tekla (structural steel).
import { useState, useEffect, useRef } from "react";
import { COURSES } from "./trainingData.js";

// ───────────────────────── Three.js loader (cached) ─────────────────────────
let _threeP = null;
function loadThree() {
  if (!_threeP) {
    const url = "/vendor/three.min.js";
    _threeP = import(/* @vite-ignore */ url).catch(e => { _threeP = null; throw e; });
  }
  return _threeP;
}

// ───────────────────────── 3D model definitions ─────────────────────────
// Units: 1 unit = 1 foot (visual proportions, not for fabrication).
const REBAR_PARTS = [
  { id: "conc", name: "Concrete footing", cat: "CONCRETE", color: "#7aa2ff", desc: "Spread footing 7'-0\" x 7'-0\" x 24\" deep. On the placing drawing it is drawn as an outline; every cover dimension is measured from this face." },
  { id: "pier", name: "Column / pier", cat: "CONCRETE", color: "#7aa2ff", desc: "The column that sits on the footing. Its vertical bars must continue into the footing as dowels." },
  { id: "chairs", name: "Bar supports (chairs)", cat: "ACCESSORIES", color: "#94a3b8", desc: "Hold the bottom mat off the soil so the 3 in cover is kept. Usually a note in the general notes, sometimes drawn." },
  { id: "botx", name: "Bottom bars - direction 1", cat: "REINFORCING STEEL", color: "#f97316", desc: "(9) #6 bars each way with 90 degree hooks turned up. This direction sits on the chairs (lower layer). Callout: (9) #6 E.W." },
  { id: "boty", name: "Bottom bars - direction 2", cat: "REINFORCING STEEL", color: "#fb923c", desc: "The second direction sits on top of the first. State which direction is on top if the notes require it." },
  { id: "dowels", name: "Column dowels / vertical bars", cat: "REINFORCING STEEL", color: "#fbbf24", desc: "(8) #8 vertical bars with a hook foot on the bottom mat. Same size and number as the column bars above, with the lap length shown." },
  { id: "ties", name: "Column ties", cat: "REINFORCING STEEL", color: "#34d399", desc: "#3 ties at 12 in O.C. with 135 degree hooks (typical). Spacing is tighter near beams and splice zones - always check the schedule." },
];

const STEEL_PARTS = [
  { id: "found", name: "Concrete foundation", cat: "CONCRETE", color: "#7aa2ff", desc: "Pier or footing that carries the column. Built before the steel arrives, so the anchor bolt plan must be right." },
  { id: "grout", name: "Grout pad", cat: "GROUT", color: "#a8a29e", desc: "Non-shrink grout between the concrete and the base plate. Its thickness changes the anchor rod projection." },
  { id: "rods", name: "Anchor rods (F1554)", cat: "ANCHOR RODS", color: "#fbbf24", desc: "Set in the concrete before the pour. Diameter, projection and layout come from the anchor bolt plan." },
  { id: "plate", name: "Base plate", cat: "PLATE", color: "#94a3b8", desc: "A36 or A572 Gr 50 plate, welded to the column. Holes are bigger than the rods to allow setting tolerance." },
  { id: "nuts", name: "Nuts and washers", cat: "HARDWARE", color: "#fcd34d", desc: "Heavy hex nuts and plate washers. Leveling nuts under the plate set the elevation." },
  { id: "col", name: "W14 steel column", cat: "STRUCTURAL STEEL", color: "#22d3ee", desc: "ASTM A992 wide-flange column. Profile, length, cuts and holes all come from the Tekla model." },
  { id: "shear", name: "Shear plates", cat: "CONNECTION", color: "#60a5fa", desc: "Plates welded to the column flange. The beam web bolts to them. Component settings follow the connection schedule." },
  { id: "beamL", name: "Beam W18 (left)", cat: "STRUCTURAL STEEL", color: "#38bdf8", desc: "A992 beam with a bolted web connection. Length is set back from the column face to allow erection clearance." },
  { id: "beamR", name: "Beam W18 (right)", cat: "STRUCTURAL STEEL", color: "#38bdf8", desc: "Mirror of the left beam. Identical beams share the same part mark in the numbering." },
  { id: "bolts", name: "Bolts (ASTM A325)", cat: "BOLTS", color: "#f97316", desc: "Structural bolts through the shear plate and beam web. Check diameter, count, edge distance and hole type." },
];

function buildModel(THREE, kind, accent) {
  const root = new THREE.Group();
  const parts = {};
  const pickables = [];
  const defs = kind === "rebar" ? REBAR_PARTS : STEEL_PARTS;
  defs.forEach(d => {
    const g = new THREE.Group();
    root.add(g);
    parts[d.id] = { ...d, group: g, mats: [], explode: new THREE.Vector3(), base: new THREE.Vector3() };
  });
  const up = new THREE.Vector3(0, 1, 0);

  function mat(partId, opts) {
    const m = new THREE.MeshStandardMaterial(opts);
    m.userData.base = { color: m.color.clone(), opacity: m.opacity, emissive: m.emissive.clone() };
    parts[partId].mats.push(m);
    return m;
  }
  function add(partId, mesh) { mesh.userData.partId = partId; parts[partId].group.add(mesh); pickables.push(mesh); return mesh; }
  function box(partId, w, h, d, x, y, z, m) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); return add(partId, mesh);
  }
  function seg(partId, a, b, r, m, rs = 10) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const dir = B.clone().sub(A); const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, rs), m);
    mesh.position.copy(A.clone().add(B).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    return add(partId, mesh);
  }
  function glass(partId, w, h, d, x, y, z, color) {
    const m = mat(partId, { color, transparent: true, opacity: 0.16, roughness: 0.9, metalness: 0, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); add(partId, mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0x9ec5ff, transparent: true, opacity: 0.55 }));
    edges.position.copy(mesh.position); parts[partId].group.add(edges);
    return mesh;
  }

  let target = new THREE.Vector3(), radius = 11, groundY = 0;

  if (kind === "rebar") {
    groundY = -0.05;
    target.set(0, 2.9, 0); radius = 18;
    const orange = (id, c) => mat(id, { color: c, metalness: 0.35, roughness: 0.45 });
    // concrete
    glass("conc", 7, 2, 7, 0, 1, 0, "#6b8cff");
    glass("pier", 1.7, 3.4, 1.7, 0, 3.7, 0, "#6b8cff");
    // chairs under the mat
    const mc = mat("chairs", { color: "#94a3b8", roughness: 0.7 });
    [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4], [0, 0], [0, -2.4], [0, 2.4], [-2.4, 0], [2.4, 0]].forEach(([x, z]) => {
      box("chairs", 0.22, 0.25, 0.22, x, 0.125, z, mc);
    });
    // bottom mat
    const mx = orange("botx", "#f97316"), my = orange("boty", "#fb923c");
    const n = 9, span = 5.6, rBar = 0.045;
    for (let i = 0; i < n; i++) {
      const p = -span / 2 + (span / (n - 1)) * i;
      // direction 1 (along X), lower layer
      seg("botx", [-3.2, 0.32, p], [3.2, 0.32, p], rBar, mx);
      seg("botx", [-3.2, 0.32, p], [-3.2, 0.95, p], rBar, mx);
      seg("botx", [3.2, 0.32, p], [3.2, 0.95, p], rBar, mx);
      // direction 2 (along Z), upper layer
      seg("boty", [p, 0.41, -3.2], [p, 0.41, 3.2], rBar, my);
      seg("boty", [p, 0.41, -3.2], [p, 1.04, -3.2], rBar, my);
      seg("boty", [p, 0.41, 3.2], [p, 1.04, 3.2], rBar, my);
    }
    // dowels / column bars
    const md = mat("dowels", { color: "#fbbf24", metalness: 0.35, roughness: 0.4 });
    const o = 0.58;
    const pos = [[-o, -o], [0, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [0, o], [o, o]];
    pos.forEach(([x, z]) => {
      seg("dowels", [x, 0.5, z], [x, 5.2, z], 0.06, md);
      const dx = Math.sign(x) || 0, dz = Math.sign(z) || 0;
      const l = Math.hypot(dx, dz) || 1;
      seg("dowels", [x, 0.5, z], [x + (dx / l) * 0.9, 0.5, z + (dz / l) * 0.9], 0.06, md);
    });
    // ties
    const mt = mat("ties", { color: "#34d399", metalness: 0.25, roughness: 0.45 });
    for (let y = 2.35; y <= 4.9; y += 0.5) {
      const h = 0.66;
      [[[-h, y, -h], [h, y, -h]], [[h, y, -h], [h, y, h]], [[h, y, h], [-h, y, h]], [[-h, y, h], [-h, y, -h]]].forEach(([a, b]) => seg("ties", a, b, 0.032, mt, 8));
    }
    // explode vectors
    parts.conc.explode.set(0, -2.6, 0);
    parts.pier.explode.set(0, 2.6, 0);
    parts.chairs.explode.set(0, -1.2, 0);
    parts.botx.explode.set(0, -0.2, 0);
    parts.boty.explode.set(0, 0.85, 0);
    parts.dowels.explode.set(0, 2.1, 0);
    parts.ties.explode.set(2.6, 2.1, 0);
  } else {
    groundY = -0.05;
    target.set(0, 3.1, 0); radius = 22;
    const steel = (id, c) => mat(id, { color: c, metalness: 0.65, roughness: 0.42 });
    glass("found", 5, 1.6, 5, 0, -0.8, 0, "#6b8cff");
    box("grout", 2.1, 0.1, 2.1, 0, 0.05, 0, steel("grout", "#8d8d86"));
    box("plate", 1.8, 0.14, 1.8, 0, 0.17, 0, steel("plate", "#8b97a8"));
    // anchor rods, nuts, washers
    const mr = steel("rods", "#d4a017"), mn = steel("nuts", "#c9b458"), mw = steel("nuts", "#a8a29e");
    [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]].forEach(([x, z]) => {
      seg("rods", [x, -1.1, z], [x, 0.75, z], 0.05, mr);
      // washer
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 20), mw); w.position.set(x, 0.255, z); add("nuts", w);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 6), mn); nut.position.set(x, 0.32, z); add("nuts", nut);
      const nut2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 6), mn); nut2.position.set(x, 0.1 - 0.03, z); add("nuts", nut2);
    });
    // W14 column: flanges face the beams (normal to X)
    const mc = steel("col", "#7da4c7");
    const colTop = 7.0, colBot = 0.24, h = colTop - colBot, cy = (colTop + colBot) / 2;
    const d = 1.17, bf = 1.0, tf = 0.07, tw = 0.05;
    box("col", tf, h, bf, -(d / 2 - tf / 2), cy, 0, mc);
    box("col", tf, h, bf, (d / 2 - tf / 2), cy, 0, mc);
    box("col", d - 2 * tf, h, tw, 0, cy, 0, mc);
    box("col", d + 0.1, 0.05, bf + 0.1, 0, colTop + 0.02, 0, mc); // cap plate
    // beams (W18) both sides, top of steel at y=6.6
    const mbL = steel("beamL", "#8fb4d9"), mbR = steel("beamR", "#8fb4d9");
    const bd = 0.75, bbf = 0.5, btf = 0.045, btw = 0.03, L = 3.4, by = 6.0, gap = 0.04;
    function beam(id, m, sgn) {
      const x0 = sgn * (d / 2 + gap), cx = x0 + sgn * L / 2;
      box(id, L, btf, bbf, cx, by + bd / 2 - btf / 2, 0, m);
      box(id, L, btf, bbf, cx, by - bd / 2 + btf / 2, 0, m);
      box(id, L, bd - 2 * btf, btw, cx, by, 0, m);
    }
    beam("beamL", mbL, -1); beam("beamR", mbR, 1);
    // shear plates + bolts
    const ms = steel("shear", "#5b8fd6"), mb = steel("bolts", "#f97316");
    [-1, 1].forEach(sgn => {
      const px = sgn * (d / 2 + 0.2);
      box("shear", 0.4, 0.62, 0.03, px, by + 0.05, -(btw / 2 + 0.015) - 0.0, ms);
      [0.2, 0, -0.2].forEach(dy => {
        const bx = sgn * (d / 2 + 0.2);
        seg("bolts", [bx, by + 0.05 + dy, -0.12], [bx, by + 0.05 + dy, 0.09], 0.035, mb, 12);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 6), mb);
        head.rotation.x = Math.PI / 2; head.position.set(bx, by + 0.05 + dy, 0.105); add("bolts", head);
        const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 6), mb);
        hn.rotation.x = Math.PI / 2; hn.position.set(bx, by + 0.05 + dy, -0.14); add("bolts", hn);
      });
    });
    parts.found.explode.set(0, -2.6, 0);
    parts.grout.explode.set(0, -0.9, 0);
    parts.rods.explode.set(0, -1.6, 0);
    parts.plate.explode.set(0, 0.0, 0);
    parts.nuts.explode.set(0, 0.9, 0);
    parts.col.explode.set(0, 1.6, 0);
    parts.shear.explode.set(0, 1.6, 1.4);
    parts.beamL.explode.set(-2.4, 1.6, 0);
    parts.beamR.explode.set(2.4, 1.6, 0);
    parts.bolts.explode.set(0, 1.6, 2.6);
  }

  return { root, parts, pickables, target, radius, groundY };
}

// ───────────────────────── 3D viewer component ─────────────────────────
function Viewer3D({ kind, accent, active, setActive, exploded, autoRotate, resetKey, height, toggleExplode }) {
  const hostRef = useRef(null), canvasRef = useRef(null), labelRef = useRef(null);
  const st = useRef({ active: null, exploded: false, auto: true, resetKey: 0 });
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  st.current.active = active; st.current.exploded = exploded; st.current.auto = autoRotate; st.current.toggle = toggleExplode;

  useEffect(() => {
    let disposed = false, raf = 0, cleanup = () => {};
    setReady(false); setErr("");
    loadThree().then(THREE => {
      if (disposed) return;
      const host = hostRef.current, canvas = canvasRef.current;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
      catch (e) { setErr("This browser or PC cannot show 3D (WebGL is off). Update the browser or enable hardware acceleration."); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
      const model = buildModel(THREE, kind, accent);
      scene.add(model.root);
      // lights
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2030, 1.3));
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 12, 8); scene.add(key);
      const rim = new THREE.DirectionalLight(0x6aa8ff, 1.4); rim.position.set(-8, 5, -6); scene.add(rim);
      const warm = new THREE.PointLight(0xff8a3d, 30, 30); warm.position.set(-4, 2, 6); scene.add(warm);
      // ground grid
      const grid = new THREE.GridHelper(22, 22, 0x2a3a66, 0x182040); grid.position.y = model.groundY - 0.02; grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);

      const view = { theta: 0.9, phi: 1.12, radius: model.radius, tTheta: 0.9, tPhi: 1.12, tRadius: model.radius, drag: false, moved: 0, lx: 0, ly: 0, ex: 0 };
      const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), tmp = new THREE.Vector3(), box = new THREE.Box3();
      let lastReset = st.current.resetKey, hoverId = null;

      function size() {
        const w = host.clientWidth, h = host.clientHeight;
        renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
      }
      size();
      const ro = new ResizeObserver(size); ro.observe(host);

      function pick(ev) {
        const r = canvas.getBoundingClientRect();
        mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(model.pickables, false)[0];
        return hit ? hit.object.userData.partId : null;
      }
      const down = e => { view.drag = true; view.moved = 0; view.lx = e.clientX; view.ly = e.clientY; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); };
      const move = e => {
        if (view.drag) {
          const dx = e.clientX - view.lx, dy = e.clientY - view.ly; view.lx = e.clientX; view.ly = e.clientY; view.moved += Math.abs(dx) + Math.abs(dy);
          view.tTheta -= dx * 0.008; view.tPhi = Math.min(1.6, Math.max(0.25, view.tPhi - dy * 0.006));
        } else {
          const id = pick(e);
          if (id !== hoverId) { hoverId = id; setActive(id); }
          canvas.style.cursor = id ? "pointer" : "grab";
        }
      };
      const up = e => {
        const wasClick = view.drag && view.moved < 6;
        view.drag = false;
        if (wasClick) { const id = pick(e); if (id) setActive(id); st.current.toggle && st.current.toggle(); }
      };
      const leave = () => { if (!view.drag) { hoverId = null; setActive(null); } };
      const wheel = e => { e.preventDefault(); view.tRadius = Math.min(model.radius * 1.8, Math.max(model.radius * 0.45, view.tRadius * (1 + Math.sign(e.deltaY) * 0.08))); };
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up); canvas.addEventListener("pointerleave", leave);
      canvas.addEventListener("wheel", wheel, { passive: false });

      function frame() {
        raf = requestAnimationFrame(frame);
        if (lastReset !== st.current.resetKey) { lastReset = st.current.resetKey; view.tTheta = 0.9; view.tPhi = 1.12; view.tRadius = model.radius; }
        if (st.current.auto && !view.drag) view.tTheta += 0.0035;
        view.theta += (view.tTheta - view.theta) * 0.12; view.phi += (view.tPhi - view.phi) * 0.12; view.radius += (view.tRadius - view.radius) * 0.12;
        camera.position.set(
          model.target.x + view.radius * Math.sin(view.phi) * Math.sin(view.theta),
          model.target.y + view.radius * Math.cos(view.phi),
          model.target.z + view.radius * Math.sin(view.phi) * Math.cos(view.theta));
        camera.lookAt(model.target);
        // explode animation
        view.ex += ((st.current.exploded ? 1 : 0) - view.ex) * 0.09;
        const act = st.current.active;
        Object.values(model.parts).forEach(p => {
          p.group.position.copy(p.explode).multiplyScalar(view.ex);
          const on = act === p.id;
          p.mats.forEach(m => {
            const b = m.userData.base;
            m.emissive.copy(on ? new THREE.Color(p.color) : b.emissive);
            m.emissiveIntensity = on ? 0.55 : 1;
            if (m.transparent) m.opacity = on ? 0.38 : b.opacity;
          });
        });
        renderer.render(scene, camera);
        // label overlay
        const lab = labelRef.current;
        if (lab) {
          const p = act && model.parts[act];
          if (p) {
            box.setFromObject(p.group); box.getCenter(tmp); tmp.project(camera);
            const w = host.clientWidth, h = host.clientHeight;
            const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
            lab.style.opacity = "1";
            lab.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
            lab.dataset.cat = p.cat; lab.dataset.name = p.name;
            lab.querySelector(".cat").textContent = p.cat; lab.querySelector(".nm").textContent = p.name;
            lab.querySelector(".dot").style.background = p.color;
          } else lab.style.opacity = "0";
        }
      }
      frame();
      if (!disposed) setReady(true);
      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect();
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointerleave", leave);
        canvas.removeEventListener("wheel", wheel);
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
        renderer.dispose();
      };
    }).catch(() => { if (!disposed) setErr("Could not load the 3D engine (file /vendor/three.min.js). Copy the 'public/vendor' folder to the server and rebuild."); });
    return () => { disposed = true; cleanup(); };
  }, [kind, accent]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { st.current.resetKey = resetKey; }, [resetKey]);
  // click on empty space toggles explode via parent (set in ref so the render loop can call it)
  return (
    <div ref={hostRef} style={{ position: "relative", width: "100%", height, borderRadius: 16, overflow: "hidden",
      background: "radial-gradient(ellipse at 70% 30%, #1b2a5a 0%, #0c1230 45%, #070a1a 100%)", border: "1px solid #25306a" }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none", cursor: "grab" }} />
      <div ref={labelRef} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", opacity: 0, transition: "opacity .15s" }}>
        <span className="dot" style={{ position: "absolute", left: -5, top: -5, width: 10, height: 10, borderRadius: "50%", boxShadow: "0 0 0 3px #0008" }} />
        <div style={{ position: "absolute", left: 22, top: -26, background: "#0b1026ee", border: "1px solid #f97316", borderRadius: 8, padding: "5px 10px", whiteSpace: "nowrap", boxShadow: "0 6px 20px #0009" }}>
          <div className="cat" style={{ fontSize: 9, letterSpacing: ".12em", color: "#22d3ee", fontWeight: 800 }} />
          <div className="nm" style={{ fontSize: 13, color: "#fff", fontWeight: 700 }} />
        </div>
      </div>
      {!ready && !err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9db0e8", fontSize: 13 }}>Loading 3D model...</div>}
      {err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fca5a5", fontSize: 13, padding: 24, textAlign: "center" }}>{err}</div>}
      <div style={{ position: "absolute", left: 14, bottom: 10, fontSize: 11, color: "#7f8fc0", pointerEvents: "none" }}>Drag to rotate · Scroll to zoom · Click for exploded view</div>
    </div>
  );
}

// ───────────────────────── Page ─────────────────────────
export default function TrainingPage({ C: theme }) {
  const C = theme || { bg: "#0f1424", card: "#171d33", surface: "#1d2540", border: "#2a3358", t1: "#f1f5f9", t2: "#cbd5e1", t3: "#8b97b8", accent: "#f97316", green: "#22c55e", red: "#ef4444" };
  const [courseId, setCourseId] = useState("autocad");
  const [lessonIdx, setLessonIdx] = useState({ autocad: 0, tekla: 0 });
  const [exploded, setExploded] = useState(false);
  const [auto, setAuto] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [active, setActive] = useState(null);
  const [checks, setChecks] = useState({});
  const [answers, setAnswers] = useState({});
  const course = COURSES[courseId];
  const kind = courseId === "autocad" ? "rebar" : "steel";
  const parts = kind === "rebar" ? REBAR_PARTS : STEEL_PARTS;
  const li = lessonIdx[courseId];
  const lesson = course.lessons[li];
  const accent = course.color;
  const activePart = parts.find(p => p.id === active);
  const topRef = useRef(null);

  // click on the canvas background toggles the exploded view (set up through the viewer's state ref)
  const toggleExplode = () => setExploded(v => !v);

  function go(i) { setLessonIdx(p => ({ ...p, [courseId]: Math.max(0, Math.min(course.lessons.length - 1, i)) })); }
  const doneSteps = lesson.steps.filter((_, i) => checks[courseId + ":" + lesson.id + ":" + i]).length;
  const quizDone = lesson.quiz.filter((_, qi) => answers[lesson.id + ":" + qi] !== undefined).length;
  const quizRight = lesson.quiz.filter((q, qi) => answers[lesson.id + ":" + qi] === q.answer).length;

  const card = { background: C.card, border: "1px solid " + C.border, borderRadius: 16, padding: 20 };
  const pill = (on, col) => ({ padding: "7px 14px", borderRadius: 999, border: "1px solid " + (on ? col : C.border), background: on ? col + "22" : "transparent", color: on ? col : C.t2, fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" });

  return (
    <div ref={topRef} style={{ maxWidth: 1280, margin: "0 auto", paddingBottom: 40 }}>
      {/* Hero */}
      <div style={{ borderRadius: 20, padding: "28px 30px", marginBottom: 18, border: "1px solid #25306a",
        background: "radial-gradient(ellipse at 85% 0%, #24367e 0%, #0e1536 50%, #080b1e 100%)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -80, top: -80, width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle," + accent + "44,transparent 65%)" }} />
        <div style={{ fontSize: 12, letterSpacing: ".18em", color: "#22d3ee", fontWeight: 800 }}>RDS TECHSERV · MANAGER</div>
        <h1 style={{ margin: "6px 0 6px", fontSize: 34, lineHeight: 1.1, color: "#fff", fontWeight: 800 }}>
          Training for <span style={{ background: "linear-gradient(90deg,#22d3ee,#818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Freshers</span>
        </h1>
        <p style={{ margin: 0, maxWidth: 720, color: "#a9b6e0", fontSize: 14, lineHeight: 1.6 }}>
          Two separate courses, taught the way a senior detailer with 15+ years would teach you on the floor.
          Pick a course, rotate the 3D model to see the parts, then work through the twelve lessons one by one.
        </p>
        <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
          {Object.values(COURSES).map(c => {
            const on = c.id === courseId;
            return (
              <button key={c.id} onClick={() => { setCourseId(c.id); setActive(null); setExploded(false); }}
                style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "12px 18px", minWidth: 230, borderRadius: 14,
                  border: "1px solid " + (on ? c.color : "#2b3770"), background: on ? c.color + "22" : "#0b1230aa", color: "#fff",
                  boxShadow: on ? "0 0 0 2px " + c.color + "55, 0 8px 28px " + c.color + "33" : "none" }}>
                <div style={{ fontSize: 11, letterSpacing: ".12em", color: c.color, fontWeight: 800 }}>{c.badge.toUpperCase()}</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{c.short} Course</div>
                <div style={{ fontSize: 11, color: "#9fb0e6" }}>{c.lessons.length} lessons · beginner to job-ready</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main grid: 3D + lessons */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 18, alignItems: "start" }}>
        {/* 3D column */}
        <div style={{ position: "sticky", top: 8 }}>
          <Viewer3D key={kind} kind={kind} accent={accent} active={active} setActive={setActive}
            exploded={exploded} autoRotate={auto} resetKey={resetKey} height={430} toggleExplode={toggleExplode} />
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button onClick={toggleExplode} style={pill(exploded, accent)}>{exploded ? "Assemble" : "Exploded view"}</button>
            <button onClick={() => setAuto(v => !v)} style={pill(auto, "#22d3ee")}>Auto-rotate {auto ? "on" : "off"}</button>
            <button onClick={() => setResetKey(k => k + 1)} style={pill(false, accent)}>Reset view</button>
          </div>
          <div style={{ ...card, marginTop: 12, padding: 14 }}>
            <div style={{ fontSize: 11, letterSpacing: ".1em", fontWeight: 800, color: C.t3, marginBottom: 8 }}>
              {kind === "rebar" ? "REBAR MODEL - FOOTING AND COLUMN" : "STEEL MODEL - COLUMN, BEAMS AND BASE PLATE"}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {parts.map(p => (
                <button key={p.id} onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setActive(p.id)}
                  style={{ ...pill(active === p.id, p.color), padding: "5px 10px", fontSize: 11 }}>
                  <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: p.color, marginRight: 6 }} />{p.name}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12.5, color: C.t2, lineHeight: 1.6, minHeight: 56 }}>
              {activePart ? (<><b style={{ color: C.t1 }}>{activePart.name}.</b> {activePart.desc}</>) : "Hover a part name, or hover the model, to see what it is and how it appears on a drawing. Click the model to open the exploded view."}
            </div>
            <div style={{ fontSize: 10.5, color: C.t3, marginTop: 8 }}>Illustrative 3D visualization for training only. Sizes and details are not for fabrication or construction.</div>
          </div>
        </div>

        {/* Course column */}
        <div>
          <div style={{ ...card, marginBottom: 14 }}>
            <div style={{ fontSize: 12, letterSpacing: ".1em", fontWeight: 800, color: accent }}>{course.badge.toUpperCase()}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.t1, margin: "2px 0 8px" }}>{course.title}</div>
            <p style={{ margin: "0 0 12px", color: C.t2, fontSize: 13.5, lineHeight: 1.65 }}>{course.intro}</p>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".08em", color: C.t3, marginBottom: 6 }}>WHEN YOU FINISH YOU CAN</div>
            <ul style={{ margin: 0, paddingLeft: 18, color: C.t2, fontSize: 13, lineHeight: 1.7 }}>
              {course.outcomes.map((o, i) => <li key={i}>{o}</li>)}
            </ul>
          </div>

          {/* lesson picker */}
          <div style={{ ...card, marginBottom: 14, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, letterSpacing: ".08em", color: C.t3, marginBottom: 8 }}>
              <span>LESSONS</span><span>{li + 1} of {course.lessons.length}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {course.lessons.map((l, i) => (
                <button key={l.id} onClick={() => go(i)} title={l.title}
                  style={{ width: 38, height: 38, borderRadius: 10, border: "1px solid " + (i === li ? accent : C.border), background: i === li ? accent : "transparent",
                    color: i === li ? "#0b1020" : C.t2, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>{i + 1}</button>
              ))}
            </div>
          </div>

          {/* lesson */}
          <div style={{ ...card }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: accent }}>LESSON {li + 1} · {lesson.time.toUpperCase()}</div>
              <div style={{ fontSize: 11, color: C.t3 }}>Steps done {doneSteps}/{lesson.steps.length} · Quiz {quizRight}/{lesson.quiz.length}</div>
            </div>
            <h2 style={{ margin: "4px 0 6px", fontSize: 21, color: C.t1, lineHeight: 1.25 }}>{lesson.title}</h2>
            <div style={{ background: accent + "14", border: "1px solid " + accent + "44", borderRadius: 10, padding: "9px 12px", fontSize: 13, color: C.t1, marginBottom: 14 }}>
              <b style={{ color: accent }}>Goal:</b> {lesson.objective}
            </div>

            <Sec C={C} title="Key ideas" />
            <ul style={{ margin: "0 0 14px", paddingLeft: 18, color: C.t2, fontSize: 13.5, lineHeight: 1.7 }}>
              {lesson.concepts.map((c, i) => <li key={i} style={{ marginBottom: 4 }}>{c}</li>)}
            </ul>

            <Sec C={C} title="Do it step by step (tick each when done)" />
            <div style={{ display: "grid", gap: 6, marginBottom: 14 }}>
              {lesson.steps.map((s, i) => {
                const key = courseId + ":" + lesson.id + ":" + i, on = !!checks[key];
                return (
                  <label key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 10px", borderRadius: 10, cursor: "pointer",
                    background: on ? C.green + "14" : C.surface, border: "1px solid " + (on ? C.green + "66" : C.border) }}>
                    <input type="checkbox" checked={on} onChange={() => setChecks(p => ({ ...p, [key]: !p[key] }))} style={{ marginTop: 3, accentColor: accent }} />
                    <span style={{ fontSize: 13.5, color: C.t1, lineHeight: 1.55 }}><b style={{ color: accent }}>{i + 1}.</b> {s}</span>
                  </label>
                );
              })}
            </div>

            <div style={{ background: "#22d3ee12", border: "1px solid #22d3ee55", borderRadius: 12, padding: "11px 14px", marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: "#22d3ee", marginBottom: 3 }}>FROM A SENIOR WITH 15+ YEARS</div>
              <div style={{ fontSize: 13.5, color: C.t1, lineHeight: 1.65, fontStyle: "italic" }}>"{lesson.tip}"</div>
            </div>

            <Sec C={C} title="Common mistakes - avoid these" />
            <ul style={{ margin: "0 0 14px", paddingLeft: 18, color: C.t2, fontSize: 13.5, lineHeight: 1.7 }}>
              {lesson.mistakes.map((m, i) => <li key={i} style={{ color: "#fca5a5" }}><span style={{ color: C.t2 }}>{m}</span></li>)}
            </ul>

            <div style={{ background: accent + "14", border: "1px dashed " + accent + "88", borderRadius: 12, padding: "11px 14px", marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: accent, marginBottom: 3 }}>PRACTICE TASK</div>
              <div style={{ fontSize: 13.5, color: C.t1, lineHeight: 1.65 }}>{lesson.practice}</div>
              <div style={{ fontSize: 11.5, color: C.t3, marginTop: 6 }}>Show the result to your Team Leader before moving on.</div>
            </div>

            <Sec C={C} title="Quick quiz" />
            {lesson.quiz.map((q, qi) => {
              const key = lesson.id + ":" + qi, chosen = answers[key];
              return (
                <div key={qi} style={{ marginBottom: 12, padding: 12, borderRadius: 12, background: C.surface, border: "1px solid " + C.border }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: C.t1, marginBottom: 8 }}>{qi + 1}. {q.q}</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {q.options.map((o, oi) => {
                      const sel = chosen === oi, right = oi === q.answer, show = chosen !== undefined;
                      const col = show ? (right ? C.green : sel ? C.red : C.border) : C.border;
                      return (
                        <button key={oi} disabled={show} onClick={() => setAnswers(p => ({ ...p, [key]: oi }))}
                          style={{ textAlign: "left", padding: "8px 12px", borderRadius: 9, border: "1px solid " + col, fontFamily: "inherit", fontSize: 13,
                            background: show && right ? C.green + "18" : show && sel ? C.red + "18" : "transparent", color: C.t1, cursor: show ? "default" : "pointer" }}>
                          {String.fromCharCode(65 + oi)}. {o}
                        </button>
                      );
                    })}
                  </div>
                  {chosen !== undefined && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: chosen === q.answer ? C.green : "#fca5a5" }}>
                      {chosen === q.answer ? "Correct. " : "Not quite. "}<span style={{ color: C.t2 }}>{q.why}</span>
                    </div>
                  )}
                </div>
              );
            })}

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, gap: 10 }}>
              <button disabled={li === 0} onClick={() => { go(li - 1); topRef.current && topRef.current.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                style={{ ...pill(false, accent), opacity: li === 0 ? 0.4 : 1, cursor: li === 0 ? "default" : "pointer" }}>← Previous lesson</button>
              {li < course.lessons.length - 1 ? (
                <button onClick={() => { go(li + 1); topRef.current && topRef.current.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                  style={{ padding: "8px 18px", borderRadius: 999, border: "none", background: accent, color: "#0b1020", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Next lesson →</button>
              ) : (
                <div style={{ fontSize: 13, color: C.green, fontWeight: 700, alignSelf: "center" }}>Course complete. Show your practice work to your Team Leader.</div>
              )}
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: C.t3, marginTop: 10, lineHeight: 1.6 }}>
            Codes and numbers are typical US practice (ACI 318, CRSI, AISC). The project's contract documents and general notes always take priority.
          </div>
        </div>
      </div>
    </div>
  );
}

function Sec({ C, title }) {
  return <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: C.t3, margin: "2px 0 7px", textTransform: "uppercase" }}>{title}</div>;
}
