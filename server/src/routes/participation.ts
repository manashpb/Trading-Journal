export function validateParticipation(body:any,existing:any){
  const fail=(message:string)=>{throw Object.assign(new Error(message),{status:400});};
  const participation=body.participation===undefined?(existing?.participation??'taken'):body.participation;
  if(!['taken','skipped_uncertain','missed','skipped_rule_based'].includes(participation))fail('Invalid participation');
  const skipReason=body.skipReason===undefined?(existing?.skipReason??''):body.skipReason;
  if(typeof skipReason!=='string'||skipReason.length>12000)fail('Invalid skipping reason');
  if(participation!=='taken'&&!skipReason.trim())fail('Enter a skipping reason for an observed trade');
  const identified=body.identifiedAfterOutcome===undefined?!!existing?.identifiedAfterOutcome:body.identifiedAfterOutcome;
  if(typeof identified!=='boolean')fail('Identified after outcome must be true or false');
  return {participation,skipReason:skipReason.trim(),identifiedAfterOutcome:identified?1:0};
}
