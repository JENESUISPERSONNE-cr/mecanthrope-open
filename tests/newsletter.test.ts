import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequestPost, type Env } from "../site/functions/api/newsletter.ts";

const ENV: Env = { NEWSLETTER_API_KEY: "cle-de-test", NEWSLETTER_LIST_ID: "3", NEWSLETTER_DOI_TEMPLATE_ID: "7", SITE_URL: "https://exemple.test" };
const post = (fields: Record<string, string>, headers: Record<string, string> = {}) =>
  new Request("https://exemple.test/api/newsletter", { method: "POST", body: new URLSearchParams(fields), headers });
const valid = { email: " Lectrice@Exemple.fr ", consent: "oui", site_web: "" };
const mockFetch = (status: number) => {
  const fn = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response("{}", { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
};
const location = (r: Response) => r.headers.get("Location");

afterEach(() => vi.unstubAllGlobals());

describe("inscription à la newsletter", () => {
  it("demande l'email de confirmation à l'outil d'envoi et renvoie vers la page de remerciement", async () => {
    const fetchMock = mockFetch(201);
    const res = await onRequestPost({ request: post(valid), env: ENV });
    expect(res.status).toBe(303);
    expect(location(res)).toBe("https://exemple.test/newsletter/merci/");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/contacts/doubleOptinConfirmation");
    expect((init.headers as Record<string, string>)["api-key"]).toBe("cle-de-test");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "lectrice@exemple.fr",
      includeListIds: [3],
      templateId: 7,
      redirectionUrl: "https://exemple.test/newsletter/confirmee/",
    });
  });

  it("refuse sans consentement ou avec une adresse invalide, sans appeler l'outil", async () => {
    const fetchMock = mockFetch(201);
    for (const fields of [{ ...valid, consent: "" }, { ...valid, email: "pas-une-adresse" }, { ...valid, email: "a@b" }, { consent: "oui" }]) {
      const res = await onRequestPost({ request: post(fields as Record<string, string>), env: ENV });
      expect(location(res)).toBe("https://exemple.test/newsletter/erreur/");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ignore en silence un automate qui remplit le champ piège", async () => {
    const fetchMock = mockFetch(201);
    const res = await onRequestPost({ request: post({ ...valid, site_web: "http://spam.test" }), env: ENV });
    expect(location(res)).toBe("https://exemple.test/newsletter/merci/");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse un formulaire envoyé depuis un autre site", async () => {
    const fetchMock = mockFetch(201);
    const res = await onRequestPost({ request: post(valid, { Origin: "https://ailleurs.test" }), env: ENV });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renvoie vers la page d'erreur si la configuration est incomplète", async () => {
    const fetchMock = mockFetch(201);
    for (const env of [{}, { ...ENV, NEWSLETTER_API_KEY: "" }, { ...ENV, NEWSLETTER_LIST_ID: "abc" }, { ...ENV, NEWSLETTER_DOI_TEMPLATE_ID: undefined }]) {
      const res = await onRequestPost({ request: post(valid), env });
      expect(location(res)).toBe("https://exemple.test/newsletter/erreur/");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renvoie vers la page d'erreur si l'outil refuse ou ne répond pas", async () => {
    mockFetch(400);
    expect(location(await onRequestPost({ request: post(valid), env: ENV }))).toBe("https://exemple.test/newsletter/erreur/");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("réseau"); }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(location(await onRequestPost({ request: post(valid), env: ENV }))).toBe("https://exemple.test/newsletter/erreur/");
    expect(errors.mock.calls.flat().join(" ")).not.toContain("lectrice");
    errors.mockRestore();
  });
});
