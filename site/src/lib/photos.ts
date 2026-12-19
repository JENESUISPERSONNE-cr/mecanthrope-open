// Photos (règle 7 de CLAUDE.md) : kits presse dont la reprise est autorisée ou libre, et photos sous licence libre.
// Licence, crédit et source sont notés dans la fiche (`images`). Jamais de personne sur l'image.
import type { Robot } from "./data.ts";

export interface Photo {
  src: string;
  alt: string;
  credit: string;
  license: string;
  licenseUrl?: string;
  /** Point de cadrage dans les vignettes (object-position). */
  focus?: string;
}

/** Première photo autorisée d'une fiche robot, s'il y en a une. */
export function robotPhoto(robot: Pick<Robot, "name" | "images">): Photo | undefined {
  const image = robot.images?.[0];
  if (!image) return undefined;
  return { src: image.path, alt: `${robot.name}, photo`, credit: image.credit, license: image.license, licenseUrl: image.license_url, focus: image.focus };
}
