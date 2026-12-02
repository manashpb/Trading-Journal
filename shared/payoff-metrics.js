/** Vanilla payoff ratio, retained separately from the average of trade R multiples. */
export function payoffMetrics(trades) {
  const closed = trades.filter(t => t.status === 'Closed' && Number.isFinite(t.pnl));
  const wins = closed.map(t=>t.pnl).filter(v=>v>0), losses=closed.map(t=>t.pnl).filter(v=>v<0);
  const average=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
  const avgWin=average(wins), avgLoss=losses.length?-average(losses):null;
  return {avgWin,avgLoss,rr:avgWin!=null&&avgLoss!=null?avgWin/avgLoss:null,count:closed.length};
}
/** Price points are already independent of units/lots. Costs belong to net P&L, not price movement. */
export function tradePointResult(t) {
  if(t.status!=='Closed') return {points:null,riskPoints:null,rr:null,reason:'Open trade'};
  if(t.framework?.legs?.length) return {points:null,riskPoints:null,rr:null,reason:'Leg-based strategy'};
  if(!Number.isFinite(t.entryPrice)||!Number.isFinite(t.exitPrice)||!['Long','Short'].includes(t.direction)) return {points:null,riskPoints:null,rr:null,reason:'Missing entry/exit price'};
  const sign=t.direction==='Long'?1:-1;
  const points=(t.exitPrice-t.entryPrice)*sign;
  // A valid initial stop must be on the losing side of the entry.
  const riskPoints=Number.isFinite(t.slPrice)?(t.entryPrice-t.slPrice)*sign:null;
  if(riskPoints==null||riskPoints<=0) return {points,riskPoints:null,rr:null,reason:'Missing or invalid initial stop'};
  const rr=points/riskPoints;
  return {points,riskPoints,rr,reason:''};
}
export function pointMetrics(trades) {
  const closed=trades.filter(t=>t.status==='Closed');
  const rows=closed.map(t=>({...tradePointResult(t),id:t.id}));
  const points=rows.filter(t=>t.points!=null), rs=rows.filter(t=>t.rr!=null);
  const avg=(xs,key)=>xs.length?xs.reduce((sum,t)=>sum+t[key],0)/xs.length:null;
  return {rows,avgPoints:avg(points,'points'),avgRR:avg(rs,'rr'),pointCount:points.length,rrCount:rs.length,excludedPoints:closed.length-points.length,excludedRR:closed.length-rs.length};
}
