/** OPE ESKEMA v1 — data contract. No HTML or executable diagram syntax. */
export interface DecisionNode { id:string; label:string; detail?:string; choices?:{label:string;to:string}[] }
export type AtlasBlock =
 | {type:'hierarchy';root:string;branches:{label:string;items:string[]}[]}
 | {type:'table';columns:string[];rows:string[][]}
 | {type:'ordered_list';heading:string;items:string[]}
 | {type:'decision_tree';heading:string;start:string;nodes:DecisionNode[]}
 | {type:'concept_flow';heading:string;stages:{label:string;items:string[];tone:'purpose'|'principle'|'limit'}[]}
 | {type:'insight';heading:string;items:{label:string;detail:string;tone:'rule'|'exception'|'trap'}[]};
export interface AtlasSheet {
 id:string; title:string; objective:string; priority:'A'|'B'|'C';
 rules:{anchor:string;article:string}[];
 blocks:AtlasBlock[]; recall:{question:string;answer:string}[];
}
export interface StudyAtlasData {
 schema_version:'1.0.0'|'1.1.0'; curriculum_key:string; topic_code:string; topic_id:string;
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
const validDecision=(v:Record<string,unknown>):boolean=>{
 if(!str(v.heading)||!str(v.start)||!list(v.nodes,n=>record(n)&&str(n.id)&&/^[a-z0-9-]{1,40}$/.test(n.id)&&str(n.label)&&(n.detail===undefined||str(n.detail))&&(n.choices===undefined||list(n.choices,c=>record(c)&&str(c.label)&&str(c.to),6)),40))return false;
 const nodes=v.nodes as DecisionNode[];const map=new Map(nodes.map(n=>[n.id,n]));if(map.size!==nodes.length||!map.has(v.start))return false;
 const seen=new Set<string>();const visiting=new Set<string>();
 const visit=(id:string,depth:number):boolean=>{
 if(depth>12||visiting.has(id)||!map.has(id))return false;
 if(seen.has(id))return true;visiting.add(id);
 const n=map.get(id)!;if(!n.choices&&!n.detail)return false;
 if(n.choices&&!n.choices.every(c=>visit(c.to,depth+1)))return false;
 visiting.delete(id);seen.add(id);return true;
 };return visit(v.start,0)&&seen.size===nodes.length;
};
const validBlock=(v:unknown):boolean=>{
 if(!record(v))return false;
 switch(v.type){
 case 'decision_tree':return validDecision(v);
 case 'concept_flow':return str(v.heading)&&list(v.stages,s=>record(s)&&str(s.label)&&strings(s.items)&&['purpose','principle','limit'].includes(String(s.tone)),8);
 case 'insight':return str(v.heading)&&list(v.items,s=>record(s)&&str(s.label)&&str(s.detail)&&['rule','exception','trap'].includes(String(s.tone)),12);
 case 'hierarchy':return str(v.root)&&list(v.branches,b=>record(b)&&str(b.label)&&strings(b.items));
 case 'ordered_list':return str(v.heading)&&strings(v.items);
 case 'table':{const columns=v.columns;return strings(columns)&&list(v.rows,row=>strings(row)&&row.length===columns.length);}
 default:return false;
 }
};
export function parseStudyAtlas(value:unknown,expected:{topicId:string;topicCode:string}):StudyAtlasData|null {
 if(!record(value)||!['1.0.0','1.1.0'].includes(String(value.schema_version))||value.topic_id!==expected.topicId||value.topic_code!==expected.topicCode||!str(value.curriculum_key)||!version(value.atlas_version)||!['draft','published','retired'].includes(String(value.status))||!['partial','complete'].includes(String(value.coverage)))return null;
 const source=value.source;
 if(!record(source)||!uuid(source.document_id)||!uuid(source.version_id)||!version(source.version)||!str(source.body_sha256)||!/^[a-f0-9]{64}$/.test(source.body_sha256)||!legalUrl(source.legal_url))return null;
 const suffix=expected.topicCode.match(/-(T\d{2})$/)?.[1];
 if(!suffix)return null;
 const ids=new Set<string>();
 if(!list(value.sheets,s=>{
 if(!record(s)||!str(s.id)||!new RegExp('^'+suffix+'-ESK-\\d{3}$').test(s.id)||ids.has(s.id)||!str(s.title)||!str(s.objective)||!['A','B','C'].includes(String(s.priority)))return false;
 ids.add(s.id);
 return list(s.rules,r=>record(r)&&str(r.article)&&str(r.anchor)&&new RegExp('^'+suffix+'-E\\d{2}-R\\d{3}$').test(r.anchor))
 &&list(s.blocks,b=>validBlock(b)&&(value.schema_version==='1.1.0'||(record(b)&&['hierarchy','table','ordered_list'].includes(String(b.type)))))&&list(s.recall,r=>record(r)&&str(r.question)&&str(r.answer));
 }))return null;
 return value as unknown as StudyAtlasData;
}
