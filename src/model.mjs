export const VERSION = 1;
export const MAX_BACKUP = 64 * 1024;
export const KEY = 'onboardkit-studio:workspace:v1';
export const FIELDS = Object.freeze({
  studio: 'Your studio', client: 'Client organization', project: 'Project name', contact: 'Client contact',
  goal: 'What success looks like', scope: 'In scope', exclusions: 'Out of scope',
  deliverables: 'Deliverables', milestones: 'Milestones', terms: 'Fee and payment notes',
  next: 'Next step for the client', notes: 'Private studio notes'
});
export const TASKS = Object.freeze([
  ['brief','Confirm the brief','Get agreement on the goal and decision makers.'],
  ['scope','Review scope & deliverables','Write down what’s included and what isn’t.'],
  ['agreement','Review the agreement draft','Resolve open terms before asking anyone to sign.'],
  ['invoice','Confirm invoicing details','Agree on the billing contact and schedule.'],
  ['assets','Request project materials','Ask for approved assets, not passwords.'],
  ['kickoff','Schedule the kickoff','Share the agenda and one clear next step.']
]);
export const DOCS = Object.freeze([
  {id:'agreement', title:'Client contract', label:'Agreement draft', icon:'file', color:'lilac', detail:'Align on scope, responsibilities and commercial terms.'},
  {id:'intake', title:'Client questionnaire', label:'Discovery worksheet', icon:'list', color:'mint', detail:'Collect the goals, constraints and inputs that shape the work.'},
  {id:'billing', title:'Invoice worksheet', label:'Billing preparation', icon:'receipt', color:'amber', detail:'Agree on the fee, billing contact and milestone schedule.'},
  {id:'portal', title:'Client portal', label:'Client-facing handoff', icon:'grid', color:'blue', detail:'Share the essentials in a clean project snapshot.'},
  {id:'welcome', title:'Welcome email', label:'Communication draft', icon:'mail', color:'mint', detail:'Open with a concise recap and a practical next step.'},
  {id:'kickoff', title:'Kickoff agenda', label:'Meeting guide', icon:'calendar', color:'lilac', detail:'Set a focused agenda instead of starting from a blank page.'}
]);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function empty() {
  return {version:VERSION, fields:Object.fromEntries(Object.keys(FIELDS).map(k=>[k,''])), done:[]};
}
export function sample() {
  return {version:VERSION, fields:{
    studio:'Northline Studio', client:'Fieldwork Coffee', project:'Fieldwork web refresh', contact:'Avery Morgan',
    goal:'Make it easy for people to find either café and view the current menu.',
    scope:'Refresh the homepage, location pages and menu experience.',
    exclusions:'No online ordering or loyalty program in this phase.',
    deliverables:'Responsive site design\nTwo location pages\nMenu editing guide',
    milestones:'Week 1: discovery and content inventory\nWeek 2: design review\nWeek 4: launch and handoff',
    terms:'USD 4,800 project fee; 40% at start and 60% after approval. Confirm invoice details before sending.',
    next:'Send your current menu and opening hours before the kickoff.', notes:'Internal only: confirm capacity with the studio team.'
  }, done:['brief','scope']};
}
export function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BACKUP) throw new Error('The backup must be a JSON file of 64 KB or less.');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!record(data) || data.version !== VERSION || !record(data.fields) || !Array.isArray(data.done)) throw new Error('This backup format is not supported.');
  const safe = empty();
  for (const key of Object.keys(FIELDS)) {
    const value=data.fields[key];
    if (typeof value !== 'string' || value.length > 1100) throw new Error('A workspace field is missing or too long.');
    safe.fields[key]=value;
  }
  const allowed=new Set(TASKS.map(([id])=>id));
  if (data.done.length > allowed.size || data.done.some(id=>!allowed.has(id)) || new Set(data.done).size !== data.done.length) throw new Error('The checklist in this backup is invalid.');
  safe.done=[...data.done];
  return safe;
}
export function progress(done) {
  const complete=TASKS.filter(([id])=>done.includes(id)).length;
  return {complete,total:TASKS.length,percent:Math.round(100*complete/TASKS.length)};
}
const safe = raw => String(raw).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').replace(/[\\&<>`!\[\]{}*_~|]/g,'\\$&').split(/\r?\n/).map(s=>s.trim().replace(/^([#>+\-]|\d+[.)])(?=\s)/,'\\$1')).join('\n').trim();
export function documentText(id, {fields:f}) {
  const doc=DOCS.find(item=>item.id===id);
  if (!doc) throw new RangeError('Unknown document');
  const value = key => safe(f[key]) || '[To confirm]';
  const section=(title,key)=>'## '+title+'\n'+value(key);
  if (id==='welcome') return ['Subject: Getting started on '+value('project').replace(/\s+/g,' '),'Hi '+(safe(f.contact).replace(/\s+/g,' ') || 'there')+',','We’re looking forward to working with '+value('client')+'. Here’s what we’re aiming for:',value('goal'),'Your next step: '+value('next'),'Thanks,\n'+value('studio')].join('\n\n')+'\n';
  const top='# '+doc.title+' • '+value('project').replace(/\s+/g,' ');
  const intro='Prepared by '+value('studio')+' for '+value('client')+'.';
  const content = {
    agreement:[intro,'**Discussion draft only. Not a signed agreement or legal advice.**',section('Objective','goal'),section('Scope','scope'),section('Exclusions','exclusions'),section('Deliverables','deliverables'),section('Milestones','milestones'),section('Commercial terms to confirm','terms'),'## Review before signing\n- Confirm the parties, approval process and change requests.\n- Review ownership, confidentiality, cancellation and dispute terms with qualified counsel.'],
    intake:[intro,'## 1. Goals\nWhat outcome matters most? How will we measure success?',section('Working goal','goal'),'## 2. Audience\nWho should the work serve? Which scenarios must it support?','## 3. Requirements\nWhat constraints and dependencies should we know about?','## 4. Materials\nWhich existing content or brand assets are approved for use?','## 5. Decisions\nWho approves scope, feedback and delivery? What deadlines are fixed?'],
    billing:[intro,'**Preparation worksheet only. Not an issued invoice or payment request.**',section('Billing contact to confirm','contact'),section('Fee and schedule under discussion','terms'),section('Milestones','milestones'),'## Before sending\nConfirm billing entity, currency, applicable taxes, purchase order requirements, due dates and payment instructions in your invoicing tool.'],
    portal:[intro,section('Project goal','goal'),section('What’s included','scope'),section('What you’ll receive','deliverables'),section('Timeline','milestones'),section('Your next step','next')],
    kickoff:[intro,'## Agenda • 30 min\n- 5 min: introductions and ownership\n- 7 min: goals and success criteria\n- 8 min: scope and dependencies\n- 7 min: milestones and feedback windows\n- 3 min: actions, owners and due dates',section('Working goal','goal'),section('Milestones','milestones'),section('First action','next')]
  };
  return [top,...content[id]].join('\n\n')+'\n';
}
export function exportKit(state) {
  return DOCS.map(doc=>documentText(doc.id,state).trimEnd()).join('\n\n---\n\n')+'\n';
}
export function filename(text) {
  return text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50).replace(/-+$/,'') || 'project';
}
