export const participationLabels: Record<string,string>;
export function isTaken(trade: {participation?:string}): boolean;
export function selectParticipation<T extends {participation?:string}>(trades:T[],filter?:string):T[];
