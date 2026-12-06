import FeatureFlagsAdminCenter from './FeatureFlagsAdminCenter';
import LearningRecord from './LearningRecord';
import StudentProgress from './StudentProgress';
import StudentOppositions from './StudentOppositions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Plus, Search, Trash2, User2, X, ShieldCheck, Users, RefreshCw } from 'lucide-react';
import { useAppLocale } from '../../lib/locale';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type { AdminUserDetail, AdminUserListItem } from '../../types';
import {
  adminCreateRestrictedQuestionBankViewer,
  adminCreateUser,
  adminDeleteUser,
  adminGetUserDetail,
  adminListUsers,
  adminResetUserData,
  adminSetUserActive,
  adminSetUserPassword,
  adminUpdateUserName,
} from '../../lib/quantia/adminApi';

type ConfirmAction =
  | { type: 'delete'; user: AdminUserDetail; confirm: string }
  | { type: 'reset'; user: AdminUserDetail; confirm: string }
  | null;

export default function AdminStudents({ onClose, isOwner = false, canReadStatistics = false }: { canReadStatistics?: boolean; onClose: () => void; isOwner?: boolean }) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(50);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const listRequest = useRef(0);
  const [section, setSection] = useState<'students' | 'gold' | 'memory'>('students');
  const [goldTarget, setGoldTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [items, setItems] = useState<AdminUserListItem[]>([]);
  const [total, setTotal] = useState<number | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createUsername, setCreateUsername] = useState('');
  const [createRestrictedViewer, setCreateRestrictedViewer] = useState(false);
  const [createMagicLink, setCreateMagicLink] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [acting, setActing] = useState(false);
  const createDialogRef = useRef<HTMLDivElement>(null);
  const confirmDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: createOpen,
    onClose: () => setCreateOpen(false),
    containerRef: createDialogRef,
  });

  useDialogA11y({
    open: Boolean(confirmAction),
    onClose: () => setConfirmAction(null),
    containerRef: confirmDialogRef,
  });

  const refresh = async (nextPage = page) => {
    const ticket = ++listRequest.current;
    setLoading(true);
    setListError(null);
    setItems([]);
    setTotal(null);
    try {
      const result = await adminListUsers({ search, page: nextPage, perPage });
      if (ticket !== listRequest.current) return;
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
    } catch (error) {
      if (ticket !== listRequest.current) return;
      const message = error instanceof Error ? error.message : '';
      setListError(/fetch|network|red|conexi/i.test(message)
        ? t('No se ha podido conectar con el servicio de alumnos. Comprueba la conexión o vuelve a intentar la carga.', 'Ezin izan da ikasleen zerbitzura konektatu. Egiaztatu konexioa edo saiatu berriro.')
        : message || t('Error cargando alumnos.', 'Errorea ikasleak kargatzean.'));
    } finally {
      if (ticket === listRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    void refresh(1);
    setSelectedId(null);
    setDetail(null);
    return () => { ++listRequest.current; };
  }, [perPage]);

  const requestNumber = useRef(0);
  const openUser = async (userId: string) => {
    const ticket = ++requestNumber.current;
    setSelectedId(userId);
    setDetail(null);
    setDetailLoading(true);
    setNotice(null);
    try {
      const d = await adminGetUserDetail(userId);
      if (ticket !== requestNumber.current) return;
      setDetail(d);
      setNameDraft(d.currentUsername ?? '');
      setPasswordDraft('');
    } catch (error) {
      if (ticket !== requestNumber.current) return;
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('Error cargando el alumno.', 'Errorea ikaslea kargatzean.') });
    } finally {
      if (ticket === requestNumber.current) setDetailLoading(false);
    }
  };

  const formatDate = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: '2-digit' });
    return (value: string | null) => {
      if (!value) return '—';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '—';
      return formatter.format(date);
    };
  }, [locale]);

  const handleCreate = async () => {
    setCreating(true);
    setNotice(null);
    try {
      if (createRestrictedViewer) {
        const { magicLink } = await adminCreateRestrictedQuestionBankViewer({
          email: createEmail,
          password: createPassword || null,
          username: createUsername || null,
          allowedCurriculumKeys: ['administrativo', 'auxiliar-administrativo'],
          redirectTo: typeof window !== 'undefined' ? window.location.origin : null,
        });
        setCreateMagicLink(magicLink);
        setNotice({
          kind: 'success',
          text: magicLink
            ? t('Usuario revisor creado. Copia el enlace de acceso.', 'Ikuskatzaile kontua sortuta. Kopiatu sarrera-esteka.')
            : t('Usuario revisor creado.', 'Ikuskatzaile kontua sortuta.'),
        });
        await refresh(1);
        return;
      }

      await adminCreateUser({ email: createEmail, password: createPassword, username: createUsername || null });
      setNotice({ kind: 'success', text: t('Usuario creado.', 'Erabiltzailea sortuta.') });
      setCreateOpen(false);
      setCreateEmail('');
      setCreatePassword('');
      setCreateUsername('');
      setCreateRestrictedViewer(false);
      setCreateMagicLink(null);
      await refresh(1);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('No se ha podido crear el usuario.', 'Ezin izan da erabiltzailea sortu.') });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveName = async () => {
    if (!detail) return;
    setSavingName(true);
    setNotice(null);
    try {
      await adminUpdateUserName({ userId: detail.userId, username: nameDraft });
      const updated = await adminGetUserDetail(detail.userId);
      setDetail(updated);
      setNameDraft(updated.currentUsername ?? '');
      setNotice({ kind: 'success', text: t('Nombre actualizado.', 'Izena eguneratuta.') });
      await refresh(page);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('No se ha podido actualizar el nombre.', 'Ezin izan da izena eguneratu.') });
    } finally {
      setSavingName(false);
    }
  };

  const handleSetPassword = async () => {
    if (!detail) return;
    setSavingPassword(true);
    setNotice(null);
    try {
      await adminSetUserPassword({ userId: detail.userId, password: passwordDraft });
      setPasswordDraft('');
      setNotice({ kind: 'success', text: t('Contraseña actualizada.', 'Pasahitza eguneratuta.') });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('No se ha podido cambiar la contraseña.', 'Ezin izan da pasahitza aldatu.') });
    } finally {
      setSavingPassword(false);
    }
  };

  const toggleActive = async (active: boolean) => {
    if (!detail) return;
    setActing(true);
    setNotice(null);
    try {
      await adminSetUserActive({ userId: detail.userId, active });
      setNotice({ kind: 'success', text: active ? t('Cuenta reactivada.', 'Kontua berraktibatuta.') : t('Cuenta desactivada.', 'Kontua desaktibatuta.') });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('No se ha podido actualizar el estado.', 'Ezin izan da egoera eguneratu.') });
    } finally {
      setActing(false);
    }
  };

  const confirmMatches = (action: ConfirmAction) => {
    if (!action) return false;
    const token = action.type === 'delete' ? 'BORRAR' : 'RESET';
    return action.confirm.trim().toUpperCase() === token;
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    if (!confirmMatches(confirmAction)) return;
    setActing(true);
    setNotice(null);
    try {
      if (confirmAction.type === 'delete') {
        await adminDeleteUser(confirmAction.user.userId);
        setNotice({ kind: 'success', text: t('Usuario borrado.', 'Erabiltzailea ezabatuta.') });
        setSelectedId(null);
        setDetail(null);
        await refresh(1);
      } else {
        await adminResetUserData(confirmAction.user.userId);
        const updated = await adminGetUserDetail(confirmAction.user.userId);
        setDetail(updated);
        setNotice({ kind: 'success', text: t('Datos borrados.', 'Datuak ezabatuta.') });
      }
      setConfirmAction(null);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : t('Acción fallida.', 'Ekintza huts egin du.') });
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{t('Administración', 'Administrazioa')}</div>
          <h2 className="mt-3 text-3xl font-black text-slate-900 tracking-tight">{t('Gestión de alumnos', 'Ikasleen kudeaketa')}</h2>
          <div className="mt-2 text-sm font-medium text-slate-500">{t('Gestiona cuentas, oposiciones, aprendizaje y acceso al piloto.', 'Kudeatu kontuak, oposizioak, ikaskuntza eta piloturako sarbidea.')}</div>
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"><ShieldCheck size={15} aria-hidden="true"/>{isOwner?t('Administrador propietario','Administratzaile jabea'):t('Administrador delegado','Administratzaile eskuordetua')}</div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700 hover:bg-slate-50 transition-all"
          >
            {t('Volver', 'Itzuli')}
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateEmail('');
              setCreatePassword('');
              setCreateUsername('');
              setCreateRestrictedViewer(false);
              setCreateMagicLink(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all"
          >
            <Plus size={16} />
            {t('Crear usuario', 'Erabiltzailea sortu')}
          </button>
        </div>
      </div>

      <nav aria-label={t('Áreas de gestión','Kudeaketa atalak')} className="grid gap-3 sm:grid-cols-3">
        <button type="button" aria-pressed={section==='students'} onClick={()=>setSection('students')} className={'flex items-start gap-3 rounded-2xl border p-4 text-left '+(section==='students'?'border-indigo-500 bg-indigo-50 text-indigo-900':'border-slate-200 bg-white text-slate-700')}>
          <Users size={22} aria-hidden="true"/><span><span className="block font-black">{t('Alumnos y cuentas','Ikasleak eta kontuak')}</span><span className="block mt-1 text-xs font-medium">{t('Listado, ficha, oposiciones y progreso','Zerrenda, fitxa, oposizioak eta aurrerapena')}</span></span>
        </button>
        <button type="button" aria-pressed={section==='gold'} onClick={()=>{setGoldTarget(null);setSection('gold');}} className={'flex items-start gap-3 rounded-2xl border p-4 text-left '+(section==='gold'?'border-indigo-500 bg-indigo-50 text-indigo-900':'border-slate-200 bg-white text-slate-700')}>
          <ShieldCheck size={22} aria-hidden="true"/><span><span className="block font-black">GOLD-LEARNING</span><span className="block mt-1 text-xs font-medium">{isOwner?t('Autorizar o revocar acceso · Piloto de un alumno','Baimena eman edo kendu · Ikasle bakarreko pilotua'):t('Permisos reservados al propietario','Jabearentzako baimenak')}</span></span>
        </button>
        <button type="button" aria-pressed={section==='memory'} onClick={()=>{setGoldTarget(null);setSection('memory');}} className={'flex items-start gap-3 rounded-2xl border p-4 text-left '+(section==='memory'?'border-indigo-500 bg-indigo-50 text-indigo-900':'border-slate-200 bg-white text-slate-700')}>
          <ShieldCheck size={22} aria-hidden="true"/><span><span className="block font-black">MEMORIA</span><span className="block mt-1 text-xs font-medium">{isOwner?t('Gestionar el acceso individual de los alumnos','Ikasleen banakako sarbidea kudeatu'):t('Permisos reservados al propietario','Jabearentzako baimenak')}</span></span>
        </button>
      </nav>
      {(section==='gold'||section==='memory')&&!isOwner&&<section aria-label={section==='memory'?'MEMORIA':'GOLD-LEARNING'} className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-black text-slate-900">{t('Acceso reservado al administrador propietario','Administratzaile jabearentzako sarbidea')}</h3><p className="mt-2 text-sm text-slate-600">{t('Puedes gestionar alumnos, pero esta cuenta no puede conceder ni revocar permisos experimentales. El propietario debe hacerlo desde su cuenta.','Ikasleak kudea ditzakezu, baina kontu honek ezin du baimen esperimentalik eman edo kendu. Jabeak bere kontutik egin behar du.')}</p></section>}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-2">{t('Buscar', 'Bilatu')}</div>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-11 py-4 text-sm font-bold text-slate-700 outline-none focus:border-indigo-400 focus:bg-white"
                aria-label={t('Buscar alumno por email o nombre','Bilatu ikaslea email edo izenaren bidez')}
                onKeyDown={(e)=>{if(e.key==='Enter'){e.preventDefault();void refresh(1);}}}
                placeholder={t('Email o nombre...', 'Email edo izena...')}
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-2">{t('Tamaño', 'Tamaina')}</div>
            <select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
            >
              {[25, 50, 100].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="button"
              onClick={() => void refresh(1)}
              disabled={loading}
              className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-black text-slate-700 hover:bg-slate-50 transition-all"
            >
              {t('Aplicar', 'Aplikatu')}
            </button>
          </div>
          <div className="md:col-span-2 flex justify-end text-sm font-bold text-slate-500">
            {total !== null ? `${t('Total', 'Guztira')}: ${total}` : null}
          </div>
        </div>

        {listError&&<div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm font-semibold text-rose-900"><span>{listError}</span><button type="button" onClick={()=>void refresh(1)} className="rounded-xl border border-rose-200 bg-white px-3 py-2 font-bold"><RefreshCw size={15} className="inline mr-2" aria-hidden="true"/>{t('Reintentar carga','Saiatu berriro')}</button></div>}
        {notice ? (
          <div
            className={`rounded-2xl border px-5 py-4 text-sm font-bold ${
              notice.kind === 'success'
                ? 'border-emerald-100 bg-emerald-50 text-emerald-800'
                : 'border-rose-100 bg-rose-50 text-rose-800'
            }`}
          >
            {notice.text}
          </div>
        ) : null}
      </div>

      {(section==='gold'||section==='memory')&&isOwner&&<FeatureFlagsAdminCenter key={section} users={items} usersLoading={loading||!!listError} initialUserId={goldTarget} initialFeatureKey={section==='memory'?'memory_learning':'gold_learning'}/>}
      {section==='students'&&

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_520px] gap-6 items-start">
        <div className="rounded-[2.5rem] border border-slate-100 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-100">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">
              {loading ? t('Cargando...', 'Kargatzen...') : `${t('Alumnos', 'Ikasleak')}: ${items.length}`}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refresh(Math.max(1, page - 1))}
                disabled={page <= 1 || loading}
                className="h-10 px-4 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-700 disabled:opacity-50"
              >
                {t('Prev', 'Aurrekoa')}
              </button>
              <div className="h-10 px-4 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-black text-slate-700 flex items-center">
                {page}
              </div>
              <button
                type="button"
                onClick={() => void refresh(page + 1)}
                disabled={loading || (total !== null ? page * perPage >= total : items.length < perPage)}
                className="h-10 px-4 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-700 disabled:opacity-50"
              >
                {t('Next', 'Hurrengoa')}
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <button
                key={item.userId}
                type="button"
                onClick={() => void openUser(item.userId)}
                className={`w-full text-left px-6 py-5 hover:bg-slate-50 transition-all ${
                  selectedId === item.userId ? 'bg-indigo-50/60' : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 truncate">{item.currentUsername ?? item.email ?? item.userId}</div>
                    <div className="mt-1 text-xs font-bold text-slate-500 truncate">{item.email ?? '—'}</div>
                    <div className="mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 flex flex-wrap gap-2">
                      <span>{t('Alta', 'Alta')}: {formatDate(item.createdAt)}</span>
                      <span>{t('Último', 'Azkena')}: {formatDate(item.lastSignInAt)}</span>
                      {item.activeCurriculum ? <span>{t('Activo', 'Aktibo')}: {item.activeCurriculum}</span> : null}
                    </div>
                  </div>
                  <div className="shrink-0 h-10 w-10 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-600">
                    <User2 size={16} />
                  </div>
                </div>
              </button>
            ))}

            {items.length === 0 && !loading && !listError ? (
              <div className="px-6 py-10 text-slate-500 font-bold">{t('Sin resultados.', 'Emaitzarik ez.')}</div>
            ) : null}
            {loading ? (
              <div className="px-6 py-10 text-slate-500 flex items-center justify-center gap-3 font-bold">
                <Loader2 className="h-5 w-5 animate-spin" />
                {t('Cargando...', 'Kargatzen...')}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-[2.5rem] border border-slate-100 bg-white shadow-sm p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-600">{t('Ficha', 'Fitxa')}</div>
              <div className="mt-2 text-xl font-black text-slate-900 truncate">
                {detail ? (detail.email ?? detail.userId) : t('Selecciona un alumno', 'Hautatu ikasle bat')}
              </div>
            </div>
            {detail ? (
              <button
                type="button"
                aria-label={t('Cerrar ficha de alumno', 'Ikaslearen fitxa itxi')}
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                  setConfirmAction(null);
                }}
                className="h-11 w-11 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-600"
              >
                <X size={18} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {detailLoading ? (
            <div className="mt-8 text-slate-500 flex items-center justify-center gap-3 font-bold">
              <Loader2 className="h-5 w-5 animate-spin" />
              {t('Cargando...', 'Kargatzen...')}
            </div>
          ) : null}

          {detail ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 space-y-2">
                <div className="text-xs font-bold text-slate-600">{t('ID', 'ID')}: {detail.userId}</div>
                <div className="text-xs font-bold text-slate-600">{t('Alta', 'Alta')}: {formatDate(detail.createdAt)}</div>
                <div className="text-xs font-bold text-slate-600">{t('Último acceso', 'Azken sarbidea')}: {formatDate(detail.lastSignInAt)}</div>
                {detail.activeCurriculum ? (
                  <div className="text-xs font-bold text-slate-600">{t('Contexto', 'Testuingurua')}: {detail.activeCurriculum}</div>
                ) : null}
              </div>

              {isOwner&&<button type="button" onClick={()=>{setGoldTarget(detail.userId);setSection('gold');}} className="flex items-center justify-center gap-2 w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-black text-indigo-900"><ShieldCheck size={18} aria-hidden="true"/>{t('Gestionar permiso GOLD-LEARNING','Kudeatu GOLD-LEARNING baimena')}</button>}
              {isOwner&&<button type="button" onClick={()=>{setGoldTarget(detail.userId);setSection('memory');}} className="flex items-center justify-center gap-2 w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-black text-indigo-900"><ShieldCheck size={18} aria-hidden="true"/>{t('Gestionar permiso MEMORIA','Kudeatu MEMORIA baimena')}</button>}
              {canReadStatistics && <StudentProgress key={detail.userId} userId={detail.userId} />}

              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{t('Nombre', 'Izena')}</div>
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-6 py-4 text-slate-700 font-black text-base shadow-sm hover:bg-slate-50 transition-all disabled:opacity-50"
                >
                  {savingName ? t('Guardando...', 'Gordetzen...') : t('Guardar nombre', 'Izena gorde')}
                </button>
              </div>

              {canReadStatistics && <LearningRecord key={detail.userId} userId={detail.userId} />}
              <StudentOppositions key={detail.userId} userId={detail.userId} />

              {isOwner ? <>
              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{t('Cambiar contraseña', 'Pasahitza aldatu')}</div>
                <input
                  value={passwordDraft}
                  onChange={(e) => setPasswordDraft(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                  placeholder={t('Nueva contraseña', 'Pasahitz berria')}
                />
                <button
                  type="button"
                  onClick={handleSetPassword}
                  disabled={savingPassword || !passwordDraft.trim()}
                  className="w-full rounded-2xl bg-slate-900 px-6 py-4 text-white font-black text-base shadow-lg disabled:bg-slate-300"
                >
                  {savingPassword ? t('Guardando...', 'Gordetzen...') : t('Actualizar contraseña', 'Pasahitza eguneratu')}
                </button>
              </div>

              </> : null}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void toggleActive(false)}
                  disabled={acting}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-6 py-4 text-slate-700 font-black text-base shadow-sm hover:bg-slate-50 transition-all disabled:opacity-50"
                >
                  {t('Desactivar', 'Desaktibatu')}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleActive(true)}
                  disabled={acting}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-6 py-4 text-slate-700 font-black text-base shadow-sm hover:bg-slate-50 transition-all disabled:opacity-50"
                >
                  {t('Reactivar', 'Berraktibatu')}
                </button>
              </div>

              {isOwner ? <>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-black">
                  <AlertTriangle size={18} />
                  {t('Acciones sensibles', 'Ekintza sentikorrak')}
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'reset', user: detail, confirm: '' })}
                  className="w-full rounded-2xl bg-white px-6 py-4 text-slate-900 font-black text-base border border-amber-200 hover:bg-amber-50 transition-all"
                >
                  {t('Resetear datos (solo sesiones)', 'Datuak reset (saioak bakarrik)')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'delete', user: detail, confirm: '' })}
                  className="w-full rounded-2xl bg-rose-600 px-6 py-4 text-white font-black text-base shadow-lg shadow-rose-200 hover:bg-rose-700 transition-all flex items-center justify-center gap-3"
                >
                  <Trash2 size={18} />
                  {t('Borrar usuario', 'Erabiltzailea ezabatu')}
                </button>
              </div>
              </> : null}
            </div>
          ) : (
            <div className="mt-8 text-slate-500 font-bold">{t('Selecciona un alumno del listado.', 'Hautatu ikasle bat zerrendatik.')}</div>
          )}
        </div>
      </div>}

      {createOpen ? (
        <div className="fixed inset-0 z-50">
          <button type="button" tabIndex={-1} onClick={() => setCreateOpen(false)} className="absolute inset-0 bg-black/40" aria-hidden="true" />
          <div
            ref={createDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-create-user-title"
            tabIndex={-1}
            className="absolute left-0 right-0 bottom-0 rounded-t-[2.5rem] border border-slate-200 bg-white shadow-2xl overflow-hidden outline-none"
          >
            <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-600">{t('Crear', 'Sortu')}</div>
                <h2 id="admin-create-user-title" className="mt-2 text-2xl font-black text-slate-900">{t('Nuevo usuario', 'Erabiltzaile berria')}</h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label={t('Cerrar ventana', 'Leihoa itxi')}
                className="h-11 w-11 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-600"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4">
              <input
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                aria-label={t('Correo electrónico', 'Helbide elektronikoa')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                placeholder="email"
              />
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900">{t('Modo de cuenta', 'Kontu modua')}</div>
                  <div className="mt-1 text-[11px] font-bold text-slate-600">
                    {createRestrictedViewer
                      ? t('Revisor (solo banco de preguntas)', 'Ikuskatzailea (galdera-bankua soilik)')
                      : t('Alumno (normal)', 'Ikaslea (arrunta)')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCreateRestrictedViewer((prev) => {
                      const next = !prev;
                      if (next && !createEmail.trim()) {
                        setCreateEmail('');
                      }
                      return next;
                    });
                    setCreateMagicLink(null);
                  }}
                  className={`h-10 px-4 rounded-2xl border text-xs font-black transition-all ${
                    createRestrictedViewer
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {createRestrictedViewer ? t('Revisor', 'Ikuskatzailea') : t('Alumno', 'Ikaslea')}
                </button>
              </div>
              <input
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                aria-label={t('Contraseña inicial', 'Hasierako pasahitza')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                placeholder={t('Contraseña inicial (opcional)', 'Hasierako pasahitza (aukerakoa)')}
              />
              <input
                value={createUsername}
                onChange={(e) => setCreateUsername(e.target.value)}
                aria-label={t('Nombre de usuario', 'Erabiltzaile-izena')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-black text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                placeholder={t('Nombre (opcional)', 'Izena (aukerakoa)')}
              />
              {createRestrictedViewer && createMagicLink ? (
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 space-y-3">
                  <div className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-700">
                    {t('Enlace de acceso', 'Sarrera-esteka')}
                  </div>
                  <input
                    value={createMagicLink}
                    readOnly
                    aria-label={t('Enlace de acceso', 'Sarrera-esteka')}
                    className="w-full rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-[11px] font-bold text-emerald-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!createMagicLink) return;
                      if (navigator.clipboard && navigator.clipboard.writeText) {
                        void navigator.clipboard.writeText(createMagicLink);
                      }
                    }}
                    className="w-full rounded-2xl border border-emerald-200 bg-white px-6 py-4 text-emerald-900 font-black text-sm hover:bg-emerald-50 transition-all"
                  >
                    {t('Copiar enlace', 'Esteka kopiatu')}
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="w-full rounded-[2rem] bg-slate-900 px-6 py-5 text-white font-black text-lg flex items-center justify-center gap-3 shadow-xl disabled:bg-slate-300"
              >
                {creating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus size={18} aria-hidden="true" />}
                {creating
                  ? t('Creando...', 'Sortzen...')
                  : createRestrictedViewer
                    ? t('Crear revisor', 'Ikuskatzailea sortu')
                    : t('Crear usuario', 'Erabiltzailea sortu')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmAction ? (
        <div className="fixed inset-0 z-50">
          <button type="button" tabIndex={-1} onClick={() => setConfirmAction(null)} className="absolute inset-0 bg-black/40" aria-hidden="true" />
          <div
            ref={confirmDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-confirm-action-title"
            tabIndex={-1}
            className="absolute left-0 right-0 bottom-0 rounded-t-[2.5rem] border border-slate-200 bg-white shadow-2xl overflow-hidden outline-none"
          >
            <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-600">{t('Confirmación', 'Baieztapena')}</div>
                <h2 id="admin-confirm-action-title" className="mt-2 text-2xl font-black text-slate-900">
                  {confirmAction.type === 'delete' ? t('Borrar usuario', 'Erabiltzailea ezabatu') : t('Resetear datos', 'Datuak berrezarri')}
                </h2>
                <div className="mt-2 text-sm font-bold text-slate-600">
                  {confirmAction.type === 'delete'
                    ? t('Escribe BORRAR para confirmar.', 'Idatzi BORRAR baieztatzeko.')
                    : t('Escribe RESET para confirmar.', 'Idatzi RESET baieztatzeko.')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                aria-label={t('Cerrar confirmación', 'Baieztapena itxi')}
                className="h-11 w-11 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-600"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4">
              <input
                value={confirmAction.confirm}
                onChange={(e) => setConfirmAction((prev) => (prev ? { ...prev, confirm: e.target.value } : prev))}
                aria-label={t('Texto de confirmación', 'Baieztapen-testua')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-black text-slate-800 outline-none focus:border-rose-400 focus:bg-white"
              />
              <button
                type="button"
                onClick={executeConfirmAction}
                disabled={!confirmMatches(confirmAction) || acting}
                className="w-full rounded-[2rem] bg-rose-600 px-6 py-5 text-white font-black text-lg flex items-center justify-center gap-3 shadow-xl disabled:bg-slate-300"
              >
                {acting ? <Loader2 className="h-5 w-5 animate-spin" /> : <AlertTriangle size={18} aria-hidden="true" />}
                {confirmAction.type === 'delete' ? t('Borrar', 'Ezabatu') : t('Resetear', 'Berrezarri')}
              </button>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-xs font-bold text-slate-600">
                {confirmAction.type === 'delete'
                  ? t('Esto elimina la cuenta de Auth. No se puede deshacer.', 'Honek Auth kontua ezabatzen du. Ezin da atzera egin.')
                  : t('Esto borra sesiones del alumno. No afecta a preguntas.', 'Honek ikaslearen saioak ezabatzen ditu. Ez du galderarik aldatzen.')}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
