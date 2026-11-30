/** OPE ESKEMA v1 — data contract. No HTML or executable diagram syntax. */
export type AtlasBlock =
 | {type:'hierarchy';root:string;branches:{label:string;items:string[]}[]}
 | {type:'table';columns:string[];rows:string[][]}
 | {type:'ordered_list';heading:string;items:string[]};
export interface AtlasSheet {
 id:string; title:string; objective:string; priority:'A'|'B'|'C';
 rules:{anchor:string;article:string}[];
 blocks:AtlasBlock[]; recall:{question:string;answer:string}[];
}
export interface StudyAtlasData {
 schema_version:'1.0.0'; curriculum_key:string; topic_code:string; topic_id:string;
 source:{document_id:string;version_id:string;version:string;body_sha256:string;legal_url:string};
 atlas_version:string; status:'draft'|'published'|'retired'; coverage:'partial'|'complete'; sheets:AtlasSheet[];
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const list=(v:unknown,p:(x:unknown)=>boolean,max=300):v is unknown[]=>Array.isArray(v)&&v.length>0&&v.length<=max&&v.every(p);
const strings=(v:unknown):v is string[]=>list(v,str);
const uuid=(v:unknown)=>str(v)&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const version=(v:unknown)=>str(v)&&/^\d+\.\d+$/.test(v);
const legalUrl=(v:unknown)=>{if(!str(v))return false;try{return new URL(v).protocol==='https:'}catch{return false}};
const validBlock=(v:unknown):boolean=>{
 if(!record(v))return false;
 switch(v.type){
 case 'hierarchy':return str(v.root)&&list(v.branches,b=>record(b)&&str(b.label)&&strings(b.items));
 case 'ordered_list':return str(v.heading)&&strings(v.items);
 case 'table':{const columns=v.columns;return strings(columns)&&list(v.rows,row=>strings(row)&&row.length===columns.length);}
 default:return false;
 }
};
export function parseStudyAtlas(value:unknown,expected:{topicId:string;topicCode:string}):StudyAtlasData|null {
 if(!record(value)||value.schema_version!=='1.0.0'||value.topic_id!==expected.topicId||value.topic_code!==expected.topicCode||!str(value.curriculum_key)||!version(value.atlas_version)||!['draft','published','retired'].includes(String(value.status))||!['partial','complete'].includes(String(value.coverage)))return null;
 const source=value.source;
 if(!record(source)||!uuid(source.document_id)||!uuid(source.version_id)||!version(source.version)||!str(source.body_sha256)||!/^[a-f0-9]{64}$/.test(source.body_sha256)||!legalUrl(source.legal_url))return null;
 const suffix=expected.topicCode.match(/-(T\d{2})$/)?.[1];
 if(!suffix)return null;
 const ids=new Set<string>();
 if(!list(value.sheets,s=>{
 if(!record(s)||!str(s.id)||!new RegExp('^'+suffix+'-ESK-\\d{3}$').test(s.id)||ids.has(s.id)||!str(s.title)||!str(s.objective)||!['A','B','C'].includes(String(s.priority)))return false;
 ids.add(s.id);
 return list(s.rules,r=>record(r)&&str(r.article)&&str(r.anchor)&&new RegExp('^'+suffix+'-E\\d{2}-R\\d{3}$').test(r.anchor))
 &&list(s.blocks,validBlock)&&list(s.recall,r=>record(r)&&str(r.question)&&str(r.answer));
 }))return null;
 return value as unknown as StudyAtlasData;
}
