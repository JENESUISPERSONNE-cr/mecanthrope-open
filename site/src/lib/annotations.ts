// Annotations de faits d'un texte publié : « [^f:ID] » devient un appel de note vers la liste des sources de la page.
// Fonction pure (tests/annotations.test.ts). Le texte de content/ garde ses annotations : les contrôles
// du dépôt (check:annotations) continuent de porter sur lui, et l'affichage se fait ici.
const ANNOTATION = /\s*\[\^f:([^\]\s]*)\]/g;

/**
 * Remplace chaque annotation par un lien numéroté vers « #source-N ».
 * `ref` donne le numéro de la source dans la page ; s'il rend null (fait inconnu), l'annotation disparaît sans laisser de trace.
 */
export function annotationsToLinks(html: string, ref: (factId: string) => number | null): string {
  return html.replace(ANNOTATION, (_all, id: string) => {
    const n = ref(id);
    return n === null ? "" : `<sup class="ref"><a href="#source-${n}" aria-label="Source ${n}">${n}</a></sup>`;
  });
}
