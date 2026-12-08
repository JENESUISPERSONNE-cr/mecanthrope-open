// Logo carré de l'éditeur pour les données structurées : monogramme tracé en formes, sans police.
import type { APIRoute } from "astro";
import sharp from "sharp";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#111111"/><rect width="512" height="24" fill="#f97316"/><path d="M112 392 V136 H168 L256 284 L344 136 H400 V392 H344 V236 L256 380 L168 236 V392 Z" fill="#f2f2f2"/><circle cx="256" cy="430" r="14" fill="#f97316"/></svg>`;
export const GET: APIRoute = async () =>
  new Response(new Uint8Array(await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer()), { headers: { "Content-Type": "image/png" } });
