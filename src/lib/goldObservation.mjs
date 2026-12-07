// Client-reported practice telemetry only. NEVER convert this into trusted
// ObjectiveActivity, verified novelty, a certified gap or proof of autonomy.
const choices=new Set(['a','b','c','d']);
const signals=['saved_marks_visible','saved_note_opened','mistake_review'];
const validAt=v=>typeof v==='string'&&v.length<=35&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const selection=v=>v&&typeof v==='object'&&choices.has(v.option)&&validAt(v.at)?{option:v.option,at:v.at}:null;
export function emptyObservation(){return {version:1,firstSelection:null,submittedSelection:null,selectionChanged:false,clearedAfterSelection:false,supportSignals:[]};}
export function normalizeObservation(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.version!==1)return null;
 return {version:1,firstSelection:selection(v.firstSelection),submittedSelection:selection(v.submittedSelection),
   selectionChanged:v.selectionChanged===true,clearedAfterSelection:v.clearedAfterSelection===true,
   supportSignals:signals.filter(s=>Array.isArray(v.supportSignals)&&v.supportSignals.includes(s))};
}
export function addObservationSupport(input,support){
 const o=normalizeObservation(input);if(!o||o.firstSelection)return o;
 return {...o,supportSignals:signals.filter(s=>o.supportSignals.includes(s)||support.includes(s))};
}
export function addObservationSelection(input,option,at,support=[]){
 const o=addObservationSupport(input,support);const next=selection({option,at});
 if(!o||!next)return o;
 return {...o,firstSelection:o.firstSelection??next,selectionChanged:o.selectionChanged||Boolean(o.firstSelection&&o.firstSelection.option!==next.option)};
}
export function clearObservationSelection(input){
 const o=normalizeObservation(input);
 return o&&o.firstSelection?{...o,clearedAfterSelection:true}:o;
}
export function submitObservationSelection(input,option,at){
 const o=normalizeObservation(input);const final=selection({option,at});
 if(!o||!final)return o;
 // An existing final report wins; submitting a resumed or old attempt never
 // manufactures a first response.
 return {...o,submittedSelection:o.submittedSelection??final,
   selectionChanged:o.selectionChanged||Boolean(o.firstSelection&&o.firstSelection.option!==final.option)};
}
export function isObservationScope(curriculum,surface){
 return curriculum==='gv_adm_c1_2026'&&(surface==='test'||surface==='mistake-review');
}
