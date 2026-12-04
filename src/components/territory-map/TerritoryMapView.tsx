import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowDown, ArrowUp, MapPin, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  accountStatus,
  aggregateAccounts,
  applyFilters,
  currentValue,
  indexPins,
  locateAll,
  NO_BG,
  NO_LOCATION,
  NOT_LOADED,
  OUTSIDE,
  stateBoxes,
  totalsByTerritory,
  totalsFor,
  type Basis,
  type Filters,
  type LocatedAccount,
} from "@/lib/territory/accounts";
import { loadCentroids, loadPins, loadSales, loadTerritories } from "@/lib/territory/data";
import {
  comparisonUnavailableMessage,
  isComparableYear,
  money,
  pct,
  runPeriodLabel,
} from "@/lib/territory/format";
import { reconcile } from "@/lib/territory/reconcile";
import {
  NO_BG_LABEL,
  NO_LOCATION_LABEL,
  NOT_LOADED_LABEL,
  OUTSIDE_LABEL,
  STATUS_ORDER,
  statusSvgInner,
  STATUS_META,
  TERRITORY_COLORS,
} from "@/lib/territory/status";
import { MultiSelectFilter } from "./MultiSelectFilter";
import { ReconciliationPanel } from "./ReconciliationPanel";

const TerritoryLeafletMap = lazy(() => import("./TerritoryLeafletMap"));

type SortKey = "name" | "territory" | "rep" | "prev" | "cur" | "change" | "pct";
const PAGE = 100;

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-3 min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums break-words">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}

function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto max-w-full rounded-md border">{children}</div>;
}

export function TerritoryMapView({ fixtureMode = false }: { fixtureMode?: boolean }) {
  const [basis, setBasis] = useState<Basis>("annualized");
  const [filters, setFilters] = useState<Filters>({
    territories: [],
    reps: [],
    bgs: [],
    showInactive: false,
  });
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "change",
    dir: "asc",
  });
  const [shown, setShown] = useState(PAGE);
  const [clientReady, setClientReady] = useState(false);
  useEffect(() => setClientReady(true), []);

  const sales = useQuery({ queryKey: ["territory-sales"], queryFn: loadSales, retry: false });
  const terr = useQuery({
    queryKey: ["territory-polygons"],
    queryFn: loadTerritories,
    retry: false,
  });
  const pinsQ = useQuery({ queryKey: ["territory-pins"], queryFn: loadPins, retry: false });
  const cent = useQuery({
    queryKey: ["territory-centroids"],
    queryFn: loadCentroids,
    staleTime: Infinity,
    retry: 1,
  });

  // React Query keeps old data after a failed refetch; only a query in "success" state is trusted.
  const salesData = sales.status === "success" ? sales.data : undefined;
  const terrData = terr.status === "success" ? terr.data : undefined;
  const pinsData = pinsQ.status === "success" ? pinsQ.data : undefined;
  const centData = cent.status === "success" ? cent.data : undefined;
  const inputs = [
    { key: "sales", what: "the sales report", q: sales },
    { key: "terr", what: "the territory outlines", q: terr },
    { key: "pins", what: "the reference pins", q: pinsQ },
    { key: "cent", what: "the city centers", q: cent },
  ];
  const failedInputs = inputs.filter((i) => i.q.status === "error");
  const waiting = inputs.some((i) => i.q.status === "pending");
  const ready = failedInputs.length === 0 && !waiting && !!salesData;

  const terrItems = terrData?.status === "ok" ? terrData.items : [];
  // An empty territories table is the same as "not loaded yet".
  const territories = terrItems.length ? terrItems : null;
  const pins = pinsData?.status === "ok" ? pinsData.items : null;
  // Fixed 2025 / 2026 columns: a run for any other year is never compared.
  const comparable = !!salesData?.run && isComparableYear(salesData.run.periodYear);
  const colored = useMemo(
    () =>
      (territories ?? []).map((t, i) => ({
        ...t,
        color: TERRITORY_COLORS[i % TERRITORY_COLORS.length],
      })),
    [territories],
  );
  const terrName = useMemo(() => {
    const m = new Map(colored.map((t) => [t.id, t.name]));
    return (id: string) =>
      id === OUTSIDE
        ? OUTSIDE_LABEL
        : id === NO_LOCATION
          ? NO_LOCATION_LABEL
          : id === NOT_LOADED
            ? NOT_LOADED_LABEL
            : (m.get(id) ?? "Unknown");
  }, [colored]);

  const accounts = useMemo(() => (salesData ? aggregateAccounts(salesData.rows) : []), [salesData]);
  const located: LocatedAccount[] = useMemo(
    () =>
      locateAll(accounts, {
        pinsByName: indexPins(pins ?? []),
        centroids: centData ?? null,
        boxes: centData ? stateBoxes(centData) : null,
        territories,
      }),
    [accounts, pins, centData, territories],
  );

  const filtered = useMemo(() => applyFilters(located, filters, basis), [located, filters, basis]);
  const mapped = useMemo(
    () => filtered.filter((a) => a.lat !== null && a.lon !== null),
    [filtered],
  );
  const totals = useMemo(() => totalsFor(filtered, basis), [filtered, basis]);
  const byTerr = useMemo(
    () => totalsByTerritory(applyFilters(located, { ...filters, territories: [] }, basis), basis),
    [located, filters, basis],
  );
  const rec = useMemo(
    () => (pins ? reconcile(located, pins, territories) : null),
    [located, pins, territories],
  );

  const locCounts = useMemo(() => {
    const c = { pin: 0, city: 0, none: 0 };
    for (const a of filtered) c[a.locationSource]++;
    return c;
  }, [filtered]);
  const noLocShare = filtered.length ? locCounts.none / filtered.length : 0;

  const repOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of accounts)
      a.repCodes.forEach((c) => m.set(c, c === a.repCode ? a.repName : (m.get(c) ?? c)));
    return [...m]
      .map(([value, name]) => ({ value, label: name === value ? value : `${name} (${value})` }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [accounts]);
  const bgOptions = useMemo(() => {
    const set = new Set(accounts.map((a) => a.bg));
    return [...set]
      .sort((a, b) => (a === NO_BG ? 1 : b === NO_BG ? -1 : a.localeCompare(b)))
      .map((v) => ({ value: v, label: v === NO_BG ? NO_BG_LABEL : v }));
  }, [accounts]);
  const terrOptions = useMemo(
    () => [
      ...colored.map((t) => ({ value: t.id, label: t.name })),
      { value: OUTSIDE, label: OUTSIDE_LABEL },
      { value: NO_LOCATION, label: NO_LOCATION_LABEL },
    ],
    [colored],
  );

  const sorted = useMemo(() => {
    const val = (a: LocatedAccount): number | string => {
      const cur = currentValue(a, basis);
      switch (sort.key) {
        case "name":
          return a.name.toLowerCase();
        case "territory":
          return terrName(a.territoryId).toLowerCase();
        case "rep":
          return a.repName.toLowerCase();
        case "prev":
          return a.y2025;
        case "cur":
          return cur;
        case "pct":
          return a.y2025 > 0 ? (cur - a.y2025) / a.y2025 : Number.NEGATIVE_INFINITY;
        default:
          return cur - a.y2025;
      }
    };
    const m = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = val(a),
        y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * m || a.custCode.localeCompare(b.custCode);
    });
  }, [filtered, sort, basis, terrName]);

  const loading = !ready && failedInputs.length === 0;
  const basisLabel =
    basis === "annualized" ? "2026 annualized vs 2025" : "2026 YTD vs 2025 full year";
  const curLabel = basis === "annualized" ? "2026 annualized" : "2026 YTD";
  const terrMissing = terrData?.status === "missing" || (terrData?.status === "ok" && !territories);
  const pinsMissing = pinsData?.status === "missing";
  const fitToken = `${basis}|${filters.territories.join()}|${filters.reps.join()}|${filters.bgs.join()}|${filters.showInactive}|${mapped.length > 0}|${territories?.length ?? 0}|${!!pins}`;

  const setSortKey = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" || key === "rep" || key === "territory" ? "asc" : "desc" },
    );
  const SortHead = ({ k, label, right }: { k: SortKey; label: string; right?: boolean }) => (
    <TableHead
      className={right ? "text-right" : undefined}
      aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => setSortKey(k)}
        className="inline-flex items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        {sort.key === k &&
          (sort.dir === "asc" ? (
            <ArrowUp className="w-3 h-3" aria-hidden />
          ) : (
            <ArrowDown className="w-3 h-3" aria-hidden />
          ))}
      </button>
    </TableHead>
  );

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <MapPin className="w-6 h-6 text-primary shrink-0" aria-hidden /> Territory Map
          </h1>
          <p className="text-sm text-muted-foreground">
            {salesData?.run
              ? runPeriodLabel(salesData.run.periodYear, salesData.run.periodMonth)
              : "Nelson sales report"}{" "}
            {comparable && <> · Showing {basisLabel}</>}
          </p>
        </div>
        {import.meta.env.DEV && fixtureMode && (
          <Badge variant="destructive">DEV FIXTURE DATA</Badge>
        )}
      </div>

      {failedInputs.map((i) => (
        <Alert
          key={i.key}
          variant="destructive"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <span>We couldn't load {i.what}. Please try again.</span>
          <Button
            size="sm"
            variant="outline"
            disabled={i.q.isFetching}
            onClick={() => void i.q.refetch()}
          >
            <RefreshCw className="w-4 h-4 mr-2" aria-hidden />
            Retry
          </Button>
        </Alert>
      ))}

      {ready && terrMissing && (
        <Alert>
          <AlertTriangle className="w-4 h-4" aria-hidden />
          <div>
            <p className="font-medium">Territory outlines not loaded yet</p>
            <p className="text-xs text-muted-foreground">
              Accounts are shown from Nelson's sales report, but they can't be assigned to a
              territory until the outlines are added.
            </p>
          </div>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <span className="sr-only">Loading territory map…</span>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : !ready ? null : salesData && !salesData.run ? (
        <Card className="p-6 text-sm text-muted-foreground">
          No completed sales report run is available yet.
        </Card>
      ) : salesData && !comparable ? (
        <div className="space-y-4">
          <Alert role="status">
            <AlertTriangle className="w-4 h-4" aria-hidden />
            <p className="font-medium">
              {salesData.run?.periodYear == null
                ? "Comparison unavailable: the latest sales report has no year, and this map compares 2025 with 2026."
                : comparisonUnavailableMessage(salesData.run.periodYear)}
            </p>
          </Alert>
          <div
            className="h-[420px] w-full min-w-0 rounded-md overflow-hidden border focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background"
            role="region"
            aria-label="Territory outlines"
          >
            {clientReady ? (
              <Suspense fallback={<Skeleton className="h-full w-full" />}>
                <TerritoryLeafletMap
                  territories={colored}
                  accounts={[]}
                  basis={basis}
                  territoryName={terrName}
                  fitToken={`outlines|${territories?.length ?? 0}`}
                />
              </Suspense>
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </div>
        </div>
      ) : salesData ? (
        <Tabs defaultValue="map">
          <TabsList>
            <TabsTrigger value="map">Map and accounts</TabsTrigger>
            <TabsTrigger value="recon">Reconciliation (internal)</TabsTrigger>
          </TabsList>

          <TabsContent value="map" className="space-y-5">
            <Card className="p-3">
              <div className="flex flex-wrap gap-3 items-end">
                <div className="min-w-0 flex-1 basis-48">
                  <span className="text-xs text-muted-foreground block mb-1" id="tm-basis">
                    Comparison
                  </span>
                  <Select value={basis} onValueChange={(v) => setBasis(v as Basis)}>
                    <SelectTrigger aria-labelledby="tm-basis">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="annualized">2026 annualized vs 2025</SelectItem>
                      <SelectItem value="ytd">2026 YTD vs 2025 full year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <MultiSelectFilter
                  label="Territory"
                  options={terrOptions}
                  value={filters.territories}
                  onChange={(territories) => setFilters((f) => ({ ...f, territories }))}
                />
                <MultiSelectFilter
                  label="Rep (accounts assigned to rep; totals are whole-account)"
                  options={repOptions}
                  value={filters.reps}
                  onChange={(reps) => setFilters((f) => ({ ...f, reps }))}
                />
                <MultiSelectFilter
                  label="Buying group"
                  options={bgOptions}
                  value={filters.bgs}
                  onChange={(bgs) => setFilters((f) => ({ ...f, bgs }))}
                />
                <label className="flex items-center gap-2 text-sm pb-2">
                  <Checkbox
                    checked={filters.showInactive}
                    onCheckedChange={(c) => setFilters((f) => ({ ...f, showInactive: c === true }))}
                  />
                  Show accounts with no sales either year
                </label>
              </div>
            </Card>

            <section
              aria-label="Summary"
              className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3"
            >
              <Stat
                label="Accounts"
                value={totals.accounts.toLocaleString()}
                sub={`${totals.up.toLocaleString()} up · ${totals.down.toLocaleString()} down`}
              />
              <Stat label="2025 sales" value={money(totals.prev)} />
              <Stat label={`${curLabel} sales`} value={money(totals.cur)} />
              <Stat label="Change" value={money(totals.change)} sub={pct(totals.pct)} />
              <Stat label="Location: reference pin" value={locCounts.pin.toLocaleString()} />
              <Stat
                label="Location: city center (approx.)"
                value={locCounts.city.toLocaleString()}
              />
              <Stat
                label="No location"
                value={locCounts.none.toLocaleString()}
                sub={`${(noLocShare * 100).toFixed(1)}% of accounts`}
              />
            </section>

            {noLocShare > 0 && (
              <p className="text-sm text-muted-foreground" role="status">
                {locCounts.none.toLocaleString()} of {filtered.length.toLocaleString()} accounts
                have no location and are not on the map. They are included in the totals and the
                table below.
              </p>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
              <div
                className="h-[420px] w-full min-w-0 rounded-md overflow-hidden border focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background"
                role="region"
                aria-label="Territory map. The account table below has the same data."
              >
                {clientReady ? (
                  <Suspense fallback={<Skeleton className="h-full w-full" />}>
                    <TerritoryLeafletMap
                      territories={colored}
                      accounts={mapped}
                      basis={basis}
                      territoryName={terrName}
                      fitToken={fitToken}
                    />
                  </Suspense>
                ) : (
                  <Skeleton className="h-full w-full" />
                )}
              </div>
              <Card className="p-3 text-sm space-y-3 min-w-0">
                <div>
                  <h2 className="font-semibold mb-1">Account markers</h2>
                  <ul className="space-y-1">
                    {STATUS_ORDER.filter((s) => s !== "none" || filters.showInactive).map((s) => (
                      <li key={s} className="flex gap-2 items-center">
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 18 18"
                          aria-hidden="true"
                          className="shrink-0"
                          dangerouslySetInnerHTML={{ __html: statusSvgInner(s) }}
                        />
                        <span>{STATUS_META[s].label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h2 className="font-semibold mb-1">Territories</h2>
                  {colored.length === 0 ? (
                    <p className="text-muted-foreground">Territory outlines not loaded yet.</p>
                  ) : (
                    <ul className="space-y-1">
                      {colored.map((t) => (
                        <li key={t.id} className="flex gap-2 items-center">
                          <span
                            className="inline-block w-4 h-4 rounded-sm border shrink-0"
                            style={{ background: t.color, opacity: 0.85 }}
                            aria-hidden
                          />
                          <span className="break-words min-w-0">{t.name}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </div>

            <section aria-labelledby="tm-terr" className="space-y-2">
              <h2 id="tm-terr" className="font-semibold">
                Territory totals ({basisLabel})
              </h2>
              <Scroll>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Territory</TableHead>
                      <TableHead className="text-right">Accounts</TableHead>
                      <TableHead className="text-right">2025</TableHead>
                      <TableHead className="text-right">{curLabel}</TableHead>
                      <TableHead className="text-right">Change</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...colored.map((t) => t.id), OUTSIDE, NO_LOCATION, NOT_LOADED]
                      .filter(
                        (id) =>
                          byTerr.has(id) ||
                          (id !== NO_LOCATION && id !== NOT_LOADED && id !== OUTSIDE),
                      )
                      .map((id) => {
                        const t = byTerr.get(id) ?? {
                          accounts: 0,
                          prev: 0,
                          cur: 0,
                          change: 0,
                          pct: null,
                        };
                        const color = colored.find((c) => c.id === id)?.color;
                        return (
                          <TableRow key={id}>
                            <TableCell className="font-medium">
                              {color && (
                                <span
                                  className="inline-block w-3 h-3 rounded-sm mr-2 align-middle"
                                  style={{ background: color }}
                                  aria-hidden
                                />
                              )}
                              {terrName(id)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {t.accounts.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {money(t.prev)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {money(t.cur)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {money(t.change)}{" "}
                              <span className="text-muted-foreground">({pct(t.pct)})</span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              </Scroll>
            </section>

            <section aria-labelledby="tm-acc" className="space-y-2">
              <h2 id="tm-acc" className="font-semibold">
                Accounts ({filtered.length.toLocaleString()})
              </h2>
              {filtered.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  No accounts match these filters.
                </Card>
              ) : (
                <>
                  <Scroll>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <SortHead k="name" label="Account" />
                          <SortHead k="territory" label="Territory" />
                          <SortHead k="rep" label="Rep" />
                          <TableHead>Location</TableHead>
                          <SortHead k="prev" label="2025" right />
                          <SortHead k="cur" label={curLabel} right />
                          <SortHead k="change" label="Change" right />
                          <SortHead k="pct" label="%" right />
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sorted.slice(0, shown).map((a) => {
                          const cur = currentValue(a, basis);
                          const s = accountStatus(a, basis);
                          return (
                            <TableRow key={a.custCode}>
                              <TableCell className="font-medium">
                                {a.name}
                                <div className="text-xs text-muted-foreground">
                                  {[a.city, a.state].filter(Boolean).join(", ")}
                                </div>
                              </TableCell>
                              <TableCell>{terrName(a.territoryId)}</TableCell>
                              <TableCell>{a.repName}</TableCell>
                              <TableCell className="text-xs">
                                {a.locationSource === "pin"
                                  ? "Reference map pin"
                                  : a.locationSource === "city"
                                    ? "City center (approx.)"
                                    : "No location"}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {money(a.y2025)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {money(cur)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {money(cur - a.y2025)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {a.y2025 > 0 ? pct((cur - a.y2025) / a.y2025) : "—"}
                              </TableCell>
                              <TableCell className={`whitespace-nowrap ${STATUS_META[s].text}`}>
                                <span aria-hidden>{STATUS_META[s].glyph} </span>
                                {STATUS_META[s].label}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Scroll>
                  {shown < sorted.length && (
                    <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE)}>
                      Show more ({(sorted.length - shown).toLocaleString()} remaining)
                    </Button>
                  )}
                </>
              )}
            </section>
          </TabsContent>

          <TabsContent value="recon">
            <ReconciliationPanel rec={rec} pinsLoaded={!!pins && !pinsMissing} />
          </TabsContent>
        </Tabs>
      ) : null}
    </div>
  );
}
