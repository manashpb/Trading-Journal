/** Payoff RR compares average winning and losing net results, independently of planned-risk R. */
export function payoffMetrics(trades, mode = 'vanilla') {
  const closed = trades.filter(t => t.status === 'Closed' && Number.isFinite(t.pnl));
  const eligible = closed.filter(t => mode !== 'lot' || (Number.isFinite(t.quantity) && t.quantity > 0 && !t.framework?.legs?.length));
  const values = eligible.map(t => mode === 'lot' ? t.pnl / t.quantity : t.pnl);
  const wins = values.filter(v => v > 0), losses = values.filter(v => v < 0);
  const average = xs => xs.length ? xs.reduce((a,b) => a+b,0) / xs.length : null;
  const avgWin = average(wins), avgLoss = losses.length ? -average(losses) : null;
  return { avgWin, avgLoss, rr: avgWin != null && avgLoss != null ? avgWin / avgLoss : null, count: eligible.length, excluded: closed.length - eligible.length };
}
