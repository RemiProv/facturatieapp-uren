// Doorgeefluik voor het urenformulier van Atelier Provost (Cloudflare Worker).
// Ontvangt een verstuurde week van het formulier en bewaart die als tekstbestand
// in de PRIVÉ-repository RemiProv/facturatie-uren-archief:  <Werknemer>/<jaar>/<maandag> week <nr> – verstuurd <datum uur>.txt
//
// Nodig bij Cloudflare (Settings › Variables and Secrets):
//   GITHUB_TOKEN  (Secret) – fine-grained token met enkel "Contents: Read and write" op RemiProv/facturatie-uren-archief

const REPO = "RemiProv/facturatie-uren-archief";
const ALLOWED_ORIGINS = ["https://remiprov.github.io"];

const cors = origin => ({
  "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
});

function clean(s, max) {
  return String(s || "").normalize("NFC").replace(/[\\/:*?"<>|\x00-\x1f]/g, "-").replace(/\s+/g, " ").trim().slice(0, max);
}

function isoWeek(dateStr) {
  const d = new Date(dateStr + "T12:00:00Z");
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - firstThu) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
    if (request.method === "GET") return new Response("Archief Atelier Provost: OK", { headers: cors(origin) });
    if (request.method !== "POST") return new Response("Niet toegestaan", { status: 405, headers: cors(origin) });
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return new Response("Geweigerd", { status: 403, headers: cors(origin) });

    const raw = await request.text();
    if (raw.length > 60000) return new Response("Te groot", { status: 413, headers: cors(origin) });
    let item;
    try { item = JSON.parse(raw); } catch { return new Response("Ongeldig", { status: 400, headers: cors(origin) }); }
    const worker = clean(item.worker, 60) || "onbekend";
    const week = /^\d{4}-\d{2}-\d{2}$/.test(item.week || "") ? item.week : null;
    const text = String(item.text || "");
    const id = clean(item.id, 40);
    if (!week || !text.includes("#UREN:") || !id) return new Response("Ongeldig", { status: 400, headers: cors(origin) });

    const sent = new Date(item.sent || Date.now());
    const p = Object.fromEntries(new Intl.DateTimeFormat("nl-BE", { timeZone: "Europe/Brussels", year: "numeric",
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(isNaN(sent) ? new Date() : sent).map(x => [x.type, x.value]));
    const stamp = `${p.year}-${p.month}-${p.day} ${p.hour}u${p.minute}`;
    const path = `${worker}/${week.slice(0, 4)}/${week} week ${String(isoWeek(week)).padStart(2, "0")} – verstuurd ${stamp} (${id.slice(-6)}).txt`;
    const body = `${text}\n\n---\nVerstuurd: ${sent.toISOString()}\nOntvangen door archief: ${new Date().toISOString()}\nId: ${id}\n`;

    const url = `https://api.github.com/repos/${REPO}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
    const r = await fetch(url, {
      method: "PUT",
      headers: { "Authorization": `Bearer ${String(env.GITHUB_TOKEN || "").replace(/[^\x21-\x7E]/g, "")}`, "User-Agent": "atelierprovost-archief",
                 "Accept": "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ message: `Uren ${worker} – week van ${week}`, content: b64(body),
                             committer: { name: "Urenformulier", email: "uren@atelierprovost.be" } }),
    });
    if (r.status === 201 || r.status === 200) return new Response("Bewaard", { status: 200, headers: cors(origin) });
    if (r.status === 422) return new Response("Bestaat al", { status: 409, headers: cors(origin) });  // al eerder bewaard
    return new Response("GitHub-fout " + r.status, { status: 502, headers: cors(origin) });
  },
};
