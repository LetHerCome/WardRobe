# Il servizio di WardRobe

Un piccolo servizio su [Cloudflare Workers](https://developers.cloudflare.com/workers/) con due compiti:

- **Meteo.** L'app manda la zona, arrotondata a circa dieci chilometri e senza dire chi è, e riceve le prossime ore da [MET Norway](https://api.met.no/). Le risposte si conservano per un po', così mille persone nella stessa città fanno una richiesta sola.
- **Foto con i vestiti indosso, fatte da un'IA.** Spente finché non c'è una chiave di Google. Ogni foto si paga, e i limiti stanno in `wrangler.jsonc`: quante a persona e quante in tutto in un giorno.

Non conserva foto e non ha un archivio di persone: tiene solo i contatori delle foto, con un codice anonimo.

## Accenderlo

Serve un account Cloudflare; quello gratuito basta per cominciare.

```sh
npm ci
npx wrangler login
npx wrangler deploy
npx wrangler secret put WEATHER_AGENT       # per esempio: WardRobe/1.0 tuaemail@esempio.it
```

MET Norway [vuole sapere](https://api.met.no/doc/TermsOfService) quale app fa le richieste e a chi scrivere: è il testo di `WEATHER_AGENT`. Senza, il meteo resta spento.

L'indirizzo che esce da `deploy` va dato all'app come `EXPO_PUBLIC_SERVER`: vedi la [guida dell'app](../mobile/README.md#3-il-meteo).

Solo se vuoi le foto con l'IA:

```sh
npx wrangler secret put GOOGLE_API_KEY      # https://aistudio.google.com, con la fatturazione attiva
npx wrangler secret put REVENUECAT_SECRET   # chiave segreta, per riconoscere chi è Premium
```

e l'app va compilata con `EXPO_PUBLIC_PHOTOS=1`.

## Lavorarci

```sh
npm run dev
npm run typecheck && npm test
```
