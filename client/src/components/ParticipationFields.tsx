import type {Trade} from '../types';
import {participationLabels,isTaken} from '../../../shared/participation.js';
export default function ParticipationFields({value,onChange,disabled=false}:{value:Partial<Trade>;onChange:(v:Partial<Trade>)=>void;disabled?:boolean}){
  return <section aria-label="Trade participation" style={{padding:'16px 20px',borderBottom:'1px solid var(--border)'}}><div className="form-grid">
    <label className="form-field">Participation<select aria-label="Trade participation" className="select" disabled={disabled} value={value.participation||'taken'} onChange={e=>onChange({...value,participation:e.target.value as Trade['participation']})}>{Object.entries(participationLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    {!isTaken(value)&&<label className="form-field">Skipping reason *<textarea aria-label="Skipping reason" className="textarea" required maxLength={12000} disabled={disabled} value={value.skipReason||''} onChange={e=>onChange({...value,skipReason:e.target.value})} placeholder="Why was this setup skipped or missed?"/></label>}
    <label className="form-field"><span><input type="checkbox" disabled={disabled} checked={!!value.identifiedAfterOutcome} onChange={e=>onChange({...value,identifiedAfterOutcome:e.target.checked})}/> Identified after outcome</span></label>
  </div><p className="text-muted">{isTaken(value)?'Taken trades contribute to actual trading performance.':'Observed trade: P&L is hypothetical and excluded from actual trading performance. Record the reason before revealing the outcome where possible.'}</p></section>;
}
