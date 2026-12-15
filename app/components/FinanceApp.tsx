"use client";

import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  CircleEllipsis,
  Coins,
  Copy,
  Cloud,
  Download,
  Gift,
  HeartPulse,
  Home,
  Landmark,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  ListChecks,
  Pencil,
  PiggyBank,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  WalletCards,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, lazy, Suspense, type ReactNode } from "react";
import { Appearance, Experience, defaultOptions, readOptions, RowActions, Tools, useGestures, useMoney, useSheetFocus } from "./Experience";
import {Component} from "react";
import { spendableForMonth } from "../lib/planning";
import { calculateEntry, selectedChanges } from "../lib/entry";
import { activeStorageScope } from "../lib/storage";
const Graphic = lazy(()=>import("./DeferredChart"));
class ChartBoundary extends Component<{children:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed ? <p role="status">Gráfico no disponible. Vuelve a abrir la app con conexión.</p> : this.props.children}
}
function Chart(props:React.ComponentProps<typeof Graphic>){
 const {prefs}=useContext(Experience);
 return prefs.privacy ? <small>Gráfico oculto</small> : <ChartBoundary><Suspense fallback={<p role="status">Cargando gráfico…</p>}><Graphic {...props}/></Suspense></ChartBoundary>
}
import {
  annualCumulativeProjectionSeries,
  annualProjectionSeries,
  annualSeries,
  categoryBreakdown,
  createForecastCarryovers,
  dateForMonth,
  dayLabel,
  findForecastCarryoverTarget,
  forecastsForMonth,
  forecastUsage,
  fundingPlans,
  formatAmount,
  indexSnapshot,
  monthKey,
  monthLabel,
  moveMonth,
  movementDisplayAmountCents,
  movementsForMonth,
  parseAmount,
  projectionWithCarryover,
  revertForecastCarryovers,
  savingsAnalysis,
  simulatePurchase,
  snapshotWithCarryover,
  twelveMonthProjection,
} from "../lib/finance";
import type { ForecastCarryoverRequest, SavingsAnalysis } from "../lib/finance";
import {
  cloudConfigured,
  disconnectCloud,
  flushCloudActions,
  getCloudSession,
  sendEmailCode,
  signInWithPasswordAccess,
  synchronizeCloud,
  verifyEmailAccess,
  watchCloudSession,
} from "../lib/cloud";
import {
  activateUserStorage,
  deactivateUserStorage,
  defaultHomeWidgets,
  defaultSettings,
  loadAppData,
  commitAppData,
  ensureRecurringData,
  getMetaValue,
} from "../lib/storage";
import type { AppData, AppSettings, Category, CloudState, HomeWidgetId, MonthlyClose, Movement, MovementKind, QuickTemplate } from "../lib/types";
import { BudgetCards, SpendableCard, QuickEntries, PlanningSettings, BackupSettings, ClosingReview } from "./PlanningTools";
import { applyConceptBulkChanges, conceptKey, generateRecurring, insightMovements, previewConceptBulkChanges, seriesForMovement, updateFutureSeries, type ConceptBulkAction, type InsightQuery } from "../lib/planning";
import { undoData, type UndoRecord } from "../lib/backups";
import { ConceptBulkActions } from "./ConceptBulkActions";

type Tab = "home" | "movements" | "analysis" | "settings";
type AnalysisPeriod = "month" | "year" | "plan";

const emptyData: AppData = {
  movements: [],
  categories: [],
  closings: [],
  settings: defaultSettings,
};

const iconMap: Record<string, LucideIcon> = {
  home: Home,
  shopping: ShoppingBasket,
  car: Car,
  receipt: ReceiptText,
  heart: HeartPulse,
  sparkles: Sparkles,
  bag: ShoppingBag,
  more: CircleEllipsis,
  wallet: WalletCards,
  plus: Plus,
  coins: Coins,
  gift: Gift,
  landmark: Landmark,
  shield: ShieldCheck,
  target: Target,
  chart: BarChart3,
};

function cloudErrorMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : "";
  if (/rate limit|too many requests|after \d+ seconds|429/i.test(message)) {
    return "Espera 60 segundos antes de solicitar otro código.";
  }
  return message || fallback;
}

function todayInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function dateInputForMonth(month: string) {
  const today = todayInput();
  if (today.startsWith(month)) return today;
  return `${month}-01`;
}

function fullDateLabel(date: string) {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function CategoryIcon({ category, size = 20 }: { category?: Category; size?: number }) {
  const Icon = iconMap[category?.icon ?? "more"] ?? CircleEllipsis;
  return <Icon size={size} strokeWidth={2} />;
}

function AppLogo() {
  return (
    <div className="app-logo" aria-hidden="true">
      <Landmark size={21} strokeWidth={2.4} />
    </div>
  );
}

export default function FinanceApp() {
  const [data, setData] = useState<AppData>(emptyData);
  const [prefs,setPrefs]=useState(defaultOptions);
  const [systemDark,setSystemDark]=useState(false);
  const [formKey,newForm]=useState(0);
  const [copyMode,setCopyMode]=useState(false);
  const background=useRef(0);
  function change(patch:Partial<typeof prefs>){
    const next={...prefs,...patch};setPrefs(next);
    try{localStorage.setItem("balance-ui-1",JSON.stringify(next))}catch{setToast("Ajustes solo para esta sesión")}
  }
  useEffect(()=>{
    const scheme=matchMedia("(prefers-color-scheme: dark)");
    const update=()=>setSystemDark(scheme.matches);
    const frame=requestAnimationFrame(update);scheme.addEventListener("change",update);
    return ()=>{cancelAnimationFrame(frame);scheme.removeEventListener("change",update)}
  },[]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>(()=>prefs.start);
  const [selectedMonth, setSelectedMonth] = useState(() => monthKey(new Date()));
  const [editingMovement, setEditingMovement] = useState<Movement | null | undefined>(undefined);
  const [closeOpen, setCloseOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [cloud, setCloud] = useState<CloudState>({ mode: cloudConfigured ? "checking" : "disabled" });
  const [signedIn, setSignedIn] = useState(!cloudConfigured);
  const [quickTemplate, setQuickTemplate] = useState<QuickTemplate>();
  const [undo, setUndo] = useState<UndoRecord>();
  const [insight, setInsight] = useState<InsightQuery>();
  const mutationLock = useRef(false);
  const deferredSync = useRef<{ email?: string } | undefined>(undefined);

  useSheetFocus(editingMovement!==undefined||closeOpen||!!insight);
  useEffect(()=>{window.scrollTo(0,0)},[tab]);

  const refresh = useCallback(async () => {
    const next = await ensureRecurringData(await loadAppData(), monthKey(new Date()));
    indexSnapshot(next.movements);
    setData(next);
    setUndo(await getMetaValue<UndoRecord>("last-undo"));
  }, []);

  const syncNow = useCallback(async function synchronize(email?: string) {
    if (mutationLock.current) { deferredSync.current = { email }; return false; }
    mutationLock.current = true;
    background.current++;
    setLoading(true);
    setCloud({ mode: "syncing", email });
    let storageReady = false;
    try {
      const session = await getCloudSession();
      if (!session) throw new Error("CLOUD_NOT_SIGNED_IN");
      await activateUserStorage(session.user.id);
      storageReady = true;
      setSignedIn(true);
      const next = await ensureRecurringData(await synchronizeCloud(), monthKey(new Date()));
      await flushCloudActions(session);
      indexSnapshot(next.movements);
      setData(next);
      setUndo(await getMetaValue<UndoRecord>("last-undo"));
      setCloud({ mode: "synced", email });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo sincronizar";
      setCloud({ mode: navigator.onLine ? "error" : "offline", email, message });
      if (storageReady) {
        const local = await loadAppData().catch(() => emptyData);
        setData(local);
      }
      return false;
    } finally {
      mutationLock.current = false;
      if (!deferredSync.current) setLoading(false);
      if (deferredSync.current) { const pending = deferredSync.current; deferredSync.current = undefined; void synchronize(pending.email); }
    }
  }, [setLoading,setCloud,setSignedIn,setData,setUndo]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const options=readOptions();
      setPrefs(options);
      setTab(options.start);
      setMounted(true);
    });
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    if ("serviceWorker" in navigator) navigator.serviceWorker.register(`${basePath}/sw.js`).catch(() => undefined);
    if (!cloudConfigured) {
      loadAppData().then((next) => ensureRecurringData(next, monthKey(new Date()))).then(async (next) => {
        indexSnapshot(next.movements);
        setData(next);
        setUndo(await getMetaValue<UndoRecord>("last-undo"));
        setLoading(false);
      });
    } else {
      getCloudSession().then((session) => {
        if (session) void syncNow(session.user.email);
        else {
          deactivateUserStorage();
          setSignedIn(false);
          setCloud({ mode: "signedOut" });
          setLoading(false);
        }
      }).catch(() => {
        setCloud({ mode: "error", message: "No se pudo comprobar la sesión" });
        setLoading(false);
      });
    }
    const stopWatching = watchCloudSession((session, event) => {
      if (event === "INITIAL_SESSION") return;
      if (session) {
        if (event === "SIGNED_IN") { setLoading(true); setData(emptyData); setUndo(undefined); setEditingMovement(undefined); setInsight(undefined); }
        void syncNow(session.user.email);
      }
      else if (cloudConfigured) {
        deactivateUserStorage();
        setSignedIn(false);
        setData(emptyData);
        setUndo(undefined);
        setInsight(undefined);
        setEditingMovement(undefined);
        setCloud({ mode: "signedOut" });
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
      stopWatching();
    };
  }, [syncNow, setData]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string) => setToast(message);

  useEffect(() => {
    if (!cloudConfigured || !signedIn) return;
    const retry = () => { if (!mutationLock.current) void syncNow(cloud.email); };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [signedIn, cloud.email, syncNow]);

  async function applyUpdate(next: AppData, label?: string) {
    if (mutationLock.current) throw new Error("Espera a que termine el guardado anterior.");
    mutationLock.current = true;
    try {
      const before = await loadAppData();
      const additions = generateRecurring(next, monthKey(new Date()), new Date().toISOString());
      await commitAppData(before, { ...next, movements: [...next.movements, ...additions] }, label);
      await refresh();
      if (cloudConfigured && signedIn) {
        const scope=activeStorageScope(),ticket=++background.current;
        const valid=()=>ticket===background.current && activeStorageScope()===scope;
        setCloud(c=>({...c,mode:navigator.onLine?"syncing":"offline"}));
        void flushCloudActions().then(()=>{if(valid())setCloud(c=>({mode:"synced",email:c.email}))})
          .catch(e=>{if(valid())setCloud(c=>({mode:navigator.onLine?"error":"offline",email:c.email,message:cloudErrorMessage(e,"Guardado aquí · pendiente de sincronizar")}))});
      }
    } finally { mutationLock.current = false; if (deferredSync.current) { const pending = deferredSync.current; deferredSync.current = undefined; void syncNow(pending.email); } }
  }

  async function handleUndo() {
    try {
      if (cloudConfigured && signedIn && (!navigator.onLine || !await syncNow(cloud.email))) throw new Error("Conecta y sincroniza antes de deshacer para comprobar los cambios de tus otros dispositivos.");
      const record = await getMetaValue<UndoRecord>("last-undo"); if (!record) return; const current = await loadAppData(); await applyUpdate(undoData(current, record, new Date().toISOString())); notify(`Deshecho: ${record.label}`);
    }
    catch (e) { notify(e instanceof Error ? e.message : "No se pudo deshacer"); }
  }

  async function handleRestore(restored: AppData) {
    if (restored.categories.some((c) => !data.categories.some((existing) => existing.id === c.id && existing.kind === c.kind))) throw new Error("La copia usa categorías que esta versión no reconoce. No se ha cambiado nada.");
    await applyUpdate({ ...restored, categories: data.categories, settings: { ...restored.settings, updatedAt: new Date().toISOString() } }, "Restaurar copia");
    notify("Copia restaurada. Puedes deshacer la restauración desde Ajustes.");
  }

  function requestQuickEntry(template: QuickTemplate) {
    if (data.closings.some((c) => c.month === selectedMonth)) { notify("Reabre el mes antes de añadir movimientos"); return; }
    setQuickTemplate(template); setEditingMovement(null);
  }

  async function handleMovementSave(movement: Movement, scope: "one" | "future" = "one", repeatInterval = 0, again = false) {
    if (data.closings.some((c) => movement.date.startsWith(c.month))) { notify("Reabre el mes de destino antes de modificarlo"); return; }
    let settings = data.settings;
    let upserts = [movement];
    if (scope === "future") { const update = updateFutureSeries(data, movement, new Date().toISOString()); settings = update.settings; upserts = update.movements; }
    if (repeatInterval > 0 && !seriesForMovement(settings, movement)) settings = { ...settings, updatedAt: new Date().toISOString(), recurringSeries: [...(settings.recurringSeries ?? []), { id: crypto.randomUUID(), seedId: movement.id, concept: movement.concept, amountCents: movement.amountCents, categoryId: movement.categoryId, kind: movement.kind, startDate: movement.date, intervalMonths: repeatInterval, skipMonths: [], active: true }] };
    const ids = new Set(upserts.map((m) => m.id));
    await applyUpdate({ ...data, settings, movements: [...data.movements.filter((m) => !ids.has(m.id)), ...upserts] }, scope === "future" ? "Editar serie futura" : "Guardar movimiento");
    if(again){setQuickTemplate(undefined);setEditingMovement(null);newForm(k=>k+1)}else setEditingMovement(undefined);
    notify(movement.createdAt === movement.updatedAt ? "Movimiento añadido" : "Movimiento actualizado");
  }

  async function handleMovementDelete(id: string) {
    const selected = data.movements.find((m) => m.id === id);
    const deletedIds = selected?.fundingRole === "target" && selected.fundingPlanId ? data.movements.filter((m) => m.fundingPlanId === selected.fundingPlanId).map((m) => m.id) : [id];
    if (data.movements.some((m) => deletedIds.includes(m.id) && data.closings.some((c) => m.date.startsWith(c.month)))) { notify("El plan incluye movimientos de un mes cerrado. Reábrelo primero."); return; }
    const series = selected ? seriesForMovement(data.settings, selected) : undefined;
    const settings = series && selected ? { ...data.settings, updatedAt: new Date().toISOString(), recurringSeries: data.settings.recurringSeries!.map((s) => s.id === series.id ? { ...s, skipMonths: [...new Set([...s.skipMonths, selected.date.slice(0, 7)])] } : s) } : data.settings;
    const movements = data.movements.filter((m) => !deletedIds.includes(m.id)).map((m) => deletedIds.includes(m.forecastId ?? "") ? { ...m, forecastId: undefined, updatedAt: new Date().toISOString() } : m);
    await applyUpdate({ ...data, settings, movements }, series ? "Omitir ocurrencia de serie" : "Eliminar movimiento");
    setEditingMovement(undefined);
    notify("Movimiento eliminado");
  }

  async function handleConceptBulk(movement: Movement, action: ConceptBulkAction, includeConfirmed: boolean, signature: string) {
    const current = await loadAppData();
    const preview = previewConceptBulkChanges(current, movement, selectedMonth, includeConfirmed);
    if (JSON.stringify(preview) !== signature) throw new Error("Los datos han cambiado. Revisa de nuevo los movimientos afectados.");
    const next = applyConceptBulkChanges(current, movement, selectedMonth, action, new Date().toISOString(), includeConfirmed);
    await applyUpdate(next, action.kind === "delete" ? `Eliminar concepto: ${movement.concept}` : `Cambiar importe del concepto: ${movement.concept}`);
    setEditingMovement(undefined);
    notify(`${preview.movements.length} movimientos ${action.kind === "delete" ? "eliminados" : "actualizados"} · ${preview.series.length} ${preview.series.length === 1 ? "serie ajustada" : "series ajustadas"}`);
  }

  async function handleMovementCopies(copies: Movement[]) {
    if (copies.some((m) => data.closings.some((c) => m.date.startsWith(c.month)))) { notify("No se pueden crear copias en meses cerrados"); return; }
    await applyUpdate({ ...data, movements: [...data.movements, ...copies] }, "Copiar previsiones");
    setEditingMovement(undefined);
    notify(copies.length === 1 ? "Previsión copiada a otro mes" : `${copies.length} previsiones creadas`);
  }

  async function handleFundingPlanCreate(items: Movement[]) {
    if (items.some((m) => data.closings.some((c) => m.date.startsWith(c.month)))) { notify("El plan contiene un mes cerrado. Reábrelo primero."); return; }
    await applyUpdate({ ...data, movements: [...data.movements, ...items] }, "Crear plan de ahorro");
    setEditingMovement(undefined);
    notify(`Gasto fraccionado en ${Math.max(0, items.length - 1)} aportaciones mensuales`);
  }

  async function handleSettingsSave(settings: AppSettings) {
    if ([settings.monthlyBudgetCents, settings.monthlySavingGoalCents].some((n) => !Number.isInteger(n) || n < 0 || n > 2147483647)) throw new Error("El presupuesto y el ahorro deben ser importes positivos válidos o cero.");
    if (settings.favorites?.some((f) => !f.concept.trim() || f.concept.length > 160 || !Number.isInteger(f.amountCents) || f.amountCents <= 0 || f.amountCents > 2147483647)) throw new Error("Revisa el concepto y el importe del favorito.");
    await applyUpdate({ ...data, settings }, "Cambiar preferencias");
    notify("Preferencias guardadas");
  }

  async function handleClose(close: MonthlyClose, carryoverRequests?: ForecastCarryoverRequest[]) {
    const existing = data.closings.find((item) => item.month === close.month);
    if (!existing && data.closings.some((c) => c.month > close.month)) { notify("Reabre primero los meses posteriores para cerrar en orden y conservar sus saldos"); return; }
    if (carryoverRequests?.some((r) => data.closings.some((c) => c.month === r.targetMonth))) { notify("El mes de destino está cerrado. Reábrelo o elige otro mes."); return; }
    let finalClose = close;
    let movements = data.movements;
    const needsCarryover = !existing || existing.snapshot.carriedForecasts === undefined;
    if (needsCarryover) {
      const carryover = createForecastCarryovers(data.movements, close.month, close.closedAt, carryoverRequests);
      if (carryover.upserts.some((m) => m.amountCents > 2147483647)) { notify("Un importe acumulado supera el máximo permitido. Revisa el traslado."); return; }
      const ids = new Set(carryover.upserts.map((m) => m.id));
      movements = [...movements.filter((m) => !ids.has(m.id)), ...carryover.upserts];
      finalClose = {
        ...close,
        snapshot: { ...close.snapshot, carriedForecasts: carryover.carriedForecasts },
      };
    }
    await applyUpdate({ ...data, movements, closings: [...data.closings.filter((c) => c.id !== finalClose.id), finalClose] }, "Cerrar mes");
    setCloseOpen(false);
    const carriedCount = finalClose.snapshot.carriedForecasts?.length ?? 0;
    notify(existing && !needsCarryover ? "Nota del cierre actualizada" : `${monthLabel(close.month)} cerrado${carriedCount > 0 ? ` · ${carriedCount} pendiente${carriedCount === 1 ? "" : "s"} acumulado${carriedCount === 1 ? "" : "s"}` : ""}`);
  }

  async function handleReopen(close: MonthlyClose) {
    if (data.closings.some((item) => item.month > close.month)) {
      notify("Reabre primero los meses posteriores para mantener los saldos enlazados");
      return;
    }

    const reverted = revertForecastCarryovers(data.movements, close.snapshot.carriedForecasts ?? [], new Date().toISOString());
    const ids = new Set(reverted.upserts.map((m) => m.id));
    const movements = [...data.movements.filter((m) => !reverted.deletes.includes(m.id) && !ids.has(m.id)), ...reverted.upserts].map((m) => reverted.deletes.includes(m.forecastId ?? "") ? { ...m, forecastId: undefined, updatedAt: new Date().toISOString() } : m);
    await applyUpdate({ ...data, movements, closings: data.closings.filter((c) => c.id !== close.id) }, "Reabrir mes");
    setCloseOpen(false);
    notify(`${monthLabel(close.month)} reabierto para modificaciones`);
  }

  function requestAddMovement() {
    if (data.closings.some((close) => close.month === selectedMonth)) {
      notify("Reabre el mes antes de añadir movimientos");
      return;
    }
    setCopyMode(false);
    setEditingMovement(null);
    setQuickTemplate(undefined);
  }

  function requestEditMovement(movement: Movement) {
    if (data.closings.some((close) => close.month === movement.date.slice(0, 7))) {
      notify("Reabre el mes antes de modificar sus movimientos");
      return;
    }
    setCopyMode(false);
    setEditingMovement(movement);
  }

  async function handleClear() {
    await applyUpdate({ ...data, movements: [], closings: [], settings: { ...data.settings, updatedAt: new Date().toISOString(), recurringSeries: (data.settings.recurringSeries ?? []).map((s) => ({ ...s, active: false })) } }, "Borrar movimientos y cierres");
    notify("Movimientos y cierres eliminados");
  }

  async function handleCloudConnect(email: string) {
    setCloud({ mode: "syncing", email });
    try {
      await sendEmailCode(email);
      setCloud({ mode: "codeSent", email });
    } catch (error) {
      setCloud({ mode: "error", email, message: cloudErrorMessage(error, "No se pudo enviar el código") });
    }
  }

  async function handleCloudVerify(email: string, credential: string) {
    setCloud({ mode: "syncing", email });
    try {
      await verifyEmailAccess(email, credential);
    } catch (error) {
      setCloud({ mode: "codeSent", email, message: cloudErrorMessage(error, "El código no es válido") });
    }
  }

  async function handlePasswordAccess(email: string, password: string) {
    setCloud({ mode: "syncing", email });
    try {
      await signInWithPasswordAccess(email, password);
    } catch (error) {
      setCloud({ mode: "error", email, message: cloudErrorMessage(error, "Correo o contraseña incorrectos") });
    }
  }

  async function handleCloudDisconnect() {
    await disconnectCloud();
    deactivateUserStorage();
    setSignedIn(false);
    setData(emptyData);
    setCloud({ mode: "signedOut" });
  }

  function goToCurrentMonth() {
    setSelectedMonth(monthKey(new Date()));
    if (tab === "settings") setTab("home");
  }
  const gestures=useGestures(prefs.gestures && tab!=="settings",selectedMonth,setSelectedMonth,()=>{if(cloudConfigured)void syncNow(cloud.email);else void refresh()});

  return (
    <Experience.Provider value={{prefs,change}}><main className="app-shell" data-dark={prefs.theme==="dark"||prefs.theme==="system"&&systemDark} data-size={prefs.size} data-density={prefs.density} data-motion={prefs.motion} data-private={prefs.privacy}>
      <div className="phone-canvas">
        {cloudConfigured && !signedIn ? (
          loading ? <LoadingState /> : <AuthGate cloud={cloud} onPassword={handlePasswordAccess} onCodeRequest={handleCloudConnect} onCodeVerify={handleCloudVerify} />
        ) : (
          <>
        <header className="topbar">
          <button className="brand-button" onClick={() => setTab("home")} aria-label="Ir al inicio">
            <AppLogo />
            <span>
              <strong>Mi balance</strong>
              <small>Control personal</small>
            </span>
          </button>
          <div className="topbar-actions">
            <Tools cloud={cloud} sync={()=>void syncNow(cloud.email)}/>
            <button className="current-month-button" type="button" onClick={goToCurrentMonth} aria-label="Volver al mes actual" aria-current={selectedMonth === monthKey(new Date()) ? "date" : undefined}><CalendarDays size={16} /><span>Mes actual</span></button>
            <button className="avatar-button" onClick={() => setTab("settings")} aria-label="Abrir ajustes">
              {(data.settings.displayName || "D").charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        <section className="screen" {...gestures}>
          {loading ? (
            <LoadingState />
          ) : tab === "home" ? (
            <HomeView
              data={data}
              month={selectedMonth}
              onMonthChange={setSelectedMonth}
              onAdd={requestAddMovement}
              onEdit={requestEditMovement}
              onOpenMovements={() => setTab("movements")}
              onOpenAnalysis={() => setTab("analysis")}
              onCloseMonth={() => setCloseOpen(true)}
              onReopenMonth={(c) => void handleReopen(c).catch((e) => notify(cloudErrorMessage(e, "No se pudo reabrir")))}
              mounted={mounted}
              onSaveSettings={(s) => void handleSettingsSave(s).catch((e) => notify(cloudErrorMessage(e, "No se pudo guardar")))}
              onQuickEntry={requestQuickEntry}
              onInspect={setInsight}
            />
          ) : tab === "movements" ? (
            <MovementsView
              apply={applyUpdate} onCopy={m=>{requestEditMovement(m);setCopyMode(true)}}
              data={data}
              month={selectedMonth}
              key={selectedMonth}
              onMonthChange={setSelectedMonth}
              onAdd={requestAddMovement}
              onEdit={requestEditMovement}
            />
          ) : tab === "analysis" ? (
            <AnalysisView data={data} month={selectedMonth} onMonthChange={setSelectedMonth} mounted={mounted} onInspect={setInsight} />
          ) : (
            <><Appearance/><SettingsView
              data={data}
              cloud={cloud}
              onSave={(s) => void handleSettingsSave(s).catch((e) => notify(cloudErrorMessage(e, "No se pudo guardar")))}
              onClear={() => void handleClear().catch((e) => notify(cloudErrorMessage(e, "No se pudo borrar")))}
              onCloudConnect={handleCloudConnect}
              onCloudVerify={handleCloudVerify}
              onCloudSync={() => syncNow(cloud.email)}
              onCloudDisconnect={handleCloudDisconnect}
              undo={undo}
              onUndo={handleUndo}
              onRestore={handleRestore}
              onApply={applyUpdate}
            /></>
          )}
        </section>

        <nav className="bottom-nav" aria-label="Navegación principal">
          <NavButton active={tab === "home"} label="Inicio" icon={LayoutDashboard} onClick={() => setTab("home")} />
          <NavButton active={tab === "movements"} label="Movimientos" icon={ListChecks} onClick={() => setTab("movements")} />
          <button className="add-main" onClick={requestAddMovement} aria-label="Añadir movimiento">
            <Plus size={28} strokeWidth={2.3} />
          </button>
          <NavButton active={tab === "analysis"} label="Análisis" icon={BarChart3} onClick={() => setTab("analysis")} />
          <NavButton active={tab === "settings"} label="Ajustes" icon={Settings} onClick={() => setTab("settings")} />
        </nav>

        {editingMovement !== undefined && (
          <MovementSheet
            key={formKey} copyMode={copyMode && !!editingMovement}
            movement={editingMovement}
            categories={data.categories}
            movements={data.movements}
            closings={data.closings}
            selectedMonth={selectedMonth}
            onClose={() => setEditingMovement(undefined)}
            onSave={handleMovementSave}
            onCopy={handleMovementCopies}
            onCreateFundingPlan={handleFundingPlanCreate}
            onDelete={handleMovementDelete}
            onBulk={handleConceptBulk}
            settings={data.settings}
            quickTemplate={quickTemplate}
            onFavorite={(template) => handleSettingsSave({ ...data.settings, updatedAt: new Date().toISOString(), favorites: [...(data.settings.favorites ?? []).filter((t) => conceptKey(t.concept) !== conceptKey(template.concept) || t.kind !== template.kind), template] })}
          />
        )}
        {closeOpen && (
          <CloseMonthSheet
            month={selectedMonth}
            movements={data.movements}
            categories={data.categories}
            closings={data.closings}
            existing={data.closings.find((close) => close.month === selectedMonth)}
            onClose={() => setCloseOpen(false)}
            onSave={handleClose}
            settings={data.settings}
          />
        )}
        {toast && (
          <div className="toast" role="status">
            <Check size={18} /> <span>{toast}</span>{undo && <button onClick={() => void handleUndo()}>Deshacer</button>}
          </div>
        )}
        {insight && <div className="sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setInsight(undefined); }}><section className="sheet" role="dialog" aria-modal="true" aria-label="Movimientos del análisis"><div className="sheet-heading"><div><span className="eyebrow">Origen de la recomendación</span><h2>{insight.title}</h2></div><button aria-label="Cerrar análisis" onClick={() => setInsight(undefined)}><X size={22} /></button></div><p className="planning-help">{monthLabel(insight.fromMonth)} — {monthLabel(insight.toMonth)}. Pulsa un movimiento para revisar o editar su previsión. Los meses cerrados deben reabrirse antes.</p><div className="movement-list">{insightMovements(data, insight).map((m) => <MovementRow key={m.id} movement={m} movements={data.movements} categories={data.categories} onClick={() => { if (data.closings.some((c) => m.date.startsWith(c.month))) { notify("Reabre el mes de este movimiento desde Inicio para modificarlo"); return; } setInsight(undefined); requestEditMovement(m); }} />)}</div>{insightMovements(data, insight).length === 0 && <p>No hay movimientos en este período.</p>}</section></div>}
          </>
        )}
      </div>
    </main></Experience.Provider>
  );
}

function AuthGate({ cloud, onPassword, onCodeRequest, onCodeVerify }: {
  cloud: CloudState;
  onPassword: (email: string, password: string) => Promise<void>;
  onCodeRequest: (email: string) => Promise<void>;
  onCodeVerify: (email: string, code: string) => Promise<void>;
}) {
  const [method, setMethod] = useState<"password" | "code">("password");
  const [email, setEmail] = useState(cloud.email ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const busy = cloud.mode === "syncing" || cloud.mode === "checking";

  return (
    <section className="auth-screen">
      <div className="auth-brand"><AppLogo /><span><strong>Mi balance</strong><small>Acceso privado por invitación</small></span></div>
      <div className="auth-card">
        <span className="auth-icon"><LockKeyhole size={25} /></span>
        <span className="eyebrow">Beta privada</span>
        <h1>Entra en tu espacio</h1>
        <p>Cada persona tiene sus propios movimientos, previsiones y preferencias.</p>
        <div className="segmented auth-methods">
          <button type="button" className={method === "password" ? "active" : ""} onClick={() => setMethod("password")}>Contraseña</button>
          <button type="button" className={method === "code" ? "active" : ""} onClick={() => setMethod("code")}>Código</button>
        </div>
        {method === "password" ? (
          <form className="cloud-connect" onSubmit={(event) => { event.preventDefault(); void onPassword(email.trim(), password); }}>
            <label className="field"><span>Correo electrónico</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label className="field"><span>Contraseña de invitado</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required /></label>
            {cloud.mode === "error" && cloud.message && <span className="cloud-error">{cloud.message}</span>}
            <button className="primary-button full large" type="submit" disabled={busy}><LogIn size={18} /> Entrar</button>
          </form>
        ) : cloud.mode === "codeSent" ? (
          <form className="cloud-connect" onSubmit={(event) => { event.preventDefault(); void onCodeVerify(cloud.email ?? email, code); }}>
            <div className="cloud-message"><Check size={18} /><span>Código enviado a <strong>{cloud.email}</strong>.</span></div>
            <label className="field"><span>Código recibido</span><input className="otp-input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 10))} minLength={6} maxLength={10} required /></label>
            {cloud.message && <span className="cloud-error">{cloud.message}</span>}
            <button className="primary-button full large" type="submit" disabled={busy || code.length < 6}>Verificar código</button>
          </form>
        ) : (
          <form className="cloud-connect" onSubmit={(event) => { event.preventDefault(); void onCodeRequest(email.trim()); }}>
            <label className="field"><span>Correo electrónico</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            {cloud.mode === "error" && cloud.message && <span className="cloud-error">{cloud.message}</span>}
            <button className="primary-button full large" type="submit" disabled={busy}>Enviar código</button>
          </form>
        )}
        <small className="auth-help">Las cuentas se crean manualmente desde Supabase. No existe registro público.</small>
      </div>
    </section>
  );
}

function NavButton({ active, label, icon: Icon, onClick }: { active: boolean; label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick} aria-current={active ? "page" : undefined}>
      <Icon size={21} strokeWidth={active ? 2.5 : 2} />
      <span>{label}</span>
    </button>
  );
}

function MonthSwitcher({ month, onChange, picker = false }: { month: string; onChange: (month: string) => void; picker?: boolean }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(Number(month.slice(0, 4)));
  const pickerRef = useRef<HTMLDivElement>(null);
  const pickerMonths = Array.from({ length: 12 }, (_, index) => `${pickerYear}-${String(index + 1).padStart(2, "0")}`);

  useEffect(() => {
    if (!pickerOpen) return;

    function closePicker(event: PointerEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (event instanceof PointerEvent && pickerRef.current?.contains(event.target as Node)) return;
      setPickerOpen(false);
    }

    document.addEventListener("pointerdown", closePicker);
    document.addEventListener("keydown", closePicker);
    return () => {
      document.removeEventListener("pointerdown", closePicker);
      document.removeEventListener("keydown", closePicker);
    };
  }, [pickerOpen]);

  function changeMonth(nextMonth: string) {
    setPickerOpen(false);
    onChange(nextMonth);
  }

  return (
    <div className="month-switcher-shell" ref={picker ? pickerRef : undefined}>
      <div className="month-switcher">
        <button onClick={() => changeMonth(moveMonth(month, -1))} aria-label="Mes anterior"><ArrowLeft size={18} /></button>
        {picker ? (
          <button
            className="month-switcher-label"
            type="button"
            aria-expanded={pickerOpen}
            aria-haspopup="dialog"
            onClick={() => {
              if (!pickerOpen) setPickerYear(Number(month.slice(0, 4)));
              setPickerOpen((open) => !open);
            }}
          >
            <CalendarDays size={16} />
            <strong>{monthLabel(month)}</strong>
            <ChevronDown className={pickerOpen ? "open" : ""} size={16} />
          </button>
        ) : (
          <div><CalendarDays size={16} /><strong>{monthLabel(month)}</strong></div>
        )}
        <button onClick={() => changeMonth(moveMonth(month, 1))} aria-label="Mes siguiente"><ArrowRight size={18} /></button>
      </div>
      {picker && pickerOpen && (
        <div className="month-picker" role="dialog" aria-label="Seleccionar mes">
          <div className="month-picker-heading">
            <button type="button" onClick={() => setPickerYear((year) => year - 1)} aria-label="Año anterior"><ArrowLeft size={17} /></button>
            <strong>{pickerYear}</strong>
            <button type="button" onClick={() => setPickerYear((year) => year + 1)} aria-label="Año siguiente"><ArrowRight size={17} /></button>
          </div>
          <div className="month-picker-grid">
            {pickerMonths.map((pickerMonth) => (
              <button
                key={pickerMonth}
                type="button"
                className={pickerMonth === month ? "active" : ""}
                aria-current={pickerMonth === month ? "date" : undefined}
                onClick={() => changeMonth(pickerMonth)}
              >
                {monthLabel(pickerMonth, "short")}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HomeView({ data, month, onMonthChange, onAdd, onEdit, onOpenMovements, onOpenAnalysis, onCloseMonth, onReopenMonth, mounted, onSaveSettings, onQuickEntry, onInspect }: {
  data: AppData;
  month: string;
  onMonthChange: (month: string) => void;
  onAdd: () => void;
  onEdit: (movement: Movement) => void;
  onOpenMovements: () => void;
  onOpenAnalysis: () => void;
  onCloseMonth: () => void;
  onReopenMonth: (close: MonthlyClose) => void;
  mounted: boolean;
  onSaveSettings: (settings: AppSettings) => void;
  onQuickEntry: (template: QuickTemplate) => void;
  onInspect: (query: InsightQuery) => void;
}) {
  const formatMoney=useMoney();
  const {prefs,change}=useContext(Experience);
  const free=spendableForMonth(data,month,todayInput());
  const openForecastMonth=prefs.folded.includes("forecasts-open")?month:null;
  function setOpenForecastMonth(value:string|null){change({folded:[...prefs.folded.filter(x=>x!=="forecasts-open"),...(value?["forecasts-open"]:[])]})}
  const [customizing, setCustomizing] = useState(false);
  const [widgetDraft, setWidgetDraft] = useState<HomeWidgetId[]>(data.settings.homeWidgets ?? defaultHomeWidgets);
  const current = snapshotWithCarryover(data.movements, data.closings, month);
  const projected = projectionWithCarryover(data.movements, data.closings, month);
  const forecasts = forecastsForMonth(data.movements, month);
  const pendingOutCents = forecasts.filter((item) => item.forecast.kind !== "income").reduce((sum, item) => sum + item.remainingCents, 0);
  const monthlyMovements = movementsForMonth(data.movements, month);
  const confirmedExpenseProgress = data.settings.monthlyBudgetCents > 0 ? Math.min(100, (current.expenseCents / data.settings.monthlyBudgetCents) * 100) : 0;
  const savingProgress = data.settings.monthlySavingGoalCents > 0 ? Math.min(100, (current.savingCents / data.settings.monthlySavingGoalCents) * 100) : 0;
  const closing = data.closings.find((item) => item.month === month);
  const forecastsOpen = openForecastMonth === month;
  const plans = fundingPlans(data.movements).filter((plan) => plan.target.status === "planned" || plan.remainingCents > 0);
  const monthCategories = categoryBreakdown(data.movements, data.categories, month);
  const cumulative = useMemo(()=>data.settings.homeWidgets?.includes("annualChart") ? annualCumulativeProjectionSeries(data.movements,data.closings,Number(month.slice(0,4))) : [],[data,month]);
  const widgets = data.settings.homeWidgets ?? defaultHomeWidgets;
  const show = (widget: HomeWidgetId) => widgets.includes(widget);

  function toggleWidget(widget: HomeWidgetId) {
    setWidgetDraft((currentWidgets) => currentWidgets.includes(widget)
      ? currentWidgets.filter((item) => item !== widget)
      : [...currentWidgets, widget]);
  }

  const cards:Record<HomeWidgetId,ReactNode>={balance: show("balance") && <section className="hero-card">
        <div className="hero-topline">
          <span>Disponible hasta hoy</span>
          <span className={`status-pill ${current.resultCents >= 0 ? "positive" : "negative"}`}>
            {current.resultCents >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {current.resultCents >= 0 ? "En positivo" : "Revisar gastos"}
          </span>
        </div>
        <strong className="hero-amount">{formatMoney(current.resultCents)}</strong>
        <div className="hero-breakdown">
          <div><ArrowDownLeft size={17} /><span>Ingresos<small>{formatMoney(current.incomeCents)}</small></span></div>
          <div><ArrowUpRight size={17} /><span>Gastos<small>{formatMoney(current.expenseCents)}</small></span></div>
          <div><PiggyBank size={17} /><span>Apartado<small>{formatMoney(current.savingCents)}</small></span></div>
        </div>
        <div className="summary-lines"><span>Salidas pendientes <b>{formatMoney(pendingOutCents)}</b></span><span>Libre para gastar <b>{formatMoney(free.availableCents)}</b></span><span>Cierre estimado <b>{formatMoney(projected.resultCents)}</b></span></div>
      </section>,
spendable: show("spendable") && <SpendableCard data={data} month={month} today={todayInput()} />,
quickEntry: show("quickEntry") && <QuickEntries settings={data.settings} onSelect={onQuickEntry} />,
categoryBudgets: show("categoryBudgets") && <BudgetCards data={data} month={month} onInspect={onInspect} />,
projection: show("projection") && <section className={`projection-card ${projected.resultCents >= 0 ? "positive" : "negative"}`}>
        <div>
          <span className="eyebrow">Previsión de cierre</span>
          <h2>Así terminaría {monthLabel(month, "short").toLowerCase()}</h2>
          <p>Con lo realizado y todo lo que aún tienes previsto.</p>
        </div>
        <strong>{formatMoney(projected.resultCents)}</strong>
        <div className="projection-breakdown">
          <span>Ingresos <b>{formatMoney(projected.incomeCents)}</b></span>
          <span>Gastos <b>{formatMoney(projected.expenseCents)}</b></span>
          <span>Ahorro <b>{formatMoney(projected.savingCents)}</b></span>
        </div>
      </section>,
fundingGoals: show("fundingGoals") && plans.length > 0 && <section className="section-card funding-goals-card">
        <div className="section-heading"><div><span className="eyebrow">Ahorro anticipado</span><h2>Próximos gastos fraccionados</h2></div></div>
        <div className="funding-goal-list">
          {plans.slice(0, 4).map((plan) => <button key={plan.target.id} className="funding-goal-row" onClick={() => onEdit(plan.target)}>
            <span className="funding-goal-icon"><Target size={19} /></span>
            <span><strong>{plan.target.concept}</strong><small>{formatMoney(plan.savedCents)} ahorrados de {formatMoney(plan.target.amountCents)} · gasto en {monthLabel(plan.target.date.slice(0, 7), "short")}</small><i><em style={{ width: `${Math.min(100, plan.progress)}%` }} /></i></span>
            <b>{Math.round(plan.progress)}%</b>
          </button>)}
        </div>
      </section>,
progress: show("progress") && monthlyMovements.length > 0 && <section className="section-card progress-card">
            <div className="section-heading">
              <div><span className="eyebrow">Límites del mes</span><h2>Tu ritmo de gasto</h2></div>
              <button className="text-button" onClick={onOpenAnalysis}>Ver análisis <ChevronRight size={16} /></button>
            </div>
            <ProgressRow label="Presupuesto utilizado" value={confirmedExpenseProgress} detail={`${formatMoney(current.expenseCents)} de ${formatMoney(data.settings.monthlyBudgetCents)}`} tone="expense" />
            <ProgressRow label="Objetivo de ahorro" value={savingProgress} detail={`${formatMoney(current.savingCents)} de ${formatMoney(data.settings.monthlySavingGoalCents)}`} tone="saving" />
            {forecasts.length > 0 && (
              <div className="forecast-note"><CalendarDays size={17} /><span>Tienes {forecasts.length} previsión{forecasts.length === 1 ? "" : "es"}: {formatMoney(pendingOutCents)} de salida todavía pendiente.</span></div>
            )}
      </section>,
forecasts: show("forecasts") && forecasts.length > 0 && (
            <section className="section-card forecast-card">
              <button className="forecast-toggle" type="button" aria-expanded={forecastsOpen} onClick={() => setOpenForecastMonth(forecastsOpen ? null : month)}>
                <div><span className="eyebrow">Planificación</span><h2>Previsiones del mes</h2></div>
                <span className="forecast-toggle-meta"><span className="forecast-count">{forecasts.length}</span><ChevronDown className={forecastsOpen ? "open" : ""} size={19} /></span>
              </button>
              <p className="forecast-summary">{formatMoney(pendingOutCents)} de salida pendiente</p>
              {forecastsOpen && (
                <div className="forecast-list">
                  {forecasts.map((item) => <ForecastRow key={item.forecast.id} item={item} categories={data.categories} onClick={() => onEdit(item.forecast)} />)}
                </div>
              )}
            </section>
      ),
recent: show("recent") && monthlyMovements.length > 0 && <section className="section-card">
            <div className="section-heading">
              <div><span className="eyebrow">Actividad</span><h2>Últimos movimientos</h2></div>
              <button className="text-button" onClick={onOpenMovements}>Ver todos <ChevronRight size={16} /></button>
            </div>
            <div className="movement-list compact">
              {monthlyMovements.slice(0, 4).map((movement) => <MovementRow key={movement.id} movement={movement} movements={data.movements} categories={data.categories} onClick={() => onEdit(movement)} />)}
            </div>
      </section>,
categoryChart: show("categoryChart") && <section className="section-card chart-card home-chart-card">
        <div className="section-heading"><div><span className="eyebrow">Gráfico del mes</span><h2>Gastos por categoría</h2></div><button className="text-button" onClick={onOpenAnalysis}>Ver análisis <ChevronRight size={16} /></button></div>
        {monthCategories.length === 0 ? <ChartEmpty /> : <div className="donut-wrap">
          <div className="donut-chart">{mounted && <Chart variant={889} rows={monthCategories} />}<div className="donut-center"><span>Total</span><strong>{formatMoney(current.expenseCents)}</strong></div></div>
          <div className="legend-list">{monthCategories.slice(0, 5).map((item) => <div key={item.id}><i style={{ background: item.color }} /><span>{item.name}</span><strong>{current.expenseCents > 0 ? Math.round((item.value / current.expenseCents) * 100) : 0}%</strong></div>)}</div>
        </div>}
      </section>,
annualChart: show("annualChart") && <section className="section-card chart-card home-chart-card">
        <div className="section-heading"><div><span className="eyebrow">Gráfico anual</span><h2>Evolución acumulada</h2></div><button className="text-button" onClick={onOpenAnalysis}>Ver análisis <ChevronRight size={16} /></button></div>
        {cumulative.every((item) => item.ingresosAcumulados === 0 && item.gastosAcumulados === 0) ? <ChartEmpty /> : mounted && <Chart variant={896} rows={cumulative} />}
        <div className="chart-key"><span><i className="income" />Ingresos</span><span><i className="expense" />Gastos</span><span><i className="saving" />Disponible</span></div>
      </section>};
  function fold(id:string){change({folded:prefs.folded.includes(id)?prefs.folded.filter(k=>k!==id):[...prefs.folded,id]})}
  return (
    <div className="view-stack">
      <MonthSwitcher month={month} onChange={onMonthChange} picker />
      <button className="customize-home-button" type="button" onClick={() => { setWidgetDraft(widgets); setCustomizing((value) => !value); }}><SlidersHorizontal size={17} /> Personalizar Inicio</button>
      {customizing && <HomeWidgetEditor selected={widgetDraft} reorder={setWidgetDraft} onToggle={toggleWidget} onSave={() => { onSaveSettings({ ...data.settings, homeWidgets: widgetDraft, updatedAt: new Date().toISOString() }); setCustomizing(false); }} />}
      {widgets.map(id=>{
        const title=homeWidgetCatalog.find(w=>w.id===id)?.label;
        if(!cards[id] || (id==="categoryBudgets" && !data.settings.categoryBudgets?.some(b=>b.startMonth<=month)))return null;
        const folded=prefs.folded.includes(id);
        return <div key={id} className="home-unit">
        {id!=="forecasts"&&<button className="fold" aria-expanded={!folded} aria-label={(folded?"Mostrar ":"Plegar ")+title} onClick={()=>fold(id)}>{folded&&title}<ChevronDown size={17}/></button>}
        {!folded&&cards[id]}</div>
      })}
      {monthlyMovements.length === 0 && (
        <section className="empty-card">
          <div className="empty-icon"><ReceiptText size={27} /></div>
          <h2>Empieza por el primer movimiento</h2>
          <p>Añade un ingreso, un gasto o una cantidad que quieras separar para ahorrar.</p>
          <button className="primary-button" onClick={onAdd}><Plus size={18} /> Añadir movimiento</button>
        </section>
      )}

      <section className={`close-card ${closing ? "closed" : ""}`}>
        <div className="close-icon">{closing ? <Check size={22} /> : <CalendarDays size={22} />}</div>
        <div>
          <h2>{closing ? "Mes cerrado" : "Cierra el mes cuando termines"}</h2>
          <p>{closing ? `Saldo y pendientes trasladados al mes siguiente el ${dayLabel(closing.closedAt.slice(0, 10))}.` : "Traslada el disponible y acumula las previsiones pendientes en el mes siguiente."}</p>
        </div>
        <div className="close-actions">
          <button onClick={onCloseMonth}>{closing ? "Ver cierre" : "Cerrar mes"}</button>
          {closing && <button className="reopen-button" onClick={() => onReopenMonth(closing)}><RotateCcw size={15} /> Reabrir mes</button>}
        </div>
      </section>
    </div>
  );
}

const homeWidgetCatalog: Array<{ id: HomeWidgetId; label: string; description: string }> = [
  { id: "spendable", label: "Cuánto puedo gastar", description: "Dinero libre sin ingresos aún pendientes y margen semanal" },
  { id: "quickEntry", label: "Favoritos", description: "Atajos para registrar movimientos frecuentes" },
  { id: "categoryBudgets", label: "Presupuestos por categoría", description: "Límites, gasto real y pendiente por grupo" },
  { id: "balance", label: "Balance del mes", description: "Disponible, ingresos, gastos y ahorro" },
  { id: "projection", label: "Previsión de cierre", description: "Cómo terminaría el mes" },
  { id: "fundingGoals", label: "Gastos fraccionados", description: "Progreso de tus ahorros anticipados" },
  { id: "progress", label: "Ritmo de gasto", description: "Presupuesto y objetivo de ahorro" },
  { id: "forecasts", label: "Previsiones", description: "Ingresos y salidas pendientes" },
  { id: "recent", label: "Últimos movimientos", description: "Actividad reciente del mes" },
  { id: "categoryChart", label: "Gráfico por categorías", description: "Distribución de gastos del mes" },
  { id: "annualChart", label: "Gráfico anual", description: "Evolución acumulada del año" },
];

function HomeWidgetEditor({ selected, reorder, onToggle, onSave }: {
  reorder:(items:HomeWidgetId[])=>void;
  selected: HomeWidgetId[];
  onToggle: (widget: HomeWidgetId) => void;
  onSave: () => void;
}) {
  function move(id:HomeWidgetId,target:number){
    if(target<0||target>=selected.length)return;
    const items=selected.filter(x=>x!==id);items.splice(target,0,id);reorder(items)
  }
  const ordered = [
    ...selected.map((id) => homeWidgetCatalog.find((item) => item.id === id)).filter(Boolean),
    ...homeWidgetCatalog.filter((item) => !selected.includes(item.id)),
  ] as typeof homeWidgetCatalog;
  return <section className="section-card widget-editor">
    <div className="section-heading"><div><span className="eyebrow">Tu portada</span><h2>Elige qué quieres ver</h2></div><span className="forecast-count">{selected.length}</span></div>
    <div className="widget-option-list">{ordered.map((widget) => {
      const active = selected.includes(widget.id);
      return <div className={`widget-option ${active ? "active" : ""}`} data-widget={widget.id} key={widget.id}>
        <button type="button" className="widget-toggle" onClick={() => onToggle(widget.id)} aria-pressed={active}><span><strong>{widget.label}</strong><small>{widget.description}</small></span><i>{active ? <Check size={15} /> : <Plus size={15} />}</i></button>
        {active&&<div className="ordering"><button aria-label={"Subir "+widget.label} disabled={selected[0]===widget.id} onClick={()=>move(widget.id,selected.indexOf(widget.id)-1)}>↑</button>
        <span style={{touchAction:"none"}} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerUp={e=>{const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-widget]")?.dataset.widget; if(target)move(widget.id,selected.indexOf(target as HomeWidgetId))}}>⠿ Arrastrar</span>
        <button aria-label={"Bajar "+widget.label} disabled={selected.at(-1)===widget.id} onClick={()=>move(widget.id,selected.indexOf(widget.id)+1)}>↓</button></div>}
      </div>;
    })}</div>
    <button className="primary-button full" type="button" onClick={onSave}>Guardar mi Inicio</button>
  </section>;
}

function ProgressRow({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "expense" | "saving" }) {
  return (
    <div className="progress-row">
      <div><strong>{label}</strong><span>{detail}</span></div>
      <div className="progress-track"><span className={tone} style={{ width: `${value}%` }} /></div>
      <small>{Math.round(value)}%</small>
    </div>
  );
}

function ForecastRow({ item, categories, onClick }: {
  item: ReturnType<typeof forecastsForMonth>[number];
  categories: Category[];
  onClick: () => void;
}) {
  const formatMoney=useMoney();
  const category = categories.find((entry) => entry.id === item.forecast.categoryId);
  const appliedLabel = item.forecast.kind === "expense" ? "Gastado" : item.forecast.kind === "income" ? "Cobrado" : "Apartado";
  const remainingLabel = item.forecast.kind === "income" ? "Por cobrar" : item.forecast.kind === "saving" ? "Por apartar" : "Queda";
  return (
    <button className="forecast-row" onClick={onClick}>
      <span className="movement-icon" style={{ color: category?.color, backgroundColor: `${category?.color ?? "#8190a5"}18` }}><CategoryIcon category={category} /></span>
      <span className="forecast-copy">
        <span><strong>{item.forecast.concept}</strong><b>{formatMoney(item.forecast.amountCents)}</b></span>
        <small>{appliedLabel}: {formatMoney(item.appliedCents)} · {remainingLabel}: {formatMoney(item.remainingCents)}</small>
        <i><em style={{ width: `${Math.min(100, item.progress)}%`, backgroundColor: category?.color }} /></i>
        {item.overrunCents > 0 && <small className="forecast-overrun">Superada en {formatMoney(item.overrunCents)}; el gasto extra sigue descontando.</small>}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}

function MovementsView({ data, month, onMonthChange, onAdd, onEdit, onCopy, apply }: {
  onCopy:(m:Movement)=>void;
  apply:(next:AppData,label:string)=>Promise<void>;
  data: AppData;
  month: string;
  onMonthChange: (month: string) => void;
  onAdd: () => void;
  onEdit: (movement: Movement) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "expense" | "income" | "saving" | "planned">("all");
  const formatMoney=useMoney();
  const {prefs,change}=useContext(Experience);
  const grouping=prefs.grouping;
  const setGrouping=(value:"date"|"category")=>change({grouping:value});
  const [sort,setSort]=useState("date");
  const [picked,pick]=useState<string[]|null>(null);
  const [amount,updateAmount]=useState("");
  const [target,setTarget]=useState(moveMonth(month,1));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  function toggle(id:string){pick(prev=>prev?.includes(id)?prev.filter(k=>k!==id):[...prev??[],id])}
  const visible = movementsForMonth(data.movements, month).filter((movement) => {
    const category = data.categories.find((item) => item.id === movement.categoryId);
    const matchesText = `${movement.concept} ${category?.name ?? ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter === "all" || (filter === "planned" ? movement.status === "planned" : movement.kind === filter);
    return matchesText && matchesFilter;
  });
  const ids=visible.filter(m=>picked?.includes(m.id)).map(m=>m.id);
  async function perform(action:"delete"|"amount"|"copy",chosen=ids){
    try{
      const next=selectedChanges(data,chosen,action,target,parseAmount(amount),new Date().toISOString());
      const rows=visible.filter(m=>chosen.includes(m.id));
      const title=action==="copy"?"Copiar como previsiones a "+monthLabel(target):action==="amount"?"Fijar "+formatMoney(parseAmount(amount))+" por movimiento":"Eliminar solo estas ocurrencias";
      if(!window.confirm(title+" · "+rows.length+" movimientos ("+rows.filter(m=>m.status==="confirmed").length+" reales)\n"+rows.slice(0,8).map(m=>m.concept).join(", ")+(rows.length>8?"…":"")))return;
      setBusy(true);await apply(next,title);pick(null);setError("");setTarget(moveMonth(month,1))
    }catch(err){setError(err instanceof Error?err.message:"No se pudo guardar")}finally{setBusy(false)}
  }
  const grouped = visible.reduce<Record<string, Movement[]>>((groups, movement) => {
    const groupKey = grouping === "date" ? movement.date : movement.categoryId;
    (groups[groupKey] ??= []).push(movement);
    return groups;
  }, {});
  for(const rows of Object.values(grouped))rows.sort((a,b)=>sort==="amount"?movementDisplayAmountCents(data.movements,b)-movementDisplayAmountCents(data.movements,a):sort==="concept"?a.concept.localeCompare(b.concept,"es"):b.date.localeCompare(a.date));
  const groupedEntries = Object.entries(grouped).sort(([first], [second]) => {
    if(sort==="amount")return grouped[second].reduce((n,m)=>n+movementDisplayAmountCents(data.movements,m),0)-grouped[first].reduce((n,m)=>n+movementDisplayAmountCents(data.movements,m),0);
    if(sort==="concept")return grouped[first][0].concept.localeCompare(grouped[second][0].concept,"es");
    if (grouping === "date") return second.localeCompare(first);
    const firstName = data.categories.find((category) => category.id === first)?.name ?? "Sin categoría";
    const secondName = data.categories.find((category) => category.id === second)?.name ?? "Sin categoría";
    return firstName.localeCompare(secondName, "es");
  });

  return (
    <div className="view-stack">
      <div className="page-intro"><span className="eyebrow">Registro manual</span><h1>Movimientos</h1><p>Todo lo que entra, sale o apartas para ahorrar.</p></div>
      <div className="sticky-filters">
      <MonthSwitcher month={month} onChange={onMonthChange} picker />
      <label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por concepto o categoría" /></label>
      <div className="filter-scroll">
        {([['all','Todos'],['expense','Gastos'],['income','Ingresos'],['saving','Ahorro'],['planned','Previstos']] as const).map(([value, label]) => (
          <button key={value} aria-pressed={filter===value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>
      </div>
      <div className="action-line"><select aria-label="Ordenar por" value={sort} onChange={e=>setSort(e.target.value)}><option value="date">Fecha</option><option value="amount">Importe ↓</option><option value="concept">Concepto A–Z</option></select>
      <button onClick={()=>pick(picked?null:[])}>{picked?"Cancelar":"Seleccionar"}</button>
      <button onClick={()=>{const keys=groupedEntries.map(([k])=>month+grouping+k);change({folded:keys.every(k=>prefs.folded.includes(k))?prefs.folded.filter(k=>!keys.includes(k)):[...new Set([...prefs.folded,...keys])]})}}>{groupedEntries.every(([k])=>prefs.folded.includes(month+grouping+k))?"Expandir todo":"Plegar todo"}</button></div>
      {picked&&<section className="section-card options"><strong>{ids.length} seleccionados visibles</strong>
      <button className="secondary-button" onClick={()=>pick(ids.length===visible.length?[]:visible.map(m=>m.id))}>{ids.length===visible.length?"Desmarcar":"Seleccionar visibles"}</button>
      <label className="field">Nuevo importe individual<input inputMode="decimal" value={amount} onChange={e=>updateAmount(e.target.value)}/></label>
      <button disabled={busy||!ids.length||prefs.privacy} className="secondary-button" onClick={()=>void perform("amount")}>Cambiar importe</button>
      <label className="field">Mes de destino<input type="month" value={target} onChange={e=>setTarget(e.target.value)}/></label>
      <button disabled={busy||!ids.length} className="secondary-button" onClick={()=>void perform("copy")}>Copiar como previsiones</button>
      <button disabled={busy||!ids.length} className="delete-button" onClick={()=>void perform("delete")}>Eliminar selección</button></section>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      <div className="movement-grouping">
        <span>Organizar por</span>
        <div role="group" aria-label="Organizar movimientos"><button type="button" className={grouping === "date" ? "active" : ""} onClick={() => setGrouping("date")}>Fecha</button><button type="button" className={grouping === "category" ? "active" : ""} onClick={() => setGrouping("category")}>Grupo</button></div>
      </div>
      {visible.length === 0 ? (
        <section className="empty-card slim"><div className="empty-icon"><Search size={25} /></div><h2>No hay movimientos</h2><p>Cambia el filtro o añade un movimiento para {monthLabel(month).toLowerCase()}.</p><button className="primary-button" onClick={onAdd}><Plus size={18} /> Añadir</button></section>
      ) : (
        <div className="dated-list">
          {groupedEntries.map(([groupKey, movements]) => {const key=month+grouping+groupKey;const folded=prefs.folded.includes(key);return (
            <section key={groupKey}>
              <h2><button className="group-head" aria-expanded={!folded} onClick={()=>change({folded:folded?prefs.folded.filter(x=>x!==key):[...prefs.folded,key]})}>{folded?"▸ ":"▾ "}{grouping === "date" ? dayLabel(groupKey) : data.categories.find((category) => category.id === groupKey)?.name ?? "Sin categoría"}<span>{formatMoney(movements.reduce((sum, movement) => {
                const amountCents = movementDisplayAmountCents(data.movements, movement);
                return sum + (movement.kind === "income" ? amountCents : -amountCents);
              }, 0))}</span></button></h2>
              {!folded&&<div className="movement-list">{movements.map(m=>{
                const row=<MovementRow movement={m} movements={data.movements} categories={data.categories} onClick={()=>picked?toggle(m.id):onEdit(m)}/>;
                return picked?<div key={m.id} className="picked"><input aria-label={"Seleccionar "+m.concept} type="checkbox" checked={picked.includes(m.id)} onChange={()=>toggle(m.id)}/>{row}</div>:<RowActions key={m.id} label={m.concept} edit={()=>onEdit(m)} copy={()=>onCopy(m)} remove={()=>void perform("delete",[m.id])}>{row}</RowActions>
              })}</div>}
            </section>
          )})}
        </div>
      )}
    </div>
  );
}

function MovementRow({ movement, movements, categories, onClick }: { movement: Movement; movements: Movement[]; categories: Category[]; onClick: () => void }) {
  const formatMoney=useMoney();
  const category = categories.find((item) => item.id === movement.categoryId);
  const sign = movement.kind === "income" ? "+" : "−";
  const usage = movement.status === "planned" ? forecastUsage(movements, movement) : null;
  const linkedForecast = movement.forecastId ? movements.find((item) => item.id === movement.forecastId) : undefined;
  const displayAmountCents = movementDisplayAmountCents(movements, movement);
  const displayAmount = displayAmountCents === 0 ? formatMoney(0) : `${sign}${formatMoney(displayAmountCents)}`;
  const appliedLabel = movement.kind === "expense" ? "Descontado" : movement.kind === "income" ? "Cobrado" : "Apartado";
  const relationshipLabel = movement.kind === "expense" ? "Descuenta de" : "Aplicado a";
  return (
    <button className="movement-row" onClick={onClick}>
      <span className="movement-icon" style={{ color: category?.color, backgroundColor: `${category?.color ?? "#8190a5"}18` }}><CategoryIcon category={category} /></span>
      <span className="movement-copy">
        <span className="movement-title">
          <strong>{movement.concept}</strong>
          <strong className={`movement-amount ${movement.kind}`}>{displayAmount}</strong>
        </span>
        <small className="movement-meta">
          <span>{category?.name ?? "Sin categoría"}</span>
          <em data-kind={usage?"planned":movement.kind}>{usage?usage.remainingCents===0?"✓ Completada":usage.appliedCents?"◐ Parcial":"◷ Pendiente":movement.kind==="expense"?"✓ Pagado":movement.kind==="income"?"✓ Recibido":"✓ Apartado"}</em>
          <time dateTime={movement.date}>{dayLabel(movement.date)}</time>
        </small>
        {usage && usage.appliedCents > 0 && <small className="movement-forecast-detail">Previsto {formatMoney(movement.amountCents)} · {appliedLabel.toLowerCase()} {formatMoney(usage.appliedCents)}{usage.overrunCents > 0 && ` · exceso de ${formatMoney(usage.overrunCents)}`}</small>}
        {linkedForecast && <small className="movement-forecast-detail">{relationshipLabel} «{linkedForecast.concept}»</small>}
      </span>
    </button>
  );
}

function AnalysisView({ data, month, onMonthChange, mounted, onInspect }: { data: AppData; month: string; onMonthChange: (month: string) => void; mounted: boolean; onInspect: (query: InsightQuery) => void }) {
  const formatMoney=useMoney();
  const [period, setPeriod] = useState<AnalysisPeriod>("month");
  const [savingCut, setSavingCut] = useState(15);
  const snapshot = snapshotWithCarryover(data.movements, data.closings, month);
  const projected = projectionWithCarryover(data.movements, data.closings, month);
  const previous = snapshotWithCarryover(data.movements, data.closings, moveMonth(month, -1));
  const categories = categoryBreakdown(data.movements, data.categories, month);
  const nonEssential = categories.filter((item) => !item.essential);
  const reducible = nonEssential.reduce((sum, item) => sum + item.value, 0);
  const opportunity = Math.round((reducible * savingCut) / 100);
  const year = Number(month.slice(0, 4));
  const series = useMemo(()=>annualSeries(data.movements, year),[data,year]);
  const projectionSeries = useMemo(()=>annualProjectionSeries(data.movements, data.closings, year),[data,year]);
  const cumulativeSeries = useMemo(()=>annualCumulativeProjectionSeries(data.movements, data.closings, year),[data,year]);
  const savingInsights = useMemo(()=>savingsAnalysis(data.movements, data.categories, month),[data,month]);
  const finalCumulative = cumulativeSeries[cumulativeSeries.length - 1];
  const yearTotals = series.reduce((totals, item) => ({ income: totals.income + item.ingresos, expense: totals.expense + item.gastos, saving: totals.saving + item.ahorro, result: totals.result + item.resultado }), { income: 0, expense: 0, saving: 0, result: 0 });
  const yearProjectionTotals = projectionSeries.reduce(
    (totals, item) => ({
      income: totals.income + item.ingresosPrevistos,
      expense: totals.expense + item.gastosPrevistos,
      saving: totals.saving + item.ahorroPrevisto,
      result: totals.result + item.resultadoPrevisto,
    }),
    { income: 0, expense: 0, saving: 0, result: 0 },
  );
  const forecastComparison = [
    { name: "Ingresos", real: snapshot.incomeCents / 100, cierre: projected.incomeCents / 100 },
    { name: "Gastos", real: snapshot.expenseCents / 100, cierre: projected.expenseCents / 100 },
    { name: "Ahorro", real: snapshot.savingCents / 100, cierre: projected.savingCents / 100 },
  ];
  const expenseChange = previous.expenseCents > 0 ? ((snapshot.expenseCents - previous.expenseCents) / previous.expenseCents) * 100 : 0;

  return (
    <div className="view-stack">
      <div className="page-intro"><span className="eyebrow">Entender para decidir</span><h1>Análisis</h1><p>Una lectura sencilla de tu mes y de todo el año.</p></div>
      <div className="segmented analysis-period"><button className={period === "month" ? "active" : ""} onClick={() => setPeriod("month")}>Mes</button><button className={period === "year" ? "active" : ""} onClick={() => setPeriod("year")}>Año</button><button className={period === "plan" ? "active" : ""} onClick={() => setPeriod("plan")}>12 meses</button></div>
      {period === "month" ? (
        <>
          <MonthSwitcher month={month} onChange={onMonthChange} />
          <div className="metric-grid triple">
            <MetricCard label="Gastos" value={formatMoney(snapshot.expenseCents)} foot={previous.expenseCents > 0 ? `${Math.abs(expenseChange).toFixed(0)}% ${expenseChange <= 0 ? "menos" : "más"} que el mes anterior` : "Sin comparación anterior"} tone={expenseChange <= 0 ? "good" : "warn"} />
            <MetricCard label="Ahorro real" value={savingInsights.actualSavings.ratePercent === null ? "—" : `${Math.round(savingInsights.actualSavings.ratePercent)}%`} foot={savingInsights.actualSavings.ratePercent === null ? "Añade ingresos para calcularlo" : `${formatMoney(savingInsights.actualSavings.savedCents)} después de gastos`} tone={savingInsights.actualSavings.savedCents >= 0 ? "good" : "warn"} />
            <MetricCard label="Cierre previsto" value={formatMoney(projected.resultCents)} foot={`Hoy tienes ${formatMoney(snapshot.resultCents)}`} tone={projected.resultCents >= 0 ? "good" : "warn"} />
          </div>
          <SavingsInsights analysis={savingInsights} month={month} onInspect={onInspect} />
          <BudgetCards data={data} month={month} onInspect={onInspect} />
          <section className="section-card chart-card">
            <div className="section-heading"><div><span className="eyebrow">Real + pendiente</span><h2>Cómo puede terminar el mes</h2></div></div>
            {mounted && <Chart variant={1115} rows={forecastComparison} />}
            <div className="chart-key"><span><i className="actual" />Realizado</span><span><i className="forecast" />Cierre estimado</span></div>
          </section>
          <section className="section-card chart-card">
            <div className="section-heading"><div><span className="eyebrow">Distribución</span><h2>¿Dónde se va el dinero?</h2></div></div>
            {categories.length === 0 ? <ChartEmpty /> : (
              <>
                <div className="donut-wrap">
                  <div className="donut-chart">
                    {mounted && <Chart variant={1124} rows={categories} />}
                    <div className="donut-center"><span>Total</span><strong>{formatMoney(snapshot.expenseCents)}</strong></div>
                  </div>
                  <div className="legend-list">{categories.slice(0, 5).map((item) => <div key={item.id}><i style={{ background: item.color }} /><span>{item.name}</span><strong>{snapshot.expenseCents > 0 ? Math.round((item.value / snapshot.expenseCents) * 100) : 0}%</strong></div>)}</div>
                </div>
              </>
            )}
          </section>
          <section className="saving-lab">
            <div className="saving-lab-icon"><PiggyBank size={24} /></div>
            <div className="saving-copy"><span className="eyebrow">Simulador sencillo</span><h2>Libera {formatMoney(opportunity)} al mes</h2><p>Reduciendo un {savingCut}% los gastos no esenciales{nonEssential[0] ? `, empezando por ${nonEssential[0].name.toLowerCase()}` : ""}.</p></div>
            <label><span>Ajuste</span><strong>{savingCut}%</strong><input type="range" min="5" max="35" step="5" value={savingCut} onChange={(event) => setSavingCut(Number(event.target.value))} /></label>
            <div className="year-impact"><span>En 12 meses podrías sumar</span><strong>{formatMoney(opportunity * 12)}</strong></div>
          </section>
        </>
      ) : period === "year" ? (
        <>
          <div className="year-heading"><button onClick={() => onMonthChange(`${year - 1}-${month.slice(5)}`)}><ArrowLeft size={18} /></button><strong>{year}</strong><button onClick={() => onMonthChange(`${year + 1}-${month.slice(5)}`)}><ArrowRight size={18} /></button></div>
          <div className="metric-grid triple">
            <MetricCard label="Resultado previsto" value={formatMoney(yearProjectionTotals.result * 100)} foot={`Real hasta hoy: ${formatMoney(yearTotals.result * 100)}`} tone={yearProjectionTotals.result >= 0 ? "good" : "warn"} />
            <MetricCard label="Ingresos previstos" value={formatMoney(yearProjectionTotals.income * 100)} foot={`Realizados: ${formatMoney(yearTotals.income * 100)}`} tone="good" />
            <MetricCard label="Gastos previstos" value={formatMoney(yearProjectionTotals.expense * 100)} foot={`Realizados: ${formatMoney(yearTotals.expense * 100)}`} tone="neutral" />
          </div>
          <section className="section-card chart-card annual-chart">
            <div className="section-heading"><div><span className="eyebrow">Real + previsto</span><h2>Evolución acumulada del año</h2></div><span className={`chart-result ${finalCumulative.disponibleAcumulado >= 0 ? "positive" : "negative"}`}>Final {formatMoney(finalCumulative.disponibleAcumulado * 100)}</span></div>
            {cumulativeSeries.every((item) => item.ingresosAcumulados === 0 && item.gastosAcumulados === 0) ? <ChartEmpty /> : mounted && (
              <Chart variant={1150} rows={cumulativeSeries} />
            )}
            <div className="chart-key"><span><i className="income" />Ingresos</span><span><i className="expense" />Gastos</span><span><i className="saving" />Disponible</span></div>
          </section>
          <section className="section-card chart-card annual-chart">
            <div className="section-heading"><div><span className="eyebrow">Plan anual</span><h2>Cierre estimado por mes</h2></div></div>
            {projectionSeries.every((item) => item.ingresosPrevistos === 0 && item.gastosPrevistos === 0 && item.ahorroPrevisto === 0) ? <ChartEmpty /> : mounted && (
              <Chart variant={1157} rows={projectionSeries} />
            )}
            <div className="chart-key"><span><i className="income" />Ingresos</span><span><i className="expense" />Gastos</span><span><i className="saving" />Ahorro</span></div>
          </section>
          <section className="section-card chart-card">
            <div className="section-heading"><div><span className="eyebrow">Real frente a plan</span><h2>Resultado mensual</h2></div></div>
            {mounted && <Chart variant={1163} rows={projectionSeries} />}
            <div className="chart-key"><span><i className="actual" />Realizado</span><span><i className="forecast" />Previsto</span></div>
          </section>
        </>
      ) : (
        <TwelveMonthPlanningView data={data} startMonth={month} onStartMonthChange={onMonthChange} mounted={mounted} />
      )}
    </div>
  );
}

function SavingsInsights({ analysis, month, onInspect }: { analysis: SavingsAnalysis; month: string; onInspect: (query: InsightQuery) => void }) {
  const formatMoney=useMoney();
  const { actualSavings, forecastComparisons, categoryTrends, recurringDiscretionary, repeatedForecastOverruns, expenseAverages } = analysis;

  return (
    <section className="section-card savings-insights">
      <div className="section-heading">
        <div><span className="eyebrow">Datos que explican cada consejo</span><h2>Análisis para ahorrar mejor</h2></div>
      </div>

      <div className="savings-summary-grid">
        <div className={`real-saving-card ${actualSavings.savedCents >= 0 ? "positive" : "negative"}`}>
          <span><PiggyBank size={18} /> Porcentaje real de ahorro</span>
          <strong>{actualSavings.ratePercent === null ? "No calculable" : `${Math.round(actualSavings.ratePercent)}%`}</strong>
          <p>{actualSavings.ratePercent === null
            ? "Registra algún ingreso para poder compararlo con los gastos reales."
            : `${formatMoney(actualSavings.incomeCents)} de ingresos − ${formatMoney(actualSavings.expenseCents)} de gastos = ${formatMoney(actualSavings.savedCents)}.`}</p>
        </div>
        <div className="average-comparison-card">
          <div><BarChart3 size={18} /><span><strong>Comparación con tu media</strong><small>Gasto real de {monthLabel(month, "short").toLowerCase()} frente a meses anteriores.</small></span></div>
          <div className="average-comparison-grid">
            {expenseAverages.map((average) => (
              <span key={average.months}>
                <small>Media {average.months} meses</small>
                <strong>{average.averageCents === null ? "—" : formatMoney(average.averageCents)}</strong>
                <em>{average.averageCents === null || average.differenceCents === null
                  ? "Sin histórico"
                  : average.differenceCents === 0
                    ? "Igual que la media"
                    : `${formatMoney(Math.abs(average.differenceCents))} ${average.differenceCents > 0 ? "más" : "menos"}${average.differencePercent === null ? "" : ` (${Math.abs(Math.round(average.differencePercent))}%)`}`}</em>
                {average.observedMonths > 0 && average.observedMonths < average.months && <b>Con {average.observedMonths} mes{average.observedMonths === 1 ? "" : "es"} disponible{average.observedMonths === 1 ? "" : "s"}</b>}
                <button className="text-button" aria-label={`Ver gastos de los últimos ${average.months} meses`} onClick={() => onInspect({ title: `Gastos de los últimos ${average.months} meses`, fromMonth: moveMonth(month, -average.months), toMonth: moveMonth(month, -1), kind: "expense", onlyConfirmed: true })}>Ver gastos</button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="saving-insight-group">
        <div className="saving-insight-heading"><span><Target size={18} /></span><div><strong>Previsto frente a gastado por concepto</strong><small>Solo cuenta los gastos que has asociado a cada previsión.</small></div></div>
        {forecastComparisons.length === 0 ? <p className="saving-insight-empty">No hay previsiones de gasto en este mes para comparar.</p> : (
          <div className="saving-insight-list">
            {forecastComparisons.slice(0, 5).map((item) => (
              <div className="forecast-analysis-row" key={item.key}>
                <div><strong>{item.concept}</strong><small>Previsto {formatMoney(item.plannedCents)} · Gastado {formatMoney(item.spentCents)}</small></div>
                <span className={item.varianceCents > 0 ? "negative" : item.spentCents > 0 ? "positive" : "neutral"}>
                  <strong>{item.spentCents === 0 ? "Sin ejecutar" : item.varianceCents > 0 ? `${formatMoney(item.varianceCents)} de exceso` : item.varianceCents < 0 ? `${formatMoney(Math.abs(item.varianceCents))} por debajo` : "Según lo previsto"}</strong>
                  <small>{Math.round(item.progressPercent)}% consumido</small>
                </span>
                <i><em className={item.varianceCents > 0 ? "over" : ""} style={{ width: `${Math.min(100, item.progressPercent)}%` }} /></i>
                <button className="text-button insight-link" onClick={() => onInspect({ title: item.concept, concept: item.concept, fromMonth: month, toMonth: month, kind: "expense", linkedOnly: true })}>Ver y ajustar <ChevronRight size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="saving-insight-group">
        <div className="saving-insight-heading"><span><TrendingUp size={18} /></span><div><strong>Categorías que llevan varios meses subiendo</strong><small>Señala únicamente subidas durante tres o más meses consecutivos.</small></div></div>
        {categoryTrends.length === 0 ? <p className="saving-insight-empty">No hay ninguna categoría con tres meses consecutivos de subida.</p> : (
          <div className="saving-insight-list">
            {categoryTrends.slice(0, 4).map((item) => (
              <div className="saving-signal-row" key={item.categoryId}>
                <i style={{ background: item.color }} />
                <span><strong>{item.name}</strong><small>{item.streakMonths} meses al alza: {formatMoney(item.startCents)} → {formatMoney(item.currentCents)}</small><em>Volver al nivel del mes anterior liberaría {formatMoney(item.currentCents - item.previousCents)}.</em><button className="text-button" onClick={() => onInspect({ title: item.name, categoryId: item.categoryId, fromMonth: moveMonth(month, -(item.streakMonths - 1)), toMonth: month, kind: "expense", onlyConfirmed: true })}>Ver movimientos <ChevronRight size={15} /></button></span>
                <b>+{Math.round(item.increasePercent)}%</b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="saving-insight-group">
        <div className="saving-insight-heading"><span><RefreshCw size={18} /></span><div><strong>Gastos prescindibles recurrentes</strong><small>Conceptos de categorías no esenciales presentes en tres o más meses.</small></div></div>
        {recurringDiscretionary.length === 0 ? <p className="saving-insight-empty">Todavía no hay gastos prescindibles repetidos durante al menos tres meses.</p> : (
          <div className="saving-insight-list">
            {recurringDiscretionary.slice(0, 4).map((item) => (
              <div className="saving-signal-row recurring" key={item.key}>
                <span><strong>{item.concept}</strong><small>{item.categoryName} · aparece en {item.activeMonths} de {item.windowMonths} meses</small><em>Reducirlo por completo liberaría unos {formatMoney(item.annualPotentialCents)} al año.</em><button className="text-button" onClick={() => onInspect({ title: item.concept, concept: item.concept, fromMonth: moveMonth(month, -(item.windowMonths - 1)), toMonth: month, kind: "expense", onlyConfirmed: true })}>Ver gastos <ChevronRight size={15} /></button></span>
                <b>{formatMoney(item.monthlyAverageCents)}<small>/mes</small></b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="saving-insight-group">
        <div className="saving-insight-heading"><span><TrendingDown size={18} /></span><div><strong>Previsiones que sueles sobrepasar</strong><small>Exige al menos dos excesos y que ocurran en la mitad de las ejecuciones.</small></div></div>
        {repeatedForecastOverruns.length === 0 ? <p className="saving-insight-empty">No hay conceptos que se superen habitualmente con suficiente histórico.</p> : (
          <div className="saving-insight-list">
            {repeatedForecastOverruns.slice(0, 4).map((item) => (
              <div className="saving-signal-row overrun" key={item.key}>
                <span><strong>{item.concept}</strong><small>Superada {item.overrunCount} de {item.executionCount} veces · previsión media {formatMoney(item.averagePlannedCents)}</small><em>El gasto real medio es {formatMoney(item.averageSpentCents)}; ajusta la previsión o reduce unos {formatMoney(item.averageOverrunCents)}.</em><button className="text-button" onClick={() => onInspect({ title: item.concept, concept: item.concept, fromMonth: moveMonth(month, -11), toMonth: month, kind: "expense", linkedOnly: true })}>Ver y ajustar <ChevronRight size={15} /></button></span>
                <b>+{formatMoney(item.averageOverrunCents)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function TwelveMonthPlanningView({ data, startMonth, onStartMonthChange, mounted }: {
  data: AppData;
  startMonth: string;
  onStartMonthChange: (month: string) => void;
  mounted: boolean;
}) {
  const formatMoney=useMoney();
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseMonth, setPurchaseMonth] = useState(() => moveMonth(startMonth, 2));
  const projection = useMemo(()=>twelveMonthProjection(data.movements, data.closings, startMonth),[data,startMonth]);
  const selectedPurchaseMonth = projection.some((item) => item.key === purchaseMonth) ? purchaseMonth : projection[2].key;
  const purchaseCents = parseAmount(purchaseAmount);
  const simulation = simulatePurchase(projection, startMonth, selectedPurchaseMonth, purchaseCents);
  const lowestMonth = projection.reduce((lowest, item) => item.endingBalanceCents < lowest.endingBalanceCents ? item : lowest);
  const finalMonth = projection[projection.length - 1];
  const provisionedTotalCents = projection.reduce((sum, item) => sum + item.provisionedExpenseCents, 0);
  const chartData = projection.map((item, index) => ({
    name: item.name,
    saldo: item.endingBalanceCents / 100,
    conCompra: simulation?.months[index].endingBalanceCents !== undefined ? simulation.months[index].endingBalanceCents / 100 : undefined,
  }));

  return (
    <div className="planning-stack">
      <div className="planning-start">
        <span>La planificación empieza en</span>
        <MonthSwitcher month={startMonth} onChange={onStartMonthChange} />
      </div>

      <div className="metric-grid triple">
        <MetricCard label="Saldo al terminar" value={formatMoney(finalMonth.endingBalanceCents)} foot={monthLabel(finalMonth.key)} tone={finalMonth.endingBalanceCents >= 0 ? "good" : "warn"} />
        <MetricCard label="Saldo más bajo" value={formatMoney(lowestMonth.endingBalanceCents)} foot={monthLabel(lowestMonth.key)} tone={lowestMonth.endingBalanceCents >= 0 ? "neutral" : "warn"} />
        <MetricCard label="Ya provisionado" value={formatMoney(provisionedTotalCents)} foot="Gastos cubiertos" tone="good" />
      </div>

      <section className="section-card chart-card planning-chart">
        <div className="section-heading"><div><span className="eyebrow">Visión de tesorería</span><h2>Saldo estimado mes a mes</h2></div><span className={`chart-result ${lowestMonth.endingBalanceCents >= 0 ? "positive" : "negative"}`}>Mínimo {lowestMonth.name}</span></div>
        {mounted && <Chart variant={1312} rows={chartData} simulation={!!simulation}/>}
        <div className="chart-key"><span><i className="forecast" />Saldo estimado</span>{simulation && <span><i className="expense" />Con la compra</span>}</div>
      </section>

      <section className="section-card purchase-simulator">
        <div className="simulator-heading"><span className="saving-lab-icon"><ShoppingBag size={22} /></span><div><span className="eyebrow">Simulador</span><h2>¿Qué ocurre si compro esto?</h2><p>Prueba un importe y un mes. No se guardará ningún movimiento.</p></div></div>
        <div className="simulator-fields">
          <label className="field"><span>Precio de la compra</span><div className="inline-money-input"><AmountInput value={purchaseAmount} onValueChange={setPurchaseAmount} /><b>€</b></div></label>
          <label className="field"><span>Mes de compra</span><select value={selectedPurchaseMonth} onChange={(event) => setPurchaseMonth(event.target.value)}>{projection.map((item) => <option key={item.key} value={item.key}>{monthLabel(item.key)}</option>)}</select></label>
        </div>
        {simulation ? (
          <div className="simulation-results" aria-live="polite">
            <div className="simulation-balance"><span>Saldo al terminar {simulation.targetMonth.name}</span><strong>{formatMoney(projection.find((item) => item.key === selectedPurchaseMonth)!.endingBalanceCents)} <ArrowRight size={17} /> <b>{formatMoney(simulation.targetMonth.endingBalanceCents)}</b></strong></div>
            <div className="simulation-result-grid">
              <span><small>Punto más bajo</small><strong>{formatMoney(simulation.lowestMonth.endingBalanceCents)}</strong><em>{monthLabel(simulation.lowestMonth.key)}</em></span>
              <span><small>Para llegar preparado</small><strong>{formatMoney(simulation.monthlyProvisionCents)} al mes</strong><em>{simulation.installmentCount > 0 ? `Durante ${simulation.installmentCount} mes${simulation.installmentCount === 1 ? "" : "es"}, hasta el mes anterior` : "Necesitarías tenerlo ya disponible"}</em></span>
            </div>
          </div>
        ) : <div className="simulation-empty"><Target size={21} /><span>Introduce un precio para ver su efecto y cuánto tendrías que apartar cada mes.</span></div>}
      </section>

      <section className="section-card timeline-card">
        <div className="section-heading"><div><span className="eyebrow">Próximos 12 meses</span><h2>Línea temporal</h2></div></div>
        <p className="timeline-explanation">El saldo final de cada mes pasa al siguiente. Los gastos provisionados son la parte del gasto ya cubierta con dinero apartado anteriormente.</p>
        <div className="plan-timeline">
          {projection.map((item) => (
            <article key={item.key} className={`plan-month ${item.key === lowestMonth.key ? "lowest" : ""}`}>
              <div className="timeline-rail"><i />{item.key !== finalMonth.key && <span />}</div>
              <div className="plan-month-content">
                <header><div><strong>{monthLabel(item.key)}</strong>{item.closed && <em>Cerrado</em>}{item.key === lowestMonth.key && <em className="low-badge"><TrendingDown size={12} /> Saldo más bajo</em>}</div><span><small>Saldo final</small><strong className={item.endingBalanceCents < 0 ? "negative" : ""}>{formatMoney(item.endingBalanceCents)}</strong></span></header>
                <div className="opening-balance"><span>Saldo inicial</span><strong>{formatMoney(item.openingBalanceCents)}</strong></div>
                <div className="plan-flow-grid">
                  <span className="income"><small>Ingresos previstos</small><strong>+{formatMoney(item.incomeCents)}</strong></span>
                  <span className="expense"><small>Gastos previstos</small><strong>−{formatMoney(item.expenseCents)}</strong></span>
                  <span className="saving"><small>Ahorro apartado</small><strong>−{formatMoney(item.savingCents)}</strong></span>
                  <span className="provision"><small>Gastos provisionados</small><strong>+{formatMoney(item.provisionedExpenseCents)}</strong></span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function MetricCard({ label, value, foot, tone }: { label: string; value: string; foot: string; tone: "good" | "warn" | "neutral" }) {
  return <div className={`metric-card ${tone}`}><span>{label}</span><strong>{value}</strong><small>{foot}</small></div>;
}

function AmountInput({ value, onValueChange, autoFocus = false }: {
  value: string;
  onValueChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoFocus={autoFocus}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      onBlur={() => { if (value.trim() && !(autoFocus && /[+-]\s*$/.test(value))) onValueChange(formatAmount(autoFocus ? calculateEntry(value) : parseAmount(value))); }}
      placeholder="0,00"
    />
  );
}

function ChartEmpty() {
  return <div className="chart-empty"><BarChart3 size={27} /><strong>Aún no hay datos suficientes</strong><span>Los gráficos aparecerán cuando registres movimientos.</span></div>;
}

function SettingsView({ data, cloud, onSave, onClear, onCloudConnect, onCloudVerify, onCloudSync, onCloudDisconnect, undo, onUndo, onRestore, onApply }: {
  data: AppData;
  cloud: CloudState;
  onSave: (settings: AppSettings) => void;
  onClear: () => void;
  onCloudConnect: (email: string) => Promise<void>;
  onCloudVerify: (email: string, code: string) => Promise<void>;
  onCloudSync: () => void;
  onCloudDisconnect: () => void;
  undo?: UndoRecord;
  onUndo: () => Promise<void>;
  onRestore: (data: AppData) => Promise<void>;
  onApply: (data: AppData, label: string) => Promise<void>;
}) {
  const [name, setName] = useState(data.settings.displayName);
  const [budget, setBudget] = useState(formatAmount(data.settings.monthlyBudgetCents));
  const [goal, setGoal] = useState(formatAmount(data.settings.monthlySavingGoalCents));
  const [email, setEmail] = useState(cloud.email ?? "");
  const [code, setCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const standalone = typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches;
  const cloudLabel = cloud.mode === "synced" ? "Sincronizado con Supabase" : cloud.mode === "syncing" ? "Sincronizando…" : cloud.mode === "offline" ? "Sin conexión · cambios guardados" : cloud.mode === "codeSent" ? "Introduce el código del correo" : cloud.mode === "error" ? "Requiere atención" : cloud.mode === "signedOut" ? "Conecta tus dispositivos" : "Guardados solo en este dispositivo";

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { setName(data.settings.displayName); setBudget(formatAmount(data.settings.monthlyBudgetCents)); setGoal(formatAmount(data.settings.monthlySavingGoalCents)); });
    return () => window.cancelAnimationFrame(frame);
  }, [data.settings.displayName, data.settings.monthlyBudgetCents, data.settings.monthlySavingGoalCents]);

  function requestCode() {
    const value = email.trim();
    if (!value || resendSeconds > 0) return;
    setResendSeconds(60);
    void onCloudConnect(value);
  }

  return (
    <div className="view-stack">
      <div className="page-intro"><span className="eyebrow">A tu medida</span><h1>Ajustes</h1><p>Configura tus objetivos y cómo quieres usar la aplicación.</p></div>
      <section className="section-card settings-card">
        <div className="section-heading"><div><span className="eyebrow">Preferencias</span><h2>Objetivos mensuales</h2></div></div>
        <label className="field"><span>Tu nombre</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre" /></label>
        <div className="field-pair">
          <label className="field"><span>Presupuesto de gasto</span><div className="money-input"><AmountInput value={budget} onValueChange={setBudget} /><b>€</b></div></label>
          <label className="field"><span>Objetivo de ahorro</span><div className="money-input"><AmountInput value={goal} onValueChange={setGoal} /><b>€</b></div></label>
        </div>
        <button className="primary-button full" onClick={() => onSave({ ...data.settings, displayName: name.trim() || "Usuario", monthlyBudgetCents: parseAmount(budget), monthlySavingGoalCents: parseAmount(goal), currency: "EUR", updatedAt: new Date().toISOString() })}>Guardar preferencias</button>
      </section>

      <PlanningSettings data={data} onSave={onSave} onApply={onApply} />
      <BackupSettings data={data} undo={undo} onUndo={onUndo} onRestore={onRestore} />

      <section className="section-card cloud-card">
        <div className="settings-row"><span className="settings-icon cloud">{cloud.mode === "offline" ? <WifiOff size={21} /> : <Cloud size={21} />}</span><div><strong>Datos y sincronización</strong><small>{cloudLabel}</small></div><span className={`connection-dot ${cloud.mode === "synced" ? "online" : cloud.mode === "syncing" ? "working" : ""}`} /></div>
        {cloud.mode === "disabled" ? (
          <p>Supabase no está configurado en esta versión. Tus datos continúan seguros en este dispositivo.</p>
        ) : cloud.mode === "signedOut" ? (
          <form className="cloud-connect" onSubmit={(event) => { event.preventDefault(); requestCode(); }}>
            <p>Introduce tu correo. Recibirás un código numérico para activar la sincronización sin salir de la aplicación.</p>
            <label className="field"><span>Correo electrónico</span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@email.com" required /></label>
            <button className="primary-button full" type="submit" disabled={resendSeconds > 0}>{resendSeconds > 0 ? `Espera ${resendSeconds} s` : "Enviar código seguro"}</button>
          </form>
        ) : cloud.mode === "codeSent" ? (
          <form className="cloud-connect code-form" onSubmit={(event) => { event.preventDefault(); if (cloud.email && code.length >= 6) { const value = code; setCode(""); void onCloudVerify(cloud.email, value); } }}>
            <div className="cloud-message"><Check size={19} /><span>Hemos enviado un código a <strong>{cloud.email}</strong>. Introdúcelo aquí para guardar la sesión en esta aplicación.</span></div>
            <label className="field"><span>Código recibido</span><input className="otp-input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="00000000" minLength={6} maxLength={10} required /></label>
            {cloud.message && <span className="cloud-error">{cloud.message}</span>}
            <button className="primary-button full" type="submit" disabled={code.length < 6}>Verificar y sincronizar</button>
            <button className="quiet-button full" type="button" disabled={resendSeconds > 0} onClick={requestCode}>{resendSeconds > 0 ? `Reenviar en ${resendSeconds} s` : "Reenviar código"}</button>
          </form>
        ) : (
          <div className="cloud-actions">
            <p>{cloud.mode === "offline" ? "Puedes seguir trabajando. Los cambios se subirán cuando vuelva la conexión." : `Tus movimientos están vinculados a ${cloud.email ?? "tu cuenta"}.`}</p>
            {cloud.mode === "error" && cloud.message && <span className="cloud-error">{cloud.message}</span>}
            <div><button className="secondary-button" onClick={onCloudSync} disabled={cloud.mode === "syncing"}><RefreshCw size={15} className={cloud.mode === "syncing" ? "spin" : ""} /> Sincronizar</button><button className="quiet-button" onClick={onCloudDisconnect}>Desconectar</button></div>
          </div>
        )}
      </section>

      <section className="section-card install-card">
        <div className="settings-row"><span className="settings-icon install"><Download size={21} /></span><div><strong>{standalone ? "Aplicación instalada" : "Instalar en el iPhone"}</strong><small>{standalone ? "La estás usando como una app" : "No necesitas App Store"}</small></div>{standalone && <Check size={20} className="green" />}</div>
        {!standalone && <ol><li>Abre esta página en <strong>Safari</strong>.</li><li>Pulsa <strong>Compartir</strong>.</li><li>Elige <strong>Añadir a pantalla de inicio</strong>.</li></ol>}
      </section>

      <section className="section-card data-card">
        <div className="section-heading"><div><span className="eyebrow">Privacidad</span><h2>Datos de la aplicación</h2></div></div>
        {!confirmClear ? <button className="danger-link" onClick={() => setConfirmClear(true)}>Borrar movimientos y cierres</button> : <div className="confirm-delete"><span>Se borrarán los movimientos y cierres y se pausarán las series. Descarga una copia antes. Podrás deshacerlo hasta el próximo cambio.</span><button onClick={() => { onClear(); setConfirmClear(false); }}>Sí, borrar</button><button onClick={() => setConfirmClear(false)}>Cancelar</button></div>}
      </section>
      <p className="version-note">Mi balance · PWA con sincronización segura</p>
    </div>
  );
}

function MovementSheet({ copyMode, movement, categories, movements, closings, selectedMonth, onClose, onSave, onCopy, onCreateFundingPlan, onDelete, onBulk, settings, quickTemplate, onFavorite }: {
  copyMode:boolean;
  movement: Movement | null;
  categories: Category[];
  movements: Movement[];
  closings: MonthlyClose[];
  selectedMonth: string;
  onClose: () => void;
  onSave: (movement: Movement, scope?: "one" | "future", repeatInterval?: number, again?:boolean) => Promise<void>;
  onCopy: (movements: Movement[]) => Promise<void>;
  onCreateFundingPlan: (movements: Movement[]) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onBulk: (movement: Movement, action: ConceptBulkAction, includeConfirmed: boolean, signature: string) => Promise<void>;
  settings: AppSettings;
  quickTemplate?: QuickTemplate;
  onFavorite: (template: QuickTemplate) => Promise<void>;
}) {
  const formatMoney=useMoney();
  const [manualCategory,setManualCategory]=useState(false);
  const initialKind = movement?.kind ?? quickTemplate?.kind ?? "expense";
  const initialDate = movement?.date ?? dateInputForMonth(selectedMonth);
  const initialCategoryId = movement?.categoryId ?? quickTemplate?.categoryId ?? categories.find((category) => category.kind === initialKind)?.id ?? "";
  const [kind, setKind] = useState<MovementKind>(initialKind);
  const [amount, setAmount] = useState(movement ? formatAmount(movement.amountCents) : quickTemplate ? formatAmount(quickTemplate.amountCents) : "");
  const [concept, setConcept] = useState(movement?.concept ?? quickTemplate?.concept ?? "");
  const [date, setDate] = useState(initialDate);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [planned, setPlanned] = useState(movement?.status === "planned");
  const [forecastId, setForecastId] = useState(movement?.forecastId ?? "");
  const [notes, setNotes] = useState(movement?.notes ?? "");
  const [copyOpen, setCopyOpen] = useState(copyMode);
  const [copyYear, setCopyYear] = useState(Number(moveMonth(initialDate.slice(0, 7), 1).slice(0, 4)));
  const [copyMonths, setCopyMonths] = useState<string[]>([]);
  const [fractionExpense, setFractionExpense] = useState(false);
  const [installments, setInstallments] = useState(6);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [repeatInterval, setRepeatInterval] = useState(0);
  const [editScope, setEditScope] = useState<"one" | "future">("one");
  const series = movement ? seriesForMovement(settings, movement) : undefined;
  const suggestions = [...new Map(movements.filter((m) => m.kind === kind && m.id !== movement?.id && conceptKey(m.concept).includes(conceptKey(concept))).map((m) => [conceptKey(m.concept), m])).values()].slice(0, 3);
  const availableCategories = categories.filter((category) => category.kind === kind);
  const availableForecasts = movements.filter(
    (item) => item.id !== movement?.id && item.status === "planned" && item.kind === kind && item.date.startsWith(date.slice(0, 7)),
  );
  const suggestedForecasts = availableForecasts.filter((m) => m.categoryId === categoryId || (concept.trim() && conceptKey(m.concept) === conceptKey(concept))).slice(0, 3);
  const currentUsage = movement?.status === "planned" ? forecastUsage(movements, movement) : null;
  const lockedForecast = Boolean(currentUsage && currentUsage.appliedCents > 0);
  const sourceMonth = date.slice(0, 7);
  const copyYearMonths = Array.from({ length: 12 }, (_, index) => `${copyYear}-${String(index + 1).padStart(2, "0")}`);
  const linkedForecast = availableForecasts.find((item) => item.id === forecastId);
  const isFundingTarget = movement?.fundingRole === "target" && Boolean(movement.fundingPlanId);
  const fractionAmountCents = calculateEntry(amount);
  const estimatedInstallmentCents = installments > 0 ? Math.ceil(fractionAmountCents / installments) : 0;
  const firstContributionMonth = date ? moveMonth(date.slice(0, 7), -installments) : selectedMonth;

  function selectKind(value: MovementKind) {
    if (lockedForecast) return;
    setKind(value);
    setCategoryId(categories.find((category) => category.kind === value)?.id ?? "");
    setForecastId("");
  }

  async function runAction(action: () => Promise<void>, rethrow = false) {
    if (saving) return;
    setSaving(true); setError("");
    try { await action(); } catch (e) { if (rethrow) throw e; setError(e instanceof Error ? e.message : "No se pudo guardar. Tus datos anteriores siguen intactos."); } finally { setSaving(false); }
  }

  async function submit(statusOverride?: "confirmed", again=false) {
    const amountCents = calculateEntry(amount);
    if (!concept.trim() || concept.trim().length > 160 || amountCents <= 0 || amountCents > 2147483647 || !date || !categoryId) {
      setError("Completa el importe, el concepto, la fecha y la categoría.");
      return;
    }
    const now = new Date().toISOString();
    const status = statusOverride ?? (planned ? "planned" : "confirmed");
    if (fractionExpense && movement === null) {
      await runAction(() => createFundingPlan(amountCents));
      return;
    }
    await runAction(() => onSave({
      id: movement?.id ?? crypto.randomUUID(),
      concept: concept.trim(),
      amountCents,
      date,
      categoryId,
      kind,
      status,
      forecastId: status === "confirmed" && availableForecasts.some((item) => item.id === forecastId) ? forecastId : undefined,
      fundingPlanId: movement?.fundingPlanId ?? linkedForecast?.fundingPlanId,
      fundingRole: movement?.fundingRole ?? (linkedForecast?.fundingRole === "contribution" ? "contribution" : undefined),
      fundingInstallments: movement?.fundingInstallments,
      notes: notes.trim(),
      createdAt: movement?.createdAt ?? now,
      updatedAt: movement ? now : now,
    }, editScope, repeatInterval,again));
  }

  async function createFundingPlan(amountCents: number) {
    if (kind !== "expense" || !planned || installments < 2 || installments > 120) {
      setError("El gasto fraccionado debe ser una previsión dividida entre 2 y 120 meses.");
      return;
    }
    const currentMonth = monthKey(new Date());
    if (firstContributionMonth < currentMonth) {
      setError("No hay suficientes meses hasta la fecha del gasto. Reduce las mensualidades o mueve el gasto a una fecha posterior.");
      return;
    }
    const planId = crypto.randomUUID();
    const now = new Date().getTime();
    const baseAmount = Math.floor(amountCents / installments);
    const remainder = amountCents - baseAmount * installments;
    const target: Movement = {
      id: crypto.randomUUID(), concept: concept.trim(), amountCents, date, categoryId, kind: "expense", status: "planned",
      fundingPlanId: planId, fundingRole: "target", fundingInstallments: installments, notes: notes.trim(),
      createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(),
    };
    const savingCategoryId = categories.find((category) => category.id === "goals")?.id
      ?? categories.find((category) => category.kind === "saving")?.id ?? "goals";
    const contributions = Array.from({ length: installments }, (_, index): Movement => {
      const contributionMonth = moveMonth(date.slice(0, 7), -(installments - index));
      const timestamp = new Date(now + index + 1).toISOString();
      return {
        id: crypto.randomUUID(),
        concept: `Ahorro para ${concept.trim()}`,
        amountCents: baseAmount + (index < remainder ? 1 : 0),
        date: dateForMonth(date, contributionMonth),
        categoryId: savingCategoryId,
        kind: "saving",
        status: "planned",
        fundingPlanId: planId,
        fundingRole: "contribution",
        notes: `Aportación ${index + 1} de ${installments} para ${concept.trim()}`,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    });
    await onCreateFundingPlan([target, ...contributions]);
  }

  function createCopies() {
    const amountCents = calculateEntry(amount);
    const targetMonths = copyMonths.filter((targetMonth) => targetMonth !== sourceMonth);
    if (!movement || !concept.trim() || amountCents <= 0 || !date || !categoryId) {
      setError("Completa el importe, el concepto, la fecha y la categoría antes de copiar.");
      return;
    }
    if (targetMonths.length === 0) {
      setError("Selecciona al menos un mes para crear la copia.");
      return;
    }
    const copies = targetMonths.sort().map((targetMonth, index) => {
      const timestamp = new Date(Date.now() + index).toISOString();
      return {
        id: crypto.randomUUID(),
        concept: concept.trim(),
        amountCents,
        date: dateForMonth(date, targetMonth),
        categoryId,
        kind,
        status: "planned" as const,
        notes: notes.trim(),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    });
    void runAction(() => onCopy(copies));
  }

  function toggleCopyMonth(targetMonth: string) {
    if (targetMonth === sourceMonth) return;
    setError("");
    setCopyMonths((selected) => selected.includes(targetMonth) ? selected.filter((month) => month !== targetMonth) : [...selected, targetMonth].sort());
  }

  function useQuarterlySchedule() {
    const months = Array.from({ length: 4 }, (_, index) => moveMonth(sourceMonth, (index + 1) * 3));
    setCopyMonths(months);
    setCopyYear(Number(months[0].slice(0, 4)));
    setError("");
  }

  function useAnnualSchedule() {
    const targetMonth = moveMonth(sourceMonth, 12);
    setCopyMonths([targetMonth]);
    setCopyYear(Number(targetMonth.slice(0, 4)));
    setError("");
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={movement ? "Editar movimiento" : "Nuevo movimiento"}>
        <div className="sheet-handle" />
        <div className="sheet-heading"><div><span className="eyebrow">{movement ? "Editar" : "Registro manual"}</span><h2>{movement ? "Movimiento" : "Nuevo movimiento"}</h2></div><button onClick={onClose} aria-label="Cerrar"><X size={22} /></button></div>
        <div className="kind-selector">
          {([['expense','Gasto'],['income','Ingreso'],['saving','Ahorro']] as const).map(([value, label]) => <button key={value} className={kind === value ? "active" : ""} onClick={() => selectKind(value)} disabled={lockedForecast}>{label}</button>)}
        </div>
        <label className="amount-field"><span>Importe</span><div><AmountInput autoFocus value={amount} onValueChange={setAmount} /><b>€</b></div></label>
        <div className="calculator"><button aria-label="Sumar" onMouseDown={e=>e.preventDefault()} onClick={()=>{setAmount(amount+" + ");document.querySelector<HTMLInputElement>(".amount-field input")?.focus()}}>＋</button><button aria-label="Restar" onMouseDown={e=>e.preventDefault()} onClick={()=>{setAmount(amount+" - ");document.querySelector<HTMLInputElement>(".amount-field input")?.focus()}}>−</button><span>{/[+-]/.test(amount)?formatMoney(calculateEntry(amount)):"Calculadora"}</span></div>
        <label className="field"><span>Concepto</span><input value={concept} onChange={(event) => {const value=event.target.value;setConcept(value);if(!movement&&!manualCategory){const match=movements.filter(m=>m.kind===kind&&conceptKey(m.concept)===conceptKey(value)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];if(match)setCategoryId(match.categoryId)}}} placeholder={kind === "expense" ? "Ej. Supermercado" : kind === "income" ? "Ej. Nómina" : "Ej. Fondo de emergencia"} /></label>
        {!movement && suggestions.length > 0 && <div className="concept-suggestions" aria-label="Conceptos recientes">{suggestions.map((m) => <button className="quiet-button" key={m.id} onClick={() => { setConcept(m.concept); setCategoryId(m.categoryId); if (!amount.trim()) setAmount(formatAmount(m.amountCents)); setForecastId(""); }}>{m.concept}</button>)}</div>}
        <div className="field-pair movement-date-category">
          <label className="field movement-date-field">
            <span>Fecha</span>
            <div className="movement-date-control">
              <span aria-hidden="true">{fullDateLabel(date)}</span>
              <CalendarDays aria-hidden="true" size={16} />
              <input className="movement-native-date" type="date" aria-label="Fecha" value={date} onChange={(event) => { if (series && event.target.value.slice(0, 7) !== initialDate.slice(0, 7)) { setError("Para mover esta ocurrencia a otro mes, omítela y crea una copia en el mes de destino."); return; } setDate(event.target.value); setForecastId(""); }} disabled={lockedForecast} />
            </div>
          </label>
          <label className="field"><span>Categoría</span><select value={categoryId} onChange={(event) => {setManualCategory(true);setCategoryId(event.target.value)}}>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        </div>
        <label className="toggle-row"><span><strong>Es una previsión</strong><small>Aún no se ha producido</small></span><input type="checkbox" checked={planned} onChange={(event) => { setPlanned(event.target.checked); if (event.target.checked) setForecastId(""); }} disabled={lockedForecast} /><i /></label>
        {!planned && suggestedForecasts.length > 0 && <div className="forecast-suggestions"><small>Previsiones relacionadas · elige si quieres descontarlo</small>{suggestedForecasts.map((m) => <button className={`secondary-button ${forecastId === m.id ? "selected" : ""}`} key={m.id} onClick={() => setForecastId(forecastId === m.id ? "" : m.id)}>{m.concept} · {formatMoney(forecastUsage(movements, m).remainingCents)} pendientes</button>)}</div>}
        {!planned && availableForecasts.length > 0 && (
          <label className="field forecast-link-field">
            <span>{kind === "expense" ? "Restar de una previsión" : "Aplicar a una previsión"}</span>
            <select value={forecastId} onChange={(event) => setForecastId(event.target.value)}>
              <option value="">No aplicar a ninguna</option>
              {availableForecasts.map((item) => {
                const usage = forecastUsage(movements, item);
                return <option key={item.id} value={item.id}>{item.concept} · quedan {formatMoney(usage.remainingCents)}</option>;
              })}
            </select>
            <small>El importe real consumirá la previsión; si la supera, el exceso seguirá contando.</small>
          </label>
        )}
        {lockedForecast && <p className="forecast-lock-note">Esta previsión ya tiene {formatMoney(currentUsage?.appliedCents ?? 0)} aplicado. Puedes ajustar su importe, pero no convertirla ni moverla de mes.</p>}
        <details className="advanced" open={copyMode||undefined}><summary>Opciones avanzadas</summary>        {series ? <div className="recurrence-panel"><strong>Serie: {series.concept}</strong><label className="field"><span>Aplicar estos cambios</span><select value={editScope} onChange={(e) => setEditScope(e.target.value as "one" | "future")}><option value="one">Solo este movimiento</option><option value="future">Este y las previsiones siguientes</option></select></label><small>Las siguientes cambian concepto, importe y categoría. No se modifican meses cerrados ni previsiones ya consumidas.</small></div> : !fractionExpense && !movement?.fundingPlanId && <div className="recurrence-panel"><label className="field"><span>Repetir como previsión</span><select value={[0, 1, 3, 12].includes(repeatInterval) ? repeatInterval : "custom"} onChange={(e) => setRepeatInterval(e.target.value === "custom" ? 2 : Number(e.target.value))}><option value={0}>No repetir</option><option value={1}>Cada mes</option><option value={3}>Cada trimestre</option><option value={12}>Cada año</option><option value="custom">Otro intervalo</option></select></label>{![0, 1, 3, 12].includes(repeatInterval) && <label className="field"><span>Cada cuántos meses</span><input type="number" inputMode="numeric" min={1} max={120} value={repeatInterval} onChange={(e) => setRepeatInterval(Math.min(120, Math.max(1, Number(e.target.value) || 1)))} /></label>}{repeatInterval > 0 && <small>Las próximas ocurrencias se crean como previsiones, nunca como gastos ya pagados.</small>}</div>}
        {kind === "expense" && movement === null && <label className="toggle-row funding-toggle"><span><strong>Ahorrar este gasto poco a poco</strong><small>Crea aportaciones mensuales antes de pagarlo</small></span><input type="checkbox" checked={fractionExpense} onChange={(event) => { setFractionExpense(event.target.checked); if (event.target.checked) { setPlanned(true); setForecastId(""); } }} /><i /></label>}
        {fractionExpense && movement === null && <div className="fraction-panel">
          <div className="fraction-heading"><span className="funding-goal-icon"><PiggyBank size={19} /></span><div><strong>Plan de ahorro para este gasto</strong><small>Las aportaciones terminan el mes anterior al pago.</small></div></div>
          <label className="field"><span>Número de mensualidades</span><input type="number" inputMode="numeric" min="2" max="120" value={installments} onChange={(event) => setInstallments(Math.max(2, Math.min(120, Number(event.target.value) || 2)))} /></label>
          <div className="fraction-summary"><span>Aportación aproximada<strong>{formatMoney(estimatedInstallmentCents)} al mes</strong></span><span>Primera aportación<strong>{monthLabel(firstContributionMonth, "short")}</strong></span></div>
        </div>}
        {isFundingTarget && <div className="funding-plan-note"><Target size={18} /><span>Este gasto está fraccionado en <strong>{movement?.fundingInstallments ?? 0} mensualidades</strong>. Las aportaciones asociadas aparecen como previsiones de ahorro.</span></div>}
        <label className="field"><span>Nota <em>opcional</em></span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Añade un detalle si te ayuda" rows={2} /></label>
        <button className="secondary-button full" disabled={saving || !concept.trim() || calculateEntry(amount) <= 0} onClick={() => void runAction(() => onFavorite({ id: crypto.randomUUID(), concept: concept.trim(), amountCents: calculateEntry(amount), categoryId, kind }))}><Sparkles size={17} /> Guardar como favorito</button>
        {movement && (
          <div className="copy-section">
            <button className="secondary-button full copy-toggle" type="button" aria-expanded={copyOpen} onClick={() => setCopyOpen((open) => !open)}><Copy size={17} /> Copiar a otros meses</button>
            {copyOpen && (
              <div className="copy-panel">
                <div className="copy-panel-heading">
                  <div><strong>Elige los meses</strong><span>Puedes combinar meses de distintos años.</span></div>
                  <b>{copyMonths.length}</b>
                </div>
                <div className="copy-presets" aria-label="Atajos de repetición"><button type="button" onClick={useQuarterlySchedule}>Trimestral</button><button type="button" onClick={useAnnualSchedule}>Anual</button><button type="button" onClick={() => setCopyMonths([])} disabled={copyMonths.length === 0}>Limpiar</button></div>
                <div className="copy-calendar-heading"><button type="button" onClick={() => setCopyYear((year) => year - 1)} aria-label="Año anterior"><ArrowLeft size={17} /></button><strong>{copyYear}</strong><button type="button" onClick={() => setCopyYear((year) => year + 1)} aria-label="Año siguiente"><ArrowRight size={17} /></button></div>
                <div className="copy-month-grid">
                  {copyYearMonths.map((targetMonth) => <button key={targetMonth} type="button" className={copyMonths.includes(targetMonth) ? "selected" : ""} disabled={targetMonth === sourceMonth} aria-pressed={copyMonths.includes(targetMonth)} onClick={() => toggleCopyMonth(targetMonth)}>{monthLabel(targetMonth, "short")}</button>)}
                </div>
                {copyMonths.length > 0 && <div className="copy-selected-months">{copyMonths.map((targetMonth) => <button key={targetMonth} type="button" onClick={() => toggleCopyMonth(targetMonth)} aria-label={`Quitar ${monthLabel(targetMonth)}`}>{monthLabel(targetMonth, "short")} {targetMonth.slice(0, 4)} <X size={12} /></button>)}</div>}
                <p>Las copias se crearán como previsiones manteniendo el día y el importe. Después podrás modificar cada una por separado.</p>
                <button className="secondary-button full" type="button" onClick={createCopies} disabled={copyMonths.length === 0}><Copy size={17} />{copyMonths.length === 1 ? "Crear 1 previsión" : `Crear ${copyMonths.length} previsiones`}</button>
              </div>
            )}
          </div>
        )}
        {movement && <ConceptBulkActions data={{ movements, categories, closings, settings }} movement={movement} month={selectedMonth} disabled={saving} onApply={(action, includeConfirmed, signature) => runAction(() => onBulk(movement, action, includeConfirmed, signature), true)} />}</details>
        {error&&<p role="alert" className="form-error">{error}</p>}
        {movement?.status === "planned" && <button className="secondary-button full convert-button" onClick={() => void submit("confirmed")} disabled={lockedForecast || saving}><Check size={17} /> Convertir en {kind === "expense" ? "gasto" : kind === "income" ? "ingreso" : "ahorro"} real</button>}
        {movement && <button className="delete-button" disabled={saving} onClick={() => window.confirm("¿Eliminar este movimiento"+(isFundingTarget?" y sus aportaciones":"")+"?") && void runAction(() => onDelete(movement.id))}><Trash2 size={17} /> {series ? "Omitir este movimiento de la serie" : "Eliminar movimiento"}</button>}
        <div className="save-strip">        <button className="primary-button full large" disabled={saving} onClick={() => void submit()}>{movement ? <Pencil size={18} /> : fractionExpense ? <PiggyBank size={18} /> : <Plus size={18} />}{saving ? "Guardando…" : movement ? "Guardar cambios" : fractionExpense ? `Crear plan de ${installments} meses` : "Añadir movimiento"}</button>
        {!movement&&!fractionExpense&&<button className="secondary-button full" disabled={saving} onClick={()=>void submit(undefined,true)}>Guardar y añadir otro</button>}</div>
      </section>
    </div>
  );
}

type CloseForecastDecision = {
  carry: boolean;
  targetMonth: string;
  amountCents: number;
  amountInput: string;
};

function CloseMonthSheet({ month, movements, categories, closings, existing, onClose, onSave, settings }: {
  month: string;
  movements: Movement[];
  categories: Category[];
  closings: MonthlyClose[];
  existing?: MonthlyClose;
  settings: AppSettings;
  onClose: () => void;
  onSave: (close: MonthlyClose, carryoverRequests?: ForecastCarryoverRequest[]) => void;
}) {
  const formatMoney=useMoney();
  const snapshot = existing?.snapshot ?? snapshotWithCarryover(movements, closings, month);
  const pending = forecastsForMonth(movements, month).filter((item) => item.remainingCents > 0);
  const pendingCents = pending.reduce((sum, item) => sum + item.remainingCents, 0);
  const nextMonth = moveMonth(month, 1);
  const legacyCloseWithoutCarryover = Boolean(existing && existing.snapshot.carriedForecasts === undefined);
  const canResolveCarryovers = !existing || legacyCloseWithoutCarryover;
  const destinationMonths = Array.from({ length: 36 }, (_, index) => moveMonth(nextMonth, index));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [decisions, setDecisions] = useState<Record<string, CloseForecastDecision>>(() => Object.fromEntries(
    pending.map((item) => [item.forecast.id, { carry: true, targetMonth: nextMonth, amountCents: item.remainingCents, amountInput: formatAmount(item.remainingCents) }]),
  ));
  const updateDecision = (forecastId: string, patch: Partial<CloseForecastDecision>) => {
    setDecisions((current) => ({
      ...current,
      [forecastId]: { ...current[forecastId], ...patch },
    }));
  };
  const carryoverRequests: ForecastCarryoverRequest[] = canResolveCarryovers
    ? pending.flatMap((item) => {
        const decision = decisions[item.forecast.id];
        if (!decision?.carry || decision.amountCents <= 0 || decision.targetMonth < nextMonth) return [];
        return [{
          sourceForecastId: item.forecast.id,
          targetMonth: decision.targetMonth,
          amountCents: Math.min(decision.amountCents, item.remainingCents),
        }];
      })
    : [];
  const selectedCarryoverCents = carryoverRequests.reduce((sum, request) => sum + request.amountCents, 0);
  const invalidDecision = canResolveCarryovers && pending.some((item) => {
    const decision = decisions[item.forecast.id];
    return decision?.carry && (decision.amountCents <= 0 || decision.amountCents > item.remainingCents || decision.targetMonth < nextMonth);
  });

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="sheet close-sheet" role="dialog" aria-modal="true" aria-label="Cerrar mes">
        <div className="sheet-handle" />
        <div className="sheet-heading"><div><span className="eyebrow">Fotografía mensual</span><h2>{monthLabel(month)}</h2></div><button onClick={onClose} aria-label="Cerrar"><X size={22} /></button></div>
        <div className="close-summary"><div><span>Ingresos</span><strong>{formatMoney(snapshot.incomeCents)}</strong></div><div><span>Gastos</span><strong>{formatMoney(snapshot.expenseCents)}</strong></div><div><span>Ahorro</span><strong>{formatMoney(snapshot.savingCents)}</strong></div>{(snapshot.openingBalanceCents ?? 0) !== 0 && <div className="opening"><span>Saldo inicial</span><strong>{formatMoney(snapshot.openingBalanceCents ?? 0)}</strong></div>}<div className="result"><span>Disponible para {monthLabel(nextMonth, "short")}</span><strong>{formatMoney(snapshot.resultCents)}</strong></div></div>
        <ClosingReview data={{ movements, categories, closings, settings }} month={month} />

        {canResolveCarryovers && pending.length > 0 && (
          <section className="close-assistant" aria-label="Decidir previsiones pendientes">
            <div className="close-assistant-heading">
              <div><span className="eyebrow">Paso 1 · Previsiones pendientes</span><h3>Decide qué quieres trasladar</h3></div>
              <b>{formatMoney(pendingCents)}</b>
            </div>
            <p>Por defecto se acumulan el mes siguiente. Puedes cambiar el mes, reducir el importe o no trasladarlo.</p>
            <div className="close-forecast-list">
              {pending.map((item) => {
                const decision = decisions[item.forecast.id];
                const category = categories.find((entry) => entry.id === item.forecast.categoryId);
                const destination = decision?.carry
                  ? findForecastCarryoverTarget(movements, item.forecast, decision.targetMonth)
                  : undefined;
                const amountCents = Math.min(decision?.amountCents ?? 0, item.remainingCents);
                return (
                  <article className={`close-forecast-item${decision?.carry ? " selected" : " skipped"}`} key={item.forecast.id}>
                    <div className="close-forecast-title">
                      <div><strong>{item.forecast.concept}</strong><span>{category?.name ?? "Sin categoría"} · Pendiente {formatMoney(item.remainingCents)}</span></div>
                      {item.appliedCents > 0 && <small>{formatMoney(item.appliedCents)} realizado</small>}
                    </div>
                    <div className="close-resolution-actions" role="group" aria-label={`Decisión para ${item.forecast.concept}`}>
                      <button type="button" className={decision?.carry ? "active" : ""} aria-pressed={decision?.carry} onClick={() => updateDecision(item.forecast.id, { carry: true })}>Trasladar</button>
                      <button type="button" className={!decision?.carry ? "active skip" : ""} aria-pressed={!decision?.carry} onClick={() => updateDecision(item.forecast.id, { carry: false })}>No trasladar</button>
                    </div>
                    {decision?.carry ? (
                      <>
                        <div className="close-destination-fields">
                          <label><span>Mes de destino</span><select value={decision.targetMonth} onChange={(event) => updateDecision(item.forecast.id, { targetMonth: event.target.value })}>{destinationMonths.map((targetMonth) => <option value={targetMonth} key={targetMonth}>{monthLabel(targetMonth)}</option>)}</select></label>
                          <label><span>Importe a trasladar</span><div className="close-money-input"><AmountInput value={decision.amountInput} onValueChange={(value) => updateDecision(item.forecast.id, { amountInput: value, amountCents: parseAmount(value) })} /><b>€</b></div></label>
                        </div>
                        <div className="close-destination-preview">
                          <ArrowRight size={15} />
                          <span>{destination ? `${formatMoney(destination.amountCents)} existentes + ${formatMoney(amountCents)} = ` : `Se creará en ${monthLabel(decision.targetMonth, "short").toLowerCase()} con `}<strong>{formatMoney((destination?.amountCents ?? 0) + amountCents)}</strong></span>
                        </div>
                      </>
                    ) : <div className="close-skip-note">Esta previsión quedará cerrada sin pasar a otro mes.</div>}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <div className="close-notes-heading"><span className="eyebrow">{canResolveCarryovers && pending.length > 0 ? "Paso 2" : "Notas"}</span><h3>Resumen del mes</h3></div>
        <label className="field"><span>¿Cómo ha ido el mes?</span><textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ej. Gasté más en ocio por las vacaciones, pero mantuve el objetivo de ahorro." /></label>
        <div className="snapshot-note"><ShieldCheck size={18} /><span>{canResolveCarryovers ? `${formatMoney(snapshot.resultCents)} quedarán como saldo inicial de ${monthLabel(nextMonth, "short").toLowerCase()}. ${carryoverRequests.length > 0 ? `Trasladarás ${formatMoney(selectedCarryoverCents)} en ${carryoverRequests.length} concepto${carryoverRequests.length === 1 ? "" : "s"}.` : "No trasladarás ninguna previsión pendiente."}` : "El cierre está guardado. Reabre el mes desde Inicio si necesitas modificar sus movimientos o sus traslados."}</span></div>
        <button className="primary-button full large" disabled={invalidDecision} onClick={() => onSave({ id: existing?.id ?? crypto.randomUUID(), month, closedAt: existing?.closedAt ?? new Date().toISOString(), notes: notes.trim(), snapshot }, canResolveCarryovers ? carryoverRequests : undefined)}><Check size={18} />{legacyCloseWithoutCarryover ? "Actualizar cierre con estas decisiones" : existing ? "Guardar nota" : "Guardar y cerrar el mes"}</button>
        {invalidDecision && <p className="close-validation">Revisa el mes y el importe que quieres trasladar.</p>}
      </section>
    </div>
  );
}

function LoadingState() {
  return <div className="loading-state"><div className="loading-logo"><AppLogo /></div><strong>Preparando tu balance…</strong></div>;
}
