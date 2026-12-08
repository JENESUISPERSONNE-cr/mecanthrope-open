// /donnees/robots.csv, robots.json, entreprises.csv, entreprises.json
import type { APIRoute } from "astro";
import { companyRows, robotRows, rowsToCsv } from "../../lib/exports.ts";
export const getStaticPaths = () => ["robots.csv", "robots.json", "entreprises.csv", "entreprises.json"].map((file) => ({ params: { file } }));
export const GET: APIRoute = ({ params, site }) => {
  const [name, ext] = String(params.file).split(".");
  const rows = (name === "robots" ? robotRows(site as URL) : companyRows(site as URL)) as Record<string, string | number | boolean>[];
  return ext === "csv"
    ? new Response(rowsToCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8" } })
    : new Response(JSON.stringify({ source: "Mécanthrope", url: new URL("/donnees/", site).href, genere_le: new Date().toISOString().slice(0, 10), lignes: rows }, null, 1), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
