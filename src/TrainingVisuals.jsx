// Beginner visuals: flowchart, word list, element cards and small diagrams (no 3D needed).
const PAL = ["#60a5fa", "#22d3ee", "#34d399", "#facc15", "#fb923c", "#f472b6", "#a78bfa", "#f87171"];

function Icon({ k, c }) {
  const s = { fill: "none", stroke: c, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" };
  const f = { fill: c + "44", stroke: c, strokeWidth: 2.4, strokeLinejoin: "round" };
  const paths = {
    footing: <><rect x="8" y="38" width="48" height="14" {...f} /><rect x="25" y="10" width="14" height="28" {...f} /><path d="M12 46H52" {...s} strokeDasharray="3 4" /></>,
    column: <><rect x="22" y="6" width="20" height="52" {...f} /><path d="M22 18H42M22 30H42M22 42H42" {...s} /></>,
    beam: <><rect x="4" y="22" width="56" height="16" {...f} /><rect x="4" y="38" width="8" height="16" {...f} /><rect x="52" y="38" width="8" height="16" {...f} /><path d="M10 34H54" {...s} strokeDasharray="3 3" /></>,
    slab: <><path d="M6 36L24 24H58L40 36Z" {...f} /><path d="M6 36V44L40 44V36M40 44L58 32V24" {...s} /></>,
    wall: <><rect x="8" y="8" width="48" height="48" {...f} /><path d="M8 24H56M8 40H56M24 8V56M40 8V56" {...s} strokeWidth="1.6" /></>,
    bar: <><path d="M10 50V26Q10 18 18 18H50" {...s} strokeWidth="5" /><path d="M50 18L42 12M50 18L42 24" {...s} /></>,
    scolumn: <><path d="M16 8H48M16 56H48M32 8V56" {...s} strokeWidth="5" /></>,
    sbeam: <><path d="M4 22H60M4 42H60M4 32H60" {...s} strokeWidth="4" /></>,
    brace: <><rect x="6" y="6" width="6" height="52" {...f} /><rect x="52" y="6" width="6" height="52" {...f} /><path d="M12 10L52 54" {...s} strokeWidth="4" /></>,
    plate: <><rect x="8" y="16" width="48" height="32" rx="2" {...f} /><circle cx="22" cy="26" r="3" {...s} /><circle cx="42" cy="26" r="3" {...s} /><circle cx="22" cy="38" r="3" {...s} /><circle cx="42" cy="38" r="3" {...s} /></>,
    base: <><rect x="6" y="38" width="52" height="8" {...f} /><path d="M32 6V38" {...s} strokeWidth="5" /><path d="M14 46V58M50 46V58" {...s} strokeWidth="3" /></>,
    bolt: <><path d="M32 8L44 14V26L32 32L20 26V14Z" {...f} /><path d="M32 32V58" {...s} strokeWidth="5" /></>,
    pwall: <><rect x="10" y="6" width="44" height="52" {...f} /><rect x="22" y="18" width="20" height="18" rx="1" fill="#0b1230" stroke={c} strokeWidth="2.4" /><path d="M10 46H54" {...s} strokeDasharray="3 3" /></>,
    hcore: <><rect x="6" y="20" width="52" height="24" {...f} /><circle cx="16" cy="32" r="5" {...s} /><circle cx="32" cy="32" r="5" {...s} /><circle cx="48" cy="32" r="5" {...s} /></>,
    ptee: <><rect x="6" y="14" width="52" height="8" {...f} /><rect x="16" y="22" width="8" height="28" {...f} /><rect x="40" y="22" width="8" height="28" {...f} /></>,
    corbel: <><rect x="14" y="6" width="16" height="52" {...f} /><path d="M30 28H52V38H30Z" {...f} /><path d="M36 22H58" {...s} strokeWidth="4" /></>,
    insert: <><rect x="8" y="30" width="48" height="26" {...f} /><path d="M32 30V12" {...s} strokeWidth="4" /><circle cx="32" cy="10" r="5" {...s} /></>,
    model: <><path d="M32 6L56 18V42L32 56L8 42V18Z" {...f} /><path d="M8 18L32 30L56 18M32 30V56" {...s} /></>,
    family: <><rect x="8" y="8" width="22" height="22" rx="3" {...f} /><rect x="34" y="8" width="22" height="22" rx="3" {...f} /><rect x="8" y="34" width="22" height="22" rx="3" {...f} /><rect x="34" y="34" width="22" height="22" rx="3" {...s} strokeDasharray="3 3" /></>,
    ifc: <><rect x="6" y="14" width="22" height="36" rx="3" {...f} /><rect x="36" y="14" width="22" height="36" rx="3" {...f} /><path d="M28 32H36M32 28L36 32L32 36" {...s} /></>,
    clash: <><circle cx="24" cy="32" r="16" {...f} /><circle cx="40" cy="32" r="16" {...f} /><path d="M32 22V42M24 32H40" {...s} /></>,
    sched: <><rect x="6" y="10" width="52" height="44" rx="3" {...f} /><path d="M6 24H58M6 36H58M24 10V54" {...s} strokeWidth="1.8" /></>,
    duct: <><rect x="6" y="20" width="52" height="24" {...f} /><path d="M18 20V44M32 20V44M46 20V44" {...s} strokeWidth="1.6" /></>,
    pipe: <><rect x="6" y="24" width="52" height="16" rx="8" {...f} /><path d="M20 24V40M44 24V40" {...s} /></>,
    tray: <><path d="M6 24V40H58V24" {...s} strokeWidth="3" /><path d="M6 32H58M16 24V40M28 24V40M40 24V40M52 24V40" {...s} strokeWidth="1.6" /></>,
    sprk: <><path d="M6 14H58" {...s} strokeWidth="5" /><path d="M32 14V34" {...s} strokeWidth="3" /><circle cx="32" cy="38" r="5" {...f} /><path d="M20 52L26 44M32 54V46M44 52L38 44" {...s} /></>,
    panel: <><rect x="14" y="6" width="36" height="52" rx="3" {...f} /><path d="M24 18H40M24 28H40M24 38H40" {...s} /><circle cx="32" cy="50" r="2" fill={c} /></>,
    weld: <><rect x="6" y="38" width="52" height="8" {...f} /><rect x="26" y="8" width="8" height="30" {...f} /><path d="M34 38L42 38L34 30Z" fill={c} stroke={c} /><path d="M26 38L18 38L26 30Z" fill={c} stroke={c} /></>,
  };
  return <svg viewBox="0 0 64 64" width="56" height="56">{paths[k] || null}</svg>;
}

export function Elements({ C, items, accent }) {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontSize: 13, color: C.t2, lineHeight: 1.5 }}>The main elements you will meet on every job.</div>
      {items.map(e => (
        <div key={e.k} style={{ display: "flex", gap: 12, padding: 12, borderRadius: 16, background: e.c + "12", border: "1px solid " + e.c + "55" }}>
          <div style={{ flex: "0 0 auto", width: 64, height: 64, borderRadius: 14, background: "#0b1230", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid " + e.c + "66" }}><Icon k={e.k} c={e.c} /></div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: e.c }}>{e.n}</div>
            <div style={{ fontSize: 13, color: C.t1, lineHeight: 1.5 }}><b>What:</b> {e.what}</div>
            <div style={{ fontSize: 13, color: C.t1, lineHeight: 1.5 }}><b>Does:</b> {e.does}</div>
            <div style={{ fontSize: 13, color: C.t2, lineHeight: 1.5 }}><b style={{ color: C.t1 }}>{e.extra[0]}:</b> {e.extra[1]}</div>
            <div style={{ fontSize: 12.5, color: C.t3, lineHeight: 1.5 }}><b>On the drawing:</b> {e.look}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function GridDiagram({ C }) {
  const xs = [30, 110, 190], ys = [30, 90, 150], L = ["A", "B", "C"];
  return (
    <svg viewBox="0 0 250 200" width="100%" style={{ maxWidth: 360, display: "block", margin: "6px auto" }}>
      {xs.map((x, i) => <g key={i}><line x1={x} y1="12" x2={x} y2="172" stroke="#22d3ee" strokeDasharray="6 3" /><circle cx={x} cy="8" r="9" fill="#0b1230" stroke="#22d3ee" /><text x={x} y="12" textAnchor="middle" fontSize="10" fill="#22d3ee" fontWeight="800">{L[i]}</text></g>)}
      {ys.map((y, i) => <g key={i}><line x1="14" y1={y} x2="230" y2={y} stroke="#818cf8" strokeDasharray="6 3" /><circle cx="232" cy={y} r="9" fill="#0b1230" stroke="#818cf8" /><text x="232" y={y + 4} textAnchor="middle" fontSize="10" fill="#818cf8" fontWeight="800">{i + 1}</text></g>)}
      {xs.map(x => ys.map(y => <rect key={x + "-" + y} x={x - 5} y={y - 5} width="10" height="10" fill="#f97316" stroke="#fff" />))}
      <path d="M30 186H110" stroke="#22c55e" strokeWidth="2" /><path d="M30 181V191M110 181V191" stroke="#22c55e" /><text x="70" y="198" textAnchor="middle" fontSize="10" fill="#22c55e">25 ft</text>
      <text x="125" y="196" fontSize="9" fill={C.t3}>orange square = column where grid lines cross</text>
    </svg>
  );
}
function ProfileDiagram() {
  return (
    <svg viewBox="0 0 300 150" width="100%" style={{ maxWidth: 380, display: "block", margin: "6px auto" }}>
      <rect x="10" y="10" width="64" height="9" fill="#38bdf8" /><rect x="10" y="101" width="64" height="9" fill="#38bdf8" /><rect x="38" y="19" width="8" height="82" fill="#38bdf8" />
      <path d="M84 10V110" stroke="#facc15" /><path d="M80 10H88M80 110H88" stroke="#facc15" /><text x="94" y="64" fontSize="11" fill="#facc15" fontWeight="800">14 in deep</text>
      <text x="130" y="30" fontSize="22" fill="#fff" fontWeight="800">W14x90</text>
      <g fontSize="11"><text x="130" y="54" fill="#38bdf8" fontWeight="800">W</text><text x="148" y="54" fill="#cbd5e1">wide flange (I shape)</text>
        <text x="130" y="74" fill="#facc15" fontWeight="800">14</text><text x="148" y="74" fill="#cbd5e1">depth in inches</text>
        <text x="130" y="94" fill="#f97316" fontWeight="800">90</text><text x="148" y="94" fill="#cbd5e1">pounds per foot</text></g>
      <text x="130" y="122" fontSize="11" fill="#22c55e">20 ft long = 20 x 90 = 1,800 lb</text>
    </svg>
  );
}

export function Flow({ C, accent, data }) {
  return (
    <div>
      <div style={{ fontSize: 15, fontWeight: 800, color: C.t1, marginBottom: 10 }}>{data.title}</div>
      {data.who && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {data.who.map(([n, d, c], i) => (
            <span key={n} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ padding: "6px 12px", borderRadius: 12, background: c + "22", border: "1px solid " + c, color: C.t1, fontSize: 12.5, fontWeight: 700 }}>{n}<span style={{ display: "block", fontSize: 10.5, fontWeight: 600, color: c }}>{d}</span></span>
              {i < data.who.length - 1 && <span style={{ color: C.t3, fontSize: 18 }}>→</span>}
            </span>
          ))}
        </div>
      )}
      {data.diagram === "grid" && <GridDiagram C={C} />}
      {data.diagram === "profile" && <ProfileDiagram />}
      <div style={{ display: "grid", gap: 0 }}>
        {data.steps.map((s, i) => {
          const col = PAL[i % PAL.length];
          return (
            <div key={i}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "10px 12px", borderRadius: 14, background: col + "12", border: "1px solid " + col + "55" }}>
                <span style={{ flex: "0 0 auto", width: 30, height: 30, borderRadius: 10, background: col, color: "#0b1020", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: C.t1 }}>{s.t}</div>
                  <div style={{ fontSize: 13, color: C.t2, lineHeight: 1.5 }}>{s.d}</div>
                  <div style={{ display: "inline-block", marginTop: 4, fontSize: 11, fontWeight: 800, color: col, background: col + "1f", borderRadius: 999, padding: "2px 9px" }}>→ {s.o}</div>
                </div>
              </div>
              {i < data.steps.length - 1 && <div style={{ textAlign: "center", color: C.t3, fontSize: 16, lineHeight: "18px" }}>▼</div>}
            </div>
          );
        })}
      </div>
      {data.loop && <div style={{ marginTop: 10, padding: "9px 12px", borderRadius: 12, border: "1px dashed #f59e0b", color: C.t1, fontSize: 13, background: "#f59e0b12" }}>↺ {data.loop}</div>}
      {data.table && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", color: C.t3, marginBottom: 6, textTransform: "uppercase" }}>{data.table.title}</div>
          <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid " + C.border }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(" + data.table.head.length + ",1fr)", background: accent + "22", fontSize: 11.5, fontWeight: 800, color: C.t1 }}>
              {data.table.head.map(h => <div key={h} style={{ padding: "7px 10px" }}>{h}</div>)}
            </div>
            {data.table.rows.map((r, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "repeat(" + data.table.head.length + ",1fr)", fontSize: 12.5, color: C.t1, background: i % 2 ? C.surface : "transparent", borderTop: "1px solid " + C.border }}>
                {r.map((c, j) => <div key={j} style={{ padding: "7px 10px", fontWeight: j === 0 ? 700 : 400 }}>{c}</div>)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Understand({ C, learn, accent }) {
  return (
    <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 18, padding: 18, marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".1em", color: "#22d3ee", marginBottom: 10 }}>🧠 UNDERSTAND IT FIRST</div>
      <div style={{ display: "grid", gap: 10 }}>
        {learn.explain.map((e, i) => (
          <div key={i} style={{ paddingLeft: 12, borderLeft: "3px solid " + PAL[i % PAL.length] }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: PAL[i % PAL.length] }}>{e.h}</div>
            <div style={{ fontSize: 14, color: C.t1, lineHeight: 1.6 }}>{e.t}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".1em", color: C.t3, margin: "14px 0 8px" }}>WORDS YOU WILL HEAR</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 8 }}>
        {learn.words.map(([w, m]) => (
          <div key={w} style={{ padding: "8px 10px", borderRadius: 10, background: C.surface, border: "1px solid " + C.border }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: accent }}>{w}</div>
            <div style={{ fontSize: 12.5, color: C.t2, lineHeight: 1.4 }}>{m}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
