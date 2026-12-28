// Sketch tool for explaining in class: pen, line, arrow, circle, box, many colours, undo (Ctrl+Z), redo (Ctrl+Y), clear.
import { useState, useRef, useEffect } from "react";

export const SK_COLORS = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#22d3ee", "#3b82f6", "#d946ef", "#ffffff", "#111827"];
const TOOLS = [["pen", "✎", "Pen"], ["line", "╱", "Line"], ["arrow", "➜", "Arrow"], ["circle", "◯", "Circle"], ["box", "▭", "Box"]];

export function useSketch() {
  const [on, setOn] = useState(false), [tool, setTool] = useState("pen"), [color, setColor] = useState("#ef4444"), [wide, setWide] = useState(false);
  const [hist, setHist] = useState([[]]), [idx, setIdx] = useState(0);
  const strokes = hist[idx];
  const commit = next => { setHist(h => [...h.slice(0, idx + 1), next]); setIdx(i => i + 1); };
  const undo = () => setIdx(i => Math.max(0, i - 1));
  const redo = () => setIdx(i => Math.min(hist.length - 1, i + 1));
  const clear = () => { if (strokes.length) commit([]); };
  const ref = useRef({}); ref.current = { undo, redo, on };
  useEffect(() => {
    const onKey = e => {
      if (!ref.current.on) return;
      const t = e.target && e.target.tagName; if (t === "INPUT" || t === "TEXTAREA") return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); ref.current.undo(); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); ref.current.redo(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  return { on, setOn, tool, setTool, color, setColor, wide, setWide, strokes, commit, undo, redo, clear, canUndo: idx > 0, canRedo: idx < hist.length - 1 };
}

function Shape({ s }) {
  const w = s.w, c = s.color, common = { stroke: c, strokeWidth: w, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };
  if (s.tool === "pen") return <path d={"M" + s.pts.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")} {...common} />;
  const [x0, y0] = s.a, [x1, y1] = s.b;
  if (s.tool === "line") return <line x1={x0} y1={y0} x2={x1} y2={y1} {...common} />;
  if (s.tool === "arrow") {
    const ang = Math.atan2(y1 - y0, x1 - x0), L = 10 + w * 2.2, sp = 0.45;
    const h = [[x1, y1], [x1 - L * Math.cos(ang - sp), y1 - L * Math.sin(ang - sp)], [x1 - L * Math.cos(ang + sp), y1 - L * Math.sin(ang + sp)]];
    return <g><line x1={x0} y1={y0} x2={x1} y2={y1} {...common} /><polygon points={h.map(p => p.join(",")).join(" ")} fill={c} stroke={c} strokeWidth="1" strokeLinejoin="round" /></g>;
  }
  if (s.tool === "circle") return <ellipse cx={(x0 + x1) / 2} cy={(y0 + y1) / 2} rx={Math.abs(x1 - x0) / 2} ry={Math.abs(y1 - y0) / 2} {...common} />;
  return <rect x={Math.min(x0, x1)} y={Math.min(y0, y1)} width={Math.abs(x1 - x0)} height={Math.abs(y1 - y0)} rx="2" {...common} />;
}

// transparent drawing layer. Put inside a position:relative box. Does not block the page when sketch is off.
export function SketchOverlay({ sk }) {
  const ref = useRef(null), [cur, setCur] = useState(null);
  const pos = e => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = e => {
    if (!sk.on) return; e.preventDefault(); ref.current.setPointerCapture && ref.current.setPointerCapture(e.pointerId);
    const p = pos(e), w = sk.wide ? 6 : 3;
    setCur(sk.tool === "pen" ? { tool: "pen", color: sk.color, w, pts: [p] } : { tool: sk.tool, color: sk.color, w, a: p, b: p });
  };
  const move = e => { if (!cur) return; const p = pos(e); setCur(c => c.tool === "pen" ? { ...c, pts: [...c.pts, p] } : { ...c, b: p }); };
  const up = () => {
    if (!cur) return;
    const ok = cur.tool === "pen" ? cur.pts.length > 1 : Math.hypot(cur.b[0] - cur.a[0], cur.b[1] - cur.a[1]) > 3;
    if (ok) sk.commit([...sk.strokes, cur]); setCur(null);
  };
  return (
    <svg ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 5, pointerEvents: sk.on ? "auto" : "none", cursor: sk.on ? "crosshair" : "default", touchAction: "none" }}>
      {sk.strokes.map((s, i) => <Shape key={i} s={s} />)}
      {cur && <Shape s={cur} />}
    </svg>
  );
}

export function SketchBar({ sk, accent, dark = true, C }) {
  const bg = dark ? "#0b1230ee" : (C ? C.surface : "#1d2540"), br = dark ? "#34407f" : (C ? C.border : "#2a3358"), tx = dark ? "#dbe4ff" : (C ? C.t1 : "#fff");
  const b = (on, dis) => ({ pointerEvents: "auto", padding: "5px 10px", borderRadius: 9, border: "1px solid " + (on ? accent : br), background: on ? accent : "transparent", color: on ? "#0b1020" : tx, fontWeight: 800, fontSize: 12, cursor: dis ? "default" : "pointer", opacity: dis ? 0.4 : 1, fontFamily: "inherit", whiteSpace: "nowrap" });
  return (
    <div style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", justifyContent: "center", background: bg, border: "1px solid " + br, borderRadius: 14, padding: "6px 9px", backdropFilter: "blur(8px)", maxWidth: "100%" }}>
      <button style={b(sk.on)} onClick={() => sk.setOn(!sk.on)} title="Draw on the screen to explain">✏ Sketch {sk.on ? "on" : "off"}</button>
      {sk.on && (<>
        {TOOLS.map(([k, ic, n]) => <button key={k} style={b(sk.tool === k)} onClick={() => sk.setTool(k)} title={n}>{ic}</button>)}
        <span style={{ width: 1, height: 18, background: br }} />
        {SK_COLORS.map(c => <button key={c} onClick={() => sk.setColor(c)} title={c} style={{ pointerEvents: "auto", width: 20, height: 20, borderRadius: "50%", background: c, cursor: "pointer", padding: 0, border: sk.color === c ? "3px solid " + accent : "1px solid #ffffff66", boxShadow: sk.color === c ? "0 0 0 2px #fff" : "none" }} />)}
        <span style={{ width: 1, height: 18, background: br }} />
        <button style={b(!sk.wide)} onClick={() => sk.setWide(false)} title="Thin">━</button>
        <button style={b(sk.wide)} onClick={() => sk.setWide(true)} title="Thick">▬</button>
        <span style={{ width: 1, height: 18, background: br }} />
        <button style={b(false, !sk.canUndo)} disabled={!sk.canUndo} onClick={sk.undo} title="Undo (Ctrl+Z)">↶ Undo</button>
        <button style={b(false, !sk.canRedo)} disabled={!sk.canRedo} onClick={sk.redo} title="Redo (Ctrl+Y)">↷ Redo</button>
        <button style={{ ...b(false, !sk.strokes.length), borderColor: "#ef4444", color: "#fca5a5" }} disabled={!sk.strokes.length} onClick={sk.clear} title="Clear all marks (you can still Undo)">🗑 Clear</button>
      </>)}
    </div>
  );
}

// wraps any panel (flow chart, elements) so it can be sketched on
export function SketchPanel({ C, accent, children, style }) {
  const sk = useSketch();
  return (
    <div style={style}>
      <div style={{ marginBottom: 10 }}><SketchBar sk={sk} accent={accent} dark={false} C={C} /></div>
      <div style={{ position: "relative" }}>
        {children}
        <SketchOverlay sk={sk} />
      </div>
    </div>
  );
}
