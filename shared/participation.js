export const participationLabels = {taken:'Taken', skipped_uncertain:'Skipped — uncertain', missed:'Missed', skipped_rule_based:'Skipped — rule-based'};
export const isTaken = trade => (trade.participation || 'taken') === 'taken';
export function selectParticipation(trades,filter='taken'){return trades.filter(t=>!filter || (filter==='observed'?!isTaken(t):(t.participation||'taken')===filter));}
