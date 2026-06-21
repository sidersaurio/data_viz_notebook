import { useState, useMemo, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetEdaOverview,
  useGetEdaRecords,
  useGetEdaBySteelType,
  useGetEdaEnergyYieldTrend,
  useGetEdaCorrelations,
  getGetEdaOverviewQueryKey,
  getGetEdaRecordsQueryKey,
  getGetEdaBySteelTypeQueryKey,
  getGetEdaEnergyYieldTrendQueryKey,
  getGetEdaCorrelationsQueryKey,
} from "@workspace/api-client-react";
import type { FurnaceRun, GetEdaRecordsParams } from "@workspace/api-client-react";
import { type ColumnDef, type SortingState } from "@tanstack/react-table";
import { CSVLink } from "react-csv";
import { RefreshCw, Sun, Moon, Download, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/DataTable";
import { formatNumber, formatPercent, normalizeShift, CHART_COLORS, CHART_COLOR_LIST } from "@/lib/formatters";
import {
  BarChart, Bar, ScatterChart, Scatter, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ZAxis
} from "recharts";

const DATA_SOURCES = ["EAF Process DB (Rendimento Metálico)"];

export default function Explorer() {
  const queryClient = useQueryClient();
  const [isDark, setIsDark] = useState(false);
  
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Filters
  const [search, setSearch] = useState("");
  const [steelType, setSteelType] = useState("");
  const [shift, setShift] = useState("");
  const [furnaceState, setFurnaceState] = useState("");
  const [minYield, setMinYield] = useState("");
  const [maxYield, setMaxYield] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [sorting, setSorting] = useState<SortingState>([]);
  
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Fetch Params
  const recordsParams: GetEdaRecordsParams = useMemo(() => ({
    page,
    pageSize,
    search: debouncedSearch || undefined,
    steelType: steelType || undefined,
    shift: shift || undefined,
    furnaceState: furnaceState || undefined,
    minYield: minYield ? Number(minYield) : undefined,
    maxYield: maxYield ? Number(maxYield) : undefined,
  }), [page, pageSize, debouncedSearch, steelType, shift, furnaceState, minYield, maxYield]);

  // Reset page to 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, steelType, shift, furnaceState, minYield, maxYield]);

  // Queries
  const overviewQ = useGetEdaOverview({ query: { queryKey: getGetEdaOverviewQueryKey() } });
  const recordsQ = useGetEdaRecords(recordsParams, { query: { queryKey: getGetEdaRecordsQueryKey(recordsParams), keepPreviousData: true } });
  const steelTypeQ = useGetEdaBySteelType({ query: { queryKey: getGetEdaBySteelTypeQueryKey() } });
  const trendQ = useGetEdaEnergyYieldTrend({ query: { queryKey: getGetEdaEnergyYieldTrendQueryKey() } });
  const corrQ = useGetEdaCorrelations({ query: { queryKey: getGetEdaCorrelationsQueryKey() } });

  const loadingAny = overviewQ.isLoading || recordsQ.isLoading || steelTypeQ.isLoading || trendQ.isLoading || corrQ.isLoading;
  const fetchingAny = overviewQ.isFetching || recordsQ.isFetching || steelTypeQ.isFetching || trendQ.isFetching || corrQ.isFetching;

  // Refresh
  const [isSpinning, setIsSpinning] = useState(false);
  const handleRefresh = async () => {
    setIsSpinning(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetEdaOverviewQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetEdaRecordsQueryKey(recordsParams) }),
      queryClient.invalidateQueries({ queryKey: getGetEdaBySteelTypeQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetEdaEnergyYieldTrendQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetEdaCorrelationsQueryKey() })
    ]);
    setTimeout(() => setIsSpinning(false), 600);
  };

  const lastRefreshed = overviewQ.dataUpdatedAt
    ? (() => {
        const d = new Date(overviewQ.dataUpdatedAt);
        const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
        const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        return `${time} on ${date}`;
      })()
    : null;

  // Columns for Table
  const columns = useMemo<ColumnDef<FurnaceRun>[]>(() => [
    { accessorKey: "corrida_id", header: "Run ID", cell: ({ row }) => <span className="font-mono">{row.original.corrida_id}</span> },
    { accessorKey: "tipo_aco", header: "Steel Type" },
    { accessorKey: "turno", header: "Shift", cell: ({ row }) => normalizeShift(row.original.turno) },
    { accessorKey: "estado_forno", header: "State" },
    { accessorKey: "energia_kwh_t", header: "Energy (kWh/t)", cell: ({ row }) => formatNumber(row.original.energia_kwh_t) },
    { accessorKey: "tap_to_tap_min", header: "Tap-to-Tap (min)", cell: ({ row }) => formatNumber(row.original.tap_to_tap_min) },
    { accessorKey: "temp_vazamento_c", header: "Temp (°C)", cell: ({ row }) => formatNumber(row.original.temp_vazamento_c) },
    { accessorKey: "rendimento_pct", header: "Yield (%)", cell: ({ row }) => (
      <span className="font-bold text-primary">{formatNumber(row.original.rendimento_pct, 2)}%</span>
    ) },
  ], []);

  // Format data for Recharts
  const topCorrelations = useMemo(() => {
    if (!corrQ.data) return [];
    return [...corrQ.data].sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation)).slice(0, 10);
  }, [corrQ.data]);

  const uniqueSteelTypes = overviewQ.data?.steelTypes || [];
  const uniqueShifts = overviewQ.data?.shifts || [];
  const uniqueStates = overviewQ.data?.furnaceStates || [];

  const scatterColors: Record<string, string> = {};
  uniqueSteelTypes.forEach((type, i) => {
    scatterColors[type] = CHART_COLOR_LIST[i % CHART_COLOR_LIST.length];
  });

  const gridColor = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
  const tickColor = isDark ? "#888" : "#666";

  function CustomTooltip({ active, payload, label }: any) {
    if (!active || !payload || payload.length === 0) return null;
    return (
      <div className="bg-popover border border-border p-3 rounded-md shadow-md text-xs">
        <div className="font-bold mb-1">{label}</div>
        {payload.map((entry: any, i: number) => (
          <div key={i} className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-mono font-medium">{typeof entry.value === 'number' ? formatNumber(entry.value, 3) : entry.value}</span>
          </div>
        ))}
      </div>
    );
  }

  function ScatterTooltip({ active, payload }: any) {
    if (!active || !payload || payload.length === 0) return null;
    const data = payload[0].payload;
    return (
      <div className="bg-popover border border-border p-3 rounded-md shadow-md text-xs">
        <div className="font-bold mb-1 font-mono">{data.corrida_id}</div>
        <div className="text-muted-foreground">{data.tipo_aco}</div>
        <div className="mt-2 flex flex-col gap-1">
          <div><span className="text-muted-foreground">Energy: </span><span className="font-mono">{formatNumber(data.x)}</span> kWh/t</div>
          <div><span className="text-muted-foreground">Yield: </span><span className="font-mono text-primary font-bold">{formatNumber(data.y)}%</span></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 lg:p-8 font-sans selection:bg-primary/20">
      <div className="max-w-[1600px] mx-auto space-y-6">

        {/* HEADER */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Rendimento Metálico EDA</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-sm font-medium text-muted-foreground">1,300 furnace runs · EAF steelmaking</span>
            </div>
            
            <div className="flex items-center gap-2 mt-3">
              <span className="text-xs text-muted-foreground">Data Sources:</span>
              {DATA_SOURCES.map(s => (
                <span key={s} className="text-[11px] font-mono font-semibold bg-muted text-muted-foreground px-2 py-0.5 rounded-sm print:!bg-gray-200 print:!text-gray-800">
                  {s}
                </span>
              ))}
            </div>
            {lastRefreshed && <p className="text-[11px] font-mono text-muted-foreground mt-2 opacity-60">Last sync: {lastRefreshed}</p>}
          </div>

          <div className="flex items-center gap-2 pt-2 print:hidden">
            <button
              onClick={handleRefresh}
              disabled={fetchingAny}
              className="flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-medium bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSpinning ? "animate-spin" : ""}`} />
              Refresh
            </button>
            
            <button
              onClick={() => window.print()}
              className="flex items-center justify-center w-8 h-8 rounded-md bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
              title="Export as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsDark(d => !d)}
              className="flex items-center justify-center w-8 h-8 rounded-md bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
              title="Toggle Dark Mode"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card">
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Total Runs</p>
              {overviewQ.isLoading ? <Skeleton className="h-8 w-24" /> : (
                <p className="text-3xl font-bold font-mono text-foreground">{formatNumber(overviewQ.data?.totalRecords, 0)}</p>
              )}
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Avg Yield</p>
              {overviewQ.isLoading ? <Skeleton className="h-8 w-24" /> : (
                <p className="text-3xl font-bold font-mono text-primary">{formatNumber(overviewQ.data?.avgYield, 2)}<span className="text-lg text-primary/60 ml-1">%</span></p>
              )}
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Avg Energy</p>
              {overviewQ.isLoading ? <Skeleton className="h-8 w-24" /> : (
                <p className="text-3xl font-bold font-mono text-foreground">{formatNumber(overviewQ.data?.avgEnergy, 0)}<span className="text-sm text-muted-foreground ml-1 font-sans font-normal tracking-normal lowercase">kWh/t</span></p>
              )}
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Avg Tap-to-Tap</p>
              {overviewQ.isLoading ? <Skeleton className="h-8 w-24" /> : (
                <p className="text-3xl font-bold font-mono text-foreground">{formatNumber(overviewQ.data?.avgTapToTap, 0)}<span className="text-sm text-muted-foreground ml-1 font-sans font-normal lowercase tracking-normal">min</span></p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* SIDEBAR & CONTENT */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          
          {/* Filters Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="sticky top-6">
              <CardHeader className="p-4 pb-0 border-b border-border/50">
                <CardTitle className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">Parameters</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-5">
                
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground uppercase tracking-wider">Search ID</label>
                  <Input 
                    placeholder="COR261..." 
                    value={search} 
                    onChange={e => setSearch(e.target.value)} 
                    className="h-8 text-sm font-mono bg-background"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground uppercase tracking-wider">Steel Type</label>
                  <select 
                    value={steelType} 
                    onChange={e => setSteelType(e.target.value)}
                    className="w-full h-8 text-sm bg-background border border-input rounded-md px-2 focus:ring-1 focus:ring-primary outline-none"
                  >
                    <option value="">All Types</option>
                    {uniqueSteelTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground uppercase tracking-wider">Shift</label>
                  <select 
                    value={shift} 
                    onChange={e => setShift(e.target.value)}
                    className="w-full h-8 text-sm bg-background border border-input rounded-md px-2 focus:ring-1 focus:ring-primary outline-none"
                  >
                    <option value="">All Shifts</option>
                    {uniqueShifts.map(s => <option key={s} value={s}>{normalizeShift(s)}</option>)}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground uppercase tracking-wider">Furnace State</label>
                  <select 
                    value={furnaceState} 
                    onChange={e => setFurnaceState(e.target.value)}
                    className="w-full h-8 text-sm bg-background border border-input rounded-md px-2 focus:ring-1 focus:ring-primary outline-none"
                  >
                    <option value="">All States</option>
                    {uniqueStates.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground uppercase tracking-wider">Yield Range (%)</label>
                  <div className="flex items-center gap-2">
                    <Input 
                      type="number" placeholder="Min" 
                      value={minYield} onChange={e => setMinYield(e.target.value)} 
                      className="h-8 text-sm font-mono bg-background"
                    />
                    <span className="text-muted-foreground text-xs">-</span>
                    <Input 
                      type="number" placeholder="Max" 
                      value={maxYield} onChange={e => setMaxYield(e.target.value)} 
                      className="h-8 text-sm font-mono bg-background"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <Button 
                    variant="outline" 
                    className="w-full h-8 text-xs bg-muted hover:bg-muted/80 text-muted-foreground border-transparent"
                    onClick={() => {
                      setSearch(""); setSteelType(""); setShift(""); setFurnaceState(""); setMinYield(""); setMaxYield("");
                    }}
                  >
                    Reset Filters
                  </Button>
                </div>

              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Table */}
            <Card className="overflow-hidden">
              <CardHeader className="p-4 flex-row items-center justify-between border-b border-border/50 bg-muted/20">
                <CardTitle className="text-sm font-semibold text-foreground">
                  Dataset Explorer
                </CardTitle>
                {recordsQ.data?.data && recordsQ.data.data.length > 0 && (
                  <CSVLink
                    data={recordsQ.data.data}
                    filename="furnace-records.csv"
                    className="print:hidden flex items-center justify-center w-7 h-7 rounded-md bg-background border border-border hover:bg-muted transition-colors text-muted-foreground"
                    title="Export table page"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </CSVLink>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <div className="p-4">
                  <DataTable
                    data={recordsQ.data?.data || []}
                    columns={columns}
                    totalRecords={recordsQ.data?.total || 0}
                    page={page}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    sorting={sorting}
                    onSortingChange={setSorting}
                    isLoading={recordsQ.isLoading || recordsQ.isFetching}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Charts Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              <Card>
                <CardHeader className="p-4 flex-row items-center justify-between border-b border-border/50">
                  <CardTitle className="text-sm font-semibold">Average Yield by Steel Type</CardTitle>
                  {steelTypeQ.data && steelTypeQ.data.length > 0 && (
                    <CSVLink data={steelTypeQ.data} filename="yield-by-type.csv" className="print:hidden w-6 h-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground"><Download className="w-3 h-3" /></CSVLink>
                  )}
                </CardHeader>
                <CardContent className="p-4">
                  {steelTypeQ.isLoading ? <Skeleton className="w-full h-[250px]" /> : (
                    <ResponsiveContainer width="100%" height={250} debounce={0}>
                      <BarChart data={steelTypeQ.data} layout="horizontal" margin={{ left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis dataKey="group" tick={{ fontSize: 11, fill: tickColor, fontFamily: "monospace" }} stroke={tickColor} tickLine={false} axisLine={{ stroke: gridColor }} />
                        <YAxis tick={{ fontSize: 11, fill: tickColor, fontFamily: "monospace" }} stroke={tickColor} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={v => `${v}%`} />
                        <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }} />
                        <Bar dataKey="avgYield" name="Yield" isAnimationActive={false} radius={[2, 2, 0, 0]} maxBarSize={60}>
                          {steelTypeQ.data?.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLOR_LIST[index % CHART_COLOR_LIST.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-4 flex-row items-center justify-between border-b border-border/50">
                  <CardTitle className="text-sm font-semibold">Energy vs Yield</CardTitle>
                  {trendQ.data && trendQ.data.length > 0 && (
                    <CSVLink data={trendQ.data} filename="energy-yield.csv" className="print:hidden w-6 h-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground"><Download className="w-3 h-3" /></CSVLink>
                  )}
                </CardHeader>
                <CardContent className="p-4">
                  {trendQ.isLoading ? <Skeleton className="w-full h-[250px]" /> : (
                    <ResponsiveContainer width="100%" height={250} debounce={0}>
                      <ScatterChart margin={{ left: -15, right: 10, bottom: 0, top: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                        <XAxis type="number" dataKey="x" name="Energy" tick={{ fontSize: 11, fill: tickColor, fontFamily: "monospace" }} stroke={tickColor} tickLine={false} axisLine={{ stroke: gridColor }} domain={['auto', 'auto']} tickFormatter={v => formatNumber(v,0)} />
                        <YAxis type="number" dataKey="y" name="Yield" tick={{ fontSize: 11, fill: tickColor, fontFamily: "monospace" }} stroke={tickColor} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={v => `${v}%`} />
                        <ZAxis type="category" dataKey="tipo_aco" />
                        <Tooltip content={<ScatterTooltip />} isAnimationActive={false} cursor={{ strokeDasharray: '3 3', stroke: tickColor }} />
                        {Object.entries(scatterColors).map(([type, color]) => (
                          <Scatter key={type} name={type} data={trendQ.data?.filter(d => d.tipo_aco === type) || []} fill={color} isAnimationActive={false} opacity={0.7} shape="circle" />
                        ))}
                      </ScatterChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

            </div>

            {/* Chart Row 2 */}
            <Card>
              <CardHeader className="p-4 flex-row items-center justify-between border-b border-border/50">
                <CardTitle className="text-sm font-semibold">Top Yield Correlations (Pearson r)</CardTitle>
                {topCorrelations && topCorrelations.length > 0 && (
                  <CSVLink data={topCorrelations} filename="correlations.csv" className="print:hidden w-6 h-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground"><Download className="w-3 h-3" /></CSVLink>
                )}
              </CardHeader>
              <CardContent className="p-4">
                {corrQ.isLoading ? <Skeleton className="w-full h-[300px]" /> : (
                  <ResponsiveContainer width="100%" height={300} debounce={0}>
                    <BarChart data={topCorrelations} layout="vertical" margin={{ left: 80, right: 20, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: tickColor, fontFamily: "monospace" }} stroke={tickColor} tickLine={false} axisLine={{ stroke: gridColor }} domain={[-1, 1]} />
                      <YAxis type="category" dataKey="label" tick={{ fontSize: 10, fill: tickColor }} stroke={tickColor} tickLine={false} axisLine={false} width={150} />
                      <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }} />
                      <Bar dataKey="correlation" name="Correlation" isAnimationActive={false} radius={[0, 2, 2, 0]} barSize={20}>
                        {topCorrelations.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.correlation > 0 ? CHART_COLORS.orange : CHART_COLORS.blue} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

          </div>
        </div>
        
      </div>
    </div>
  );
}
