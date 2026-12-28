// Training - Admin / Manager / Team Leader page
// One 3D scene per lesson (Three.js from /vendor/three.min.js so it also works on the offline LAN site).
import { useState, useEffect, useRef } from "react";
import { COURSES } from "./trainingData.js";
import { buildScene } from "./trainingScenes.js";
import { NOTES } from "./trainingNotes.js";
import { LEARN, ELEMENTS } from "./trainingLearn.js";
import { Flow, Elements, Understand } from "./TrainingVisuals.jsx";
import { useSketch, SketchOverlay, SketchBar, SketchPanel } from "./TrainingSketch.jsx";
import CalcFloat from "./TrainingCalc.jsx";

let _threeP = null;
function loadThree() {
  if (!_threeP) {
    const url = "/vendor/three.min.js";
    _threeP = import(/* @vite-ignore */ url).catch(e => { _threeP = null; throw e; });
  }
  return _threeP;
}

const LEVELS = [
  { name: "Beginner", color: "#22c55e" },
  { name: "Intermediate", color: "#f59e0b" },
  { name: "Advanced", color: "#ef4444" },
];
const levelOf = i => (i >= 8 ? LEVELS[2] : i >= 4 ? LEVELS[1] : LEVELS[0]);
const STORE = "rds_training_v3";
function loadStore() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
const SWATCHES = ["#f97316", "#ef4444", "#facc15", "#22c55e", "#22d3ee", "#3b82f6", "#a78bfa", "#ec4899", "#ffffff", "#94a3b8", "#475569", "#111827"];
const COLORS = {}; // sceneId -> { partId: "#hex" } colour picked by the user (kept until the page is reloaded)
const NS = "http://www.w3.org/2000/svg";

// ───────────────────────── 3D viewer ─────────────────────────
function Viewer3D({ sceneId, accent, title, partList, active, setActive, selected, setSelected, onParts, onColor, onFull, height }) {
  const panelRef = useRef(null), wrapRef = useRef(null), hostRef = useRef(null), canvasRef = useRef(null), labelRef = useRef(null), svgRef = useRef(null);
  const st = useRef({}), api = useRef({});
  const [err, setErr] = useState(""), [ready, setReady] = useState(false);
  const [exploded, setExploded] = useState(false), [auto, setAuto] = useState(true), [resetKey, setResetKey] = useState(0), [notes, setNotes] = useState(true);
  const [full, setFull] = useState(false), [cssFull, setCssFull] = useState(false), [, bump] = useState(0);
  const isFull = full || cssFull, sk = useSketch();
  useEffect(() => { onFull && onFull(isFull ? wrapRef.current : null); return () => { onFull && onFull(null); }; }, [isFull]); // eslint-disable-line react-hooks/exhaustive-deps
  Object.assign(st.current, { active, selected, exploded, auto, resetKey, notes, leftPad: 12, isFull, setActive, setSelected });

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === wrapRef.current);
    const onKey = e => { if (e.key === "Escape") setCssFull(false); };
    document.addEventListener("fullscreenchange", onFs); window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("keydown", onKey); };
  }, []);
  function toggleFull() {
    const el = wrapRef.current; if (!el) return;
    if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen(); return; }
    if (cssFull) { setCssFull(false); return; }
    if (el.requestFullscreen) el.requestFullscreen().catch(() => setCssFull(true)); else setCssFull(true);
  }

  useEffect(() => {
    let disposed = false, raf = 0, cleanup = () => {};
    setReady(false); setErr("");
    loadThree().then(THREE => {
      if (disposed) return;
      const host = hostRef.current, canvas = canvasRef.current, svg = svgRef.current;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
      catch (e) { setErr("This browser cannot show 3D (WebGL is off). Update the browser or turn on hardware acceleration."); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
      const model = buildScene(THREE, sceneId);
      scene.add(model.root);
      const plist = Object.values(model.parts);
      onParts && onParts(plist.map(p => ({ id: p.id, name: p.name, cat: p.cat, color: p.color, desc: p.desc, note: (NOTES[sceneId] || {})[p.id] || "" })));
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2030, 1.3));
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 12, 8); scene.add(key);
      const rim = new THREE.DirectionalLight(0x6aa8ff, 1.4); rim.position.set(-8, 5, -6); scene.add(rim);
      const under = new THREE.DirectionalLight(0x8899ff, 0.9); under.position.set(0, -10, 0); scene.add(under);
      const warm = new THREE.PointLight(0xff8a3d, 30, 40); warm.position.set(-4, 2, 6); scene.add(warm);
      const grid = new THREE.GridHelper(36, 36, 0x2a3a66, 0x182040); grid.position.y = model.groundY - 0.02; grid.material.transparent = true; grid.material.opacity = 0.5; scene.add(grid);

      const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), tmp = new THREE.Vector3(), bx = new THREE.Box3(), cc = new THREE.Vector3(), sz = new THREE.Vector3();
      // rest centre and size of every part (used for focus)
      plist.forEach(p => { p.group.position.set(0, 0, 0); bx.setFromObject(p.group); p._c = bx.getCenter(new THREE.Vector3()); p._d = bx.getSize(new THREE.Vector3()).length(); p._k = 0; p._hex = undefined; });
      // candidate anchor meshes per part (biggest first) so dots/arrows always land on real geometry
      plist.forEach(p => {
        const arr = [];
        p.group.traverse(o => { if (o.isMesh) { bx.setFromObject(o); arr.push({ o, v: bx.getSize(new THREE.Vector3()).toArray().reduce((a, b) => a * Math.max(b, 0.02), 1) }); } });
        arr.sort((a, b) => b.v - a.v); p._cand = arr.slice(0, 4).map(x => x.o); p._all = arr.slice(0, 60).map(x => x.o);
      });
      const view = { theta: 0.9, phi: 1.12, radius: model.radius, tTheta: 0.9, tPhi: 1.12, tRadius: model.radius, drag: false, moved: 0, lx: 0, ly: 0, spin: 0, tg: model.target.clone() };
      let lastReset = st.current.resetKey, hoverId = null, hoverT = 0;
      api.current.setView = (th, ph) => {
        let d = (th - view.tTheta) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        view.tTheta += d; view.tPhi = ph; view.tRadius = model.radius; view.spin = 0;
      };
      api.current.spin = () => { view.spin = 2 * Math.PI; view.tPhi = 1.1; view.tRadius = model.radius; };
      api.current.setColor = (id, hex) => { COLORS[sceneId] = Object.assign({}, COLORS[sceneId], { [id]: hex }); if (!hex) delete COLORS[sceneId][id]; onColor && onColor(); bump(n => n + 1); };

      // ---- explainer overlay (sketch circles, brackets, dots, arrows, labels) ----
      svg.innerHTML = "";
      const mk = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
      const ann = plist.map((p, i) => {
        const g = mk("g", {});
        const leader = mk("path", { fill: "none", "stroke-linecap": "round" }), arrow = mk("polygon", {}), dot = mk("circle", { r: 5, stroke: "#fff", "stroke-width": 1.5 });
        const lab = mk("g", { style: "cursor:pointer;pointer-events:auto" });
        const bg = mk("rect", { height: 24, rx: 12, fill: "#0b1230", "fill-opacity": 0.92, "stroke-width": 1.5 });
        const badge = mk("circle", { r: 9, cy: 12, cx: 12 }), num = mk("text", { x: 12, y: 16, "text-anchor": "middle", "font-size": 11, "font-weight": 800, fill: "#0b1020" });
        const txt = mk("text", { x: 27, y: 16, "font-size": 12, "font-weight": 700, fill: "#fff" });
        num.textContent = String(i + 1); txt.textContent = p.name;
        lab.append(bg, badge, num, txt);
        lab.addEventListener("click", ev => { ev.stopPropagation(); st.current.setSelected(st.current.selected === p.id ? null : p.id); });
        g.append(leader, arrow, dot, lab); svg.appendChild(g);
        return { p, i, g, leader, arrow, dot, lab, bg, badge, lw: Math.min(230, p.name.length * 6.6 + 42) };
      });
      ann.forEach(a => { a.bg.setAttribute("width", a.lw); });
      const maxLw = ann.reduce((m, a) => Math.max(m, a.lw), 0); let camZoom = 1;

      function size() { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); svg.setAttribute("viewBox", "0 0 " + w + " " + h); }
      size(); const ro = new ResizeObserver(size); ro.observe(host);
      function pick(ev) {
        const r = canvas.getBoundingClientRect();
        mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(model.pickables, false)[0]; return hit ? hit.object.userData.partId : null;
      }
      const down = e => { view.drag = true; view.moved = 0; view.lx = e.clientX; view.ly = e.clientY; view.spin = 0; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); };
      const move = e => {
        if (view.drag) {
          const dx = e.clientX - view.lx, dy = e.clientY - view.ly; view.lx = e.clientX; view.ly = e.clientY; view.moved += Math.abs(dx) + Math.abs(dy);
          view.tTheta -= dx * 0.008; view.tPhi = Math.min(Math.PI - 0.04, Math.max(0.04, view.tPhi - dy * 0.006));
        } else {
          const id = pick(e);
          if (id) { clearTimeout(hoverT); if (id !== hoverId) { hoverId = id; st.current.setActive(id); } canvas.style.cursor = "pointer"; }
          else if (hoverId && !hoverT) { hoverT = setTimeout(() => { hoverT = 0; hoverId = null; st.current.setActive(null); canvas.style.cursor = "grab"; }, 180); } // short delay: no flicker at part edges
          else if (!hoverId) canvas.style.cursor = "grab";
        }
      };
      const up = e => { const click = view.drag && view.moved < 6; view.drag = false; if (click) { const id = pick(e); st.current.setSelected(id && id === st.current.selected ? null : id); } };
      const leave = () => { clearTimeout(hoverT); hoverT = 0; if (!view.drag) { hoverId = null; st.current.setActive(null); } };
      const wheel = e => { e.preventDefault(); view.tRadius = Math.min(model.radius * 1.8, Math.max(model.radius * 0.2, view.tRadius * (1 + Math.sign(e.deltaY) * 0.08))); };
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointerleave", leave); canvas.addEventListener("wheel", wheel, { passive: false });

      function frame() {
        raf = requestAnimationFrame(frame);
        const S = st.current, sel = S.selected, act = S.active, ovr = COLORS[sceneId] || {};
        if (lastReset !== S.resetKey) { lastReset = S.resetKey; view.tTheta = 0.9; view.tPhi = 1.12; view.tRadius = model.radius; view.spin = 0; }
        if (view.spin > 0) { view.tTheta += 0.05; view.spin -= 0.05; } else if (S.auto && !view.drag && !sel) view.tTheta += 0.0035;
        // focus on the selected part
        const sp = sel && model.parts[sel];
        let dTarget = model.target, dRadius = view.tRadius;
        if (sp) { dTarget = tmp.copy(sp._c).addScaledVector(sp.explode, 1.3); dRadius = Math.min(model.radius * 0.85, Math.max(model.radius * 0.28, sp._d * 1.9 + 3)); }
        view.tg.lerp(dTarget, 0.1);
        view.theta += (view.tTheta - view.theta) * 0.12; view.phi += (view.tPhi - view.phi) * 0.12; view.radius += ((sp ? dRadius : view.tRadius) - view.radius) * 0.1;
        // keep the model between the two label columns so labels never sit on top of it
        { const Wz = host.clientWidth, gut = S.notes ? Math.min(maxLw + 26, Wz * 0.22) : 0, tz = Math.max(0.5, (Wz - 2 * gut) / Wz);
          camZoom += (tz - camZoom) * 0.15; if (Math.abs(camera.zoom - camZoom) > 0.0005) { camera.zoom = camZoom; camera.updateProjectionMatrix(); } }
        camera.position.set(view.tg.x + view.radius * Math.sin(view.phi) * Math.sin(view.theta), view.tg.y + view.radius * Math.cos(view.phi), view.tg.z + view.radius * Math.sin(view.phi) * Math.cos(view.theta));
        camera.lookAt(view.tg);
        plist.forEach(p => {
          const want = sel === p.id ? 1.3 : S.exploded ? 1 : 0;
          p._k += (want - p._k) * 0.12; p.group.position.copy(p.explode).multiplyScalar(p._k);
          const on = act === p.id || sel === p.id, dim = !!sel && sel !== p.id, hex = ovr[p.id];
          if (hex !== p._hex) { p._hex = hex; p.mats.forEach(m => { if (hex) m.color.set(hex); else m.color.copy(m.userData.base.color); }); }
          p.mats.forEach(m => {
            const b = m.userData.base;
            if (m.userData.bt === undefined) { m.userData.bt = m.transparent; m.userData.bd = m.depthWrite; m.userData.dim = false; }
            if (m.userData.dim !== dim) { m.userData.dim = dim; m.transparent = m.userData.bt || dim; m.depthWrite = dim ? false : m.userData.bd; m.needsUpdate = true; }
            if (on) m.emissive.set(hex || p.color); else m.emissive.copy(b.emissive);
            m.emissiveIntensity = on ? 0.5 : 1;
            const tgt = m.userData.bt ? (on ? 0.38 : dim ? 0.04 : b.opacity) : (dim ? 0.15 : 1);
            m.opacity += (tgt - m.opacity) * 0.2;
          });
        });
        renderer.render(scene, camera);
        const W = host.clientWidth, H = host.clientHeight;
        // simple hover tag (only when explainer notes are off)
        const lab = labelRef.current;
        if (lab) {
          const p = !S.notes && act && model.parts[act];
          if (p) { bx.setFromObject(p.group); bx.getCenter(cc); cc.project(camera); lab.style.opacity = "1"; lab.style.transform = "translate(" + Math.round((cc.x * 0.5 + 0.5) * W) + "px," + Math.round((-cc.y * 0.5 + 0.5) * H) + "px)"; lab.querySelector(".cat").textContent = p.cat; lab.querySelector(".nm").textContent = p.name; }
          else lab.style.opacity = "0";
        }
        // explainer overlay
        svg.style.display = S.notes ? "block" : "none";
        if (S.notes) {
          const items = [];
          ann.forEach(a => {
            const p = a.p;
            if (!p._cand[0]) { a.g.style.display = "none"; return; }
            a.fr = (a.fr || 0) + 1;
            let vis = false, pt = null;
            const ownOrSolid = h => h.object.userData.partId === p.id || !h.object.material.userData.bt;
            // 1) keep the anchor (a real surface point of THIS part) while it is still visible
            if (a.anc) {
              pt = p.group.localToWorld(a.anc.clone()); tmp.copy(pt).sub(camera.position); const d = tmp.length();
              ray.set(camera.position, tmp.normalize());
              const h = ray.intersectObjects(model.pickables, false).find(ownOrSolid);
              vis = !h || h.object.userData.partId === p.id || h.distance > d - 0.05;
              if (!vis) a.anc = null;
            }
            // 2) otherwise look for a visible surface point of this part by casting rays over its screen area
            if (!a.anc && (a.lastVis !== false || a.fr % 5 === 0)) {
              bx.setFromObject(p.group);
              let nx0 = 9, ny0 = 9, nx1 = -9, ny1 = -9, ok = true;
              for (let k = 0; k < 8; k++) {
                tmp.set(k & 1 ? bx.max.x : bx.min.x, k & 2 ? bx.max.y : bx.min.y, k & 4 ? bx.max.z : bx.min.z).project(camera);
                if (tmp.z > 1) ok = false; nx0 = Math.min(nx0, tmp.x); nx1 = Math.max(nx1, tmp.x); ny0 = Math.min(ny0, tmp.y); ny1 = Math.max(ny1, tmp.y);
              }
              if (ok) {
                nx0 = Math.max(-1, nx0); nx1 = Math.min(1, nx1); ny0 = Math.max(-1, ny0); ny1 = Math.min(1, ny1);
                const pts = [], N = 10;
                for (let gx = 0; gx < N; gx++) for (let gy = 0; gy < N; gy++) {
                  mouse.set(nx0 + (nx1 - nx0) * (gx + 0.5) / N, ny0 + (ny1 - ny0) * (gy + 0.5) / N); ray.setFromCamera(mouse, camera);
                  const h = ray.intersectObjects(model.pickables, false).find(ownOrSolid);
                  if (h && h.object.userData.partId === p.id) pts.push(h.point.clone());
                }
                if (!pts.length) for (const m of p._all) { // thin parts: aim straight at each piece
                  m.getWorldPosition(sz); tmp.copy(sz).sub(camera.position); ray.set(camera.position, tmp.normalize());
                  const h = ray.intersectObjects(model.pickables, false).find(ownOrSolid);
                  if (h && h.object.userData.partId === p.id) { pts.push(h.point.clone()); if (pts.length > 8) break; }
                }
                if (pts.length) {
                  const ctr = new THREE.Vector3(); pts.forEach(q => ctr.add(q)); ctr.multiplyScalar(1 / pts.length);
                  pts.sort((q, w) => q.distanceToSquared(ctr) - w.distanceToSquared(ctr));
                  a.anc = p.group.worldToLocal(pts[0].clone()); pt = pts[0]; vis = true;
                }
              }
            }
            a.lastVis = vis;
            if (!pt) { p._cand[0].getWorldPosition(cc); pt = cc; } // nothing visible: point at the hidden centre, drawn hollow
            a.vs = (a.vs === undefined ? (vis ? 1 : 0) : a.vs) + ((vis ? 1 : 0) - (a.vs === undefined ? (vis ? 1 : 0) : a.vs)) * 0.08; // smooth, no blinking
            if (a.v2 === undefined) a.v2 = a.vs > 0.5; else if (a.v2 && a.vs < 0.25) a.v2 = false; else if (!a.v2 && a.vs > 0.75) a.v2 = true; // hysteresis
            const vis2 = a.v2;
            tmp.copy(pt).project(camera);
            if (tmp.z > 1) { a.g.style.display = "none"; return; }
            a.vis = vis2; a.g.style.display = ""; a.cx = (tmp.x * 0.5 + 0.5) * W; a.cy = (-tmp.y * 0.5 + 0.5) * H; items.push(a);
          });
          items.forEach(a => { // keep each label on one side (with a dead zone) so it never jumps
            if (!a.side) a.side = a.cx < W / 2 ? "L" : "R";
            else if (a.side === "L" && a.cx > W / 2 + 50) a.side = "R";
            else if (a.side === "R" && a.cx < W / 2 - 50) a.side = "L";
          });
          ["L", "R"].forEach(side => {
            // same-height dots: nearest gets the top label, so lines fan out and never cross or run through other dots
            const arr = items.filter(a => a.side === side).sort((a, b) => { const ka = Math.round(a.cy / 26), kb = Math.round(b.cy / 26); return ka !== kb ? a.cy - b.cy : (side === "L" ? a.cx - b.cx : b.cx - a.cx); }); const pe = panelRef.current; let last = side === "L" && S.isFull && S.selected && pe ? 250 + 40 : 40;
            arr.forEach(a => { a.ly = Math.min(H - 70, Math.max(a.cy, last + 30, 56)); last = a.ly; });
          });
          items.forEach(a => {
            const p = a.p, col = ovr[p.id] || p.color, on = act === p.id || sel === p.id, fade = sel && sel !== p.id ? 0.18 : 1, sw = on ? 3 : 2;
            a.g.setAttribute("opacity", fade);
            const tx = a.side === "L" ? S.leftPad : W - 14 - a.lw;
            if (a.lxS === undefined) { a.lxS = tx; a.lyS = a.ly; } else { a.lxS += (tx - a.lxS) * 0.25; a.lyS += (a.ly - a.lyS) * 0.25; }
            const lx = a.lxS, ly = a.lyS - 12, ax = a.side === "L" ? lx + a.lw : lx, ay = a.lyS;
            a.lab.setAttribute("transform", "translate(" + lx.toFixed(1) + "," + ly.toFixed(1) + ")");
            a.bg.setAttribute("stroke", col); a.badge.setAttribute("fill", col);
            a.leader.setAttribute("d", "M" + ax.toFixed(1) + " " + ay.toFixed(1) + "L" + a.cx.toFixed(1) + " " + a.cy.toFixed(1)); a.leader.setAttribute("stroke", col); a.leader.setAttribute("stroke-width", sw - 0.4);
            const ang = Math.atan2(a.cy - ay, a.cx - ax), hx = a.cx - Math.cos(ang) * 6, hy = a.cy - Math.sin(ang) * 6, ah = 9, aw = 5;
            const bxp = hx - Math.cos(ang) * ah, byp = hy - Math.sin(ang) * ah, nx = -Math.sin(ang) * aw, ny = Math.cos(ang) * aw;
            a.arrow.setAttribute("points", hx + "," + hy + " " + (bxp + nx) + "," + (byp + ny) + " " + (bxp - nx) + "," + (byp - ny)); a.arrow.setAttribute("fill", col);
            a.dot.setAttribute("cx", a.cx); a.dot.setAttribute("cy", a.cy); a.dot.setAttribute("fill", a.vis ? col : "#0b1230"); a.dot.setAttribute("stroke", a.vis ? "#fff" : col); a.leader.setAttribute("stroke-dasharray", a.vis ? "" : "5 4");
          });
        }
      }
      frame(); setReady(true);
      cleanup = () => {
        cancelAnimationFrame(raf); clearTimeout(hoverT); ro.disconnect(); api.current = {};
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("wheel", wheel);
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
        renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      };
    }).catch(() => { if (!disposed) setErr("Could not load the 3D engine (/vendor/three.min.js). Copy the 'public/vendor' folder to the server and rebuild."); });
    return () => { disposed = true; cleanup(); };
  }, [sceneId]); // eslint-disable-line react-hooks/exhaustive-deps

  const btn = on => ({ pointerEvents: "auto", padding: "6px 12px", borderRadius: 999, border: "1px solid " + (on ? accent : "#34407f"), background: on ? accent : "#0b1230cc", color: on ? "#0b1020" : "#dbe4ff", fontWeight: 800, fontSize: 12, cursor: "pointer", fontFamily: "inherit", backdropFilter: "blur(6px)" });
  const vbtn = { pointerEvents: "auto", padding: "5px 10px", borderRadius: 9, border: "1px solid #34407f", background: "#0b1230cc", color: "#dbe4ff", fontWeight: 700, fontSize: 11, cursor: "pointer", fontFamily: "inherit", backdropFilter: "blur(6px)" };
  const selPart = partList.find(p => p.id === selected), selIdx = partList.findIndex(p => p.id === selected);
  const ovr = COLORS[sceneId] || {};
  const stepPart = d => { if (!partList.length) return; const n = selIdx < 0 ? (d > 0 ? 0 : partList.length - 1) : (selIdx + d + partList.length) % partList.length; setSelected(partList[n].id); };
  const view = (th, ph) => { setAuto(false); api.current.setView && api.current.setView(th, ph); };
  const wrapStyle = isFull
    ? { position: cssFull ? "fixed" : "relative", inset: cssFull ? 0 : undefined, zIndex: 99999, width: "100%", height: "100vh", borderRadius: 0, background: "#070a1a" }
    : { position: "relative", width: "100%", height, borderRadius: 18, border: "1px solid #25306a", background: "#070a1a" };
  return (
    <div ref={wrapRef} style={{ ...wrapStyle, overflow: "hidden" }}>
      <div ref={hostRef} style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 70% 25%, #1f3170 0%, #0c1230 48%, #070a1a 100%)" }}>
        <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none", cursor: "grab" }} />
        <svg ref={svgRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible" }} />
        <div ref={labelRef} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", opacity: 0, transition: "opacity .15s" }}>
          <div style={{ position: "absolute", left: 14, top: -22, background: "#0b1026ee", border: "1px solid " + accent, borderRadius: 8, padding: "4px 9px", whiteSpace: "nowrap" }}>
            <div className="cat" style={{ fontSize: 9, letterSpacing: ".12em", color: "#22d3ee", fontWeight: 800 }} />
            <div className="nm" style={{ fontSize: 12.5, color: "#fff", fontWeight: 700 }} />
          </div>
        </div>
      </div>
      <SketchOverlay sk={sk} />
      {!ready && !err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9db0e8", fontSize: 13 }}>Loading 3D model...</div>}
      {err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fca5a5", fontSize: 13, padding: 24, textAlign: "center" }}>{err}</div>}
      {/* top bar */}
      <div style={{ position: "absolute", zIndex: 6, left: 12, right: 12, top: 10, display: "flex", justifyContent: "space-between", gap: 8, pointerEvents: "none", flexWrap: "wrap" }}>
        <div style={{ fontSize: isFull ? 16 : 12, fontWeight: 800, color: "#fff", background: "#0b1230cc", border: "1px solid #34407f", borderRadius: 999, padding: "6px 14px", alignSelf: "flex-start" }}>{title}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={btn(notes)} onClick={() => setNotes(v => !v)}>✎ Notes {notes ? "on" : "off"}</button>
          <button style={btn(exploded)} onClick={() => setExploded(v => !v)}>{exploded ? "Assemble" : "Explode"}</button>
          <button style={btn(auto)} onClick={() => setAuto(v => !v)}>{auto ? "Rotating" : "Rotate"}</button>
          <button style={btn(false)} onClick={() => { setResetKey(k => k + 1); setSelected(null); }}>Reset</button>
          <button style={btn(isFull)} onClick={toggleFull}>{isFull ? "✕ Exit full view" : "⛶ Full view"}</button>
        </div>
      </div>
      {/* bottom: colour picker + views */}
      <div style={{ position: "absolute", zIndex: 6, left: 0, right: 0, bottom: 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, pointerEvents: "none", padding: "0 10px" }}>
        {selPart && (
          <div style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "center", background: "#0b1230ee", border: "1px solid " + (ovr[selPart.id] || selPart.color), borderRadius: 14, padding: "7px 10px", backdropFilter: "blur(8px)", maxWidth: "100%" }}>
            <button style={vbtn} onClick={() => stepPart(-1)}>◀</button>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#fff", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selIdx + 1}/{partList.length} · {selPart.name}</span>
            <button style={vbtn} onClick={() => stepPart(1)}>▶</button>
            <span style={{ width: 1, height: 18, background: "#34407f" }} />
            <span style={{ fontSize: 10.5, color: "#9db0e8", fontWeight: 800 }}>COLOUR</span>
            {SWATCHES.map(c => <button key={c} onClick={() => api.current.setColor && api.current.setColor(selPart.id, c)} title={c} style={{ width: 18, height: 18, borderRadius: "50%", border: (ovr[selPart.id] || "").toLowerCase() === c ? "2px solid #fff" : "1px solid #ffffff55", background: c, cursor: "pointer", padding: 0 }} />)}
            <input type="color" value={ovr[selPart.id] || selPart.color} onChange={e => api.current.setColor && api.current.setColor(selPart.id, e.target.value)} title="Pick any colour" style={{ width: 26, height: 22, border: "none", background: "none", padding: 0, cursor: "pointer" }} />
            <button style={vbtn} onClick={() => api.current.setColor && api.current.setColor(selPart.id, "")}>Reset colour</button>
            <button style={vbtn} onClick={() => setSelected(null)}>✕</button>
          </div>
        )}
        {isFull && (
          <div style={{ pointerEvents: "auto", display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "center", alignItems: "center", background: "#0b1230cc", border: "1px solid #34407f", borderRadius: 14, padding: "6px 8px", maxWidth: "min(96%, 900px)", backdropFilter: "blur(8px)" }}>
            <span style={{ fontSize: 9.5, letterSpacing: ".1em", fontWeight: 800, color: "#8b97b8", marginRight: 2 }}>PARTS</span>
            {partList.map((p, i) => {
              const col = ovr[p.id] || p.color, on = selected === p.id;
              return (
                <button key={p.id} onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setSelected(on ? null : p.id)}
                  style={{ padding: "3px 9px", borderRadius: 999, border: "1px solid " + (on ? col : "#34407f"), background: on ? col + "30" : "transparent", color: on ? "#fff" : "#cbd5e1", fontWeight: 700, fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>
                  <span style={{ display: "inline-block", width: 15, height: 15, lineHeight: "15px", textAlign: "center", borderRadius: "50%", background: col, color: "#0b1020", fontSize: 9.5, fontWeight: 800, marginRight: 5 }}>{i + 1}</span>{p.name}
                </button>
              );
            })}
          </div>
        )}
        <SketchBar sk={sk} accent={accent} />
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
          {[["Front", 0, 1.5], ["Right", Math.PI / 2, 1.5], ["Back", Math.PI, 1.5], ["Left", -Math.PI / 2, 1.5], ["Top", 0, 0.05], ["Bottom", 0, Math.PI - 0.05]].map(([n, th, ph]) => <button key={n} style={vbtn} onClick={() => view(th, ph)}>{n}</button>)}
          <button style={{ ...vbtn, borderColor: accent, color: accent }} onClick={() => { setAuto(false); setSelected(null); api.current.spin && api.current.spin(); }}>↻ 360° spin</button>
        </div>
        {!selPart && !sk.on && <div style={{ fontSize: 11, color: "#7f8fc0" }}>Click a part to expand it and change its colour · Drag to rotate in any direction · Scroll to zoom</div>}
        {sk.on && <div style={{ fontSize: 11, color: "#fbbf24" }}>Sketch is on: drawing on the screen. Turn it off to rotate the model.</div>}
      </div>
      {isFull && selected && (
        <div ref={panelRef} style={{ position: "absolute", zIndex: 6, left: 14, top: 64, width: 300, height: 250, overflow: "auto", background: "#0b1230ee", border: "1px solid #34407f", borderRadius: 14, padding: 12, backdropFilter: "blur(8px)" }}>
          <PartInfo p={partList.find(x => x.id === selected)} color={ovr} dark />
        </div>
      )}
    </div>
  );
}

function PartInfo({ p, color, dark, C }) {
  const t1 = dark ? "#fff" : C.t1, t2 = dark ? "#cbd5e1" : C.t2, t3 = dark ? "#8b97b8" : C.t3;
  if (!p) return <div style={{ fontSize: 13, color: t2, lineHeight: 1.55 }}>Click a part in the model, or pick one from the list, to see what it is and why it matters.</div>;
  const col = (color && color[p.id]) || p.color;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: col, boxShadow: "0 0 0 3px " + col + "44" }} />
        <span style={{ fontSize: 10, letterSpacing: ".12em", fontWeight: 800, color: t3 }}>{p.cat}</span>
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, color: t1, marginBottom: 6 }}>{p.name}</div>
      <div style={{ fontSize: 13.5, color: t2, lineHeight: 1.55 }}>{p.desc}</div>
      {p.note && <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 10, background: col + "18", border: "1px solid " + col + "55", fontSize: 13, color: t1, lineHeight: 1.55 }}>{p.note}</div>}
    </div>
  );
}

// ───────────────────────── Page ─────────────────────────
export default function TrainingPage({ C: theme, course: courseProp, onCourse }) {
  const C = theme || { bg: "#0f1424", card: "#171d33", surface: "#1d2540", border: "#2a3358", t1: "#f1f5f9", t2: "#cbd5e1", t3: "#8b97b8", accent: "#f97316", green: "#22c55e", red: "#ef4444" };
  const [courseId, setCourseId] = useState(courseProp || "autocad");
  const [idx, setIdx] = useState({ autocad: 0, tekla: 0, precast: 0, bim: 0, mep: 0 });
  const [store, setStore] = useState(() => { const s = loadStore(); return { done: s.done || {}, checks: s.checks || {} }; });
  const [active, setActive] = useState(null), [selected, setSelected] = useState(null);
  const [partList, setPartList] = useState([]);
  const [celebrate, setCelebrate] = useState(false), [, setCtick] = useState(0), [tabs, setTabs] = useState({}), [fsEl, setFsEl] = useState(null);
  const topRef = useRef(null), timer = useRef(null);
  const course = COURSES[courseId], li = idx[courseId], lesson = course.lessons[li], accent = course.color, lvl = levelOf(li);
  const { done, checks } = store;
  const learn = LEARN[lesson.id], tab = tabs[lesson.id] || (learn && learn.flow ? "flow" : "3d");
  const setTab = t => { setTabs(p => ({ ...p, [lesson.id]: t })); setActive(null); setSelected(null); };

  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }, [store]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (courseProp && courseProp !== courseId) { setCourseId(courseProp); setActive(null); setSelected(null); setCelebrate(false); } }, [courseProp]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepsDone = lesson.steps.filter((_, i) => checks[lesson.id + ":" + i]).length;
  const complete = stepsDone === lesson.steps.length;

  function goTo(i, scroll = true) {
    clearTimeout(timer.current); setCelebrate(false); setActive(null); setSelected(null);
    setIdx(p => ({ ...p, [courseId]: i }));
    if (scroll && topRef.current) topRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  useEffect(() => {
    if (complete && !done[lesson.id]) {
      setStore(s => ({ ...s, done: { ...s.done, [lesson.id]: true } }));
      setCelebrate(true);
      if (li < course.lessons.length - 1) { clearTimeout(timer.current); timer.current = setTimeout(() => goTo(li + 1), 2200); }
    }
  }, [complete]); // eslint-disable-line react-hooks/exhaustive-deps

  const tickStep = i => setStore(s => ({ ...s, checks: { ...s.checks, [lesson.id + ":" + i]: !s.checks[lesson.id + ":" + i] } }));
  function resetCourse() {
    if (!window.confirm("Clear your progress for the " + course.short + " course?")) return;
    const ids = new Set(course.lessons.map(l => l.id));
    setStore(s => ({ done: Object.fromEntries(Object.entries(s.done).filter(([k]) => !ids.has(k))), checks: Object.fromEntries(Object.entries(s.checks).filter(([k]) => !ids.has(k.split(":")[0]))) }));
    goTo(0);
  }

  const card = { background: C.card, border: "1px solid " + C.border, borderRadius: 18, padding: 20 };
  const colors = COLORS[lesson.id] || {};
  const shown = partList.find(p => p.id === (selected || active));

  return (
    <div ref={topRef} style={{ maxWidth: 1320, margin: "0 auto", paddingBottom: 40 }}>
      <CalcFloat accent={accent} portalTo={fsEl} />
      <style>{`
        @keyframes trFade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes trPop{0%{transform:scale(.8);opacity:0}60%{transform:scale(1.05)}100%{transform:scale(1);opacity:1}}
        @keyframes trGlow{0%,100%{box-shadow:0 0 0 0 var(--g)}50%{box-shadow:0 0 0 7px transparent}}
        .tr-sec{animation:trFade .35s ease both}
        .tr-node{transition:transform .15s}.tr-node:hover{transform:translateY(-3px)}
      `}</style>

      <div style={{ borderRadius: 20, padding: "16px 20px 14px", marginBottom: 16, border: "1px solid #25306a", background: "radial-gradient(ellipse at 90% 0%, #2a3f94 0%, #0e1536 55%, #080b1e 100%)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -70, top: -90, width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle," + accent + "44,transparent 65%)", pointerEvents: "none" }} />
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", position: "relative", marginBottom: 12 }}>
          <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.1, fontWeight: 800 }}><span style={{ background: "linear-gradient(90deg,#22d3ee,#818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Training</span></h1>
          <span style={{ fontSize: 10, letterSpacing: ".18em", color: "#22d3ee", fontWeight: 800 }}>RDS TECHSERV</span>
          <span style={{ fontSize: 12, color: "#9fb0e6" }}>{course.tagline}</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, position: "relative" }}>
          {Object.values(COURSES).map(c => {
            const on = c.id === courseId, n = c.lessons.filter(l => done[l.id]).length, pos = idx[c.id] + 1;
            return (
              <button key={c.id} onClick={() => { setCourseId(c.id); onCourse && onCourse(c.id); setActive(null); setSelected(null); setCelebrate(false); }}
                style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "8px 12px", borderRadius: 12, color: "#fff", border: "1px solid " + (on ? c.color : "#2b3770"), borderBottom: "3px solid " + (on ? c.color : "#2b3770"), background: on ? c.color + "26" : "#0b1230aa", boxShadow: on ? "0 6px 20px " + c.color + "33" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}><span style={{ fontSize: 14, fontWeight: 800 }}>{c.short}</span><span style={{ fontSize: 10, color: c.color, fontWeight: 800 }}>{pos}/{c.lessons.length}</span></div>
                <div style={{ height: 4, borderRadius: 9, background: "#ffffff1f", overflow: "hidden", margin: "6px 0 3px" }}><div style={{ width: (pos / c.lessons.length) * 100 + "%", height: "100%", background: c.color, transition: "width .5s" }} /></div>
                <div style={{ fontSize: 10, color: "#9fb0e6" }}>✓ {n} completed</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ ...card, padding: "14px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {LEVELS.map(l => <span key={l.name} style={{ fontSize: 11, fontWeight: 800, color: l.color }}><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: l.color, marginRight: 5 }} />{l.name}</span>)}
          </div>
          <button onClick={resetCourse} style={{ background: "none", border: "none", color: C.t3, fontSize: 11, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>Clear progress</button>
        </div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
          {course.lessons.map((l, i) => {
            const on = i === li, dn = !!done[l.id], lv = levelOf(i);
            return (
              <button key={l.id} className="tr-node" onClick={() => goTo(i)} title={l.title}
                style={{ flex: "0 0 auto", width: 118, textAlign: "left", padding: "9px 10px", borderRadius: 14, fontFamily: "inherit", cursor: "pointer", border: "1px solid " + (on ? lv.color : C.border), background: on ? lv.color + "22" : dn ? C.green + "10" : "transparent", boxShadow: on ? "0 6px 18px " + lv.color + "33" : "none", ["--g"]: lv.color + "66", animation: on ? "trGlow 2s infinite" : "none" }}>
                <span style={{ width: 26, height: 26, borderRadius: 9, background: dn ? C.green : on ? lv.color : C.surface, color: dn || on ? "#0b1020" : C.t2, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>{dn ? "✓" : i + 1}</span>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: C.t1, marginTop: 6, lineHeight: 1.25, minHeight: 28 }}>{l.title}</div>
                <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: ".08em", color: lv.color, marginTop: 3 }}>{lv.name.toUpperCase()}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(380px,1fr))", gap: 18, alignItems: "start" }}>
        <div style={{ position: "sticky", top: 8 }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
            {[learn && learn.flow ? ["flow", "🗺 Flow chart"] : null, ["elements", "🧱 Elements"], ["3d", "🧊 3D model"]].filter(Boolean).map(([k, n]) => (
              <button key={k} onClick={() => setTab(k)} style={{ padding: "8px 16px", borderRadius: 999, border: "1px solid " + (tab === k ? accent : C.border), background: tab === k ? accent : "transparent", color: tab === k ? "#0b1020" : C.t2, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>{n}</button>
            ))}
          </div>
          {tab === "flow" && learn && learn.flow && (
            <SketchPanel key={"f" + lesson.id} C={C} accent={accent} style={{ ...card, maxHeight: "calc(100vh - 90px)", overflowY: "auto" }}><Flow C={C} accent={accent} data={learn.flow} /></SketchPanel>
          )}
          {tab === "elements" && (
            <SketchPanel key={"e" + courseId} C={C} accent={accent} style={{ ...card, maxHeight: "calc(100vh - 90px)", overflowY: "auto" }}><Elements C={C} accent={accent} items={ELEMENTS[courseId]} /></SketchPanel>
          )}
          {tab === "3d" && (<>
          <Viewer3D key={lesson.id} sceneId={lesson.id} accent={accent} title={"Lesson " + (li + 1) + " model"} partList={partList}
            active={active} setActive={setActive} selected={selected} setSelected={setSelected} onParts={setPartList} onColor={() => setCtick(t => t + 1)} onFull={setFsEl} height={470} />
          <div style={{ ...card, marginTop: 12, padding: 14 }}>
            <div style={{ fontSize: 10.5, letterSpacing: ".1em", fontWeight: 800, color: C.t3, marginBottom: 8 }}>PARTS IN THIS MODEL (CLICK TO EXPAND)</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {partList.map((p, i) => {
                const col = colors[p.id] || p.color, on = selected === p.id;
                return (
                  <button key={p.id} onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setSelected(on ? null : p.id)}
                    style={{ padding: "5px 11px", borderRadius: 999, border: "1px solid " + (on || active === p.id ? col : C.border), background: on ? col + "30" : "transparent", color: on ? C.t1 : C.t2, fontWeight: 700, fontSize: 11.5, cursor: "pointer", fontFamily: "inherit" }}>
                    <span style={{ display: "inline-block", width: 16, height: 16, lineHeight: "16px", textAlign: "center", borderRadius: "50%", background: col, color: "#0b1020", fontSize: 10, fontWeight: 800, marginRight: 6 }}>{i + 1}</span>{p.name}
                  </button>
                );
              })}
            </div>
            <div style={{ height: 170, overflowY: "auto" }}><PartInfo p={shown} color={colors} C={C} /></div>
          </div>
          </>)}
        </div>

        <div key={lesson.id} className="tr-sec">
          <div style={{ ...card, marginBottom: 14, borderTop: "4px solid " + lvl.color }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: lvl.color, background: lvl.color + "1f", padding: "3px 10px", borderRadius: 999 }}>{lvl.name.toUpperCase()} · LESSON {li + 1} OF {course.lessons.length}</span>
              <span style={{ fontSize: 11.5, color: C.t3 }}>⏱ {lesson.time}</span>
            </div>
            <h2 style={{ margin: "10px 0 6px", fontSize: 24, color: C.t1, lineHeight: 1.2 }}>{lesson.title}</h2>
            <div style={{ fontSize: 14, color: C.t2 }}>🎯 {lesson.goal}</div>
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, color: C.t3, marginBottom: 3 }}><span>STEPS DONE</span><span>{stepsDone}/{lesson.steps.length}</span></div>
              <div style={{ height: 6, borderRadius: 9, background: C.surface, overflow: "hidden" }}><div style={{ width: (stepsDone / lesson.steps.length) * 100 + "%", height: "100%", background: complete ? C.green : lvl.color, transition: "width .4s" }} /></div>
            </div>
          </div>

          {learn && <Understand C={C} learn={learn} accent={accent} />}

          <Block C={C} icon="💡" title="Key points" color="#60a5fa">
            <div style={{ display: "grid", gap: 8 }}>
              {lesson.points.map((p, i) => (
                <div key={i} style={{ display: "flex", gap: 10, fontSize: 14, color: C.t1, lineHeight: 1.55 }}>
                  <span style={{ flex: "0 0 auto", width: 22, height: 22, borderRadius: 7, background: "#60a5fa22", color: "#60a5fa", fontWeight: 800, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span><span>{p}</span>
                </div>
              ))}
            </div>
          </Block>

          <Block C={C} icon="🛠" title="Do it yourself - tick each step" color={accent}>
            <div style={{ display: "grid", gap: 6 }}>
              {lesson.steps.map((s, i) => {
                const on = !!checks[lesson.id + ":" + i];
                return (
                  <label key={i} style={{ display: "flex", gap: 10, alignItems: "center", padding: "9px 12px", borderRadius: 12, cursor: "pointer", background: on ? C.green + "14" : C.surface, border: "1px solid " + (on ? C.green + "77" : C.border), transition: "all .2s" }}>
                    <input type="checkbox" checked={on} onChange={() => tickStep(i)} style={{ width: 17, height: 17, accentColor: C.green }} />
                    <span style={{ fontSize: 14, color: on ? C.t2 : C.t1, textDecoration: on ? "line-through" : "none", lineHeight: 1.5 }}>{s}</span>
                  </label>
                );
              })}
            </div>
          </Block>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12, marginBottom: 14 }}>
            <ListCard C={C} title="Do" icon="✔" color={C.green} items={lesson.dos} />
            <ListCard C={C} title="Don't" icon="✖" color={C.red} items={lesson.donts} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12, marginBottom: 14 }}>
            <div style={{ borderRadius: 16, padding: 14, background: C.green + "12", border: "1px solid " + C.green + "66" }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: C.green, marginBottom: 6 }}>✔ CORRECT</div>
              <div style={{ fontSize: 14, color: C.t1, lineHeight: 1.55 }}>{lesson.right}</div>
            </div>
            <div style={{ borderRadius: 16, padding: 14, background: C.red + "12", border: "1px solid " + C.red + "66" }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: C.red, marginBottom: 6 }}>✖ WRONG</div>
              <div style={{ fontSize: 14, color: C.t1, lineHeight: 1.55 }}>{lesson.wrong}</div>
            </div>
          </div>

          <div style={{ borderRadius: 16, padding: "13px 16px", marginBottom: 14, background: accent + "14", border: "1px dashed " + accent + "99" }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: accent, marginBottom: 4 }}>📝 PRACTICE</div>
            <div style={{ fontSize: 14, color: C.t1, lineHeight: 1.55 }}>{lesson.practice}</div>
          </div>

          <div style={{ ...card, textAlign: "center", borderColor: complete ? C.green : C.border, background: complete ? C.green + "12" : C.card, animation: celebrate ? "trPop .5s ease" : "none" }}>
            {complete ? (
              <>
                <div style={{ fontSize: 34 }}>🎉</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.green }}>Lesson {li + 1} complete!</div>
                <div style={{ fontSize: 13, color: C.t2, margin: "4px 0 12px" }}>{li < course.lessons.length - 1 ? (celebrate ? "Opening the next lesson..." : "Ready for the next one.") : "You finished the " + course.short + " course."}</div>
              </>
            ) : (
              <div style={{ fontSize: 13, color: C.t2 }}>Tick all {lesson.steps.length} steps ({stepsDone}/{lesson.steps.length}). The next lesson opens by itself.</div>
            )}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, gap: 10 }}>
            <button disabled={li === 0} onClick={() => goTo(li - 1)} style={{ padding: "8px 16px", borderRadius: 999, border: "1px solid " + C.border, background: "transparent", color: C.t2, cursor: li === 0 ? "default" : "pointer", opacity: li === 0 ? 0.4 : 1, fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>← Previous</button>
            {li < course.lessons.length - 1 && <button onClick={() => goTo(li + 1)} style={{ padding: "8px 20px", borderRadius: 999, border: "none", background: accent, color: "#0b1020", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Next lesson →</button>}
          </div>
          <div style={{ fontSize: 10.5, color: C.t3, marginTop: 8 }}>Models are for training only. Project documents always win.</div>
        </div>
      </div>
    </div>
  );
}

function Block({ C, icon, title, color, children }) {
  return (
    <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 18, padding: 18, marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".1em", color, marginBottom: 10, textTransform: "uppercase" }}>{icon} {title}</div>
      {children}
    </div>
  );
}
function ListCard({ C, title, icon, color, items }) {
  return (
    <div style={{ borderRadius: 16, padding: 14, background: color + "10", border: "1px solid " + color + "55" }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".1em", color, marginBottom: 8, textTransform: "uppercase" }}>{icon} {title}</div>
      <div style={{ display: "grid", gap: 6 }}>
        {items.map((t, i) => <div key={i} style={{ display: "flex", gap: 8, fontSize: 13.5, color: C.t1, lineHeight: 1.45 }}><span style={{ color, fontWeight: 800 }}>{icon}</span><span>{t}</span></div>)}
      </div>
    </div>
  );
}
