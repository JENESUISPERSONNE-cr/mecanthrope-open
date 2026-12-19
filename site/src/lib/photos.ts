// Photos de kits presse (règle 7 de CLAUDE.md) : seulement celles dont la licence écrite autorise la reprise,
// notée dans la fiche (`images` : chemin, licence, crédit). Jamais de personne sur l'image.
import type { Robot } from "./data.ts";

export interface Photo {
  src: string;
  alt: string;
  credit: string;
  license: string;
  licenseUrl?: string;
}

/** Première photo autorisée d'une fiche robot, s'il y en a une. */
export function robotPhoto(robot: Pick<Robot, "name" | "images">): Photo | undefined {
  const image = robot.images?.[0];
  if (!image) return undefined;
  return { src: image.path, alt: `${robot.name}, photo du constructeur`, credit: image.credit, license: image.license, licenseUrl: image.license_url };
}
