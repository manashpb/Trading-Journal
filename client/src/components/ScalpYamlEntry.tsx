import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { createTrade, updateTrade, fetchProfiles, uploadSnapshot } from '../api';
import type { Instrument, TagCategory, Trade, TradeProfile } from '../types';
import { parseScalpYaml, scalpTemplate, scalpYamlComments, defaultScalpComments } from '../utils/scalpYaml';
import { fmtPnl, snapshotUrl } from '../utils/format';
import { parseDocument, isMap } from 'yaml';
import { scalpKeys } from '../utils/scalpYaml';
import { scalpLabels, basisLabels } from '../utils/scalpFields';

export default function ScalpYamlEntry({ participation, instruments, categories, trade, onSaved, onClose, onOtherProfile, onBusy }: {
  participation:Partial<Trade>; instruments: Instrument[]; categories: TagCategory[]; trade?: Trade | null;
  onSaved: () => void; onClose: () => void; onOtherProfile: () => void; onBusy?: (busy:boolean)=>void;
}) {
  const [draft, setDraft] = useState(() => scalpTemplate(trade));
  const [view, setView] = useState<'form'|'yaml'>('form');
  const [comments, setComments] = useState(trade ? trade.comments || '' : defaultScalpComments);
  const lastYamlComments = useRef<string | undefined>(undefined);
  function setYamlDraft(text:string) {
    const incoming=scalpYamlComments(text);
    if(incoming.valid) {
      if(incoming.present && incoming.value!==lastYamlComments.current)setComments(incoming.value);
      else if(!incoming.present && lastYamlComments.current!==undefined)setComments('');
      lastYamlComments.current=incoming.present?incoming.value:undefined;
    }
    setDraft(text);
  }
  function setCommentText(value:string) {
    setComments(value);
    const doc=parseDocument(draft);
    if(!doc.errors.length && isMap(doc.contents)) {doc.set('comments',value);lastYamlComments.current=value;setDraft(doc.toString());}
  }
  const [tags, setTags] = useState<number[]>(trade?.tags || []);
  const [profiles, setProfiles] = useState<TradeProfile[]>([]);
  const [instrumentId,setInstrumentId] = useState<number | undefined>(trade?.instrumentId);
  useEffect(()=>{if(instrumentId==null){const options=instruments.filter(i=>i.type==='Option');if(options.length===1)setInstrumentId(options[0].id);}},[instruments,instrumentId]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {onBusy?.(saving);return ()=>onBusy?.(false);},[saving,onBusy]);
  const [images, setImages] = useState(trade?.snapshots || []);
  const [pending, setPending] = useState<{file:File;url:string}[]>([]);
  const pendingRef = useRef(pending); pendingRef.current = pending;
  const [savedId, setSavedId] = useState<number | undefined>(trade?.id);
  useEffect(() => () => pendingRef.current.forEach(p => URL.revokeObjectURL(p.url)), []);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {fetchProfiles().then(setProfiles).catch(e=>setError(e.message));}, []);
  const parsed = useMemo(() => parseScalpYaml(draft, { instruments, profile: profiles.find(p => p.id === 'options_scalping_capture'), instrumentId, existing: trade, comments, tags }), [draft,instruments,profiles,instrumentId,trade,comments,tags]);
  const formDoc = useMemo(() => parseDocument(draft), [draft]);
  const formValues = useMemo<Record<string,unknown>>(() => {try {const value=formDoc.toJS({maxAliasCount:0});return value && typeof value==='object' && !Array.isArray(value)?value:{};}catch{return {};}}, [formDoc]);
  function setField(key:string,value:unknown) { const doc=parseDocument(draft); if(doc.errors.length) return; doc.set(key,value);setDraft(doc.toString()); }
  function pasteImages(e:React.ClipboardEvent) {
    if (saving) return;
    const files=Array.from(e.clipboardData.items).filter(i=>i.type.startsWith('image/')).map(i=>i.getAsFile()).filter((f):f is File=>!!f);
    if(!files.length)return;
    e.preventDefault(); e.stopPropagation();
    if(files.some(f=>f.size>10*1024*1024 || !['image/png','image/jpeg','image/webp','image/gif'].includes(f.type))) {setError('Paste PNG, JPEG, WebP or GIF screenshots smaller than 10 MB.');return;}
    setPending(v=>[...v,...files.map(file=>({file,url:URL.createObjectURL(file)}))]);
  }
  async function save() {
    if (!parsed.payload || saving) return;
    setSaving(true); setError('');
    try {
      const payload = {...parsed.payload,...participation};
      let id=savedId;
      if (id) await updateTrade(id,payload); else {id=(await createTrade(payload)).id;setSavedId(id);}
      // Keep successful uploads out of the retry queue so a failed upload cannot
      // create another trade or duplicate screenshots that already succeeded.
      for(const image of pending) {
        const uploaded=await uploadSnapshot(id!,image.file,{name:instruments.find(i=>i.id===payload.instrumentId)?.name,entry:payload.entryDateTime});
        setImages(v=>[...v,{...uploaded,tradeId:id!}]);
        setPending(v=>v.filter(p=>p!==image));URL.revokeObjectURL(image.url);
      }
      toast.success(trade ? 'Trade updated' : 'Trade added'); onSaved(); onClose();
    } catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  return <div className="text-trade-entry" onPaste={pasteImages}>
    <div className="modal-body">
      <div className="text-trade-toolbar"><strong>Options scalping (AOC)</strong><button type="button" className="btn btn-sm" disabled={saving} onClick={onOtherProfile}>Change recording profile</button>
        <button type="button" className="btn btn-sm" disabled={saving} onClick={() => file.current?.click()}>Load YAML file</button>
        <input ref={file} hidden type="file" accept=".yaml,.yml,.txt" onChange={async e => { const f=e.target.files?.[0]; e.target.value=''; if (!f) return; if (f.size>256*1024) return setError('YAML files must be smaller than 256 KB.'); try { const text=await f.text(); if (draft!==scalpTemplate(trade) && !window.confirm('Replace the current YAML draft?')) return; setYamlDraft(text); } catch { setError('Could not read the YAML file.'); } }} />
      </div>
      <div className="trade-entry-tabs" role="tablist" aria-label="Scalping entry view">
        <button type="button" role="tab" aria-selected={view==='form'} className={`btn ${view==='form'?'btn-primary':''}`} disabled={saving} onClick={()=>{if(formDoc.errors.length || !isMap(formDoc.contents)){setError('Fix YAML syntax before switching to Form. Your draft is unchanged.');return;}setView('form');}}>Form</button>
        <button type="button" role="tab" aria-selected={view==='yaml'} className={`btn ${view==='yaml'?'btn-primary':''}`} disabled={saving} onClick={()=>setView('yaml')}>YAML</button>
      </div>
      <p className="text-muted">Paste the AOC capture. Times are IST. Quantity is units and defaults to 65 (one NIFTY lot). Choose the configured option instrument below. P&amp;L uses the quantity shown below.</p>
      <label className="form-field" htmlFor="capture-instrument">Instrument<select id="capture-instrument" className="select" value={instrumentId??''} disabled={saving} onChange={e=>setInstrumentId(Number(e.target.value)||undefined)}><option value="">Choose instrument</option>{instruments.filter(i=>i.type==='Option').map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
      {view==='yaml' ? <><label htmlFor="scalp-yaml">Trade YAML</label><textarea id="scalp-yaml" className="textarea text-trade-editor" value={draft} onChange={e => setYamlDraft(e.target.value)} spellCheck={false} disabled={saving} /></> : <div className="form-grid" role="tabpanel" aria-label="Scalping form">{scalpKeys.map(key=>{
        const value=formValues[key];const id='scalp-field-'+key;
        if(key.endsWith('_basis'))return <fieldset className="form-field" key={key}><legend>{scalpLabels[key]}</legend>{Object.entries(basisLabels).map(([basis,label])=><label key={basis}><input type="checkbox" checked={Array.isArray(value) && value.includes(basis)} disabled={saving} onChange={e=>{const list=Array.isArray(value)?value:[];setField(key,e.target.checked?[...list,basis]:list.filter((x:string)=>x!==basis));}} />{label}</label>)}</fieldset>;
        const options=key==='option_type'?['CE','PE']:key==='direction'?['Long','Short']:null;
        const scalar=typeof value==='object' && value!==null?'':value ?? '';
        return <label className="form-field" htmlFor={id} key={key}>{scalpLabels[key]}{options?<select id={id} className="select" value={String(scalar)} disabled={saving} onChange={e=>setField(key,e.target.value||null)}><option value="">Choose</option>{options.map(v=><option key={v}>{v}</option>)}</select>:<input id={id} className="input" type={key.endsWith('_time')?'datetime-local':'number'} step={key.endsWith('_time')?'1':'any'} value={key.endsWith('_time')?String(scalar).replace('+05:30','').replace(' ','T'):scalar as string|number} disabled={saving} onChange={e=>setField(key,e.target.value===''?null:key.endsWith('_time')?e.target.value:Number(e.target.value))} />}</label>;
      })}</div>}
      <label htmlFor="scalp-comments">Comments</label><textarea id="scalp-comments" className="textarea" value={comments} onChange={e => setCommentText(e.target.value)} disabled={saving} placeholder="Your comments about this trade" />
      <details open><summary>Tags</summary>{categories.map(c => <div key={c.id} style={{marginTop:10}}><strong>{c.name}</strong><div className="tags-grid">{c.tags.map(t => <button type="button" key={t.id} className="tag-pill" aria-pressed={tags.includes(t.id)} disabled={saving} style={{opacity:tags.includes(t.id)?1:0.55,cursor:'pointer'}} onClick={() => setTags(v => v.includes(t.id)?v.filter(id=>id!==t.id):[...v,t.id])}>{t.name}</button>)}</div></div>)}</details>
      {parsed.errors.length > 0 && <div role="status"><details><summary>Complete {parsed.errors.length} details</summary><ul>{parsed.errors.map((e,i) => <li key={i}>{e}</li>)}</ul></details></div>}
      {parsed.payload && <p role="status">{instruments.find(i=>i.id===parsed.payload!.instrumentId)?.name} · {parsed.payload.quantity} units · {participation.participation && participation.participation!=='taken'?'Hypothetical net P&L (excluded)':'Net P&L'}: {fmtPnl(parsed.pnl!)} · Ready to save</p>}
      {error && <p role="alert" className="rule-warning">{error}</p>}
      <section aria-label="Trade screenshots"><h4>Screenshots</h4><div className="dropzone" role="button" tabIndex={0} aria-label="Paste screenshot" onClick={e=>e.currentTarget.focus()}>Copy a screenshot, click here and press <strong>Ctrl+V</strong>. Pasted screenshots are saved with the trade.</div><div className="snapshot-grid">{images.map(s=><a key={s.id} href={snapshotUrl(s.filePath)} target="_blank" rel="noreferrer"><img style={{maxWidth:160}} src={snapshotUrl(s.filePath)} alt={'Trade screenshot'} /></a>)}{pending.map((p,i)=><div key={p.url}><img style={{maxWidth:160}} src={p.url} alt={`Pasted screenshot ${i+1}`} /><button type="button" className="btn btn-sm" disabled={saving} onClick={()=>{setPending(v=>v.filter(x=>x!==p));URL.revokeObjectURL(p.url);}}>Remove pasted screenshot</button></div>)}</div></section>
    </div>
    <div className="modal-footer"><button type="button" className="btn" disabled={saving} onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={saving||!parsed.payload} onClick={save}>{saving?'Saving…':trade?'Save Changes':'Create New Trade'}</button></div>
  </div>;
}
