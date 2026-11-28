import { parseDocument, stringify } from 'yaml';
import type { Instrument, Trade, TradeProfile } from '../types';

export const defaultScalpComments = 'Market conditions:\n\nEntry reason:\n\nAnalysis:\n';

export const scalpKeys = 'entry_time exit_time strike option_type direction entry_price stop_loss target exit_price quantity spot_entry spot_exit delta_entry ce_oi_change_pct pe_oi_change_pct support_strike resistance_strike sr_distance_strikes support_basis resistance_basis distance_from_safe_level'.split(' ');
export const contextKeys = 'spot_entry spot_exit delta_entry ce_oi_change_pct pe_oi_change_pct support_strike resistance_strike sr_distance_strikes support_basis resistance_basis distance_from_safe_level'.split(' ');
export function scalpYamlComments(source: string): {valid:boolean;present:boolean;value:string} {
  const invalid = {valid:false,present:false,value:''};
  const doc = parseDocument(source);
  if(doc.errors.length)return invalid;
  try {
    const value=doc.toJS({maxAliasCount:0});
    if(!value || typeof value!=='object' || Array.isArray(value))return invalid;
    if(!Object.prototype.hasOwnProperty.call(value,'comments'))return {valid:true,present:false,value:''};
    if(value.comments!=null && typeof value.comments!=='string')return invalid;
    return {valid:true,present:true,value:value.comments ?? ''};
  } catch {return invalid;}
}
export function scalpTemplate(trade?: Trade | null): string {
  const capture = trade?.framework?.capture || {};
  const values: Record<string, unknown> = {
    entry_time: trade?.entryDateTime ? ist(trade.entryDateTime) : null,
    exit_time: trade?.exitDateTime ? ist(trade.exitDateTime) : null,
    strike: trade?.framework?.strike ?? null, option_type: trade?.framework?.optionType || null,
    direction: trade?.direction || 'Long', entry_price: trade?.entryPrice ?? null,
    stop_loss: trade?.slPrice ?? null, target: trade?.targetPrice ?? null, exit_price: trade?.exitPrice ?? null,
    quantity: trade?.quantity ?? 65,
    ...Object.fromEntries(contextKeys.map(k => [k, capture[k] ?? (k === 'delta_entry' ? trade?.framework?.delta ?? null : null)])),
    comments: trade ? trade.comments || '' : defaultScalpComments,
  };
  return stringify(values);
}
function ist(iso: string) { return new Date(Date.parse(iso) + 330 * 60000).toISOString().slice(0,19); }

export function parseScalpYaml(source: string, context: { instruments: Instrument[]; profile?: TradeProfile; existing?: Trade | null; instrumentHint?: string; instrumentId?: number; comments: string; tags: number[] }) {
  const errors: string[] = [];
  const doc = parseDocument(source);
  if (doc.errors.length) return { errors: doc.errors.map(e => e.message) };
  let b: Record<string, any>;
  try { b = doc.toJS({ maxAliasCount: 0 }); } catch { return { errors: ['YAML aliases are not supported.'] }; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { errors: ['Expected a YAML mapping.'] };
  for (const key of Object.keys(b)) if (![...scalpKeys, 'comments'].includes(key)) errors.push(`${key}: remove this field`);
  if(b.comments!=null && typeof b.comments!=='string')errors.push('comments: use text or a multiline YAML block');
  const num = (key: string, min = 0, max = Infinity) => {
    const v = b[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) { errors.push(`${key}: enter a finite number ${min === Number.MIN_VALUE ? '> 0' : '>= ' + min}${max !== Infinity ? ' and <= ' + max : ''}`); return null; }
    return v;
  };
  const date = (key: string) => {
    const v = b[key];
    const match = typeof v === 'string' && /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?(\+05:30)?$/.exec(v);
    if (!match) { errors.push(`${key}: use YYYY-MM-DD HH:mm[:ss] in IST`); return ''; }
    const local = `${match[1]}T${match[2]}:${match[3] || '00'}`;
    const ms = Date.parse(local + '+05:30');
    if (!Number.isFinite(ms) || new Date(ms + 330 * 60000).toISOString().slice(0,19) !== local) { errors.push(`${key}: invalid date or time`); return ''; }
    return new Date(ms).toISOString();
  };
  const entryDateTime = date('entry_time'), exitDateTime = date('exit_time');
  if (entryDateTime && exitDateTime && exitDateTime < entryDateTime) errors.push('exit_time: exit precedes entry');
  const strike = num('strike', Number.MIN_VALUE), entryPrice = num('entry_price'), slPrice = num('stop_loss'), targetPrice = num('target'), exitPrice = num('exit_price');
  // Older captures omitted quantity. Importing them uses the requested NIFTY lot default.
  if (b.quantity == null) b.quantity = context.existing?.quantity ?? 65;
  const quantity = num('quantity', Number.MIN_VALUE);
  if (!['CE','PE'].includes(b.option_type)) errors.push('option_type: choose CE or PE');
  if (!['Long','Short'].includes(b.direction)) errors.push('direction: choose Long or Short');
  const capture: Record<string, number | string[]> = {};
  for (const key of contextKeys) {
    if(key === 'distance_from_safe_level' && (b[key] == null || b[key] === '')) continue;
    if (key.endsWith('_basis')) {
      const v = b[key];
      if (!Array.isArray(v) || !v.length || v.some(x => !['volume','oi','oi_change'].includes(x)) || new Set(v).size !== v.length) errors.push(`${key}: use a list of volume, oi, oi_change`);
      else capture[key] = v;
    } else {
      const n = num(key, key === 'distance_from_safe_level' ? -Number.MAX_VALUE : key === 'delta_entry' ? -1 : 0, key === 'delta_entry' ? 1 : key.endsWith('_pct') ? 100 : Infinity);
      if (n != null) capture[key] = n;
    }
  }
  const options = context.instruments.filter(i => i.type === 'Option');
  const hint = (context.instrumentHint || '').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const matching = options.filter(i => hint && i.name.toUpperCase().replace(/OPTIONS?|[^A-Z0-9]/g,'') === hint);
  const instrument = context.instrumentId ? options.find(i => i.id === context.instrumentId) : context.existing ? context.instruments.find(i => i.id === context.existing!.instrumentId) : matching.length === 1 ? matching[0] : options.length === 1 ? options[0] : undefined;
  if (!instrument) errors.push('Choose a configured option instrument.');
  if (!context.profile) errors.push('Options scalping profile is not loaded.');
  if (context.comments.length > 20000) errors.push('Comments must be at most 20,000 characters.');
  if (errors.length) return { errors };
  const existing = context.existing;
  const multiplier = existing?.multiplier ?? 1;
  const payload: Partial<Trade> = { profile: 'options_scalping_capture', instrumentId: instrument!.id, direction: b.direction, contractType: 'Option', assetType: 'Option', holdingStyle: 'Intraday',
    entryDateTime, exitDateTime, entryPrice: entryPrice!, slPrice, targetPrice, exitPrice, status: 'Closed',
    quantity: quantity!, multiplier, costs: existing?.costs ?? 0,
    account: existing?.account || 'Personal', strategy: existing?.strategy || '', plannedRisk: existing?.plannedRisk ?? (slPrice != null && entryPrice !== slPrice ? Math.abs(entryPrice! - slPrice) * quantity! * multiplier : null),
    comments: context.comments, tags: context.tags,
    framework: { ...(existing?.framework || { templateVersion: context.profile!.version, fields: context.profile!.fields, analysis: {}, legs: [], observedAt: '', source: '', thesis: '', exitReason: '', review: '', adjustments: '' }),
      optionType: b.option_type, strike, delta: capture.delta_entry as number, capture },
  };
  const pnl = (exitPrice! - entryPrice!) * (b.direction === 'Long' ? 1 : -1) * payload.quantity! * payload.multiplier! - payload.costs!;
  return { errors, payload, pnl };
}
