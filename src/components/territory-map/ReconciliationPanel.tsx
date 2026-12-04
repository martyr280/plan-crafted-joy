import { AlertTriangle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money, type YearLabels } from "@/lib/territory/format";
import { THRESHOLD_RULE, type Reconciliation } from "@/lib/territory/reconcile";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </Card>
  );
}

const Flag = ({ over }: { over: boolean }) =>
  over ? (
    <Badge variant="destructive">Over threshold</Badge>
  ) : (
    <span className="text-muted-foreground text-xs">OK</span>
  );

function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto max-w-full rounded-md border">{children}</div>;
}

export function ReconciliationPanel({
  rec,
  pinsLoaded,
  years,
}: {
  rec: Reconciliation | null;
  pinsLoaded: boolean;
  years: YearLabels;
}) {
  return (
    <div className="space-y-4">
      <Alert>
        <AlertTriangle className="w-4 h-4" aria-hidden />
        <div>
          <p className="font-medium">
            Internal check — compares Nelson's sales report to the reference map's pin values. The
            reference map is not the source of truth.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Reference {years.prev} is compared with Nelson {years.prev}; reference {years.cur} is
            compared with Nelson {years.cur}
            YTD. Pins for the same account name are summed. A pin with an unavailable value (—) is
            left out of the totals and the threshold check. {THRESHOLD_RULE}
          </p>
        </div>
      </Alert>

      {!pinsLoaded || !rec ? (
        <Card className="p-4 text-sm text-muted-foreground">
          Reference pins are not loaded yet, so there is nothing to compare.
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <Stat label="Pins total" value={rec.pinsTotal.toLocaleString()} />
            <Stat label="Matched pins" value={rec.matchedPins.toLocaleString()} />
            <Stat
              label="Match rate"
              value={rec.matchRate === null ? "—" : `${(rec.matchRate * 100).toFixed(1)}%`}
            />
            <Stat
              label="Pins excluded (value unavailable)"
              value={rec.excludedPins.toLocaleString()}
            />
            <Stat label="Unmatched pins" value={rec.unmatchedPins.length.toLocaleString()} />
            <Stat
              label="Nelson accounts with sales, not on map"
              value={rec.nelsonNotOnMap.length.toLocaleString()}
            />
          </div>

          <section aria-labelledby="rec-terr" className="space-y-2">
            <h3 id="rec-terr" className="font-semibold">
              Territory totals: reference pins vs Nelson
            </h3>
            <Scroll>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Territory</TableHead>
                    <TableHead className="text-right">Ref pins</TableHead>
                    <TableHead className="text-right">Ref {years.prev}</TableHead>
                    <TableHead className="text-right">Ref {years.cur}</TableHead>
                    <TableHead className="text-right">Nelson accts</TableHead>
                    <TableHead className="text-right">Nelson {years.prev}</TableHead>
                    <TableHead className="text-right">Nelson {years.cur} YTD</TableHead>
                    <TableHead>Check</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rec.territories.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.label || "Unlabeled"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {t.refAccounts.toLocaleString()}
                        {t.refExcluded > 0 && (
                          <span className="text-muted-foreground text-xs">
                            {" "}
                            (+{t.refExcluded.toLocaleString()} excluded)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{money(t.ref2025)}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(t.ref2026)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {t.nelsonAccounts.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(t.nelson2025)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(t.nelsonYtd)}
                      </TableCell>
                      <TableCell>
                        <Flag over={t.over} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Scroll>
          </section>

          <section aria-labelledby="rec-over" className="space-y-2">
            <h3 id="rec-over" className="font-semibold">
              Accounts over threshold ({rec.overRows.length.toLocaleString()})
            </h3>
            {rec.rows.some((r) => r.incomplete) && (
              <p className="text-xs text-muted-foreground">
                {rec.rows.filter((r) => r.incomplete).length.toLocaleString()} matched accounts have
                an unavailable reference value and are not checked against the threshold.
              </p>
            )}
            {rec.overRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No matched account is over the threshold.
              </p>
            ) : (
              <Scroll>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead className="text-right">Pins</TableHead>
                      <TableHead className="text-right">Ref {years.prev}</TableHead>
                      <TableHead className="text-right">Nelson {years.prev}</TableHead>
                      <TableHead className="text-right">Diff</TableHead>
                      <TableHead className="text-right">Ref {years.cur}</TableHead>
                      <TableHead className="text-right">Nelson YTD</TableHead>
                      <TableHead className="text-right">Diff</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rec.overRows.map((r) => (
                      <TableRow key={r.key}>
                        <TableCell className="font-medium">{r.nelsonName}</TableCell>
                        <TableCell className="text-right tabular-nums">{r.pinCount}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.ref2025)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.nelson2025)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.diff2025)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.ref2026)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.nelsonYtd)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(r.diff2026)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Scroll>
            )}
          </section>

          <section aria-labelledby="rec-unm" className="space-y-2">
            <h3 id="rec-unm" className="font-semibold">
              Unmatched pins ({rec.unmatchedPins.length.toLocaleString()})
            </h3>
            {rec.unmatchedPins.length === 0 ? (
              <p className="text-sm text-muted-foreground">Every pin matched a Nelson account.</p>
            ) : (
              <Scroll>
                <div className="max-h-80 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pin name</TableHead>
                        <TableHead>Folder</TableHead>
                        <TableHead className="text-right">{years.prev}</TableHead>
                        <TableHead className="text-right">{years.cur}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rec.unmatchedPins.map((p, i) => (
                        <TableRow key={`${p.name}-${i}`}>
                          <TableCell className="font-medium">{p.name}</TableCell>
                          <TableCell>{p.territoryRaw ?? p.folder ?? "—"}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {money(p.sales2025)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {money(p.sales2026)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Scroll>
            )}
          </section>
        </>
      )}
    </div>
  );
}
