import TradeRRPlot from './TradeRRPlot';
import {useState} from 'react';
import type {Trade} from '../types';
import {payoffMetrics,pointMetrics,type RRMode} from '../../../shared/payoff-metrics.js';
import {fmtMoney,fmtIST} from '../utils/format';
const fmt=(n:number|null,suffix='')=>n==null?'—':n.toFixed(2)+suffix;
export default function RRAnalysis({trades,storageKey}:{trades:Trade[];storageKey:string}) {
  const [mode,setMode]=useState<RRMode>(()=>{try{return localStorage.getItem(storageKey)==='lot'?'lot':'vanilla';}catch{return 'vanilla';}});
  const vanilla=payoffMetrics(trades), stats=pointMetrics(trades);
  const tiles=mode==='lot'?[['Average points / trade',fmt(stats.avgPoints,' pts')],['Average trade RR',fmt(stats.avgRR,'R')],['Trades with points',String(stats.pointCount)],['Trades with RR',String(stats.rrCount)]]:[['Vanilla payoff RR',fmt(vanilla.rr,':1')],['Average net win',fmtMoney(vanilla.avgWin)],['Average net loss',fmtMoney(vanilla.avgLoss)],['Closed trades',String(vanilla.count)]];
  const byId=new Map(trades.map(t=>[t.id,t]));
  return <section className="card" aria-label="RR analysis" style={{marginBottom:16}}>
    <div className="section-heading"><h3>Points and risk / reward</h3><label className="form-field">RR calculation<select className="select" value={mode} onChange={e=>{const value=e.target.value as RRMode;setMode(value);try{localStorage.setItem(storageKey,value);}catch{/* Optional preference. */}}}><option value="vanilla">Vanilla — average net win / loss</option><option value="lot">Lot-normalized — points and trade RR</option></select></label></div>
    <p className="sub">{mode==='lot'?'For each closed trade: signed points = exit − entry (reversed for shorts); trade RR = signed points ÷ initial stop distance. The two averages weight each trade equally, including losses and break-even trades. Price points already remove lot-size bias: 130 units = 2 × 65; a ₹2,600 gross gain / 130 units = 20 points when the multiplier is 1. Costs are excluded from price points.':'Vanilla payoff RR = average winning net P&L ÷ average losing net P&L. Costs are included; break-even trades are omitted from these two averages. This is different from averaging individual trade RRs.'}</p>
    <div className="stats-grid">{tiles.map(([label,value])=><div className="stat-tile" key={label}><div className="label">{label}</div><div className="value">{value}</div></div>)}</div>
    {mode==='lot'?<><p className="sub">{stats.excludedPoints} closed trades excluded from points; {stats.excludedRR} excluded from RR. RR needs a valid initial stop on the losing side of entry. Missing stops still allow points. Leg-based strategies are excluded. Compare the same instrument for meaningful average points; option trades use option premium points.</p><details><summary>Per-trade points and RR</summary><div className="table-wrap"><table className="table"><thead><tr><th>Trade / instrument</th><th>Entry (IST)</th><th>Quantity</th><th>Points gained</th><th>Risk points</th><th>Trade RR</th><th>Note</th></tr></thead><tbody>{stats.rows.map((row,index)=>{const t=byId.get(row.id!);return <tr key={row.id??index}><td>#{row.id} · {t?.instrumentName}</td><td>{fmtIST(t?.entryDateTime)}</td><td>{t?.quantity}</td><td>{fmt(row.points)}</td><td>{fmt(row.riskPoints)}</td><td>{fmt(row.rr,'R')}</td><td>{row.reason}</td></tr>;})}</tbody></table></div></details></>:<p className="sub">Vanilla payoff RR needs at least one win and one loss. Select Lot-normalized to see average points and average per-trade RR.</p>}
    <TradeRRPlot trades={trades} />
  </section>;
}
