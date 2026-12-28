// Scientific / engineering calculator for the Training page only (floating button, bottom right).
import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";

// ---- safe expression parser (no eval) ----
function evaluate(src, deg, ans) {
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt").replace(/Ans/g, "ans").replace(/\s+/g, "");
  if (!s) return null;
  const open = (s.match(/\(/g) || []).length, close = (s.match(/\)/g) || []).length; // close brackets left open while typing
  return parseAll(s + ")".repeat(Math.max(0, open - close)), deg, ans);
}
function parseAll(str, deg, ans) {
  const s = str; let i = 0;
  const T = x => (deg ? x * Math.PI / 180 : x), U = x => (deg ? x * 180 / Math.PI : x);
  const FN = { sin: x => Math.sin(T(x)), cos: x => Math.cos(T(x)), tan: x => Math.tan(T(x)), asin: x => U(Math.asin(x)), acos: x => U(Math.acos(x)), atan: x => U(Math.atan(x)),
    sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs };
  const fact = n => { if (n < 0 || n !== Math.floor(n) || n > 170) throw new Error("fact"); let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  const startsOperand = () => { const c = s[i]; return c !== undefined && (/[0-9.(]/.test(c) || /[a-z]/.test(c)); };
  function expr() { let v = term(); while (s[i] === "+" || s[i] === "-") { const o = s[i++]; const r = term(); v = o === "+" ? v + r : v - r; } return v; }
  function term() { let v = unary(); for (;;) { if (s[i] === "*" || s[i] === "/") { const o = s[i++]; const r = unary(); v = o === "*" ? v * r : v / r; } else if (startsOperand()) v = v * unary(); else break; } return v; }
  function unary() { if (s[i] === "-") { i++; return -unary(); } if (s[i] === "+") { i++; return unary(); } return power(); }
  function power() { const b = postfix(); if (s[i] === "^") { i++; return Math.pow(b, unary()); } return b; }
  function postfix() { let v = primary(); for (;;) { if (s[i] === "!") { i++; v = fact(v); } else if (s[i] === "%") { i++; v = v / 100; } else break; } return v; }
  function primary() {
    const c = s[i];
    if (c === "(") { i++; const v = expr(); if (s[i] !== ")") throw new Error("paren"); i++; return v; }
    if (c !== undefined && /[0-9.]/.test(c)) { const m = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/.exec(s.slice(i)); if (!m) throw new Error("num"); i += m[0].length; return parseFloat(m[0]); }
    const m = /^[a-z]+/.exec(s.slice(i)); if (!m) throw new Error("tok");
    const id = m[0]; i += id.length;
    if (id === "pi") return Math.PI; if (id === "e") return Math.E; if (id === "ans") return ans;
    if (FN[id]) { if (s[i] !== "(") throw new Error("fn"); i++; const v = expr(); if (s[i] !== ")") throw new Error("paren"); i++; return FN[id](v); }
    throw new Error("id");
  }
  const v = expr(); if (i < s.length) throw new Error("end"); return v;
}
function safeEval(src, deg, ans) { try { const v = evaluate(src, deg, ans); if (v === null || !isFinite(v)) return null; return v; } catch (e) { return null; } }

function fmt(v) {
  if (v === null || v === undefined) return "";
  if (Math.abs(v) < 1e-12) return "0";
  if (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-6) return v.toExponential(8).replace(/\.?0+e/, "e").replace("e+", "E").replace("e", "E");
  return String(parseFloat(v.toPrecision(12)));
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function inchFrac(x) { // decimal inches -> 9 3/8"
  const neg = x < 0; x = Math.abs(x); const n = Math.round(x * 16), w = Math.floor(n / 16); let r = n % 16, d = 16;
  if (r) { const g = gcd(r, d); r /= g; d /= g; }
  return (neg ? "-" : "") + (r ? (w ? w + " " : "") + r + "/" + d : String(w)) + " in";
}
function feetIn(x) { // decimal feet -> 7'-6 1/2"
  const neg = x < 0; x = Math.abs(x); let ft = Math.floor(x), n = Math.round((x - ft) * 12 * 16);
  if (n >= 192) { ft += 1; n -= 192; }
  const w = Math.floor(n / 16); let r = n % 16, d = 16; if (r) { const g = gcd(r, d); r /= g; d /= g; }
  return (neg ? "-" : "") + ft + "'-" + (r ? (w ? w + " " : "") + r + "/" + d : w) + "\"";
}

export function CalcIcon({ size = 20, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2.5" width="16" height="19" rx="2.5" /><rect x="7" y="5.5" width="10" height="4" rx="1" />
      <path d="M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01M16 16.5h.01M8 20h.01M12 20h.01" strokeWidth="2.4" />
    </svg>
  );
}

const PW = 320; // panel width (px)

export default function CalcFloat({ accent, portalTo }) {
  const [open, setOpen] = useState(false), [mini, setMini] = useState(false), [showHist, setShowHist] = useState(false);
  const [exp, setExp] = useState(""), [deg, setDeg] = useState(true);
  const [ans, setAns] = useState(0), [shown, setShown] = useState(null), [mem, setMem] = useState(0), [hist, setHist] = useState([]), [info, setInfo] = useState("");
  const [pos, setPos] = useState(null), [scale, setScale] = useState(1), [userScale, setUserScale] = useState(1), [vw, setVw] = useState(typeof window !== "undefined" ? window.innerWidth : 1200);
  const drag = useRef(null), boxRef = useRef(null);
  useEffect(() => { const f = () => setVw(window.innerWidth); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  useEffect(() => { if (open && boxRef.current) boxRef.current.focus(); }, [open, portalTo]);

  // fit the panel inside the window (scale down when the window is short) and keep it on screen
  useLayoutEffect(() => {
    if (!open || !boxRef.current) return;
    const el = boxRef.current, h = el.offsetHeight, w = PW, vh = window.innerHeight, ww = window.innerWidth;
    const sc = Math.max(0.5, Math.min(userScale, (vh - 24) / h, (ww - 16) / w)); setScale(sc);
    setPos(p => {
      const W = w * sc, H = h * sc;
      if (!p) return { x: Math.max(8, ww - W - 16), y: Math.max(8, vh - H - 78) };
      return { x: Math.min(Math.max(8, p.x), Math.max(8, ww - W - 8)), y: Math.min(Math.max(8, p.y), Math.max(8, vh - H - 8)) };
    });
  }, [open, mini, showHist, hist.length, info, vw, portalTo, userScale]);

  const live = exp && shown === null ? safeEval(exp, deg, ans) : null;
  const out = shown !== null ? shown : live;
  const add = t => { setInfo(""); if (shown !== null) { setExp(/^[+\-×÷^%!*/]/.test(t) ? "Ans" + t : t); setShown(null); } else setExp(p => p + t); };
  const equals = () => {
    if (!exp) return; const v = safeEval(exp, deg, ans);
    if (v === null) { setInfo("Check the expression"); return; }
    setHist(h => [{ e: exp, v }, ...h].slice(0, 6)); setAns(v); setShown(v); setInfo("");
  };
  const ac = () => { setExp(""); setShown(null); setInfo(""); };
  const del = () => { if (shown !== null) { ac(); return; } setExp(p => p.replace(/(asin\(|acos\(|atan\(|sqrt\(|cbrt\(|sin\(|cos\(|tan\(|log\(|ln\(|exp\(|abs\(|Ans|.)$/, "")); };
  const toggleSign = () => { if (shown !== null) { setExp("-(" + fmt(shown) + ")"); setShown(null); } else if (exp) setExp(p => "-(" + p + ")"); else setExp("-"); };
  const mplus = sg => { if (out === null || out === undefined) return; setMem(m => m + sg * out); setInfo("Saved to memory"); };
  const conv = kind => { const v = out; if (v === null || v === undefined) { setInfo("Type a number first"); return; } setInfo(kind === "in" ? fmt(v) + " in = " + inchFrac(v) : fmt(v) + " ft = " + feetIn(v)); };
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (/^[0-9.+\-*/^()!%]$/.test(k)) { e.preventDefault(); e.stopPropagation(); add(k === "*" ? "×" : k === "/" ? "÷" : k); }
    else if (k === "Enter" || k === "=") { e.preventDefault(); equals(); }
    else if (k === "Backspace") { e.preventDefault(); del(); }
    else if (k === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (k === "Delete") { e.preventDefault(); ac(); }
    else if (k === "p") { e.preventDefault(); add("π"); } else if (k === "e") { e.preventDefault(); add("e"); } else if (k === "E") { e.preventDefault(); add("E"); }
  };
  // drag and drop of the whole calculator by its title bar
  const startDrag = e => {
    if (e.target.closest("button")) return;
    const r = boxRef.current.getBoundingClientRect(); drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveDrag = e => {
    if (!drag.current) return;
    const el = boxRef.current, W = PW * scale, H = el.offsetHeight * scale;
    setPos({ x: Math.min(Math.max(0, e.clientX - drag.current.dx), window.innerWidth - Math.min(W, 140)), y: Math.min(Math.max(0, e.clientY - drag.current.dy), window.innerHeight - 40) });
    void H;
  };
  const endDrag = () => { drag.current = null; };
  const grip = useRef(false);
  const gripDown = e => { e.stopPropagation(); grip.current = true; e.currentTarget.setPointerCapture(e.pointerId); };
  const gripMove = e => { if (!grip.current) return; const r = boxRef.current.getBoundingClientRect(); setUserScale(Math.min(2, Math.max(0.6, (e.clientX - r.left) / PW))); };
  const gripUp = () => { grip.current = false; };
  const zoom = d => setUserScale(v => Math.min(2, Math.max(0.6, Math.round((v + d) * 10) / 10)));

  const K = {
    num: { bg: "linear-gradient(180deg,#38437a,#2a3366)", fg: "#fff" }, op: { bg: "linear-gradient(180deg,#5a6bd0,#4553b0)", fg: "#fff" },
    fn: { bg: "linear-gradient(180deg,#1f3a5c,#172c47)", fg: "#7dd3fc" }, eq: { bg: "linear-gradient(180deg," + accent + ",#ea580c)", fg: "#0b1020" },
    ac: { bg: "linear-gradient(180deg,#dc2626,#991b1b)", fg: "#fff" }, mem: { bg: "linear-gradient(180deg,#14532d,#0f3d21)", fg: "#86efac" },
  };
  const key = (label, fn, kind, title) => {
    const c = K[kind || "num"];
    return <button key={label} className="cc-k" title={title} onClick={fn} style={{ height: 36, borderRadius: 10, border: "1px solid #ffffff1f", background: c.bg, color: c.fg, fontWeight: 800, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 3px 0 #00000066", padding: 0 }}>{label}</button>;
  };
  const rows = [
    [[deg ? "DEG" : "RAD", () => setDeg(d => !d), "fn", "Switch degrees / radians"], ["sin", () => add("sin("), "fn"], ["cos", () => add("cos("), "fn"], ["tan", () => add("tan("), "fn"], ["AC", ac, "ac"]],
    [["√", () => add("√("), "fn"], ["sin⁻¹", () => add("asin("), "fn"], ["cos⁻¹", () => add("acos("), "fn"], ["tan⁻¹", () => add("atan("), "fn"], ["DEL", del, "ac"]],
    [["x²", () => add("^2"), "fn"], ["xʸ", () => add("^"), "fn"], ["log", () => add("log("), "fn"], ["ln", () => add("ln("), "fn"], ["eˣ", () => add("exp("), "fn"]],
    [["(", () => add("("), "op"], [")", () => add(")"), "op"], ["%", () => add("%"), "op"], ["n!", () => add("!"), "op"], ["÷", () => add("÷"), "op"]],
    [["7", () => add("7")], ["8", () => add("8")], ["9", () => add("9")], ["EXP", () => add("E"), "op"], ["×", () => add("×"), "op"]],
    [["4", () => add("4")], ["5", () => add("5")], ["6", () => add("6")], ["Ans", () => add("Ans"), "op"], ["−", () => add("-"), "op"]],
    [["1", () => add("1")], ["2", () => add("2")], ["3", () => add("3")], ["π", () => add("π"), "op"], ["+", () => add("+"), "op"]],
    [["0", () => add("0")], [".", () => add(".")], ["±", toggleSign, "op"], ["e", () => add("e"), "op"], ["=", equals, "eq"]],
  ];
  const ready = !!pos;
  const ui = (
    <>
      <style>{".cc-k:hover{filter:brightness(1.25)}.cc-k:active{transform:translateY(3px);box-shadow:none!important}"}</style>
      <button onClick={() => setOpen(o => !o)} title="Calculator"
        style={{ position: "fixed", right: 20, bottom: 20, zIndex: 100001, display: "flex", alignItems: "center", gap: 8, padding: "11px 18px", borderRadius: 999, border: "1px solid " + accent, background: open ? accent : "#10183a", color: open ? "#0b1020" : "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 10px 30px #000a, 0 0 0 3px " + accent + "33" }}>
        <CalcIcon color={open ? "#0b1020" : accent} /> Calculator
      </button>
      {open && (
        <div ref={boxRef} tabIndex={0} onKeyDown={onKey}
          style={{ position: "fixed", left: pos ? pos.x : 0, top: pos ? pos.y : 0, visibility: ready ? "visible" : "hidden", width: PW, transform: "scale(" + scale + ")", transformOrigin: "top left", zIndex: 100002, outline: "none",
            borderRadius: 22, overflow: "hidden", background: "linear-gradient(165deg,#1b2552,#0b1030 70%)", border: "1px solid " + accent + "88", boxShadow: "0 28px 70px #000d, 0 0 0 1px #ffffff10, 0 0 40px " + accent + "22" }}>
          <div onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 10px 9px 12px", cursor: "grab", background: "linear-gradient(90deg,#0b1230,#15204a)", borderBottom: "1px solid #25306a", userSelect: "none", touchAction: "none" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, color: "#fff", fontWeight: 800, fontSize: 13 }}>
              <span style={{ color: "#7f8fc0", letterSpacing: 1 }}>⠿</span><CalcIcon size={17} color={accent} /> Calculator
            </span>
            <span style={{ display: "flex", gap: 4 }}>
              <button title="Smaller" onClick={() => zoom(-0.1)} style={{ background: "#ffffff14", border: "none", color: "#cbd5e1", borderRadius: 8, width: 26, height: 26, cursor: "pointer", fontSize: 11, fontWeight: 800 }}>A−</button>
              <button title="Bigger" onClick={() => zoom(0.1)} style={{ background: "#ffffff14", border: "none", color: "#cbd5e1", borderRadius: 8, width: 26, height: 26, cursor: "pointer", fontSize: 13, fontWeight: 800 }}>A+</button>
              <button title="History" onClick={() => setShowHist(v => !v)} style={{ background: showHist ? accent : "#ffffff14", border: "none", color: showHist ? "#0b1020" : "#cbd5e1", borderRadius: 8, width: 26, height: 26, cursor: "pointer", fontSize: 13 }}>🕘</button>
              <button title={mini ? "Expand" : "Minimise"} onClick={() => setMini(v => !v)} style={{ background: "#ffffff14", border: "none", color: "#cbd5e1", borderRadius: 8, width: 26, height: 26, cursor: "pointer", fontSize: 15, lineHeight: 1 }}>{mini ? "▢" : "–"}</button>
              <button title="Close" onClick={() => setOpen(false)} style={{ background: "#ffffff14", border: "none", color: "#fca5a5", borderRadius: 8, width: 26, height: 26, cursor: "pointer", fontSize: 14, lineHeight: 1 }}>✕</button>
            </span>
          </div>
          {!mini && (
            <div style={{ padding: 12 }}>
              <div style={{ background: "linear-gradient(180deg,#cfe0b8,#aebf96)", borderRadius: 12, padding: "7px 12px 8px", border: "3px solid #0b1020", boxShadow: "inset 0 3px 10px #0006", fontFamily: "'Courier New',monospace", color: "#1b2410" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800 }}><span>{deg ? "DEG" : "RAD"}</span><span>{mem !== 0 ? "M " + fmt(mem) : ""}</span></div>
                <div style={{ minHeight: 20, fontSize: 14, wordBreak: "break-all", textAlign: "right", opacity: 0.8 }}>{exp || "0"}</div>
                <div style={{ fontSize: 27, fontWeight: 800, textAlign: "right", minHeight: 33, wordBreak: "break-all" }}>{out !== null && out !== undefined ? (shown !== null ? "= " : "") + fmt(out) : ""}</div>
              </div>
              {info && <div style={{ marginTop: 6, fontSize: 12, color: "#fde68a", fontWeight: 700, textAlign: "center" }}>{info}</div>}
              {showHist && (
                <div style={{ marginTop: 8, padding: "6px 8px", borderRadius: 10, background: "#0b1230", border: "1px solid #25306a" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 10, letterSpacing: ".1em", fontWeight: 800, color: "#7f8fc0" }}>HISTORY</span>
                    <button onClick={() => setHist([])} disabled={!hist.length} style={{ background: "#7f1d1d", border: "none", color: "#fecaca", borderRadius: 8, padding: "3px 10px", fontSize: 11, fontWeight: 800, cursor: hist.length ? "pointer" : "default", opacity: hist.length ? 1 : 0.4, fontFamily: "inherit" }}>🗑 Clear history</button>
                  </div>
                  {hist.length === 0 && <div style={{ fontSize: 12, color: "#7f8fc0" }}>No calculations yet.</div>}
                  {hist.map((h, i) => (
                    <div key={i} onClick={() => { setExp(fmt(h.v)); setShown(null); }} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: "#cbd5e1", cursor: "pointer", padding: "2px 0" }}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", opacity: 0.8 }}>{h.e}</span><b>= {fmt(h.v)}</b>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 6, marginTop: 9 }}>
                {key("MC", () => { setMem(0); setInfo("Memory cleared"); }, "mem")}{key("MR", () => add(fmt(mem)), "mem")}{key("M+", () => mplus(1), "mem")}{key("M−", () => mplus(-1), "mem")}
                {key("in→frac", () => conv("in"), "mem", "Decimal inches to fraction")}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 6, marginTop: 8 }}>
                {rows.flat().map(([l, f, k, t]) => key(l, f, k, t))}
              </div>
              <button onClick={() => conv("ft")} className="cc-k" style={{ marginTop: 8, width: "100%", height: 32, borderRadius: 10, border: "1px solid #ffffff1f", background: K.mem.bg, color: "#86efac", fontWeight: 800, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 3px 0 #00000066" }}>decimal ft → ft-in (7.5 = 7'-6")</button>
            </div>
          )}
          <div title="Drag to resize" onPointerDown={gripDown} onPointerMove={gripMove} onPointerUp={gripUp} onPointerCancel={gripUp}
            style={{ position: "absolute", right: 0, bottom: 0, width: 22, height: 22, cursor: "nwse-resize", touchAction: "none", background: "linear-gradient(135deg,transparent 50%," + accent + "cc 50%)", borderBottomRightRadius: 20 }} />
        </div>
      )}
    </>
  );
  return createPortal(ui, portalTo || document.body);
}
