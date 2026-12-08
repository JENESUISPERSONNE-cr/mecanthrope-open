// Exports des trackers : /trackers/livraisons.csv, /trackers/livraisons.json, etc.
import type { APIRoute } from "astro";
import { TRACKER_IDS, isTrackerVisible, loadTracker, toCsv, trackerExport, type TrackerId } from "../../lib/trackers.ts";

// Pas d'export pour un tracker non publié : ses chiffres ne sortent pas avant sa page.
export const getStaticPaths = () => TRACKER_IDS.filter(isTrackerVisible).flatMap((id) => ["csv", "json"].map((ext) => ({ params: { file: `${id}.${ext}` }, props: { id, ext } })));

export const GET: APIRoute = ({ props, site }) => {
  const { id, ext } = props as { id: TrackerId; ext: "csv" | "json" };
  const rows = trackerExport(id);
  if (ext === "csv") {
    return new Response(toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
  }
  const body = {
    tracker: id,
    updated_at: loadTracker(id).updated_at,
    source: new URL(`/trackers/${id}/`, site).href,
    note: "Chaque ligne renvoie à sa source. Les chiffres ne s'additionnent pas entre sources : lire le champ scope.",
    rows,
  };
  return new Response(JSON.stringify(body, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
