# Urenformulier – Atelier Provost

Formulier voor de werknemers (Pools en Nederlands) om hun gewerkte uren, werf, materialen en m² in te vullen op de gsm.
Alles wordt automatisch bewaard op de gsm zelf. Op het einde van de week drukt de werknemer op
**«Wyślij przez WhatsApp»**: het bericht gaat naar Kelly en kan in het programma *Facturatie* geplakt worden.

- **Formulier (openbaar, via GitHub Pages):** `index.html` – Pools: https://remiprov.github.io/facturatieapp-uren/ · Nederlands: https://remiprov.github.io/facturatieapp-uren/?taal=nl
- **Archief:** elke verstuurde week wordt ook bewaard in een **privé**-repository, via een klein
  doorgeefluik op Cloudflare Workers (`doorgeefluik/worker.js`). De gewerkte uren komen dus **nooit** in
  deze openbare repository terecht.

Deze repository bevat geen gegevens van werknemers.
