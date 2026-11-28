import AlertTriangle from 'lucide-react/dist/esm/icons/alert-triangle';
import CheckCircle2 from 'lucide-react/dist/esm/icons/check-circle-2';
import type {
  PracticeEmptyStateAction,
  PracticeEmptyStateModel,
} from '../../lib/practiceEmptyState';

type PracticeEmptyStateBannerProps = {
  practiceEmptyState: PracticeEmptyStateModel | null;
  dataError: string | null;
  onAction: (action: PracticeEmptyStateAction) => void;
};

export default function PracticeEmptyStateBanner({
  practiceEmptyState,
  dataError,
  onAction,
}: PracticeEmptyStateBannerProps) {
  if (practiceEmptyState) {
    return (
      <div
        className={`mb-8 rounded-3xl border px-6 py-6 ${
          practiceEmptyState.tone === 'positive'
            ? 'border-emerald-200 bg-emerald-50'
            : practiceEmptyState.tone === 'error'
              ? 'border-rose-200 bg-rose-50'
              : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <div
            className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
              practiceEmptyState.tone === 'positive'
                ? 'bg-emerald-100 text-emerald-700'
                : practiceEmptyState.tone === 'error'
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {practiceEmptyState.tone === 'positive' ? <CheckCircle2 size={22} /> : <AlertTriangle size={22} />}
          </div>
          <div className="flex-1 min-w-0">
            <div
              className={`text-xl font-black tracking-tight ${
                practiceEmptyState.tone === 'error' ? 'text-rose-900' : 'text-slate-900'
              }`}
            >
              {practiceEmptyState.title}
            </div>
            <div
              className={`mt-2 text-sm font-medium ${
                practiceEmptyState.tone === 'error' ? 'text-rose-700' : 'text-slate-600'
              }`}
            >
              {practiceEmptyState.body}
            </div>
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onAction(practiceEmptyState.primaryCta.action)}
                className={`h-12 px-6 rounded-2xl font-black ${
                  practiceEmptyState.tone === 'error'
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {practiceEmptyState.primaryCta.label}
              </button>
              {practiceEmptyState.secondaryCta ? (
                <button
                  type="button"
                  onClick={() => onAction(practiceEmptyState.secondaryCta!.action)}
                  className="h-12 px-6 rounded-2xl font-black border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  {practiceEmptyState.secondaryCta.label}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="mb-8 rounded-3xl border border-rose-200 bg-rose-50 px-6 py-4 text-rose-700">
        {dataError}
      </div>
    );
  }

  return null;
}
