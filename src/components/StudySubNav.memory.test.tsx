import {fireEvent,render,screen} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
import StudySubNav from './StudySubNav';
import {MemoryNavigationContext} from '../features/memory/memoryAccess';
vi.mock('../features/audio/AudioProvider',()=>({useAudioNavigation:()=>true}));
vi.mock('../features/studyTopics/availability',()=>({useStudyTopicsAvailable:()=>true}));
vi.mock('../lib/locale',()=>({useAppLocale:()=> 'es'}));
vi.mock('../lib/supabaseClient',()=>({supabase:{},getSafeSupabaseSession:async()=>null}));
describe('MEMORIA navigation',()=>{
  it('does not advertise the module until a grant has been verified',()=>{
    const select=vi.fn();
    const view=render(<StudySubNav onSelectView={select}/>);
    expect(screen.queryByRole('button',{name:'Memoria'})).not.toBeInTheDocument();
    view.rerender(<MemoryNavigationContext.Provider value={true}><StudySubNav activeView="study-memory" onSelectView={select}/></MemoryNavigationContext.Provider>);
    const button=screen.getByRole('button',{name:'Memoria'});
    expect(button).toHaveAttribute('aria-current','page');
    fireEvent.click(button);expect(select).toHaveBeenCalledWith('study-memory');
    view.rerender(<MemoryNavigationContext.Provider value={false}><StudySubNav onSelectView={select}/></MemoryNavigationContext.Provider>);
    expect(screen.queryByRole('button',{name:'Memoria'})).not.toBeInTheDocument();
  });
});
