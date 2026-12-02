import {BarChart,Bar,Cell,CartesianGrid,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import type {Trade} from '../types';
import {pointMetrics} from '../../../shared/payoff-metrics.js';
import {fmtIST} from '../utils/format';

export default function TradeRRPlot({trades}:{trades:Trade[]}) {
  const ordered=trades.filter(t=>t.status==='Closed').sort((a,b)=>Date.parse(a.exitDateTime||a.entryDateTime)-Date.parse(b.exitDateTime||b.entryDateTime)||a.id-b.id);
  const stats=pointMetrics(ordered);
  const data=stats.rows.map((row,index)=>({...row,label:`#${row.id}`,instrument:ordered[index].instrumentName||'Unknown',time:fmtIST(ordered[index].exitDateTime||ordered[index].entryDateTime)}));
  return <section aria-label="Trade-wise point-based RR plot" style={{marginTop:20}}>
    <h4>Trade-wise RR</h4>
    <p className="sub">Individual point-based trade RRs, ordered by exit time (IST). Green: gains; red: losses. Dashed line: average trade RR. {stats.excludedRR} closed trades without valid RR remain as gaps. This plot uses points ÷ initial risk points in both calculation modes.</p>
    {stats.rrCount?<><div role="img" aria-label={`Trade-wise RR chart for ${stats.rrCount} trades; average ${stats.avgRR!.toFixed(2)}R. Exact values are in the table below.`}>
      <ResponsiveContainer width="100%" height={300}><BarChart data={data} margin={{top:20,right:24,bottom:12,left:8}}>
        <CartesianGrid stroke="#334155" strokeDasharray="3 3" vertical={false}/>
        <XAxis dataKey="label" stroke="#94a3b8" tick={{fontSize:11}} minTickGap={24}/>
        <YAxis stroke="#94a3b8" tickFormatter={(value:number)=>`${value}R`} width={64}/>
        <Tooltip cursor={{fill:'#94a3b81a'}} content={({active,payload})=>{const row=payload?.[0]?.payload;if(!active||!row)return null;return <div style={{background:'#0b1220',border:'1px solid #475569',borderRadius:8,padding:'10px 14px',color:'#f1f5f9'}}><strong>{row.label} · {row.instrument}</strong><div>{row.time}</div><div>Trade RR: {row.rr==null?'Unavailable':row.rr.toFixed(2)+'R'}</div><div>Points: {row.points?.toFixed(2)??'—'} · Risk: {row.riskPoints?.toFixed(2)??'—'}</div></div>;}}/>
        <ReferenceLine y={0} stroke="#94a3b8"/>
        <ReferenceLine y={stats.avgRR!} stroke="#22d3ee" strokeDasharray="6 4" label={{value:`Avg ${stats.avgRR!.toFixed(2)}R`,fill:'#22d3ee',position:'insideTopRight'}}/>
        <Bar dataKey="rr" name="Trade RR" maxBarSize={32}>{data.map(row=><Cell key={row.id} fill={row.rr==null||row.rr===0?'#94a3b8':row.rr>0?'#34d399':'#f87171'}/>)}</Bar>
      </BarChart></ResponsiveContainer>
    </div><details><summary>Plot values ({data.length} closed trades)</summary><div className="table-wrap"><table className="table"><thead><tr><th>Trade</th><th>Instrument</th><th>Exit / entry (IST)</th><th>Trade RR</th></tr></thead><tbody>{data.map(row=><tr key={row.id}><td>{row.label}</td><td>{row.instrument}</td><td>{row.time}</td><td>{row.rr==null?row.reason:row.rr.toFixed(2)+'R'}</td></tr>)}</tbody></table></div></details></>:<p className="empty-state">No closed trades with valid entry, exit and initial stop prices to plot.</p>}
  </section>;
}
