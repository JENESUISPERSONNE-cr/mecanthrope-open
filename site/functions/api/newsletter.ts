// Fonction Cloudflare Pages : inscription à la lettre avec double confirmation (Brevo).
//
// Le formulaire du site envoie ici l'adresse en POST. La fonction demande à Brevo d'envoyer
// l'email de confirmation ; le contact n'entre dans la liste qu'après le clic sur le lien.
// La clé d'API reste côté serveur. Variables à déclarer chez l'hébergeur : voir .env.example.
//
// API utilisée : POST https://api.brevo.com/v3/contacts/doubleOptinConfirmation
// (documentation consultée le 08/12/2026 : https://developers.brevo.com/reference/createdoicontact)

export interface Env {
  NEWSLETTER_API_KEY?: string;
  NEWSLETTER_LIST_ID?: string;
  NEWSLETTER_DOI_TEMPLATE_ID?: string;
  SITE_URL?: string;
}
interface Context {
  request: Request;
  env: Env;
}

const BREVO_DOI_URL = "https://api.brevo.com/v3/contacts/doubleOptinConfirmation";
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

export async function onRequestPost({ request, env }: Context): Promise<Response> {
  const origin = new URL(request.url).origin;
  const to = (path: string) => new Response(null, { status: 303, headers: { Location: origin + path } });

  // Le formulaire doit venir de notre propre site.
  const sender = request.headers.get("Origin");
  if (sender && sender !== origin) return new Response("Origine refusée", { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return to("/newsletter/erreur/");
  }
  // Champ piège rempli : c'est un automate. On répond comme si tout allait bien, sans rien envoyer.
  if (String(form.get("site_web") ?? "") !== "") return to("/newsletter/merci/");

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (form.get("consent") !== "oui" || email.length > 254 || !EMAIL.test(email)) return to("/newsletter/erreur/");

  const listId = Number(env.NEWSLETTER_LIST_ID);
  const templateId = Number(env.NEWSLETTER_DOI_TEMPLATE_ID);
  if (!env.NEWSLETTER_API_KEY || !Number.isInteger(listId) || !Number.isInteger(templateId) || listId <= 0 || templateId <= 0) {
    console.error("newsletter : configuration incomplète (clé, liste ou modèle manquant)");
    return to("/newsletter/erreur/");
  }

  try {
    const response = await fetch(BREVO_DOI_URL, {
      method: "POST",
      headers: { "api-key": env.NEWSLETTER_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        email,
        includeListIds: [listId],
        templateId,
        redirectionUrl: `${env.SITE_URL || origin}/newsletter/confirmee/`,
      }),
    });
    if (response.ok) return to("/newsletter/merci/");
    // On journalise le code d'erreur, jamais l'adresse.
    console.error(`newsletter : refus de l'outil d'envoi (HTTP ${response.status})`);
  } catch {
    console.error("newsletter : outil d'envoi injoignable");
  }
  return to("/newsletter/erreur/");
}

// Toute autre méthode renvoie vers la page d'inscription.
export function onRequestGet({ request }: Context): Response {
  return new Response(null, { status: 303, headers: { Location: new URL(request.url).origin + "/newsletter/" } });
}
