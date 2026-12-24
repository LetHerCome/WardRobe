import type { Language } from './store';

/** The same words as `store/privacy.html`, which is the public page the stores link to. */
export const PRIVACY: Record<Language, [title: string, text: string][]> = {
  it: [
    ['La tua foto, i capi, i look e gli impegni', 'Restano solo nella memoria del tuo telefono. Non esiste un account e noi non riceviamo né vediamo niente.'],
    ['Ritaglio', 'La tua figura e i capi li ritaglia il telefono, senza caricare le foto da nessuna parte. Su Android usa ML Kit di Google, che può inviare a Google dati tecnici sul suo funzionamento, come il modello del telefono e gli errori, mai le tue foto.'],
    ['Fotocamera e foto', 'La fotocamera si apre solo quando tocchi «Scatta una foto». Delle tue foto l’app vede soltanto quelle che scegli, e i video si salvano solo se lo chiedi.'],
    ['Meteo', 'Se scegli un luogo, l’app manda al nostro servizio la zona, arrotondata a circa dieci chilometri, e riceve le previsioni di MET Norway. Non c’è scritto chi sei, e il punto esatto non esce dal telefono.'],
    ['Calendario e promemoria', 'Se colleghi il calendario del telefono, l’app mostra i tuoi impegni e ci copia quelli che scrivi qui. Non li manda a nessuno. I promemoria li fa suonare il telefono.'],
    ['Premium', 'Il pagamento passa da App Store o Google Play. Il servizio RevenueCat controlla che l’abbonamento sia attivo usando un codice anonimo, il Paese e la ricevuta dell’acquisto: non riceve nome, foto o capi.'],
    ['Pubblicità', 'Non ce n’è, e non ti seguiamo in altre app o siti.'],
    ['Cancellare tutto', 'In Impostazioni trovi «Cancella tutto». Anche togliere l’app elimina i dati. Se il telefono fa un backup su iCloud o Google, una copia può restare lì, sotto il tuo account.'],
  ],
  en: [
    ['Your photo, clothes, looks and appointments', 'They stay in your phone’s storage only. There is no account, and we never receive or see anything.'],
    ['Cutting out', 'Your phone cuts out you and your clothes, without uploading photos anywhere. On Android it uses Google’s ML Kit, which may send Google technical data about how it runs, such as phone model and errors, never your photos.'],
    ['Camera and photos', 'The camera opens only when you tap “Take a photo”. The app sees only the photos you pick, and videos are saved only when you ask.'],
    ['Weather', 'If you choose a place, the app sends our service the area, rounded to about ten kilometres, and gets MET Norway’s forecast back. It doesn’t say who you are, and the exact point never leaves your phone.'],
    ['Calendar and reminders', 'If you connect your phone’s calendar, the app shows your appointments and copies there the ones you write here. It sends them to nobody. Your phone itself rings the reminders.'],
    ['Premium', 'Payment goes through the App Store or Google Play. A service called RevenueCat checks that the subscription is active using an anonymous code, the country and the purchase receipt: it gets no name, photos or clothes.'],
    ['Ads', 'There are none, and we don’t follow you across other apps or sites.'],
    ['Deleting everything', 'Settings has “Delete everything”. Removing the app deletes the data too. If your phone backs up to iCloud or Google, a copy may stay there under your own account.'],
  ],
};
