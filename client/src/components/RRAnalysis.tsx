import {useState} from 'react';
import type {Trade} from '../types';
import {payoffMetrics,type RRMode} from '../../../shared/payoff-metrics.js';
import {fmtMoney} from '../utils/format';

export default function RRAnalysis({trades,storageKey}:{trades:Trade[];storageKey:string}) {
  const [mode,setMode]=useState<RRMode>(()=>{try{return localStorage.getItem(storageKey)==='lot'?'lot':'vanilla';}catch{return 'vanilla';}});
  const stats=payoffMetrics(trades,mode);
  return <section className="card" aria-label="RR analysis" style={{marginBottom:16}}>
    <div className="section-heading"><h3>Reward / risk ratio (RR)</h3><label className="form-field">RR calculation<select className="select" value={mode} onChange={e=>{const value=e.target.value as RRMode;setMode(value);try{localStorage.setItem(storageKey,value);}catch{/* Preference is optional. */}}}><option value="vanilla">Vanilla — net P&amp;L per trade</option><option value="lot">Lot-based — net P&amp;L per unit</option></select></label></div>
    <p className="sub">{mode==='lot'?'Average winning net P&L per unit ÷ average losing net P&L per unit. Each trade has equal weight; quantity removes position-size bias. For a fixed lot size, the RR is identical per lot.':'Average winning net P&L per trade ÷ average losing net P&L per trade.'} Costs are included. Break-even trades are excluded from both averages. Planned-risk R multiples are separate.</p>
    <div className="stats-grid">{[['RR',stats.rr==null?'—':stats.rr.toFixed(2)+':1'],[mode==='lot'?'Average win / unit':'Average win / trade',fmtMoney(stats.avgWin)],[mode==='lot'?'Average loss / unit':'Average loss / trade',fmtMoney(stats.avgLoss)],['Eligible closed trades',String(stats.count)]].map(([label,value])=><div className="stat-tile" key={label}><div className="label">{label}</div><div className="value">{value}</div></div>)}</div>
    <p className="sub">{stats.rr==null?'RR needs at least one winning and one losing trade. ':''}{mode==='lot'?`${stats.excluded} closed trades excluded: missing/invalid quantity or multiple legs without a comparable position size. Compare the same instrument and contract specification for meaningful per-unit results.`:''}</p>
  </section>;
}
