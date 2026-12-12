import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Top-level safety net: if the app crashes, show the real error (instead of a dead page)
// plus a manual button to clear the saved login. Nothing reloads automatically.
class RootBoundary extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(e) { return { err: e }; }
  componentDidCatch(e, info) { console.error('App crashed:', e, info && info.componentStack); }
  render() {
    if (!this.state.err) return this.props.children;
    const msg = String((this.state.err && (this.state.err.stack || this.state.err.message)) || this.state.err);
    return (
      <div style={{minHeight:'100vh',background:'#0f1117',color:'#e5e7eb',fontFamily:'Segoe UI,sans-serif',padding:24,boxSizing:'border-box'}}>
        <h2 style={{margin:'0 0 8px'}}>Something went wrong</h2>
        <p style={{margin:'0 0 16px',color:'#9ca3af',fontSize:14}}>Please send a screenshot of this screen to Ramesh.</p>
        <pre style={{whiteSpace:'pre-wrap',wordBreak:'break-word',background:'#1f2937',border:'1px solid #ef4444',borderRadius:8,padding:14,fontSize:12,maxHeight:'55vh',overflow:'auto'}}>{msg}</pre>
        <button
          onClick={() => { try { localStorage.removeItem('rds_user'); } catch {} window.location.href = '/'; }}
          style={{marginTop:16,padding:'10px 18px',background:'#f97316',color:'#fff',border:'none',borderRadius:8,fontWeight:700,cursor:'pointer'}}>
          Clear saved login &amp; reload
        </button>
      </div>
    );
  }
}

// Printing / PDF-by-print is disabled everywhere (only Excel export is allowed)
try {
  window.print = () => {};
  window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) e.preventDefault(); }, true);
  const st = document.createElement('style');
  st.textContent = '@media print{html,body{display:none!important}}';
  document.head.appendChild(st);
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootBoundary>
      <App />
    </RootBoundary>
  </StrictMode>,
)
