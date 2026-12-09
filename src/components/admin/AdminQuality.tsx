import EditorialReviewPanel from './EditorialReviewPanel';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Loader2,
  RefreshCcw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import {
  listAdminErrataReports,
  updateQuestionErrataStatus,
  type AdminErrataReport,
  type ErrataCategory,
  type QuestionErrataReport,
} from '../../lib/questionErrataApi';
import { getQuestionsByIds } from '../../lib/questionBankApi';
import type { Question } from '../../types';

const AUDIT_STATES = ['PENDIENTE', 'CONFLICTIVA', 'DEVUELTA', 'APROBADA_FASE04', 'RECUPERADA_FASE05'];
const PAGE_SIZE = 20;

type QualityTab = 'errata' | 'audit' | 'editorial';
type ErrataStatusFilter = 'pending' | 'reviewed' | 'resolved' | 'dismissed' | 'all';

type AuditRow = {
  id: number;
  numero_original: number | null;
  estado: string;
  respuesta_autorizada: string | null;
  updated_at: string | null;
};

const ERRATA_CATEGORY_LABELS: Record<ErrataCategory, string> = {
  wrong_answer: 'Respuesta incorrecta',
  outdated_law: 'Ley derogada o reformada',
  ambiguous_wording: 'Redacción ambigua',
  typo: 'Errata tipográfica',
  other: 'Otro motivo',
};

const ERRATA_STATUS_META: Record<
  QuestionErrataReport['status'],
  { label: string; badgeClass: string }
> = {
  pending: { label: 'Pendiente', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800' },
  reviewed: { label: 'En revisión', badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
  resolved: { label: 'Resuelta', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  dismissed: { label: 'Descartada', badgeClass: 'border-slate-200 bg-slate-100 text-slate-600' },
};

const ERRATA_FILTERS: Array<{ id: ErrataStatusFilter; label: string }> = [
  { id: 'pending', label: 'Pendientes' },
  { id: 'reviewed', label: 'En revisión' },
  { id: 'resolved', label: 'Resueltas' },
  { id: 'dismissed', label: 'Descartadas' },
  { id: 'all', label: 'Todas' },
];

export default function AdminQuality({
  onClose,
  onOpenQuestions,
  canOpenQuestions,
}: {
  onClose: () => void;
  onOpenQuestions: () => void;
  canOpenQuestions: boolean;
}) {
  const [activeTab, setActiveTab] = useState<QualityTab>('errata');

  // --- Errata inbox state ---
  const [errataStatus, setErrataStatus] = useState<ErrataStatusFilter>('pending');
  const [errataPage, setErrataPage] = useState(0);
  const [errataRows, setErrataRows] = useState<AdminErrataReport[]>([]);
  const [errataCount, setErrataCount] = useState(0);
  const [pendingTotal, setPendingTotal] = useState<number | null>(null);
  const [errataLoading, setErrataLoading] = useState(false);
  const [errataError, setErrataError] = useState<string | null>(null);
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);
  const [questionsById, setQuestionsById] = useState<Record<string, Question>>({});

  // --- Audit table state ---
  const [auditStatus, setAuditStatus] = useState('PENDIENTE');
  const [auditPage, setAuditPage] = useState(0);
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [auditCount, setAuditCount] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [revision, setRevision] = useState(0);

  const refreshErrata = useCallback(async () => {
    setErrataLoading(true);
    setErrataError(null);
    try {
      const { rows, count } = await listAdminErrataReports({
        status: errataStatus,
        page: errataPage,
        pageSize: PAGE_SIZE,
      });
      setErrataRows(rows);
      setErrataCount(count);
      if (errataStatus === 'pending') {
        setPendingTotal(count);
      }
      const qids = Array.from(new Set(rows.map((r) => r.questionId).filter(Boolean)));
      if (qids.length > 0) {
        const hydrated = await getQuestionsByIds(qids).catch(() => ({}));
        setQuestionsById((prev) => ({ ...prev, ...hydrated }));
      }
    } catch (caught) {
      setErrataRows([]);
      setErrataCount(0);
      const rawMessage =
        caught && typeof caught === 'object' && 'message' in caught
          ? String((caught as { message: unknown }).message)
          : '';
      const rawCode =
        caught && typeof caught === 'object' && 'code' in caught
          ? String((caught as { code: unknown }).code)
          : '';
      if (rawCode === '42P01' || rawMessage.toLowerCase().includes('question_errata_reports')) {
        setErrataError(
          'La tabla public.question_errata_reports todavía no está aplicada en Supabase. Aplica la migración 20261123070000_question_errata_reports.sql para activar la bandeja en nube.',
        );
      } else {
        setErrataError(rawMessage || 'No se han podido consultar los reportes de erratas.');
      }
    } finally {
      setErrataLoading(false);
    }
  }, [errataPage, errataStatus]);

  const refreshAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      let request = supabase
        .schema('app')
        .from('osa_question_audit')
        .select('id,numero_original,estado,respuesta_autorizada,updated_at', { count: 'exact' });
      if (auditStatus !== 'TODAS') request = request.eq('estado', auditStatus);
      const { data, count: total, error: fetchError } = await request
        .order('updated_at', { ascending: false })
        .range(auditPage * PAGE_SIZE, (auditPage + 1) * PAGE_SIZE - 1);
      if (fetchError) throw fetchError;
      setAuditRows((data ?? []) as AuditRow[]);
      setAuditCount(total ?? 0);
    } catch (caught) {
      setAuditRows([]);
      setAuditCount(0);
      setAuditError(
        caught instanceof Error ? caught.message : 'No se ha podido consultar la auditoría.',
      );
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage, auditStatus]);

  useEffect(() => {
    if (activeTab === 'errata') {
      void refreshErrata();
    } else if (activeTab === 'audit') {
      void refreshAudit();
    }
  }, [activeTab, refreshAudit, refreshErrata, revision]);

  const handleUpdateErrataStatus = async (
    reportId: string,
    nextStatus: QuestionErrataReport['status'],
  ) => {
    setUpdatingReportId(reportId);
    setErrataError(null);
    try {
      await updateQuestionErrataStatus(reportId, nextStatus);
      setErrataRows((prev) => {
        if (errataStatus !== 'all' && errataStatus !== nextStatus) {
          return prev.filter((item) => item.id !== reportId);
        }
        return prev.map((item) => (item.id === reportId ? { ...item, status: nextStatus } : item));
      });
      if (errataStatus === 'pending' && nextStatus !== 'pending') {
        setErrataCount((c) => Math.max(0, c - 1));
        setPendingTotal((c) => (c != null ? Math.max(0, c - 1) : c));
      } else if (errataStatus !== 'pending' && nextStatus === 'pending') {
        setPendingTotal((c) => (c != null ? c + 1 : c));
      }
    } catch (caught) {
      setErrataError(
        caught instanceof Error ? caught.message : 'No se ha podido actualizar el estado.',
      );
    } finally {
      setUpdatingReportId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6 pb-20">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onClose}
            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={16} /> Volver al panel
          </button>
          <div className="flex items-center gap-3">
            <ClipboardCheck className="text-indigo-600" size={28} />
            <h2 className="text-3xl font-black tracking-tight text-slate-900">
              Control de calidad
            </h2>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Gestiona las erratas reportadas por los alumnos y consulta el estado de los dictámenes
            de auditoría normativa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRevision((value) => value + 1)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCcw size={16} /> Actualizar
          </button>
          {canOpenQuestions ? (
            <button
              type="button"
              onClick={onOpenQuestions}
              className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Abrir editor de preguntas
            </button>
          ) : null}
        </div>
      </header>

      {/* Section tabs */}
      <div
        role="tablist"
        aria-label="Secciones de control de calidad"
        className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'errata'}
          onClick={() => setActiveTab('errata')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-black transition ${
            activeTab === 'errata'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <AlertTriangle size={15} />
          <span>Erratas de alumnos</span>
          {pendingTotal != null && pendingTotal > 0 ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums ${
                activeTab === 'errata'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {pendingTotal}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-black transition ${
            activeTab === 'audit'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ClipboardCheck size={15} />
          <span>Auditoría de dictámenes</span>
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'editorial'} onClick={()=>setActiveTab('editorial')} className="rounded-xl px-4 py-2 text-sm font-bold">Revisión editorial</button>
      </div>

      {activeTab === 'editorial' ? <EditorialReviewPanel/> : activeTab === 'errata' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filtrar erratas por estado"
              className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {ERRATA_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={errataStatus === filter.id}
                  onClick={() => {
                    setErrataStatus(filter.id);
                    setErrataPage(0);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-black transition ${
                    errataStatus === filter.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="text-sm font-semibold text-slate-500 tabular-nums">
              {errataLoading ? 'Consultando…' : `${errataCount.toLocaleString('es-ES')} reportes`}
            </div>
          </div>

          {errataError ? (
            <p role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm font-medium text-amber-900">
              {errataError}
            </p>
          ) : null}

          {errataLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin text-indigo-600" size={30} />
            </div>
          ) : errataRows.length === 0 && !errataError ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-sm font-bold text-slate-700">
                No hay reportes de erratas en este estado.
              </p>
              <p className="text-xs text-slate-500">
                Cuando un alumno reporte una posible errata durante un test o post-test aparecerá aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {errataRows.map((report) => {
                const question = questionsById[report.questionId] ?? null;
                const statusMeta = ERRATA_STATUS_META[report.status];
                const isUpdating = updatingReportId === report.id;

                return (
                  <article
                    key={report.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-black text-slate-700 tabular-nums">
                          {question?.number != null ? `#${question.number}` : `ID ${report.questionId}`}
                        </span>
                        <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-black text-rose-700">
                          {ERRATA_CATEGORY_LABELS[report.category] ?? report.category}
                        </span>
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-600">
                          {report.curriculum}
                        </span>
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-xs font-black ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-500 tabular-nums">
                        {new Date(report.createdAt).toLocaleString('es-ES', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>

                    {question ? (
                      <p className="line-clamp-2 text-sm font-bold text-slate-800 leading-snug">
                        {question.text}
                      </p>
                    ) : null}

                    {report.comment ? (
                      <blockquote className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-amber-950">
                        “{report.comment}”
                      </blockquote>
                    ) : (
                      <p className="text-xs italic text-slate-500">Sin comentario adicional.</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {report.status !== 'reviewed' && report.status !== 'resolved' ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateErrataStatus(report.id, 'reviewed')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-black text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                          >
                            <Eye size={13} />
                            En revisión
                          </button>
                        ) : null}
                        {report.status !== 'resolved' ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateErrataStatus(report.id, 'resolved')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 size={13} />
                            Resolver
                          </button>
                        ) : null}
                        {report.status !== 'dismissed' ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateErrataStatus(report.id, 'dismissed')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                          >
                            <XCircle size={13} />
                            Descartar
                          </button>
                        ) : null}
                        {report.status !== 'pending' ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateErrataStatus(report.id, 'pending')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-black text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                          >
                            <RotateCcw size={13} />
                            Reabrir
                          </button>
                        ) : null}
                      </div>

                      {canOpenQuestions ? (
                        <button
                          type="button"
                          onClick={onOpenQuestions}
                          className="text-xs font-black text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          Editar en banco →
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              Página {errataPage + 1} de {Math.max(1, Math.ceil(errataCount / PAGE_SIZE))}
            </span>
            <div className="flex gap-2">
              <button
                aria-label="Página anterior"
                type="button"
                disabled={errataLoading || errataPage === 0}
                onClick={() => setErrataPage((value) => Math.max(0, value - 1))}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                aria-label="Página siguiente"
                type="button"
                disabled={errataLoading || (errataPage + 1) * PAGE_SIZE >= errataCount}
                onClick={() => setErrataPage((value) => value + 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex flex-col gap-1 text-sm font-bold text-slate-700">
              Estado del dictamen
              <select
                value={auditStatus}
                onChange={(event) => {
                  setAuditStatus(event.target.value);
                  setAuditPage(0);
                }}
                className="min-w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800"
              >
                <option value="TODAS">Todos</option>
                {AUDIT_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </label>
            <div className="text-sm text-slate-500">
              {auditLoading ? 'Consultando…' : `${auditCount.toLocaleString('es-ES')} registros`}
            </div>
          </div>
          {auditError ? (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
              {auditError}
            </p>
          ) : null}
          {auditLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin text-indigo-600" size={30} />
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">N.º original</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3 pr-4">Respuesta</th>
                    <th className="py-3">Actualización</th>
                  </tr>
                </thead>
                <tbody>
                  {auditRows.map((row) => (
                    <tr key={row.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-4 pr-4 font-bold text-slate-900">
                        {row.numero_original ?? '—'}
                      </td>
                      <td className="py-4 pr-4 font-semibold text-slate-700">
                        {row.estado.replace(/_/g, ' ')}
                      </td>
                      <td className="py-4 pr-4 text-slate-700">
                        {row.respuesta_autorizada ?? 'Sin confirmar'}
                      </td>
                      <td className="py-4 text-slate-500">
                        {row.updated_at
                          ? new Date(row.updated_at).toLocaleDateString('es-ES')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {auditRows.length === 0 && !auditError ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No hay registros con este filtro.
                </p>
              ) : null}
            </div>
          )}
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              Página {auditPage + 1} de {Math.max(1, Math.ceil(auditCount / PAGE_SIZE))}
            </span>
            <div className="flex gap-2">
              <button
                aria-label="Página anterior"
                type="button"
                disabled={auditLoading || auditPage === 0}
                onClick={() => setAuditPage((value) => Math.max(0, value - 1))}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                aria-label="Página siguiente"
                type="button"
                disabled={auditLoading || (auditPage + 1) * PAGE_SIZE >= auditCount}
                onClick={() => setAuditPage((value) => value + 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
