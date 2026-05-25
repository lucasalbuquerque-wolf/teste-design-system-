'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { TrendingUp, TrendingDown, Zap, ArrowUpRight, MousePointerClick, BarChart3, Filter, X, Calendar, ChevronDown, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip as ReTooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Line } from 'recharts';
import { getFormatLabel } from '@/lib/format-labels';
import { cn } from '@/lib/utils';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';

/* ── Constants ── */
const MC = { clicks: '#3B82F6', impressions: '#3B82F6', ctr: '#A78BFA', position: '#F59E0B' };
const PERIODS = [
  { label: 'Últimos 7 dias', days: 7 },
  { label: 'Últimos 28 dias', days: 28 },
  { label: 'Últimos 3 meses', days: 90 },
  { label: 'Últimos 6 meses', days: 180 },
  { label: 'Últimos 12 meses', days: 365 },
  { label: 'Últimos 16 meses', days: 480 },
];
const DEVICE_LABELS: Record<string, string> = { DESKTOP: 'Computador', MOBILE: 'Celular', TABLET: 'Tablet' };
const COUNTRY_NAMES: Record<string, string> = {
  bra: 'Brasil', moz: 'Moçambique', ago: 'Angola', prt: 'Portugal',
  usa: 'Estados Unidos', esp: 'Espanha', arg: 'Argentina', col: 'Colômbia',
  mex: 'México', chl: 'Chile', per: 'Peru', ven: 'Venezuela', ury: 'Uruguai',
  pry: 'Paraguai', bol: 'Bolívia', ecu: 'Equador', deu: 'Alemanha',
  fra: 'França', gbr: 'Reino Unido', ita: 'Itália', chn: 'China',
  jpn: 'Japão', ind: 'Índia', can: 'Canadá', aus: 'Austrália',
};
const PERF_TABS = ['Consultas', 'Páginas', 'Países', 'Dispositivos', 'Datas'];
const PERF_DIM = ['query', 'page', 'country', 'device', 'date'];

interface GscRow { [key: string]: string | number; clicks: number; impressions: number; ctr: number; position: number }

export default function DashboardClient({ role }: { role: string }) {
  /* ── State ── */
  const [kpis, setKpis] = useState({ totalClicks: 0, totalImpressions: 0, avgCtr: 0, avgPosition: 0, prevClicks: 0, prevImpressions: 0 });
  const [timeSeries, setTimeSeries] = useState<{ date: string; clicks: number; impressions: number; ctr: number; position: number }[]>([]);
  const [prevTimeSeries, setPrevTimeSeries] = useState<typeof timeSeries>([]);
  const [pagePerformance, setPagePerformance] = useState<GscRow[]>([]);
  const [countryPerformance, setCountryPerformance] = useState<GscRow[]>([]);
  const [devicePerformance, setDevicePerformance] = useState<GscRow[]>([]);
  const [queryPerformance, setQueryPerformance] = useState<GscRow[]>([]);
  const [topArticle, setTopArticle] = useState<{ title: string; perf_clicks: number } | null>(null);
  const [strategy, setStrategy] = useState<{ title: string; slotsTotal: number; slotsDone: number } | null>(null);
  const [articleCount, setArticleCount] = useState(0);
  const [formatAgg, setFormatAgg] = useState<Record<string, { clicks: number; impressions: number }>>({});
  const [clusterAgg, setClusterAgg] = useState<Record<string, { clicks: number; impressions: number }>>({});
  const [decayAlerts, setDecayAlerts] = useState<{ id: string; severity: string; description: string; suggested_action: string }[]>([]);
  const [costs, setCosts] = useState({ totalCost: 0, byModel: {} as Record<string, number>, articleCount: 0 });
  const [loading, setLoading] = useState(true);

  /* ── Period ── */
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [datePickerTab, setDatePickerTab] = useState<'filter' | 'compare'>('filter');
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [compare, setCompare] = useState(false);
  const [pendingPeriod, setPendingPeriod] = useState({ idx: 1, custom: false, start: '', end: '', compare: false });

  /* ── Filters ── */
  const [showFilters, setShowFilters] = useState(false);
  const [fCountry, setFCountry] = useState('');
  const [fDevice, setFDevice] = useState('');

  /* ── Metrics + tabs ── */
  const [metrics, setMetrics] = useState({ clicks: true, impressions: true, ctr: false, position: false });
  const [tab, setTab] = useState('performance');
  const [perfTab, setPerfTab] = useState(0);
  const [perfSort, setPerfSort] = useState('clicks');
  const [perfOrder, setPerfOrder] = useState('desc');
  const [perfPage, setPerfPage] = useState(0);
  const ROWS_PER_PAGE = 10;

  const canSeeAll = role !== 'editor';

  /* ── Compute dates ── */
  const period = isCustom ? { start: customStart, end: customEnd } : (() => {
    const d = PERIODS[selectedPeriod].days;
    const e = new Date(); const s = new Date(); s.setDate(s.getDate() - d);
    return { start: s.toISOString().slice(0, 10), end: e.toISOString().slice(0, 10) };
  })();
  const periodLabel = isCustom ? `${customStart} — ${customEnd}` : PERIODS[selectedPeriod].label;

  /* ── Fetch dashboard ── */
  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ start: period.start, end: period.end });
    if (compare) params.set('compare', 'true');
    if (fCountry) params.set('country', fCountry);
    if (fDevice) params.set('device', fDevice);
    const res = await fetch(`/api/dashboard?${params}`);
    const d = await res.json();
    if (!d.error) {
      setKpis(d.kpis); setTimeSeries(d.timeSeries); setPrevTimeSeries(d.prevTimeSeries || []);
      setPagePerformance((d.pagePerformance || []).filter((r: GscRow) => r.page !== '__total__'));
      setCountryPerformance(d.countryPerformance || []);
      setDevicePerformance(d.devicePerformance || []);
      setQueryPerformance(d.queryPerformance || []);
      console.log('queryPerformance:', d.queryPerformance?.length, 'countryPerformance:', d.countryPerformance?.length, 'devicePerformance:', d.devicePerformance?.length);
      setTopArticle(d.topArticle); setStrategy(d.strategy);
      setArticleCount((d.articles || []).length);
      setFormatAgg(d.formatAgg || {}); setClusterAgg(d.clusterAgg || {});
      setDecayAlerts(d.decayAlerts || []); setCosts(d.costs || { totalCost: 0, byModel: {}, articleCount: 0 });
    }
    setLoading(false);
  }, [period.start, period.end, compare, fCountry, fDevice]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const pct = (c: number, p: number) => p > 0 ? Math.round((c - p) / p * 100) : 0;
  const clicksDelta = compare ? pct(kpis.totalClicks, kpis.prevClicks) : 0;
  const impDelta = compare ? pct(kpis.totalImpressions, kpis.prevImpressions) : 0;

  const chartData = useMemo(() => {
    if (!compare || !prevTimeSeries.length) return timeSeries;
    return timeSeries.map((d, i) => ({ ...d, prevClicks: prevTimeSeries[i]?.clicks ?? null, prevImpressions: prevTimeSeries[i]?.impressions ?? null }));
  }, [timeSeries, prevTimeSeries, compare]);

  function applyDatePicker() {
    if (pendingPeriod.custom) {
      setIsCustom(true); setCustomStart(pendingPeriod.start); setCustomEnd(pendingPeriod.end);
    } else {
      setIsCustom(false); setSelectedPeriod(pendingPeriod.idx);
    }
    setCompare(pendingPeriod.compare);
    setDatePickerOpen(false);
  }

  function togglePerfSort(col: string) {
    if (perfSort === col) setPerfOrder(o => o === 'desc' ? 'asc' : 'desc');
    else { setPerfSort(col); setPerfOrder('desc'); }
    setPerfPage(0);
  }

  const hasFilters = fCountry || fDevice;

  // Pick data source per sub-tab, sort, paginate
  const perfData = useMemo(() => {
    let raw: GscRow[];
    switch (perfTab) {
      case 0: raw = queryPerformance; console.log('queryPerformance length:', queryPerformance.length, queryPerformance[0]); break;
      case 1: raw = pagePerformance; break;
      case 2: raw = countryPerformance; break;
      case 3: raw = devicePerformance; break;
      case 4: raw = timeSeries.map(r => ({ ...r, date: r.date } as unknown as GscRow)); break;
      default: raw = [];
    }
    // Sort
    const sorted = [...raw].sort((a, b) => {
      const av = a[perfSort] ?? 0; const bv = b[perfSort] ?? 0;
      if (typeof av === 'string') return perfOrder === 'asc' ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
      return perfOrder === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
    return sorted;
  }, [perfTab, queryPerformance, pagePerformance, countryPerformance, devicePerformance, timeSeries, perfSort, perfOrder]);

  const perfTotal = perfData.length;
  const perfRows = perfData.slice(perfPage * ROWS_PER_PAGE, (perfPage + 1) * ROWS_PER_PAGE);
  const totalPerfPages = Math.ceil(perfTotal / ROWS_PER_PAGE);

  /* ── Loading skeleton ── */
  if (loading) return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger">
        {[1, 2, 3].map(i => (
          <Card key={i}>
            <CardContent className="p-6"><div className="skeleton h-4 w-24 mb-3" /><div className="skeleton h-10 w-36" /></CardContent>
          </Card>
        ))}
      </div>
      <Card><CardContent className="p-6"><div className="skeleton h-[280px]" /></CardContent></Card>
    </div>
  );

  const allTabs = [
    { id: 'performance', label: 'Performance' },
    { id: 'formats', label: 'Formatos & Clusters' },
    ...(canSeeAll ? [{ id: 'correlations', label: 'Correlações' }] : []),
    { id: 'decay', label: `Decay (${decayAlerts.length})` },
    ...(canSeeAll ? [{ id: 'ai-visibility', label: 'Visibilidade IA' }] : []),
    ...(canSeeAll ? [{ id: 'costs', label: 'Custos' }] : []),
  ];

  /* ── Tooltip style for charts ── */
  const tooltipStyle = { background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 11, fontFamily: 'DM Mono', color: 'var(--foreground)' };

  return (
    <div className="space-y-5">
      {/* ═══ DATE PICKER + FILTERS BAR ═══ */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        {/* Date picker */}
        <Popover open={datePickerOpen} onOpenChange={(open) => {
          setDatePickerOpen(open);
          if (open) setPendingPeriod({ idx: selectedPeriod, custom: isCustom, start: customStart, end: customEnd, compare });
        }}>
          <PopoverTrigger
            className="inline-flex items-center gap-2 rounded-full border border-input bg-transparent px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer">
              <Calendar size={13} className="text-primary" />
              {periodLabel}
              {compare && <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-4 bg-primary/15 text-primary border-0">vs anterior</Badge>}
              <ChevronDown size={12} />
          </PopoverTrigger>
          <PopoverContent className="w-[360px] p-0" align="start">
            {/* Tab headers */}
            <div className="flex border-b border-border">
              {(['filter', 'compare'] as const).map(t => (
                <button key={t} onClick={() => setDatePickerTab(t)}
                  className={cn(
                    'flex-1 py-2.5 text-[11px] font-medium text-center transition-colors border-b-2',
                    datePickerTab === t ? 'text-foreground border-primary' : 'text-muted-foreground border-transparent'
                  )}>
                  {t === 'filter' ? 'Período' : 'Comparar'}
                </button>
              ))}
            </div>

            <div className="p-4">
              {datePickerTab === 'filter' && (
                <div className="space-y-1">
                  {PERIODS.map((p, i) => (
                    <label key={i} className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors',
                      !pendingPeriod.custom && pendingPeriod.idx === i ? 'bg-primary/10' : 'hover:bg-muted'
                    )}>
                      <input type="radio" name="period" checked={!pendingPeriod.custom && pendingPeriod.idx === i}
                        onChange={() => setPendingPeriod(pp => ({ ...pp, idx: i, custom: false }))}
                        className="accent-[var(--primary)]" />
                      <span className="text-[12px] text-muted-foreground">{p.label}</span>
                    </label>
                  ))}
                  <label className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer',
                    pendingPeriod.custom ? 'bg-primary/10' : 'hover:bg-muted'
                  )}>
                    <input type="radio" name="period" checked={pendingPeriod.custom}
                      onChange={() => setPendingPeriod(pp => ({ ...pp, custom: true }))}
                      className="accent-[var(--primary)]" />
                    <span className="text-[12px] text-muted-foreground">Personalizado</span>
                  </label>
                  {pendingPeriod.custom && (
                    <div className="grid grid-cols-2 gap-2 mt-2 pl-7">
                      <input type="date" value={pendingPeriod.start} onChange={e => setPendingPeriod(pp => ({ ...pp, start: e.target.value }))}
                        className="px-2 py-1.5 rounded-lg text-[11px]" />
                      <input type="date" value={pendingPeriod.end} onChange={e => setPendingPeriod(pp => ({ ...pp, end: e.target.value }))}
                        className="px-2 py-1.5 rounded-lg text-[11px]" />
                    </div>
                  )}
                </div>
              )}
              {datePickerTab === 'compare' && (
                <div className="space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={pendingPeriod.compare} onChange={e => setPendingPeriod(pp => ({ ...pp, compare: e.target.checked }))}
                      className="w-4 h-4 rounded accent-[var(--primary)]" />
                    <span className="text-[12px] text-muted-foreground">Comparar com período anterior</span>
                  </label>
                  {pendingPeriod.compare && (
                    <p className="text-[11px] pl-6 text-muted-foreground">
                      O período anterior de mesmo tamanho será calculado automaticamente.
                    </p>
                  )}
                </div>
              )}
            </div>

            <Separator />
            <div className="flex justify-end gap-2 px-4 py-3">
              <Button variant="outline" size="sm" onClick={() => setDatePickerOpen(false)}>Cancelar</Button>
              <Button size="sm" onClick={applyDatePicker}>Aplicar</Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Filters toggle */}
        <Button variant={hasFilters ? 'secondary' : 'outline'} size="sm"
          className={cn('gap-1.5 rounded-full text-[11px]', hasFilters && 'bg-primary/15 text-primary border-primary/20')}
          onClick={() => setShowFilters(!showFilters)}>
          {showFilters ? <X size={11} /> : <Filter size={11} />}
          Filtros{hasFilters ? ` (${[fCountry, fDevice].filter(Boolean).length})` : ''}
        </Button>
      </div>

      {/* Filter bar */}
      {showFilters && (
        <Card className="animate-fade-in">
          <CardContent className="p-4 flex items-center gap-4 flex-wrap">
            <div>
              <label className="block text-[9px] font-mono uppercase mb-1 text-muted-foreground">País</label>
              <Select value={fCountry || 'all'} onValueChange={v => setFCountry(!v || v === 'all' ? '' : v)}>
                <SelectTrigger className="w-[140px] h-8 text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="BRA">Brasil</SelectItem>
                  <SelectItem value="USA">EUA</SelectItem>
                  <SelectItem value="PRT">Portugal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-[9px] font-mono uppercase mb-1 text-muted-foreground">Dispositivo</label>
              <Select value={fDevice || 'all'} onValueChange={v => setFDevice(!v || v === 'all' ? '' : v)}>
                <SelectTrigger className="w-[140px] h-8 text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="DESKTOP">Computador</SelectItem>
                  <SelectItem value="MOBILE">Celular</SelectItem>
                  <SelectItem value="TABLET">Tablet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" className="self-end text-primary text-[10px]"
                onClick={() => { setFCountry(''); setFDevice(''); }}>
                Limpar
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* ═══ 3 KPI HERO CARDS ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 stagger">
        {/* Clicks */}
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10">
              <MousePointerClick size={14} className="text-primary" />
            </div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Cliques</span>
          </div>
          <p className="text-[28px] font-extrabold leading-none text-foreground">{kpis.totalClicks.toLocaleString('pt-BR')}</p>
          {compare && kpis.prevClicks > 0 && (
            <div className={cn('flex items-center gap-1 mt-1.5 text-[10px] font-mono', clicksDelta >= 0 ? 'text-success' : 'text-destructive')}>
              {clicksDelta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{clicksDelta >= 0 ? '+' : ''}{clicksDelta}%
            </div>
          )}
        </div>

        {/* Articles in Cycle */}
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10">
              <Zap size={14} className="text-primary" />
            </div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Artigos no Ciclo</span>
          </div>
          <p className="text-[28px] font-extrabold leading-none text-foreground">
            {strategy ? `${strategy.slotsDone}/${strategy.slotsTotal}` : String(articleCount)}
          </p>
          <p className="text-[10px] mt-1.5 truncate text-muted-foreground">
            {strategy ? strategy.title : `artigo${articleCount !== 1 ? 's' : ''} criado${articleCount !== 1 ? 's' : ''}`}
          </p>
        </div>

        {/* Top Article */}
        <div className="glass-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10">
                <ArrowUpRight size={14} className="text-primary" />
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Top Artigo</span>
            </div>
            {topArticle ? (<>
              <p className="text-[13px] font-semibold truncate text-foreground">{topArticle.title}</p>
              <p className="text-[22px] font-extrabold mt-1 text-foreground">
                {topArticle.perf_clicks.toLocaleString('pt-BR')} <span className="text-[11px] font-normal text-muted-foreground">cliques</span>
              </p>
            </>) : (
              <p className="text-[13px] text-muted-foreground">Nenhum artigo com dados GSC</p>
            )}
        </div>
      </div>

      {/* ═══ 3 METRIC TOGGLES (Impressions, CTR, Position) ═══ */}
      <div className="grid grid-cols-3 gap-3">
        {([
          { key: 'impressions' as const, label: 'Impressões', val: kpis.totalImpressions.toLocaleString('pt-BR'), delta: impDelta, color: MC.impressions },
          { key: 'ctr' as const, label: 'CTR médio', val: `${kpis.avgCtr}%`, delta: 0, color: MC.ctr },
          { key: 'position' as const, label: 'Posição média', val: String(kpis.avgPosition), delta: 0, color: MC.position },
        ]).map(m => (
          <button key={m.key} onClick={() => setMetrics(p => ({ ...p, [m.key]: !p[m.key] }))}
            className={cn(
              'p-3 rounded-xl text-left transition-all border',
              metrics[m.key]
                ? 'bg-card border-border'
                : 'bg-transparent border-transparent opacity-40'
            )}>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
              <span className="text-[10px] font-mono uppercase text-muted-foreground">{m.label}</span>
            </div>
            <p className="text-[18px] font-bold text-foreground">{m.val}</p>
            {compare && m.delta !== 0 && (
              <span className={cn('text-[9px] font-mono', m.delta >= 0 ? 'text-success' : 'text-destructive')}>
                {m.delta >= 0 ? '+' : ''}{m.delta}%
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ═══ CHART ═══ */}
      <Card>
        <CardContent className="p-6">
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.35)', fontFamily: 'DM Mono' }} tickFormatter={v => { const d = new Date(v); return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`; }} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.35)', fontFamily: 'DM Mono' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.35)', fontFamily: 'DM Mono' }} />
                <ReTooltip contentStyle={tooltipStyle} />
                {metrics.clicks && <Area yAxisId="left" type="monotone" dataKey="clicks" stroke={MC.clicks} fill="url(#gC)" strokeWidth={2} />}
                {metrics.impressions && <Area yAxisId="right" type="monotone" dataKey="impressions" stroke={MC.impressions} fill="url(#gI)" strokeWidth={2} />}
                {metrics.ctr && <Line yAxisId="right" type="monotone" dataKey="ctr" stroke={MC.ctr} strokeWidth={2} dot={false} />}
                {metrics.position && <Line yAxisId="right" type="monotone" dataKey="position" stroke={MC.position} strokeWidth={2} dot={false} />}
                {compare && metrics.clicks && <Line yAxisId="left" type="monotone" dataKey="prevClicks" stroke={MC.clicks} strokeWidth={1.5} strokeDasharray="6 3" dot={false} opacity={0.4} />}
                {compare && metrics.impressions && <Line yAxisId="right" type="monotone" dataKey="prevImpressions" stroke={MC.impressions} strokeWidth={1.5} strokeDasharray="6 3" dot={false} opacity={0.4} />}
                <defs>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={MC.clicks} stopOpacity={0.08}/><stop offset="100%" stopColor={MC.clicks} stopOpacity={0}/></linearGradient>
                  <linearGradient id="gI" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={MC.impressions} stopOpacity={0.06}/><stop offset="100%" stopColor={MC.impressions} stopOpacity={0}/></linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* ═══ TABS ═══ */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-transparent gap-1 h-auto p-0">
          {allTabs.map(t => (
            <TabsTrigger key={t.id} value={t.id}
              className="rounded-full px-3 py-1.5 text-[11px] font-medium data-[state=active]:bg-secondary data-[state=active]:text-foreground text-muted-foreground">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── Performance ── */}
        <TabsContent value="performance" className="space-y-3 mt-3">
          {/* Sub-tabs */}
          <div className="flex gap-1">
            {PERF_TABS.map((t, i) => (
              <Button key={t} variant={perfTab === i ? 'secondary' : 'ghost'} size="sm"
                className="rounded-lg text-[10px] h-7 px-3"
                onClick={() => { setPerfTab(i); setPerfPage(0); }}>
                {t}
              </Button>
            ))}
          </div>

          {/* Table */}
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {[
                    { key: PERF_DIM[perfTab], label: ['CONSULTA', 'PÁGINA', 'PAÍS', 'DISPOSITIVO', 'DATA'][perfTab] },
                    { key: 'clicks', label: 'CLIQUES' },
                    { key: 'impressions', label: 'IMPRESSÕES' },
                    // CTR only for Consultas (0) and Páginas (1)
                    ...(perfTab <= 1 ? [{ key: 'ctr', label: 'CTR' }] : []),
                    // Position only for Consultas (0) and Páginas (1)
                    ...(perfTab <= 1 ? [{ key: perfTab === 1 ? 'avg_position' : 'position', label: 'POSIÇÃO' }] : []),
                  ].map(col => (
                    <TableHead key={col.key}
                      className={cn('cursor-pointer text-[10px] font-mono tracking-wider', col.key !== PERF_DIM[perfTab] && 'text-right')}
                      onClick={() => togglePerfSort(col.key)}>
                      <span className={cn('inline-flex items-center gap-1', perfSort === col.key ? 'text-foreground' : 'text-muted-foreground')}>
                        {col.label}
                        {perfSort === col.key && <ChevronDown size={10} className={perfOrder === 'asc' ? 'rotate-180' : ''} />}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {perfRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={perfTab <= 1 ? 5 : 3} className="py-16 text-center">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 bg-primary/10">
                        <BarChart3 size={20} className="text-primary" />
                      </div>
                      <p className="text-[13px] font-medium text-foreground">Nenhum dado</p>
                      <p className="text-[11px] mt-1 text-muted-foreground">Rode o sync do GSC</p>
                    </TableCell>
                  </TableRow>
                ) : perfRows.map((row, i) => {
                  const dim = PERF_DIM[perfTab];
                  let dimVal = String(row[dim] || '—');
                  if (dim === 'device') dimVal = DEVICE_LABELS[dimVal] || dimVal;
                  if (dim === 'country') dimVal = COUNTRY_NAMES[dimVal.toLowerCase()] || dimVal;
                  if (dim === 'page') dimVal = dimVal.replace(/^https?:\/\/[^/]+/, '');
                  const pos = perfTab === 1 ? Number(row.avg_position || 0) : Number(row.position || 0);
                  return (
                    <TableRow key={i}>
                      <TableCell className="truncate max-w-[400px] text-[11px] text-muted-foreground" title={dimVal}>{dimVal}</TableCell>
                      <TableCell className="text-right font-mono font-semibold text-[11px] text-primary">{Number(row.clicks).toLocaleString('pt-BR')}</TableCell>
                      <TableCell className="text-right font-mono text-[11px] text-foreground">{Number(row.impressions).toLocaleString('pt-BR')}</TableCell>
                      {perfTab <= 1 && (
                        <TableCell className="text-right font-mono text-[11px] text-muted-foreground">{row.ctr}%</TableCell>
                      )}
                      {perfTab <= 1 && (
                        <TableCell className={cn(
                          'text-right font-mono text-[11px]',
                          pos < 10 ? 'text-success' : pos > 30 ? 'text-destructive' : 'text-muted-foreground'
                        )}>{pos}</TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Pagination */}
            {perfTotal > ROWS_PER_PAGE && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-border">
                <span className="text-[10px] font-mono text-muted-foreground">
                  {perfPage * ROWS_PER_PAGE + 1}–{Math.min((perfPage + 1) * ROWS_PER_PAGE, perfTotal)} de {perfTotal}
                </span>
                <div className="flex gap-1">
                  <Button variant="outline" size="icon" className="w-7 h-7" disabled={perfPage === 0}
                    onClick={() => setPerfPage(p => Math.max(0, p - 1))}>
                    <ChevronLeft size={12} />
                  </Button>
                  <Button variant="outline" size="icon" className="w-7 h-7" disabled={perfPage >= totalPerfPages - 1}
                    onClick={() => setPerfPage(p => p + 1)}>
                    <ChevronRight size={12} />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* ── Formats & Clusters ── */}
        <TabsContent value="formats" className="mt-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-[13px]">Cliques por Formato</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={Object.entries(formatAgg).map(([k, v]) => ({ name: getFormatLabel(k), clicks: v.clicks }))} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis type="number" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.35)' }} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.55)' }} width={85} />
                      <ReTooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="clicks" fill={MC.clicks} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-[13px]">Cliques por Cluster</CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(clusterAgg).length > 0 ? (
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={Object.entries(clusterAgg).map(([k, v]) => ({ name: k, clicks: v.clicks }))} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis type="number" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.35)' }} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.55)' }} width={100} />
                        <ReTooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="clicks" fill={MC.impressions} radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-center py-12 text-[12px] text-muted-foreground">Nenhum cluster definido nos artigos</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Correlations ── */}
        {canSeeAll && (
          <TabsContent value="correlations" className="mt-3">
            <Card>
              <CardContent className="p-12 text-center">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 bg-primary/10">
                  <BarChart3 size={20} className="text-primary" />
                </div>
                <p className="text-[13px] font-medium text-foreground">Precisa de pelo menos 10 artigos publicados</p>
                <p className="text-[11px] mt-1 text-muted-foreground">Gere mais artigos pelo Editor para ver correlações formato x CTR, nota x posição</p>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── Decay ── */}
        <TabsContent value="decay" className="mt-3 space-y-2">
          {decayAlerts.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 bg-primary/10">
                  <Eye size={20} className="text-primary" />
                </div>
                <p className="text-[13px] font-medium text-foreground">
                  {timeSeries.length > 60 ? 'Nenhum content decay detectado' : 'Dados insuficientes'}
                </p>
                <p className="text-[11px] mt-1 text-muted-foreground">
                  {timeSeries.length > 60 ? 'Artigos publicados são monitorados automaticamente' : 'Precisa de 2+ meses de histórico do GSC'}
                </p>
              </CardContent>
            </Card>
          ) : decayAlerts.map(a => (
            <Card key={a.id} className={cn(
              'border-l-[3px]',
              a.severity === 'critical' || a.severity === 'high' ? 'border-l-destructive' : 'border-l-warning'
            )}>
              <CardContent className="p-4">
                <p className="text-[12px] text-foreground">{a.description}</p>
                {a.suggested_action && <p className="text-[11px] mt-1 text-primary">{a.suggested_action}</p>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* ── AI Visibility ── */}
        {canSeeAll && (
          <TabsContent value="ai-visibility" className="mt-3">
            <AiVisibilityTab role={role} />
          </TabsContent>
        )}

        {/* ── Costs ── */}
        {canSeeAll && (
          <TabsContent value="costs" className="mt-3 space-y-4">
            <div className="grid grid-cols-3 gap-4 stagger">
              <Card className="glass-card-glow">
                <CardContent className="p-6">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground">Gasto Total</span>
                  <p className="text-[28px] font-extrabold mt-1 text-foreground">${costs.totalCost.toFixed(2)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground">Gerações</span>
                  <p className="text-[28px] font-extrabold mt-1 text-foreground">{costs.articleCount}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground">Custo/Artigo</span>
                  <p className="text-[28px] font-extrabold mt-1 text-foreground">${costs.articleCount > 0 ? (costs.totalCost / costs.articleCount).toFixed(2) : '0.00'}</p>
                </CardContent>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-[13px]">Breakdown por Categoria</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {(() => {
                  // Categorize models
                  const categories: Record<string, { label: string; cost: number }> = {};
                  for (const [model, cost] of Object.entries(costs.byModel)) {
                    const m = model.toLowerCase();
                    let cat = 'Outros';
                    if (m.includes('opus')) cat = 'Geração de artigos';
                    else if (m.includes('sonnet')) cat = 'Avaliação e validação';
                    else if (m.includes('haiku')) cat = 'Visibilidade IA e parsing';
                    if (!categories[cat]) categories[cat] = { label: cat, cost: 0 };
                    categories[cat].cost += cost;
                  }
                  const items = Object.values(categories).sort((a, b) => b.cost - a.cost);
                  if (items.length === 0) return <p className="text-[11px] text-center py-4 text-muted-foreground">Nenhum gasto registrado</p>;
                  return (<>
                    {items.map(item => (
                      <div key={item.label} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                        <span className="text-[11px] text-muted-foreground">{item.label}</span>
                        <span className="text-[11px] font-mono font-bold text-foreground">${item.cost.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-3 mt-1">
                      <span className="text-[11px] font-semibold text-foreground">Total</span>
                      <span className="text-[13px] font-mono font-bold text-primary">${costs.totalCost.toFixed(2)}</span>
                    </div>
                  </>);
                })()}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-[13px]">Detalhe por Modelo</CardTitle>
              </CardHeader>
              <CardContent>
                {Object.entries(costs.byModel).map(([m, c]) => (
                  <div key={m} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <span className="text-[11px] font-mono text-muted-foreground">{m}</span>
                    <span className="text-[11px] font-mono font-bold text-foreground">${c.toFixed(2)}</span>
                  </div>
                ))}
                {Object.keys(costs.byModel).length === 0 && <p className="text-[11px] text-center py-4 text-muted-foreground">Nenhum gasto</p>}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

/* ── AI Visibility sub-component ── */
function AiVisibilityTab({ role }: { role: string }) {
  const [checks, setChecks] = useState<{ query: string; umbler_mentioned: boolean; competitors_mentioned: string[]; ai_name?: string; search_terms?: string[] }[]>([]);
  const [running, setRunning] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const canRun = role === 'admin';

  useEffect(() => {
    fetch('/api/ai-visibility').then(r => r.json()).then(d => {
      if (Array.isArray(d)) setChecks(d.map((c: Record<string, unknown>) => ({
        query: String(c.query || ''),
        umbler_mentioned: Boolean(c.umbler_mentioned),
        competitors_mentioned: (c.competitors_mentioned as string[]) || [],
        ai_name: (c.results as Record<string, unknown>)?.ai_name as string || 'Claude',
        search_terms: (c.results as Record<string, unknown>)?.search_terms as string[] || [],
      })));
      setLoaded(true);
    });
  }, []);

  async function runCheck() {
    setRunning(true);
    const res = await fetch('/api/ai-visibility', { method: 'POST' });
    const d = await res.json();
    if (Array.isArray(d)) setChecks(d.map((c: Record<string, unknown>) => ({
      query: String(c.query || ''),
      umbler_mentioned: Boolean(c.umbler_mentioned),
      competitors_mentioned: (c.competitors_mentioned as string[]) || [],
    })));
    setRunning(false);
  }

  if (!loaded) return <p className="text-sm text-muted-foreground">Carregando...</p>;

  return (
    <div className="space-y-3">
      {canRun && (
        <Button onClick={runCheck} disabled={running} size="sm">
          {running ? 'Rodando 10 queries...' : 'Rodar Check de Visibilidade'}
        </Button>
      )}
      {checks.length === 0 ? (
        <Card><CardContent className="py-12 text-center">
          <Eye className="w-8 h-8 mx-auto mb-2 text-primary" />
          <p className="text-sm font-medium text-foreground">{canRun ? 'Clique acima para rodar o check' : 'Nenhum check realizado'}</p>
        </CardContent></Card>
      ) : checks.map((c, i) => (
        <Card key={i} className={c.umbler_mentioned ? 'border-l-2 border-l-green-500' : 'border-l-2 border-l-red-500'}>
          <CardContent className="p-4">
            <p className="text-sm font-medium text-foreground">{c.query}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="outline" className="text-[9px]">{c.ai_name || 'Claude'}</Badge>
              <Badge variant={c.umbler_mentioned ? 'default' : 'destructive'} className="text-[9px]">
                {c.umbler_mentioned ? 'Mencionada' : 'Não mencionada'}
              </Badge>
              {c.competitors_mentioned.slice(0, 3).map((comp, j) => (
                <span key={j} className="text-[9px] text-muted-foreground">{comp}</span>
              ))}
              {(c.search_terms || []).map((term, j) => (
                <Badge key={`t${j}`} variant="secondary" className="text-[8px]">{term}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
