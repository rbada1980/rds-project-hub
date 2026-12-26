// Training for Freshers - Manager page
// One 3D scene per lesson (Three.js from /vendor/three.min.js so it also works on the offline LAN site).
import { useState, useEffect, useRef, useMemo } from "react";
import { COURSES } from "./trainingData.js";
import { buildScene } from "./trainingScenes.js";

let _threeP = null;
function loadThree() {
  if (!_threeP) {
    const url = "/vendor/three.min.js";
    _threeP = import(/* @vite-ignore */ url).catch(e => { _threeP = null; throw e; });
  }
  return _threeP;
}

const LEVELS = [
  { name: "Beginner", color: "#22c55e", from: 0 },
  { name: "Intermediate", color: "#f59e0b", from: 4 },
  { name: "Advanced", color: "#ef4444", from: 8 },
];
const levelOf = i => (i >= 8 ? LEVELS[2] : i >= 4 ? LEVELS[1] : LEVELS[0]);
const STORE = "rds_training_v2";
function loadStore() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }

// ───────────────────────── 3D viewer ─────────────────────────
function Viewer3D({ sceneId, accent, title, partList, active, setActive, onParts, height }) {
  const wrapRef = useRef(null), hostRef = useRef(null), canvasRef = useRef(null), labelRef = useRef(null);
  const st = useRef({ active: null, exploded: false, auto: true, resetKey: 0 });
  const [err, setErr] = useState(""), [ready, setReady] = useState(false);
  const [exploded, setExploded] = useState(false), [auto, setAuto] = useState(true), [resetKey, setResetKey] = useState(0);
  const [full, setFull] = useState(false), [cssFull, setCssFull] = useState(false);
  const isFull = full || cssFull;
  st.current.active = active; st.current.exploded = exploded; st.current.auto = auto; st.current.resetKey = resetKey;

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
      const host = hostRef.current, canvas = canvasRef.current;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
      catch (e) { setErr("This browser cannot show 3D (WebGL is off). Update the browser or turn on hardware acceleration."); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
      const model = buildScene(THREE, sceneId);
      scene.add(model.root);
      onParts && onParts(Object.values(model.parts).map(p => ({ id: p.id, name: p.name, cat: p.cat, color: p.color, desc: p.desc })));
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2030, 1.3));
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 12, 8); scene.add(key);
      const rim = new THREE.DirectionalLight(0x6aa8ff, 1.4); rim.position.set(-8, 5, -6); scene.add(rim);
      const warm = new THREE.PointLight(0xff8a3d, 30, 40); warm.position.set(-4, 2, 6); scene.add(warm);
      const grid = new THREE.GridHelper(36, 36, 0x2a3a66, 0x182040); grid.position.y = model.groundY - 0.02; grid.material.transparent = true; grid.material.opacity = 0.5; scene.add(grid);

      const view = { theta: 0.9, phi: 1.12, radius: model.radius, tTheta: 0.9, tPhi: 1.12, tRadius: model.radius, drag: false, moved: 0, lx: 0, ly: 0, ex: 0 };
      const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), tmp = new THREE.Vector3(), bx = new THREE.Box3();
      let lastReset = st.current.resetKey, hoverId = null;

      function size() { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
      size(); const ro = new ResizeObserver(size); ro.observe(host);
      function pick(ev) {
        const r = canvas.getBoundingClientRect();
        mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(model.pickables, false)[0]; return hit ? hit.object.userData.partId : null;
      }
      const down = e => { view.drag = true; view.moved = 0; view.lx = e.clientX; view.ly = e.clientY; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); };
      const move = e => {
        if (view.drag) {
          const dx = e.clientX - view.lx, dy = e.clientY - view.ly; view.lx = e.clientX; view.ly = e.clientY; view.moved += Math.abs(dx) + Math.abs(dy);
          view.tTheta -= dx * 0.008; view.tPhi = Math.min(1.6, Math.max(0.25, view.tPhi - dy * 0.006));
        } else { const id = pick(e); if (id !== hoverId) { hoverId = id; setActive(id); } canvas.style.cursor = id ? "pointer" : "grab"; }
      };
      const up = e => { const click = view.drag && view.moved < 6; view.drag = false; if (click) { const id = pick(e); if (id) setActive(id); setExploded(v => !v); } };
      const leave = () => { if (!view.drag) { hoverId = null; setActive(null); } };
      const wheel = e => { e.preventDefault(); view.tRadius = Math.min(model.radius * 1.8, Math.max(model.radius * 0.35, view.tRadius * (1 + Math.sign(e.deltaY) * 0.08))); };
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointerleave", leave); canvas.addEventListener("wheel", wheel, { passive: false });

      function frame() {
        raf = requestAnimationFrame(frame);
        if (lastReset !== st.current.resetKey) { lastReset = st.current.resetKey; view.tTheta = 0.9; view.tPhi = 1.12; view.tRadius = model.radius; }
        if (st.current.auto && !view.drag) view.tTheta += 0.0035;
        view.theta += (view.tTheta - view.theta) * 0.12; view.phi += (view.tPhi - view.phi) * 0.12; view.radius += (view.tRadius - view.radius) * 0.12;
        camera.position.set(model.target.x + view.radius * Math.sin(view.phi) * Math.sin(view.theta), model.target.y + view.radius * Math.cos(view.phi), model.target.z + view.radius * Math.sin(view.phi) * Math.cos(view.theta));
        camera.lookAt(model.target);
        view.ex += ((st.current.exploded ? 1 : 0) - view.ex) * 0.09;
        const act = st.current.active;
        Object.values(model.parts).forEach(p => {
          p.group.position.copy(p.explode).multiplyScalar(view.ex);
          const on = act === p.id;
          p.mats.forEach(m => { const b = m.userData.base; m.emissive.copy(on ? new THREE.Color(p.color) : b.emissive); m.emissiveIntensity = on ? 0.55 : 1; if (m.transparent) m.opacity = on ? 0.38 : b.opacity; });
        });
        renderer.render(scene, camera);
        const lab = labelRef.current;
        if (lab) {
          const p = act && model.parts[act];
          if (p) {
            bx.setFromObject(p.group); bx.getCenter(tmp); tmp.project(camera);
            const x = (tmp.x * 0.5 + 0.5) * host.clientWidth, y = (-tmp.y * 0.5 + 0.5) * host.clientHeight;
            lab.style.opacity = "1"; lab.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
            lab.querySelector(".cat").textContent = p.cat; lab.querySelector(".nm").textContent = p.name; lab.querySelector(".dot").style.background = p.color;
          } else lab.style.opacity = "0";
        }
      }
      frame(); setReady(true);
      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect();
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("wheel", wheel);
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
        renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      };
    }).catch(() => { if (!disposed) setErr("Could not load the 3D engine (/vendor/three.min.js). Copy the 'public/vendor' folder to the server and rebuild."); });
    return () => { disposed = true; cleanup(); };
  }, [sceneId]); // eslint-disable-line react-hooks/exhaustive-deps

  const btn = on => ({ pointerEvents: "auto", padding: "6px 12px", borderRadius: 999, border: "1px solid " + (on ? accent : "#34407f"), background: on ? accent : "#0b1230cc", color: on ? "#0b1020" : "#dbe4ff", fontWeight: 800, fontSize: 12, cursor: "pointer", fontFamily: "inherit", backdropFilter: "blur(6px)" });
  const act = partList.find(p => p.id === active);
  const wrapStyle = isFull
    ? { position: cssFull ? "fixed" : "relative", inset: cssFull ? 0 : undefined, zIndex: 99999, width: "100%", height: "100vh", borderRadius: 0, background: "#070a1a" }
    : { position: "relative", width: "100%", height, borderRadius: 18, border: "1px solid #25306a", background: "#070a1a" };
  return (
    <div ref={wrapRef} style={{ ...wrapStyle, overflow: "hidden" }}>
      <div ref={hostRef} style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 70% 25%, #1f3170 0%, #0c1230 48%, #070a1a 100%)" }}>
        <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none", cursor: "grab" }} />
        <div ref={labelRef} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", opacity: 0, transition: "opacity .15s" }}>
          <span className="dot" style={{ position: "absolute", left: -5, top: -5, width: 10, height: 10, borderRadius: "50%", boxShadow: "0 0 0 3px #0008" }} />
          <div style={{ position: "absolute", left: 22, top: -26, background: "#0b1026ee", border: "1px solid " + accent, borderRadius: 8, padding: "5px 10px", whiteSpace: "nowrap", boxShadow: "0 6px 20px #0009" }}>
            <div className="cat" style={{ fontSize: 9, letterSpacing: ".12em", color: "#22d3ee", fontWeight: 800 }} />
            <div className="nm" style={{ fontSize: 13, color: "#fff", fontWeight: 700 }} />
          </div>
        </div>
      </div>
      {!ready && !err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9db0e8", fontSize: 13 }}>Loading 3D model...</div>}
      {err && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fca5a5", fontSize: 13, padding: 24, textAlign: "center" }}>{err}</div>}
      {/* top bar */}
      <div style={{ position: "absolute", left: 12, right: 12, top: 10, display: "flex", justifyContent: "space-between", gap: 8, pointerEvents: "none", flexWrap: "wrap" }}>
        <div style={{ pointerEvents: "none", fontSize: isFull ? 16 : 12, fontWeight: 800, color: "#fff", background: "#0b1230cc", border: "1px solid #34407f", borderRadius: 999, padding: "6px 14px", alignSelf: "flex-start" }}>{title}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={btn(exploded)} onClick={() => setExploded(v => !v)}>{exploded ? "Assemble" : "Explode"}</button>
          <button style={btn(auto)} onClick={() => setAuto(v => !v)}>{auto ? "Rotating" : "Rotate"}</button>
          <button style={btn(false)} onClick={() => setResetKey(k => k + 1)}>Reset</button>
          <button style={btn(isFull)} onClick={toggleFull}>{isFull ? "✕ Exit full view" : "⛶ Full view"}</button>
        </div>
      </div>
      <div style={{ position: "absolute", left: 14, bottom: 10, fontSize: 11, color: "#7f8fc0", pointerEvents: "none" }}>Drag to rotate · Scroll to zoom · Click to explode</div>
      {/* parts panel in full view */}
      {isFull && (
        <div style={{ position: "absolute", left: 14, top: 64, width: 300, maxHeight: "calc(100% - 120px)", overflow: "auto", background: "#0b1230dd", border: "1px solid #34407f", borderRadius: 14, padding: 12, backdropFilter: "blur(8px)" }}>
          <div style={{ fontSize: 10, letterSpacing: ".12em", fontWeight: 800, color: "#22d3ee", marginBottom: 8 }}>PARTS</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {partList.map(p => (
              <button key={p.id} onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setActive(p.id)}
                style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid " + (active === p.id ? p.color : "#34407f"), background: active === p.id ? p.color + "33" : "transparent", color: "#e2e8f0", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: p.color, marginRight: 6 }} />{p.name}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.55 }}>{act ? <><b style={{ color: "#fff" }}>{act.name}.</b> {act.desc}</> : "Hover a part to read about it."}</div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Page ─────────────────────────
export default function TrainingPage({ C: theme }) {
  const C = theme || { bg: "#0f1424", card: "#171d33", surface: "#1d2540", border: "#2a3358", t1: "#f1f5f9", t2: "#cbd5e1", t3: "#8b97b8", accent: "#f97316", green: "#22c55e", red: "#ef4444" };
  const [courseId, setCourseId] = useState("autocad");
  const [idx, setIdx] = useState({ autocad: 0, tekla: 0 });
  const [store, setStore] = useState(() => { const s = loadStore(); return { done: s.done || {}, checks: s.checks || {}, ans: s.ans || {} }; });
  const [active, setActive] = useState(null);
  const [partList, setPartList] = useState([]);
  const [celebrate, setCelebrate] = useState(false);
  const topRef = useRef(null), timer = useRef(null);
  const course = COURSES[courseId], li = idx[courseId], lesson = course.lessons[li], accent = course.color, lvl = levelOf(li);
  const { done, checks, ans } = store;

  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }, [store]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const stepsDone = lesson.steps.filter((_, i) => checks[lesson.id + ":" + i]).length;
  const quizRight = lesson.quiz.filter((q, qi) => ans[lesson.id + ":" + qi] === q.answer).length;
  const complete = stepsDone === lesson.steps.length && quizRight === lesson.quiz.length;
  const doneCount = course.lessons.filter(l => done[l.id]).length;
  const unlocked = i => i === 0 || !!done[course.lessons[i - 1].id];

  function goTo(i, scroll = true) {
    clearTimeout(timer.current); setCelebrate(false); setActive(null);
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
  const answer = (qi, oi) => setStore(s => ({ ...s, ans: { ...s.ans, [lesson.id + ":" + qi]: oi } }));
  function resetCourse() {
    if (!window.confirm("Clear your progress for the " + course.short + " course?")) return;
    const ids = new Set(course.lessons.map(l => l.id)), pre = k => ids.has(k.split(":")[0]);
    setStore(s => ({
      done: Object.fromEntries(Object.entries(s.done).filter(([k]) => !ids.has(k))),
      checks: Object.fromEntries(Object.entries(s.checks).filter(([k]) => !pre(k))),
      ans: Object.fromEntries(Object.entries(s.ans).filter(([k]) => !pre(k))),
    }));
    goTo(0);
  }

  const card = { background: C.card, border: "1px solid " + C.border, borderRadius: 18, padding: 20 };
  const activePart = partList.find(p => p.id === active);

  return (
    <div ref={topRef} style={{ maxWidth: 1320, margin: "0 auto", paddingBottom: 40 }}>
      <style>{`
        @keyframes trFade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes trPop{0%{transform:scale(.8);opacity:0}60%{transform:scale(1.05)}100%{transform:scale(1);opacity:1}}
        @keyframes trGlow{0%,100%{box-shadow:0 0 0 0 var(--g)}50%{box-shadow:0 0 0 7px transparent}}
        @keyframes trBar{from{background-position:0 0}to{background-position:40px 0}}
        .tr-sec{animation:trFade .35s ease both}
        .tr-opt:hover:not(:disabled){transform:translateX(3px);border-color:var(--c)!important}
        .tr-node{transition:transform .15s}.tr-node:hover:not(:disabled){transform:translateY(-3px)}
      `}</style>

      {/* Header + course tabs */}
      <div style={{ borderRadius: 22, padding: "22px 26px", marginBottom: 16, border: "1px solid #25306a", background: "radial-gradient(ellipse at 90% 0%, #2a3f94 0%, #0e1536 55%, #080b1e 100%)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -70, top: -90, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle," + accent + "55,transparent 65%)" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", position: "relative" }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: ".18em", color: "#22d3ee", fontWeight: 800 }}>RDS TECHSERV</div>
            <h1 style={{ margin: "2px 0 0", fontSize: 30, lineHeight: 1.1, color: "#fff", fontWeight: 800 }}>Training for <span style={{ background: "linear-gradient(90deg,#22d3ee,#818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Freshers</span></h1>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {Object.values(COURSES).map(c => {
              const on = c.id === courseId, n = c.lessons.filter(l => done[l.id]).length;
              return (
                <button key={c.id} onClick={() => { setCourseId(c.id); setActive(null); setCelebrate(false); }}
                  style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "10px 16px", minWidth: 210, borderRadius: 14, color: "#fff",
                    border: "1px solid " + (on ? c.color : "#2b3770"), background: on ? c.color + "26" : "#0b1230aa", boxShadow: on ? "0 8px 28px " + c.color + "33" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <span style={{ fontSize: 16, fontWeight: 800 }}>{c.short}</span><span style={{ fontSize: 11, color: c.color, fontWeight: 800 }}>{n}/{c.lessons.length}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "#9fb0e6", marginBottom: 6 }}>{c.tagline}</div>
                  <div style={{ height: 5, borderRadius: 9, background: "#ffffff1f", overflow: "hidden" }}><div style={{ width: (n / c.lessons.length) * 100 + "%", height: "100%", background: c.color, transition: "width .5s" }} /></div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lesson path */}
      <div style={{ ...card, padding: "14px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {LEVELS.map(l => <span key={l.name} style={{ fontSize: 11, fontWeight: 800, color: l.color }}><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: l.color, marginRight: 5 }} />{l.name}</span>)}
          </div>
          <button onClick={resetCourse} style={{ background: "none", border: "none", color: C.t3, fontSize: 11, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>Clear progress</button>
        </div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
          {course.lessons.map((l, i) => {
            const lk = !unlocked(i), on = i === li, dn = !!done[l.id], lv = levelOf(i);
            return (
              <button key={l.id} className="tr-node" disabled={lk} onClick={() => goTo(i)} title={lk ? "Finish lesson " + i + " first" : l.title}
                style={{ flex: "0 0 auto", width: 118, textAlign: "left", padding: "9px 10px", borderRadius: 14, fontFamily: "inherit", cursor: lk ? "not-allowed" : "pointer",
                  border: "1px solid " + (on ? lv.color : C.border), background: on ? lv.color + "22" : dn ? C.green + "10" : "transparent", opacity: lk ? 0.45 : 1,
                  boxShadow: on ? "0 6px 18px " + lv.color + "33" : "none", ["--g"]: lv.color + "66", animation: on ? "trGlow 2s infinite" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ width: 26, height: 26, borderRadius: 9, background: dn ? C.green : on ? lv.color : C.surface, color: dn || on ? "#0b1020" : C.t2, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>{dn ? "✓" : i + 1}</span>
                  <span style={{ fontSize: 13 }}>{lk ? "🔒" : ""}</span>
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: C.t1, marginTop: 6, lineHeight: 1.25, minHeight: 28 }}>{l.title}</div>
                <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: ".08em", color: lv.color, marginTop: 3 }}>{lv.name.toUpperCase()}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(360px,1fr))", gap: 18, alignItems: "start" }}>
        {/* 3D */}
        <div style={{ position: "sticky", top: 8 }}>
          <Viewer3D key={lesson.id} sceneId={lesson.id} accent={accent} title={"Lesson " + (li + 1) + " model"} partList={partList}
            active={active} setActive={setActive} onParts={setPartList} height={440} />
          <div style={{ ...card, marginTop: 12, padding: 14 }}>
            <div style={{ fontSize: 10.5, letterSpacing: ".1em", fontWeight: 800, color: C.t3, marginBottom: 8 }}>PARTS IN THIS MODEL</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {partList.map(p => (
                <button key={p.id} onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setActive(p.id)}
                  style={{ padding: "5px 11px", borderRadius: 999, border: "1px solid " + (active === p.id ? p.color : C.border), background: active === p.id ? p.color + "26" : "transparent", color: active === p.id ? C.t1 : C.t2, fontWeight: 700, fontSize: 11.5, cursor: "pointer", fontFamily: "inherit" }}>
                  <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: p.color, marginRight: 6 }} />{p.name}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12.5, color: C.t2, lineHeight: 1.55, minHeight: 38 }}>{activePart ? <><b style={{ color: C.t1 }}>{activePart.name}.</b> {activePart.desc}</> : "Hover a part to read about it."}</div>
          </div>
        </div>

        {/* Lesson */}
        <div key={lesson.id} className="tr-sec">
          <div style={{ ...card, marginBottom: 14, borderTop: "4px solid " + lvl.color }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".1em", color: lvl.color, background: lvl.color + "1f", padding: "3px 10px", borderRadius: 999 }}>{lvl.name.toUpperCase()} · LESSON {li + 1} OF {course.lessons.length}</span>
              <span style={{ fontSize: 11.5, color: C.t3 }}>⏱ {lesson.time}</span>
            </div>
            <h2 style={{ margin: "10px 0 6px", fontSize: 24, color: C.t1, lineHeight: 1.2 }}>{lesson.title}</h2>
            <div style={{ fontSize: 14, color: C.t2 }}>🎯 {lesson.goal}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
              {[["Steps", stepsDone, lesson.steps.length], ["Quiz", quizRight, lesson.quiz.length]].map(([n, a, b]) => (
                <div key={n} style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, color: C.t3, marginBottom: 3 }}><span>{n.toUpperCase()}</span><span>{a}/{b}</span></div>
                  <div style={{ height: 6, borderRadius: 9, background: C.surface, overflow: "hidden" }}><div style={{ width: (a / b) * 100 + "%", height: "100%", background: a === b ? C.green : lvl.color, transition: "width .4s" }} /></div>
                </div>
              ))}
            </div>
          </div>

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

          <Block C={C} icon="❓" title="Quick quiz" color="#a78bfa">
            {lesson.quiz.map((q, qi) => {
              const chosen = ans[lesson.id + ":" + qi], ok = chosen === q.answer;
              return (
                <div key={qi} style={{ marginBottom: 12, padding: 12, borderRadius: 14, background: C.surface, border: "1px solid " + (chosen === undefined ? C.border : ok ? C.green + "77" : C.red + "77") }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: C.t1, marginBottom: 8 }}>{qi + 1}. {q.q}</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {q.options.map((o, oi) => {
                      const sel = chosen === oi, right = oi === q.answer;
                      const col = sel ? (right ? C.green : C.red) : ok && right ? C.green : C.border;
                      return (
                        <button key={oi} className="tr-opt" disabled={ok} onClick={() => answer(qi, oi)} style={{ ["--c"]: accent, textAlign: "left", padding: "9px 12px", borderRadius: 11, border: "1px solid " + col, fontFamily: "inherit", fontSize: 13.5, color: C.t1, transition: "all .15s", cursor: ok ? "default" : "pointer",
                          background: sel ? (right ? C.green + "20" : C.red + "20") : "transparent" }}>
                          <b style={{ color: C.t3, marginRight: 6 }}>{String.fromCharCode(65 + oi)}</b>{o}
                        </button>
                      );
                    })}
                  </div>
                  {chosen !== undefined && <div style={{ marginTop: 8, fontSize: 13, color: ok ? C.green : "#fca5a5" }}>{ok ? "Correct. " : "Not correct, try again. "}{ok && <span style={{ color: C.t2 }}>{q.why}</span>}</div>}
                </div>
              );
            })}
          </Block>

          {/* completion */}
          <div style={{ ...card, textAlign: "center", borderColor: complete ? C.green : C.border, background: complete ? C.green + "12" : C.card, animation: celebrate ? "trPop .5s ease" : "none" }}>
            {complete ? (
              <>
                <div style={{ fontSize: 34 }}>🎉</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.green }}>Lesson {li + 1} complete!</div>
                {li < course.lessons.length - 1
                  ? <div style={{ fontSize: 13, color: C.t2, margin: "4px 0 12px" }}>{celebrate ? "Opening the next lesson..." : "Ready for the next one."}</div>
                  : <div style={{ fontSize: 13, color: C.t2, margin: "4px 0 12px" }}>You finished the {course.short} course. Show your practice work to your Team Leader.</div>}
                {li < course.lessons.length - 1 && <button onClick={() => goTo(li + 1)} style={{ padding: "10px 24px", borderRadius: 999, border: "none", background: accent, color: "#0b1020", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>Next lesson →</button>}
              </>
            ) : (
              <>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.t1 }}>To finish this lesson</div>
                <div style={{ fontSize: 13, color: C.t2, marginTop: 4 }}>Tick all steps ({stepsDone}/{lesson.steps.length}) and answer every quiz question correctly ({quizRight}/{lesson.quiz.length}). The next lesson opens by itself.</div>
              </>
            )}
          </div>
          {li > 0 && <button onClick={() => goTo(li - 1)} style={{ marginTop: 12, background: "none", border: "none", color: C.t3, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5 }}>← Previous lesson</button>}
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
