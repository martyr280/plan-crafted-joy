import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  accountStatus,
  currentValue,
  type Basis,
  type LocatedAccount,
  type Status,
  type Territory,
} from "@/lib/territory/accounts";
import { money, pct, type YearLabels } from "@/lib/territory/format";
import { fitPoints } from "@/lib/territory/geometry";
import { statusLabel, statusSvgInner, STATUS_META } from "@/lib/territory/status";

export type MapTerritory = Territory & { color: string };

const iconCache = new Map<string, L.DivIcon>();
function statusIcon(s: Status) {
  let i = iconCache.get(s);
  if (!i) {
    i = L.divIcon({
      className: "",
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      popupAnchor: [0, -9],
      html: `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style="filter:drop-shadow(0 0 1px #fff)">${statusSvgInner(s)}</svg>`,
    });
    iconCache.set(s, i);
  }
  return i;
}

function FitTo({ points, token }: { points: [number, number][]; token: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [20, 20], maxZoom: 9 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, map]);
  return null;
}

function Popup1({
  a,
  basis,
  territoryName,
  years,
}: {
  a: LocatedAccount;
  basis: Basis;
  territoryName: string;
  years: YearLabels;
}) {
  const cur = currentValue(a, basis);
  const s = accountStatus(a, basis);
  const ch = cur - a.y2025;
  return (
    <div className="text-xs text-slate-900 space-y-0.5 max-w-[240px]">
      <p className="font-semibold text-sm">{a.name}</p>
      <p>
        {[a.city, a.state].filter(Boolean).join(", ") || "—"} · Rep: {a.repName}
      </p>
      <p>Territory: {territoryName}</p>
      <p>
        {years.prev}: {money(a.y2025)} ·{" "}
        {basis === "annualized" ? `${years.cur} annualized` : `${years.cur} YTD`}: {money(cur)}
      </p>
      <p>
        Change: {money(ch)}
        {a.y2025 > 0 ? ` (${pct(ch / a.y2025)})` : ""} — {STATUS_META[s].glyph}{" "}
        {statusLabel(s, years)}
      </p>
      <p className="text-slate-600">
        {a.locationSource === "pin"
          ? "Location: reference map pin"
          : "Location: city center (approximate)"}
      </p>
    </div>
  );
}

export default function TerritoryLeafletMap({
  territories,
  accounts,
  basis,
  territoryName,
  fitToken,
  years,
}: {
  territories: MapTerritory[];
  accounts: LocatedAccount[];
  basis: Basis;
  territoryName: (id: string) => string;
  fitToken: string;
  years: YearLabels;
}) {
  const points = useMemo(
    () =>
      fitPoints(
        territories,
        accounts.map((a) => [a.lat as number, a.lon as number] as [number, number]),
      ),
    [territories, accounts],
  );
  return (
    <MapContainer center={[38.5, -90]} zoom={5} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {territories.map((t) => (
        <GeoJSON
          key={t.id}
          data={{ type: "Feature", properties: {}, geometry: t.geometry } as GeoJSON.Feature}
          style={{ color: t.color, weight: 2, fillColor: t.color, fillOpacity: 0.12 }}
          interactive={false}
        />
      ))}
      <FitTo points={points} token={fitToken} />
      {accounts.map((a) => (
        <Marker
          key={a.custCode}
          position={[a.lat as number, a.lon as number]}
          icon={statusIcon(accountStatus(a, basis))}
          title={a.name}
        >
          <Tooltip direction="top" offset={[0, -8]}>
            {a.name}
          </Tooltip>
          <Popup>
            <Popup1
              a={a}
              basis={basis}
              territoryName={territoryName(a.territoryId)}
              years={years}
            />
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
