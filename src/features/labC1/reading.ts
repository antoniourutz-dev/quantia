import type { ReaderServices,ReaderLocation } from '../studyTopics/ReaderCore';
import { DOCUMENT_KIND_ORDER,type StudyAnnotation,type StudyDocumentKind,type StudyProgress,type StudyTopicSummary } from '../studyTopics/types';
import type { Topic } from './catalogue';
import { documentBody,publishedAtlas,savedMarks,savedReading } from './access';
import { scope } from './progress';

export type OpenReader=(number:number,kind?:string,mark?:string)=>void;
export function readerLocation(topic:Topic,kind?:string,mark?:string):ReaderLocation{
  return {code:topic.code||topic.id,kind:DOCUMENT_KIND_ORDER.find(k=>k===kind)??'manual',anchor:null,annotationId:mark};
}

export function asReaderTopics(topics:Topic[]):StudyTopicSummary[]{
  return topics.map(t=>{
    const docs=t.resources.map((d,i)=>({
      id:d.documentId??d.id,title:d.title,sortOrder:i,kind:d.kind as StudyDocumentKind,
      current:{id:d.id,status:'published' as const,version:d.version,versionDate:d.date??null,
        wordCount:d.words??0,normativeNote:d.note??null,sourcesNote:d.sources??null},
    }));
    return {id:t.id,code:t.code||t.id,topicNumber:t.number,title:t.title,status:'published' as const,
      documents:DOCUMENT_KIND_ORDER.flatMap(kind=>docs.filter(d=>d.kind===kind)),
      glossary:docs.find((_,i)=>t.resources[i].kind==='glosario')};
  }).filter(t=>t.documents.length);
}

const marksKey=(uid:string)=>'kuantia.lab.marks.'+scope(uid);
function localList<T>(key:string):T[]{
  const rows=JSON.parse(localStorage.getItem(key)??'[]');
  if(!Array.isArray(rows))throw Error('Datos de lectura dañados.');
  return rows;
}
export function localMarks(uid:string){return localList<StudyAnnotation>(marksKey(uid));}

// ReaderCore uses the same rendering, anchoring and accessibility code as the
// main reader. Only published, assigned versions and local writes are available.
export function readingApi(uid:string,topics:Topic[],history:boolean):ReaderServices{
  const documents=topics.flatMap(t=>t.resources.map(r=>r.documentId??r.id));
  const assigned=(ids?:string[])=>documents.filter(id=>!ids||ids.includes(id));
  const accounts=new Map<string,StudyAnnotation>();
  const previous=new Map<string,StudyProgress>();
  // Keep the original account notes in memory only. Explicit edits to them are
  // separate patches on this device. Resetting the lab restores the originals.
  type Patch=Parameters<ReaderServices['updateStudyAnnotation']>[1]&{updatedAt?:string};
  const patchKey='kuantia.lab.edits.'+scope(uid);
  const patches=():Record<string,Patch|null>=>JSON.parse(localStorage.getItem(patchKey)??'{}');
  const savePatch=(id:string,data:Patch|null)=>localStorage.setItem(patchKey,JSON.stringify({...patches(),[id]:data}));
  const catalog=new Map(topics.flatMap(t=>t.resources.map(r=>[r.id,r] as const)));
  const resource=(id:string)=>{
    const row=catalog.get(id);
    if(!row)throw Error('Documento no disponible.');
    return row;
  };
  const requireMatch=(v:string,d:string)=>{
    const row=resource(v);
    if((row.documentId??row.id)!==d)throw Error('Versión no disponible.');
  };
  const progressKey='kuantia.lab.read.'+scope(uid);
  const marks=()=>localMarks(uid);
  const write=(rows:StudyAnnotation[])=>localStorage.setItem(marksKey(uid),JSON.stringify(rows));
  return {
    getStudyVersionBody:async id=>documentBody(resource(id)),
    getStudyAtlasPayload:async id=>publishedAtlas(resource(id).id),
    async listStudyAnnotations(ids){
      const selected=assigned(ids);
      const local=marks().filter(m=>selected.includes(m.documentId));
      if(!history)return local;
      const changes=patches();
      const cloud=await savedMarks(uid,selected);
      return local.concat(cloud.flatMap(m=>{
        if(!selected.includes(m.documentId)||changes[m.id]===null)return [];
        accounts.set(m.id,m);
        const patch=changes[m.id];
        return [{...m,...patch,id:m.id,documentId:m.documentId,versionId:m.versionId}];
      }));
    },
    async createStudyAnnotation(input){
      requireMatch(input.versionId,input.documentId);
      const now=new Date().toISOString();
      const mark={...input,createdAt:now,updatedAt:now,id:crypto.randomUUID()};
      write([mark,...marks()]);
      return mark;
    },
    async updateStudyAnnotation(id,patch){
      const rows=marks(),old=rows.find(m=>m.id===id);
      if(!old){
        const original=accounts.get(id);
        if(!original)throw Error('Marca no disponible.');
        const changes={...patches()[id],...patch};
        if(patch.color!==undefined||patch.note!==undefined||patch.kind!==undefined){
          changes.updatedAt=new Date().toISOString();
          savePatch(id,changes);
        }
        return {...original,...changes};
      }
      const next={...old,...patch,updatedAt:new Date().toISOString()};
      write(rows.map(m=>m.id===id?next:m));
      return next;
    },
    async deleteStudyAnnotation(id){
      if(accounts.has(id))savePatch(id,null);
      else write(marks().filter(m=>m.id!==id));
    },
    async listStudyProgress(ids){
      const selected=assigned(ids);
      const local=localList<StudyProgress>(progressKey).filter(p=>selected.includes(p.documentId));
      if(!history)return local;
      const cloud=await savedReading(uid,selected);
      const merged=new Map(cloud.filter(p=>selected.includes(p.documentId)).map(p=>[p.documentId,p]));
      for(const row of local){
        const remote=merged.get(row.documentId);
        if(!remote||row.updatedAt>=remote.updatedAt)merged.set(row.documentId,row);
      }
      for(const row of merged.values())previous.set(row.versionId,row);
      return [...merged.values()];
    },
    async saveStudyProgress(userId,input){
      if(userId!==scope(uid))throw Error('Cuenta no disponible.');
      const {documentId,versionId,progress,lastBlock,completed}=input;
      requireMatch(versionId,documentId);
      const rows=localList<StudyProgress>(progressKey),prior=previous.get(versionId)??rows.find(x=>x.versionId===versionId);
      const updatedAt=new Date().toISOString();
      const next={documentId,versionId,lastBlock,updatedAt,progress:Math.max(prior?.progress??0,progress),
        completedAt:completed==null?prior?.completedAt??null:completed?updatedAt:null};
      localStorage.setItem(progressKey,JSON.stringify([next,...rows.filter(x=>x.documentId!==documentId)]));
      previous.set(versionId,next);
      return next;
    },
  };
}
