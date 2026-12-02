export type RRMode = 'vanilla' | 'lot';
interface PointTrade {id?:number;status:string;direction?:string;entryPrice?:number;exitPrice?:number|null;slPrice?:number|null;framework?:{legs?:unknown[]}}
export interface PointResult {points:number|null;riskPoints:number|null;rr:number|null;reason:string}
export function tradePointResult(trade:PointTrade):PointResult;
export function pointMetrics(trades:PointTrade[]):{rows:(PointResult & {id?:number})[];avgPoints:number|null;avgRR:number|null;pointCount:number;rrCount:number;excludedPoints:number;excludedRR:number};
export function payoffMetrics(trades:{status:string;pnl:number|null}[]):{avgWin:number|null;avgLoss:number|null;rr:number|null;count:number};
