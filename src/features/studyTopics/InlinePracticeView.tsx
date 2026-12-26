import { useEffect, useMemo, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardList } from 'lucide-react';
import { c1EditorialSectionChoices, groupC1TopicStudySections } from '../../lib/c1TopicSections';
import type { loadC1TopicQuestions as LoadQuestions } from '../../lib/c1TopicPractice';
import type { ManualPracticeSelection } from './manualPracticeBridge';
import type { StudyTopicSummary } from './types';

type SectionSlot = { anchor: string; host: HTMLElement; boundary: HTMLElement };

export function manualPracticeBoundaries(root: HTMLElement, anchors: ReadonlySet<string>) {
  const headings = [...root.querySelectorAll<HTMLElement>(':scope > h2[id], :scope > h3[id], :scope > h4[id]')];
  return headings.flatMap((heading, index) => {
    if (!anchors.has(heading.id)) return [];
    const chapter = headings.slice(0, index + 1).reverse().find(candidate => candidate.tagName === 'H2');
    // If the chapter heading itself is the mapped anchor, the next H2 or a
    // narrower verified anchor ends that block. For a first linked subheading,
    // use the chapter boundary when there are no other linked groups in it.
    const next = headings.slice(index + 1).find(candidate =>
      anchors.has(candidate.id) || candidate.tagName === 'H2' || (!chapter && candidate.tagName <= heading.tagName));
    return [{ anchor: heading.id, before: next ?? null }];
  });
}

export function inlinePanel(loadC1TopicQuestions:typeof LoadQuestions){
 return function InlineManualPractice({ articleRef, body, topic, versionId, version, pending, onPractice }: {
  articleRef: RefObject<HTMLElement>; body: string; topic: StudyTopicSummary; versionId: string; version: string;
  pending: boolean; onPractice: (selection: ManualPracticeSelection) => void;
}) {
  const [slots, setSlots] = useState<SectionSlot[]>([]);
  const [near, setNear] = useState(false);
  const [byAnchor, setByAnchor] = useState<Map<string, ManualPracticeSelection[]>>(new Map());
  const choices = useMemo(() => new Set(c1EditorialSectionChoices(topic.topicNumber)
    .flatMap(choice => choice.manualVersion === version && choice.manualAnchor ? [choice.manualAnchor] : [])), [topic.topicNumber, version]);

  useEffect(() => {
    const root = articleRef.current;
    if (!root || !choices.size) return;
    const created = manualPracticeBoundaries(root, choices).map(({ anchor, before }) => {
      const host = root.ownerDocument.createElement('div');
      const boundary = before?.previousElementSibling ?? root.lastElementChild;
      if (before) before.before(host);
      else root.append(host);
      return { anchor, host, boundary: boundary instanceof HTMLElement ? boundary : host };
    });
    setSlots(created);
    if (!created.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return () => created.forEach(({ host }) => host.remove());
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: '240px' });
    created.forEach(({ boundary }) => observer.observe(boundary));
    return () => {
      observer.disconnect();
      created.forEach(({ host }) => host.remove());
    };
  }, [articleRef, body, choices]);

  useEffect(() => {
    if (!near || !slots.length) return;
    let active = true;
    void loadC1TopicQuestions({ id: topic.id, topic_number: topic.topicNumber, title: topic.title }).then(questions => {
      if (!active) return;
      const checked = groupC1TopicStudySections(topic.topicNumber, questions.filter(q => q.correctAnswer !== null));
      const next = new Map<string, ManualPracticeSelection[]>();
      for (const group of checked) {
        const anchor = group.manualAnchor;
        if (!anchor || group.manualVersion !== version || group.id === 'unclassified' || !group.questions.length) continue;
        const selected = { anchor, title: group.title, versionId, version, limit: 5, mode: 'all' as const, groupId: group.id };
        next.set(anchor, [...(next.get(anchor) ?? []), selected]);
      }
      setByAnchor(next);
    }, () => { /* An optional shortcut must not block reading; toolbar practice can still retry. */ });
    return () => { active = false; };
  }, [near, slots.length, topic.id, topic.title, topic.topicNumber, version, versionId]);

  return slots.map(({ anchor, host }) => {
    const selections = byAnchor.get(anchor);
    return selections?.length ? createPortal(
      <div className="study-reader-chrome q-inline-practice my-4 flex flex-wrap gap-2 rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] p-2.5">
        {selections.map(selection => <button key={selection.groupId} type="button" disabled={pending}
          aria-label={`Practicar este apartado: ${selection.title}`} onClick={() => onPractice(selection)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-bold text-[color:var(--sr-accent)] hover:underline disabled:opacity-50">
          <ClipboardList size={16} aria-hidden="true" />
          {selections.length === 1 ? 'Practicar este apartado' : `Practicar: ${selection.title}`}
        </button>)}
      </div>, host, anchor,
    ) : null;
  });
}
}
