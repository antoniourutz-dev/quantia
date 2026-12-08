import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import StudyTopicsLibrary from './StudyTopicsLibrary';
import type { StudyTopicSummary } from './types';
import { readingProgressTone } from './progress';

const { loadTopics, loadProgress } = vi.hoisted(()=>({loadTopics:vi.fn(),loadProgress:vi.fn()}));
vi.mock('./studyTopicsApi',()=>({listStudyTopics:loadTopics,listStudyProgress:loadProgress}));
vi.mock('../audio/AudioProvider',()=>({AudioTopicButton:()=>null}));
vi.mock('./StudyTopicReader',()=>({default:({embedded,onClose}:{embedded?:boolean;onClose:()=>void})=> <div data-testid="reader-content" data-embedded={String(embedded)}><button onClick={onClose}>Cerrar lector de prueba</button></div>}));

const createDoc=(topic:number,kind:'manual'|'repaso',words:number)=>({id:topic+'-'+kind,kind,title:kind,sortOrder:kind==='manual'?0:1,current:{id:topic+'-'+kind+'-v1',version:'1',versionDate:null,status:'published' as const,wordCount:words,normativeNote:null,sourcesNote:null}});
const topics:StudyTopicSummary[]=[
  {id:'topic-1',code:'T01',topicNumber:1,title:'Constitución',status:'published',documents:[createDoc(1,'manual',300),createDoc(1,'repaso',100)]},
  {id:'topic-2',code:'T02',topicNumber:2,title:'Contratación pública',status:'published',documents:[createDoc(2,'manual',200)]},
];
beforeEach(()=>{window.history.replaceState(null,'','/');window.localStorage.clear();loadTopics.mockReset().mockResolvedValue(topics);loadProgress.mockReset().mockResolvedValue([{documentId:'1-manual',versionId:'1-manual-v1',progress:0.5,lastBlock:null,completedAt:null,updatedAt:'2026-01-01'}]);});
afterEach(()=>cleanup());

describe('Reading coverage palette',()=>{
  it.each([[null,'unknown'],[NaN,'unknown'],[0,'unstarted'],[1,'early'],[24,'early'],[25,'developing'],[49,'developing'],[50,'half'],[74,'half'],[75,'advanced'],[99,'advanced'],[100,'read']] as const)('maps %s to %s',(pct,tone)=>{
    expect(readingProgressTone(pct)).toBe(tone);
  });
  it('uses the reading percentage on the actual grid cards',async()=>{
    render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
    const list=await screen.findByRole('list',{name:'Temas y recursos'});
    fireEvent.click(screen.getByRole('button',{name:'Vista de tarjetas'}));
    expect(within(list).getByTestId('study-topic-card-1')).toHaveAttribute('data-reading-tone','developing');
    expect(within(list).getByTestId('study-topic-card-2')).toHaveAttribute('data-reading-tone','unstarted');
  });
});

describe('Original catalog presentation',()=>{
  it('uses the default list, correct reading metric and existing secondary actions',async()=>{
    const practice=vi.fn().mockResolvedValue(undefined);
    render(<StudyTopicsLibrary curriculum="gv_adm_c1_2026" userId="student" onPracticeTopic={practice}/>);
    const list=await screen.findByRole('list',{name:'Temas y recursos'});
    const row=within(list).getByTestId('study-topic-card-1');
    expect(row.querySelector('[data-topic-icon="constitution"]')).not.toBeNull();
    expect(within(list).getByTestId('study-topic-card-2').querySelector('[data-topic-icon="territory"]')).not.toBeNull();
    expect(within(row).getByRole('progressbar',{name:'Lectura del tema 1'})).toHaveAttribute('aria-valuenow','38');
    expect(within(row).queryByRole('button',{name:/Practicar Tema/})).not.toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button',{name:'Más materiales del Tema 1'}));
    fireEvent.click(within(row).getByRole('button',{name:/Practicar Tema 1/}));
    expect(practice).toHaveBeenCalledWith(topics[0],undefined);
    fireEvent.change(screen.getByRole('searchbox',{name:'Buscar tema'}),{target:{value:'Contratación'}});
    expect(within(list).queryByTestId('study-topic-card-1')).not.toBeInTheDocument();
    expect(within(list).getByTestId('study-topic-card-2')).toBeInTheDocument();
  });
  it('switches between views without losing filters or progress, and remembers the selection',async()=>{
    const initial=render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
    const list=await screen.findByRole('list',{name:'Temas y recursos'});
    expect(list).toHaveAttribute('data-layout','list');
    fireEvent.change(screen.getByRole('searchbox',{name:'Buscar tema'}),{target:{value:'Constitución'}});
    fireEvent.click(screen.getByRole('button',{name:'Vista de tarjetas'}));
    expect(list).toHaveAttribute('data-layout','grid');
    expect(screen.getByRole('button',{name:'Vista de tarjetas'})).toHaveAttribute('aria-pressed','true');
    expect(within(list).getByRole('progressbar',{name:'Lectura del tema 1'})).toHaveAttribute('aria-valuenow','38');
    expect(within(list).queryByTestId('study-topic-card-2')).not.toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button',{name:'Más materiales del Tema 1'}));
    expect(within(list).getByRole('button',{name:/Repasar Tema 1/})).toBeInTheDocument();
    initial.unmount();
    const next=render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
    expect(await screen.findByRole('list',{name:'Temas y recursos'})).toHaveAttribute('data-layout','grid');
    fireEvent.click(screen.getByRole('button',{name:'Vista de lista'}));
    expect(screen.getByRole('list',{name:'Temas y recursos'})).toHaveAttribute('data-layout','list');
    next.unmount();
    render(<StudyTopicsLibrary curriculum="other" userId="another"/>);
    expect(await screen.findByRole('list',{name:'Temas y recursos'})).toHaveAttribute('data-layout','list');
  });
  it('mounts the reader inside the workspace host and retains the catalogue search on return',async()=>{
    const host=document.createElement('div');document.body.appendChild(host);
    try {
      render(<div data-app-scroll-container="true"><StudyTopicsLibrary curriculum="other" userId="student" readerHost={host}/></div>);
      const list=await screen.findByRole('list',{name:'Temas y recursos'});
      fireEvent.change(screen.getByRole('searchbox',{name:'Buscar tema'}),{target:{value:'Contratación'}});
      fireEvent.click(within(list).getByRole('button',{name:/Estudiar Tema 2/}));
      expect(await within(host).findByTestId('reader-content')).toHaveAttribute('data-embedded','true');
      expect(window.location.hash).toContain('#temario/2/manual');
      window.history.replaceState(null,'','/');
      fireEvent(window,new PopStateEvent('popstate'));
      await waitFor(()=>expect(within(host).queryByTestId('reader-content')).not.toBeInTheDocument());
      expect(screen.getByRole('searchbox',{name:'Buscar tema'})).toHaveValue('Contratación');
      expect(within(list).queryByTestId('study-topic-card-1')).not.toBeInTheDocument();
    } finally {cleanup();host.remove();}
  });

  it('does not present unavailable reading metrics as zero or enable misleading status filters',async()=>{
    loadProgress.mockRejectedValue(new Error('offline'));
    render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
    const list=await screen.findByRole('list',{name:'Temas y recursos'});
    expect(within(list).queryByRole('progressbar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Vista de tarjetas'}));
    expect(within(list).getByTestId('study-topic-card-1')).toHaveAttribute('data-reading-tone','unknown');
    expect(within(list).getByTestId('study-topic-card-2').querySelector('[data-topic-icon="procurement"]')).not.toBeNull();
    expect(screen.getByRole('button',{name:'Sin empezar'})).toBeDisabled();
    expect(within(list).getByRole('button',{name:/Estudiar Tema 1/})).toBeEnabled();
  });

  it('closes immediately even when browser history does not deliver popstate',async()=>{
    const back=vi.spyOn(window.history,'back').mockImplementation(()=>undefined);
    try {
      render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
      fireEvent.click(await screen.findByTestId('study-topic-material-1-manual'));
      fireEvent.click(await screen.findByRole('button',{name:'Cerrar lector de prueba'}));
      expect(screen.queryByTestId('reader-content')).not.toBeInTheDocument();
      expect(window.location.hash).toBe('');
      expect(screen.getByRole('list',{name:'Temas y recursos'})).toBeInTheDocument();
    } finally { back.mockRestore(); }
  });

  it('reports explicit reader visibility and releases it on unmount',async()=>{
    const active=vi.fn();
    const view=render(<StudyTopicsLibrary curriculum="other" userId="student" onReaderActiveChange={active}/>);
    fireEvent.click(await screen.findByTestId('study-topic-material-2-manual'));
    await screen.findByTestId('reader-content');
    expect(active).toHaveBeenLastCalledWith(true);
    view.unmount();
    expect(active).toHaveBeenLastCalledWith(false);
  });

  it('reuses its own closed history entry across repeated internal visits',async()=>{
    render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
    const open=await screen.findByTestId('study-topic-material-2-manual');
    const initialLength=window.history.length;
    for(let i=0;i<5;i++) {
      fireEvent.click(open);
      fireEvent.click(await screen.findByRole('button',{name:'Cerrar lector de prueba'}));
      expect(window.history.length).toBe(initialLength+1);
    }
  });

  it('keeps history metadata and closes a reloaded direct link without leaving the app',async()=>{
    window.history.replaceState({app:'retained'},'','/#temario/2/manual');
    const back=vi.spyOn(window.history,'back');
    try {
      render(<StudyTopicsLibrary curriculum="other" userId="student"/>);
      fireEvent.click(await screen.findByRole('button',{name:'Cerrar lector de prueba'}));
      expect(screen.queryByTestId('reader-content')).not.toBeInTheDocument();
      expect(window.history.state).toEqual({app:'retained'});
      expect(back).not.toHaveBeenCalled();
      expect(window.location.hash).toBe('');
    } finally {back.mockRestore();}
  });

  it('lets a slow direct-link catalog load be cancelled with a visible return',async()=>{
    loadTopics.mockImplementation(()=>new Promise(()=>{}));
    window.history.replaceState(null,'','/#temario/2/manual');
    render(<StudyTopicsLibrary curriculum="other" userId="student" readerHost={null}/>);
    fireEvent.click(await screen.findByRole('button',{name:'Volver al temario'}));
    expect(window.location.hash).toBe('');
    expect(screen.queryByText('Abriendo el apartado…')).not.toBeInTheDocument();
    expect(screen.getByText('Cargando temario…')).toBeInTheDocument();
  });
});
