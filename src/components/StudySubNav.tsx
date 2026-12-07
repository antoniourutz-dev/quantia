import { BookOpen, Brain, Headphones, Highlighter, Library } from 'lucide-react';
import { useStudyTopicsAvailable } from '../features/studyTopics/availability';
import { useAudioNavigation } from '../features/audio/AudioProvider';
import { useAppLocale } from '../lib/locale';
import { warmStudentView } from '../features/authenticatedShell/studentViewPreload';
import { useMemoryNavigation } from '../features/memory/memoryAccess';

export type StudySubView = 'study-bank' | 'study' | 'study-notes' | 'study-topics' | 'study-audio' | 'study-memory';
export type StudySubNavTab = StudySubView;

export interface StudySubNavProps {
  activeView?: StudySubView;
  onSelectView?: (view: StudySubView) => void;
  /** Legacy alias of `activeView`. */
  activeTab?: StudySubView;
  /** Legacy alias of `onSelectView`. */
  onChangeTab?: (tab: StudySubView) => void;
  /** Optional badge with the number of annotated questions. */
  notesCount?: number;
}

export default function StudySubNav({
  activeView,
  onSelectView,
  activeTab,
  onChangeTab,
  notesCount,
}: StudySubNavProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);
  const current = activeView ?? activeTab ?? 'study-bank';
  const select = (view: StudySubView) => {
    if (onSelectView) onSelectView(view);
    else onChangeTab?.(view);
  };

  const hasStudyTopics = useStudyTopicsAvailable();
  const audioEnabled = useAudioNavigation();
  const memoryAllowed = useMemoryNavigation();
  const allTabs: Array<{ id: StudySubView; label: string; shortLabel?: string; Icon: typeof BookOpen }> = [
    {
      id: 'study-topics',
      label: t('Temario', 'Gai-zerrenda'),
      Icon: Library,
    },
    {
      id: 'study-bank',
      label: t('Banco de preguntas', 'Galdera-bankua'),
      shortLabel: t('Banco', 'Bankua'),
      Icon: BookOpen,
    },
    {
      id: audioEnabled ? 'study-audio' : 'study-notes',
      label: audioEnabled ? 'Kuantia Audio' : t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak'),
      shortLabel: audioEnabled ? 'Audio' : t('Mis notas', 'Oharrak'),
      Icon: audioEnabled ? Headphones : Highlighter,
    },
  ];

  if (memoryAllowed) allTabs.splice(2, 0, { id: 'study-memory', label: 'Memoria', Icon: Brain });

  const tabs = hasStudyTopics ? allTabs : allTabs.filter((tab) => tab.id !== 'study-topics');

  const safeCount =
    typeof notesCount === 'number' && Number.isFinite(notesCount) && notesCount > 0
      ? Math.floor(notesCount)
      : null;

  return (
    <nav
      aria-label={t('Secciones de estudio', 'Ikasketa atalak')}
      className="q-nav-group q-study-resource-nav items-center gap-1 p-1"
    >
      {tabs.map(({ id, label, shortLabel, Icon }) => {
        const isActive = current === id;
        const warm = () => { if (!isActive) warmStudentView(id); };
        return (
          <button
            key={id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onPointerEnter={warm}
            onPointerDown={warm}
            onFocus={warm}
            onClick={() => select(id)}
            className={`q-nav-tab inline-flex flex-wrap items-center gap-1 px-1 py-2 text-xs sm:text-sm md:gap-2 md:px-3.5 transition-colors ${
              isActive
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon size={15} aria-hidden="true" />
            <span className={shortLabel ? 'sr-only md:not-sr-only' : undefined}>{label}</span>
            {shortLabel ? <span className="md:hidden" aria-hidden="true">{shortLabel}</span> : null}
            {id === 'study-notes' && safeCount !== null ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                  isActive ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                {safeCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
