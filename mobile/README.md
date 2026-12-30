# WardRobe per iPhone e Android

L'app nuova, scritta con Expo (React Native). La versione web di prima è ancora nella cartella principale del repository e non è stata toccata.

Al centro c'è la persona: all'inizio sceglie uomo o donna e mette una sua foto a figura intera, che diventa la home. Poi fotografa i suoi capi e li scorre con il dito sopra di sé. Il telefono ritaglia persona e capi da solo: nessuna immagine è generata dall'IA e nessuna foto parte dal telefono.

- **Home:** la persona vestita, il meteo di oggi con un consiglio, i prossimi impegni e la sfida del giorno.
- **Agenda:** si scrive «cena con Marta venerdì alle 20» e l'app capisce giorno, ora e tipo, mette il promemoria e, se si vuole, legge e scrive il calendario del telefono.
- **Capi:** fotografati stesi, il telefono li modella sul corpo (maniche lungo le braccia, busto sui fianchi, pantaloni sulle gambe: `src/lib/drape.ts`); oppure fotografati addosso nella stessa posa della foto, e tornano sulla figura con le pieghe vere.
- **Gratis:** capi, look, ritagli e impegni senza limiti, sfida del giorno, settimana, copia di sicurezza, video «Slot» e «Questo o quello» a 720p con il nome WardRobe in fondo, il cielo di oggi e 3 sfondi.
- **Premium:** altri tre stili di video, Full HD, niente nome dell'app, tutti gli sfondi e tutti i numeri dell'armadio.

I dati stanno solo sul telefono e non servono account. L'unica cosa che passa da internet è il meteo.

## Pubblicarla

Serve un computer con Node 24 o più recente. Non serve un Mac: l'app per iPhone la compila Expo nel cloud.

### 1. Gli account

| Account | A cosa serve | Costo |
|---|---|---|
| [Apple Developer](https://developer.apple.com/programs/) | App Store | 99 $ all'anno |
| [Google Play Console](https://play.google.com/console) | Google Play | 25 $ una volta |
| [Expo](https://expo.dev) | Compila le due app (il progetto `wardrobe` c'è già) | Piano gratuito per cominciare |
| [RevenueCat](https://www.revenuecat.com) | Gestisce gli abbonamenti | Gratis all'inizio, poi una percentuale: vedi il loro listino |

**Attenzione a Google.** Se l'account è personale ed è stato creato dopo il 13 novembre 2023, prima di pubblicare devi far provare l'app ad [almeno 12 persone per 14 giorni di fila](https://support.google.com/googleplay/android-developer/answer/14151465). Conviene partire da qui.

**Commissioni.** Apple trattiene il 15% se ti iscrivi all'[App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/): l'iscrizione va chiesta, non è automatica. Google nello Spazio economico europeo trattiene [il 10% più il 5% per i pagamenti](https://support.google.com/googleplay/android-developer/answer/112622).

### 2. Gli abbonamenti

1. In App Store Connect firma il contratto per le app a pagamento; in Play Console crea il profilo pagamenti.
2. Crea in entrambi gli store un abbonamento annuale con 7 giorni di prova e uno mensile senza prova. Prezzi pensati per il lancio: **29,99 € all'anno** e **4,99 € al mese**. L'app mostra sempre il prezzo dello store, quindi puoi cambiarli senza aggiornarla.
3. In RevenueCat importa i prodotti, poi crea:
   - un *entitlement* chiamato esattamente `premium`, collegato a tutti i prodotti;
   - un'*offering* chiamata `default`, con un pacchetto **Annual** e uno **Monthly**.
4. Dai a Expo le due chiavi pubbliche di RevenueCat:

```sh
npx eas-cli@latest login
npx eas-cli@latest env:set --name EXPO_PUBLIC_REVENUECAT_IOS --value appl_... --environment production --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_REVENUECAT_ANDROID --value goog_... --environment production --visibility plaintext
```

Senza queste chiavi l'app funziona lo stesso, ma la pagina Premium dice che gli abbonamenti non sono disponibili.

### 3. Il meteo

Le previsioni arrivano da [MET Norway](https://api.met.no/doc/TermsOfService), gratis anche per un'app a pagamento. Chiedono di passare da un nostro servizio, che riunisce le richieste uguali: è la cartella [`server/`](../server), e la sua [guida](../server/README.md) spiega come accenderlo su Cloudflare. Poi dai il suo indirizzo a Expo:

```sh
npx eas-cli@latest env:set --name EXPO_PUBLIC_SERVER --value https://wardrobe.<il-tuo-nome>.workers.dev --environment production --visibility plaintext
```

Senza indirizzo l'app funziona lo stesso, solo che al posto del meteo resta la data.

### 4. La pagina sulla privacy

I due store chiedono un indirizzo web. La pagina è già pronta, in italiano e in inglese: [`store/privacy.html`](store/privacy.html). Completa le parti evidenziate, cioè nome ed email. Quando questa cartella è su `main`, il sito della versione web la serve da solo all'indirizzo `/mobile/store/privacy.html`. Le stesse parole sono dentro l'app, in `src/lib/privacy.ts`: se cambi un testo, cambia anche l'altro.

### 5. Compilare e inviare

Da questa cartella (`mobile`):

```sh
npm ci
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform ios
npx eas-cli@latest submit --platform android
```

Expo crea da solo i certificati e chiede di entrare con il tuo account Apple. Per Google, la prima volta il file `.aab` va caricato a mano in Play Console.

Nomi, descrizioni, parole chiave e risposte ai moduli sulla privacy sono in [`store/schede.md`](store/schede.md), in italiano e in inglese.

### 6. Prima di premere «Pubblica»

- Prova un acquisto vero con un account di prova Apple (sandbox) e uno Google (license tester), poi «Ripristina acquisti».
- Crea un video su un iPhone e su un Android tuoi e pubblicalo su TikTok in privato, per vedere come lo comprime.
- Metti la tua foto, fotografa cinque capi tuoi, stesi e addosso, e guarda come vengono ritagliati e come cadono su di te.
- Scrivi un impegno per fra due ore e aspetta il promemoria.

## Lavorarci

```sh
npm ci
npx expo start --web      # nel browser, per vedere le schermate
npx expo run:ios          # serve un Mac con Xcode 27
npx expo run:android      # serve Android Studio
npm run typecheck && npm test
preview/build.sh /tmp/prova   # una copia che funziona in qualsiasi pagina web, con ritaglio e meteo di esempio
```

Expo Go non basta: ritaglio e video usano codice nativo scritto apposta, in `modules/studio`.

`EXPO_PUBLIC_DEMO=1` apre Premium senza pagare. Lo usano solo le copie di prova (`eas build --profile prova` e quelle che compila GitHub a ogni modifica): non metterlo mai in una versione per gli store.

Su Android il ritaglio usa due modelli di MediaPipe che viaggiano dentro l'app, 6 MB in tutto, così funziona dal primo minuto e senza internet; quando è pronto quello di Google Play, che rifinisce meglio i bordi, usa lui. Li prepara `art/models.py`. Su iPhone fa tutto iOS.

Si può anche chiedere a un'IA una foto con i vestiti indosso: il codice c'è, in `src/lib/tryOn.ts` e nel server, ma è spento e resta fuori dalle copie finché non si compila con `EXPO_PUBLIC_PHOTOS=1`. Ogni foto si paga.

A ogni modifica GitHub controlla il codice, compila le due app e le percorre su un telefono Android e un iPhone simulati, creando due video veri (`.maestro`, `.github/workflows/app.yml`). La copia per Android da installare sul telefono si scarica dalla pagina di ogni esecuzione, alla voce `WardRobe-prova-android`.

| Cartella | Cosa c'è |
|---|---|
| `src/app` | Le schermate |
| `src/today`, `src/closet`, `src/looks`, `src/video` | I pezzi di ogni sezione |
| `src/lib` | Archivio, testi, figura, meteo, agenda, sfide, video, abbonamenti |
| `modules/studio` | Ritaglio e creazione dei video, in Swift e Kotlin |
| `art` | Il disegno dell'icona, i modelli per il ritaglio e tre foto per le prove |
| `preview` | La copia per il browser |
| `store` | Testi per gli store e privacy |

**Non aggiornare `react-native-purchases` oltre la 11.1.1** finché Expo installa le librerie iPhone con CocoaPods: dal 2 dicembre 2026 CocoaPods non accetta versioni nuove, e quelle successive di RevenueCat arrivano solo con Swift Package Manager.

Per aggiungere una lingua basta un'altra raccolta di testi in `src/lib/i18n.ts`.
