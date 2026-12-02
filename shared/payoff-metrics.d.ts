export type RRMode = 'vanilla' | 'lot';
export function payoffMetrics(trades: {status:string;pnl:number|null;quantity:number;framework?:{legs?:unknown[]}}[], mode?:RRMode): {avgWin:number|null;avgLoss:number|null;rr:number|null;count:number;excluded:number};
