import { getLocales } from 'expo-localization';

import type { ColorName } from './color';
import { useStore, type Language } from './store';
import type { Category, Season } from './types';

const it = {
  // Tabs and shared words
  saveFailed: 'Non riesco a salvare: libera un po’ di spazio sul telefono.', unreadableTitle: 'Non riesco ad aprire l’armadio', unreadable: 'I tuoi capi sono ancora sul telefono. Riprova, oppure riavvia il telefono.',
  room: 'Camerino', closet: 'Armadio', looks: 'Look', me: 'Tu',
  save: 'Salva', cancel: 'Annulla', delete: 'Elimina', done: 'Fatto', close: 'Chiudi', back: 'Indietro', undo: 'Annulla modifica', retry: 'Riprova', edit: 'Modifica', next: 'Avanti',

  // Dressing room
  shuffle: 'Mescola', saveLook: 'Salva il look', makeVideo: 'Fai un video', changeRoom: 'Cambia sfondo',
  dressMode: 'Vestito', withOuter: 'Giacca', withBag: 'Borsa', withAccessory: 'Accessorio',
  lookSaved: 'Look salvato', see: 'Vedi',
  hintSwipe: 'Scorri un capo per cambiarlo', hintLock: 'Tocca un capo per bloccarlo, poi mescola',
  locked: 'Bloccato: {name}', unlocked: 'Sbloccato: {name}',
  emptyRoomTitle: 'Il camerino è vuoto', emptyRoom: 'Fotografa una maglia, dei pantaloni e un paio di scarpe: bastano per cominciare.',
  addClothes: 'Aggiungi capi',
  missing: 'Aggiungi {what}', missingTop: 'una maglia', missingBottom: 'dei pantaloni', missingShoes: 'le scarpe', swipeA11y: 'Scorri per cambiare. {name}, {index} di {count}',

  // Daily challenge
  challenge: 'Sfida di oggi', challengeWon: 'Sfida vinta', challengeVideo: 'Fanne un video',
  streak: '{n} giorni di fila', streakOne: '1 giorno',
  'c-three-colors': 'solo tre colori', 'c-one-pop': 'un solo colore acceso', 'c-layers': 'gioca con una giacca', 'c-full-set': 'borsa e accessorio, tutto insieme',
  'c-no-black': 'niente nero', 'c-light-dark': 'chiaro contro scuro', 'c-forgotten': 'usa un capo dimenticato', 'c-dress-day': 'giornata da vestito', 'c-two-brights': 'due colori accesi',

  // Closet
  all: 'Tutti', favorites: 'Preferiti', samplesNote: 'Questi capi sono esempi, per giocare subito.', removeSamples: 'Togli gli esempi', samplesTitle: 'Togliere gli esempi?', samplesText: 'I look che hai fatto con questi capi li perderanno.',
  emptyClosetTitle: 'Ancora niente qui', emptyCloset: 'Fotografa un capo steso o appeso. Lo sfondo lo togliamo noi.',
  wornTimes: 'Messo {n} volte', wornOnce: 'Messo 1 volta', neverWorn: 'Mai messo',

  // Adding
  addTitle: 'Nuovi capi', addLead: 'Una foto per capo. Anche venti insieme.',
  camera: 'Scatta una foto', gallery: 'Scegli dalle foto', tip1: 'Capo steso o appeso, da solo', tip2: 'Luce di giorno, senza flash', tip3: 'Sfondo di un colore diverso dal capo',
  noCamera: 'Per scattare serve il permesso della fotocamera. Puoi darlo dalle impostazioni del telefono.', openSettings: 'Apri impostazioni',
  cutting: 'Ritaglio il capo', cuttingFirst: 'La prima volta serve qualche secondo in più', photoOf: '{n} di {total}',
  uncleanTitle: 'Ritaglio a mano', unclean: 'Non riesco a separare il capo dallo sfondo. Traccia il contorno con un dito.',
  fixCut: 'Correggi il ritaglio', name: 'Nome', category: 'Categoria', season: 'Stagione', color: 'Colore', price: 'Prezzo', pricePlaceholder: 'Facoltativo',
  putAway: 'Metti nell’armadio', skipPhoto: 'Salta', addedOne: '1 capo nell’armadio', addedMany: '{n} capi nell’armadio', failedPhoto: 'Questa foto non si apre. Provane un’altra.',
  pickCategory: 'Che cos’è?', tryRoom: 'Provalo in camerino', addMore: 'Aggiungi altri capi', leaveTitle: 'Lasci qui i capi rimasti?', leave: 'I capi che non hai ancora confermato non verranno aggiunti.', leaveYes: 'Lascia stare', leaveNo: 'Continua',

  // Cutout editor
  outline: 'Contorno', erase: 'Gomma', outlineHelp: 'Traccia un giro completo intorno al capo', eraseHelp: 'Passa il dito su quello che vuoi togliere', startOver: 'Ricomincia', cutFailed: 'Così non resta niente. Riprova con un contorno più largo.',

  // Garment
  allSeasons: 'Tutto l’anno', perWear: '{price} a volta', deleteGarment: 'Eliminare questo capo?', deleteGarmentText: 'Sparirà anche dai look che lo usano.', wearIt: 'Provalo in camerino', notFound: 'Questo capo non c’è più', moveTitle: 'Cambiare categoria?', moveText: 'Il capo uscirà dai look che lo usano: {n}.', move: 'Cambia', addedOn: 'Aggiunto il {date}',

  // Looks
  week: 'La tua settimana', planHint: 'Tocca un giorno per scegliere cosa mettere', planFor: 'Cosa metti {day}?', noPlan: 'Togli il look', openLook: 'Vedi il look', myLooks: 'I tuoi look',
  emptyLooksTitle: 'Nessun look salvato', emptyLooks: 'Componi un abbinamento in camerino e tocca il cuore.', goRoom: 'Vai al camerino',
  wearToday: 'Lo metto oggi', wornToday: 'Messo oggi', deleteLook: 'Eliminare questo look?', deleteLookText: 'I capi restano nell’armadio.', openInRoom: 'Apri in camerino', lookNo: 'Look {n}', lookGone: 'Questo look non c’è più', today: 'Oggi',

  // Video
  video: 'Video', styleSlot: 'Slot', styleVersus: 'Questo o quello', styleBuild: 'Un pezzo alla volta', styleRunway: 'Sfilata', styleRecap: 'Il mio armadio',
  aboutSlot: 'L’armadio gira e sceglie per te', aboutVersus: 'Due look, votano gli altri', aboutBuild: 'Ogni capo cade a tempo', aboutRunway: 'Tutti i tuoi look in fila', aboutRecap: 'Quanti look hai davvero?',
  hook: 'Titolo del video', tempo: 'Tempo', slow: 'Lento', medium: 'Medio', fast: 'Veloce', tempoHelp: 'I tagli cadono a {bpm} battiti al minuto: scegli su TikTok un suono con lo stesso ritmo.',
  hookSlot: 'Lascio scegliere al mio armadio', hookVersus: 'Quale metto stasera?', hookBuild: 'Vestiti con me', hookRunway: '{n} look, un solo armadio', hookRecap: 'Il mio armadio in numeri', hookChallenge: 'Sfida: {what}',
  clothesInCloset: 'capi nell’armadio', possibleLooks: 'look possibili', closing: 'E tu quanti ne hai?',
  chooseLooks: 'Scegli i look', needLooks: 'Servono almeno {n} look salvati.', needLook: 'Prima salva un look dal camerino.', export: 'Crea il video', exportPremium: 'Crea con Premium', rendering: 'Creo il video', stop: 'Interrompi',
  ready: 'Il video è pronto', share: 'Condividi', shareHelp: 'Scegli TikTok, poi aggiungi il suono da lì.', saveVideo: 'Salva sul telefono', videoSaved: 'Video salvato tra le foto', saveDenied: 'Serve il permesso di aggiungere video alle foto.', copyCaption: 'Copia la didascalia', copied: 'Didascalia copiata', videoFailed: 'Il video non è venuto. Tieni l’app aperta mentre lo creo e riprova.', newVideo: 'Fanne un altro',
  noWatermark: 'Togli la scritta WardRobe', captionSlot: 'Ha scelto il mio armadio. Voi vi fidereste?', captionVersus: '1 o 2? Scrivetelo nei commenti', captionBuild: 'Outfit di oggi, un pezzo alla volta', captionRunway: 'Quale mettereste per primo?', captionRecap: 'Quanti look avete nel vostro armadio?',
  webShare: 'Questa è la prova nel browser: sul telefono qui si apre TikTok.',
  play: 'Riproduci', pause: 'Pausa',

  // You
  numbers: 'Il tuo armadio', clothes: 'capi', activeShare: 'messi nell’ultimo mese', mostWorn: 'I più messi', forgotten: 'Dimenticati', forgottenDays: 'fermo da {n} giorni', bestValue: 'Soldi spesi bene', palette: 'I tuoi colori', value: 'Valore dell’armadio',
  noWears: 'Quando metti un look, toccalo e segna «Lo metto oggi»: qui vedrai cosa usi davvero.', noPrices: 'Aggiungi il prezzo ai capi per vedere quanto costa ogni volta che li metti.', nothingForgotten: 'Niente di dimenticato: usi tutto quello che hai.',
  streakLabel: 'sfide vinte di fila', streakLabelOne: 'sfida vinta', insightsTitle: 'Cosa metti davvero?', insightsText: 'I capi che usi di più, quelli dimenticati e quanto ti costa ogni volta che li metti.',
  settings: 'Impostazioni', language: 'Lingua', haptics: 'Vibrazione', south: 'Vivo nell’emisfero sud', backup: 'Salva una copia', backupText: 'Un file con tutte le foto e i look', restore: 'Riprendi da una copia', restored: 'Armadio ripreso', restoreFailed: 'Questo file non è una copia di WardRobe, oppure è rovinato.', backupFailed: 'Non riesco a creare la copia. Controlla lo spazio sul telefono.',
  privacy: 'Privacy', privacyShort: 'Le tue foto non lasciano il telefono', reset: 'Cancella tutto', resetTitle: 'Cancellare tutto?', resetText: 'Capi, look e statistiche spariranno da questo telefono. Non si può annullare.', resetDone: 'Tutto cancellato',
  premiumActive: 'Hai Premium', premiumManage: 'Gestisci l’abbonamento', demoStop: 'Spegni Premium di prova',

  // Premium
  premiumTitle: 'Video che fermano lo scroll',
  pf1: 'Tutti gli stili: sfilata, un pezzo alla volta, il mio armadio', pf2: 'Video in Full HD, senza scritta WardRobe', pf3: 'Dieci sfondi per il camerino e i video', pf4: 'Statistiche: cosa metti, cosa dimentichi, quanto ti costa',
  perYear: 'all’anno', perMonth: 'al mese', forever: 'una volta sola', monthly: 'Mensile', yearly: 'Annuale', lifetime: 'Per sempre', equals: '{price} al mese', trial: '{n} giorni gratis',
  startTrial: 'Prova {n} giorni gratis', subscribe: 'Passa a Premium', restoreBuy: 'Ripristina acquisti', terms: 'Termini', 
  legalTrial: 'WardRobe Premium {plan}: dopo {n} giorni paghi {price} {period}. Si rinnova da solo finché non lo annulli dallo store, almeno 24 ore prima della fine del periodo.', legal: 'WardRobe Premium {plan}: paghi {price} {period}. Si rinnova da solo finché non lo annulli dallo store, almeno 24 ore prima della fine del periodo.', legalForever: 'WardRobe Premium per sempre: paghi {price} una volta sola.',
  storeOff: 'Il negozio non risponde. Controlla la connessione e riprova.', buyFailed: 'L’acquisto non è andato a buon fine. Riprova tra poco, oppure tocca «Ripristina acquisti».', buyPending: 'Pagamento in attesa di conferma. Premium si accende appena arriva.', nothingToRestore: 'Nessun acquisto da ripristinare con questo account.', welcome: 'Premium è attivo', demoNote: 'Copia di prova: nessun pagamento, prezzi di esempio.', freeStays: 'Capi, look e ritagli restano gratis e senza limiti.', unlock: 'Scopri con Premium',
};

type Key = keyof typeof it;

const en: Record<Key, string> = {
  saveFailed: 'I can’t save: free up some space on your phone.', unreadableTitle: 'I can’t open your closet', unreadable: 'Your clothes are still on the phone. Try again, or restart the phone.',
  room: 'Dressing room', closet: 'Closet', looks: 'Looks', me: 'You',
  save: 'Save', cancel: 'Cancel', delete: 'Delete', done: 'Done', close: 'Close', back: 'Back', undo: 'Undo', retry: 'Try again', edit: 'Edit', next: 'Next',

  shuffle: 'Shuffle', saveLook: 'Save this look', makeVideo: 'Make a video', changeRoom: 'Change backdrop',
  dressMode: 'Dress', withOuter: 'Jacket', withBag: 'Bag', withAccessory: 'Accessory',
  lookSaved: 'Look saved', see: 'View',
  hintSwipe: 'Swipe a piece to change it', hintLock: 'Tap a piece to lock it, then shuffle',
  locked: 'Locked: {name}', unlocked: 'Unlocked: {name}',
  emptyRoomTitle: 'Nothing to try on yet', emptyRoom: 'Take a photo of a top, some trousers and a pair of shoes. That’s enough to start.',
  addClothes: 'Add clothes',
  missing: 'Add {what}', missingTop: 'a top', missingBottom: 'bottoms', missingShoes: 'shoes', swipeA11y: 'Swipe to change. {name}, {index} of {count}',

  challenge: 'Today’s challenge', challengeWon: 'Challenge won', challengeVideo: 'Make it a video',
  streak: '{n} days in a row', streakOne: '1 day',
  'c-three-colors': 'three colours only', 'c-one-pop': 'one bright colour', 'c-layers': 'layer up with a jacket', 'c-full-set': 'bag and accessory together',
  'c-no-black': 'no black', 'c-light-dark': 'light against dark', 'c-forgotten': 'wear something you forgot', 'c-dress-day': 'it’s a dress day', 'c-two-brights': 'two bright colours',

  all: 'All', favorites: 'Favourites', samplesNote: 'These are sample clothes, so you can play right away.', removeSamples: 'Remove samples', samplesTitle: 'Remove the samples?', samplesText: 'Looks you made with these clothes will lose them.',
  emptyClosetTitle: 'Nothing here yet', emptyCloset: 'Photograph a piece laid flat or on a hanger. We take the background away.',
  wornTimes: 'Worn {n} times', wornOnce: 'Worn once', neverWorn: 'Never worn',

  addTitle: 'New clothes', addLead: 'One photo per piece. Up to twenty at once.',
  camera: 'Take a photo', gallery: 'Choose from photos', tip1: 'Laid flat or hanging, on its own', tip2: 'Daylight, no flash', tip3: 'A background in a different colour',
  noCamera: 'Taking photos needs camera access. You can allow it in your phone’s settings.', openSettings: 'Open settings',
  cutting: 'Cutting it out', cuttingFirst: 'The first one takes a little longer', photoOf: '{n} of {total}',
  uncleanTitle: 'Cut it by hand', unclean: 'I can’t tell the piece from its background. Trace around it with your finger.',
  fixCut: 'Fix the cutout', name: 'Name', category: 'Category', season: 'Season', color: 'Colour', price: 'Price', pricePlaceholder: 'Optional',
  putAway: 'Put it in the closet', skipPhoto: 'Skip', addedOne: '1 piece in your closet', addedMany: '{n} pieces in your closet', failedPhoto: 'This photo won’t open. Try another one.',
  pickCategory: 'What is it?', tryRoom: 'Try it on', addMore: 'Add more clothes', leaveTitle: 'Leave the rest behind?', leave: 'Pieces you haven’t confirmed yet won’t be added.', leaveYes: 'Leave them', leaveNo: 'Keep going',

  outline: 'Outline', erase: 'Eraser', outlineHelp: 'Trace all the way around the piece', eraseHelp: 'Rub over anything you want gone', startOver: 'Start over', cutFailed: 'That leaves nothing. Try a wider outline.',

  allSeasons: 'All year', perWear: '{price} per wear', deleteGarment: 'Delete this piece?', deleteGarmentText: 'It will also leave the looks that use it.', wearIt: 'Try it on', notFound: 'This piece is gone', moveTitle: 'Change category?', moveText: 'It will leave the looks that use it: {n}.', move: 'Change', addedOn: 'Added on {date}',

  week: 'Your week', planHint: 'Tap a day to choose what to wear', planFor: 'What will you wear {day}?', noPlan: 'Remove the look', openLook: 'View the look', myLooks: 'Your looks',
  emptyLooksTitle: 'No saved looks', emptyLooks: 'Put an outfit together in the dressing room and tap the heart.', goRoom: 'Go to the dressing room',
  wearToday: 'Wearing it today', wornToday: 'Worn today', deleteLook: 'Delete this look?', deleteLookText: 'The clothes stay in your closet.', openInRoom: 'Open in dressing room', lookNo: 'Look {n}', lookGone: 'This look is gone', today: 'Today',

  video: 'Video', styleSlot: 'Slot', styleVersus: 'This or that', styleBuild: 'Piece by piece', styleRunway: 'Runway', styleRecap: 'My closet',
  aboutSlot: 'Your closet spins and picks', aboutVersus: 'Two looks, people vote', aboutBuild: 'Every piece drops on the beat', aboutRunway: 'All your looks in a row', aboutRecap: 'How many looks do you really have?',
  hook: 'Video title', tempo: 'Tempo', slow: 'Slow', medium: 'Medium', fast: 'Fast', tempoHelp: 'Cuts land at {bpm} beats per minute: pick a TikTok sound with the same rhythm.',
  hookSlot: 'My closet picks my outfit', hookVersus: 'Which one tonight?', hookBuild: 'Get dressed with me', hookRunway: '{n} looks, one closet', hookRecap: 'My closet in numbers', hookChallenge: 'Challenge: {what}',
  clothesInCloset: 'pieces in my closet', possibleLooks: 'possible looks', closing: 'How many do you have?',
  chooseLooks: 'Choose the looks', needLooks: 'You need at least {n} saved looks.', needLook: 'Save a look from the dressing room first.', export: 'Create video', exportPremium: 'Create with Premium', rendering: 'Creating your video', stop: 'Stop',
  ready: 'Your video is ready', share: 'Share', shareHelp: 'Pick TikTok, then add the sound there.', saveVideo: 'Save to phone', videoSaved: 'Video saved to your photos', saveDenied: 'Saving needs permission to add videos to your photos.', copyCaption: 'Copy the caption', copied: 'Caption copied', videoFailed: 'The video didn’t come out. Keep the app open while it’s being made and try again.', newVideo: 'Make another',
  noWatermark: 'Remove the WardRobe mark', captionSlot: 'My closet picked this. Would you trust yours?', captionVersus: '1 or 2? Tell me in the comments', captionBuild: 'Today’s outfit, piece by piece', captionRunway: 'Which one would you wear first?', captionRecap: 'How many looks are in your closet?',
  webShare: 'This is the browser preview: on a phone, TikTok opens here.',
  play: 'Play', pause: 'Pause',

  numbers: 'Your closet', clothes: 'pieces', activeShare: 'worn in the last month', mostWorn: 'Most worn', forgotten: 'Forgotten', forgottenDays: 'untouched for {n} days', bestValue: 'Money well spent', palette: 'Your colours', value: 'Closet value',
  noWears: 'When you put a look on, open it and tap “Wearing it today”. This is where you’ll see what you really use.', noPrices: 'Add prices to your clothes to see what each wear costs.', nothingForgotten: 'Nothing forgotten. You wear it all.',
  streakLabel: 'challenges won in a row', streakLabelOne: 'challenge won', insightsTitle: 'What do you really wear?', insightsText: 'The clothes you use most, the ones you forgot, and what each wear costs you.',
  settings: 'Settings', language: 'Language', haptics: 'Vibration', south: 'I live in the southern hemisphere', backup: 'Save a copy', backupText: 'One file with every photo and look', restore: 'Restore from a copy', restored: 'Closet restored', restoreFailed: 'This file isn’t a WardRobe copy, or it’s damaged.', backupFailed: 'I can’t create the copy. Check the space left on your phone.',
  privacy: 'Privacy', privacyShort: 'Your photos never leave your phone', reset: 'Delete everything', resetTitle: 'Delete everything?', resetText: 'Clothes, looks and stats will be gone from this phone. This can’t be undone.', resetDone: 'Everything deleted',
  premiumActive: 'You have Premium', premiumManage: 'Manage subscription', demoStop: 'Turn off trial Premium',

  premiumTitle: 'Videos that stop the scroll',
  pf1: 'Every style: runway, piece by piece, my closet', pf2: 'Full HD videos with no WardRobe mark', pf3: 'Ten backdrops for your room and videos', pf4: 'Stats: what you wear, what you forget, what it costs you',
  perYear: 'per year', perMonth: 'per month', forever: 'one time', monthly: 'Monthly', yearly: 'Yearly', lifetime: 'Lifetime', equals: '{price} per month', trial: '{n} days free',
  startTrial: 'Try {n} days free', subscribe: 'Go Premium', restoreBuy: 'Restore purchases', terms: 'Terms',
  legalTrial: 'WardRobe Premium, {plan}: after {n} days you pay {price} {period}. It renews by itself until you cancel in the store, at least 24 hours before the period ends.', legal: 'WardRobe Premium, {plan}: you pay {price} {period}. It renews by itself until you cancel in the store, at least 24 hours before the period ends.', legalForever: 'WardRobe Premium, lifetime: you pay {price} once.',
  storeOff: 'The store isn’t answering. Check your connection and try again.', buyFailed: 'The purchase didn’t go through. Try again shortly, or tap “Restore purchases”.', buyPending: 'Payment is waiting for approval. Premium turns on as soon as it arrives.', nothingToRestore: 'No purchases to restore on this account.', welcome: 'Welcome to Premium', demoNote: 'Test copy: no payment, sample prices.', freeStays: 'Clothes, looks and cutouts stay free, with no limits.', unlock: 'See it with Premium',
};

const CATEGORY: Record<Language, Record<Category, [one: string, many: string]>> = {
  it: { top: ['Sopra', 'Sopra'], bottom: ['Sotto', 'Sotto'], dress: ['Vestito', 'Vestiti'], outer: ['Giacca', 'Giacche'], shoes: ['Scarpe', 'Scarpe'], bag: ['Borsa', 'Borse'], accessory: ['Accessorio', 'Accessori'] },
  en: { top: ['Top', 'Tops'], bottom: ['Bottoms', 'Bottoms'], dress: ['Dress', 'Dresses'], outer: ['Jacket', 'Jackets'], shoes: ['Shoes', 'Shoes'], bag: ['Bag', 'Bags'], accessory: ['Accessory', 'Accessories'] },
};

const SEASON: Record<Language, Record<Season, string>> = {
  it: { spring: 'Primavera', summer: 'Estate', autumn: 'Autunno', winter: 'Inverno' },
  en: { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' },
};

const COLOR: Record<Language, Record<ColorName, string>> = {
  it: { black: 'nero', white: 'bianco', grey: 'grigio', beige: 'beige', brown: 'marrone', red: 'rosso', orange: 'arancione', yellow: 'giallo', green: 'verde', blue: 'blu', navy: 'blu notte', purple: 'viola', pink: 'rosa' },
  en: { black: 'black', white: 'white', grey: 'grey', beige: 'beige', brown: 'brown', red: 'red', orange: 'orange', yellow: 'yellow', green: 'green', blue: 'blue', navy: 'navy', purple: 'purple', pink: 'pink' },
};

const CURRENCY = getLocales()[0]?.currencyCode ?? 'EUR';

export type Words = ReturnType<typeof words>;

export function words(language: Language) {
  const table = language === 'it' ? it : en;
  const locale = language === 'it' ? 'it-IT' : 'en-GB';
  const t = (key: Key, vars?: Record<string, string | number>): string =>
    vars ? table[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : table[key];
  return {
    t,
    language,
    category: (c: Category) => CATEGORY[language][c][0],
    categories: (c: Category) => CATEGORY[language][c][1],
    season: (s: Season) => SEASON[language][s],
    color: (c: ColorName) => COLOR[language][c],
    challenge: (id: string) => t(`c-${id}` as Key),
    garmentName: (c: Category, color?: ColorName) => {
      const what = language === 'it' && c === 'top' ? 'Maglia' : language === 'it' && c === 'bottom' ? 'Pantaloni' : CATEGORY[language][c][0];
      if (!color) return what;
      return language === 'it' ? `${what} ${italianColor(color, c)}` : `${capital(COLOR.en[color])} ${what.toLowerCase()}`;
    },
    number: (n: number) => n.toLocaleString(locale),
    money: (n: number) => n.toLocaleString(locale, { style: 'currency', currency: CURRENCY, maximumFractionDigits: n < 100 ? 2 : 0 }),
    percent: (n: number) => `${Math.round(n * 100)}%`,
    weekday: (d: Date, long = false) => d.toLocaleDateString(locale, { weekday: long ? 'long' : 'short' }).replace('.', ''),
    date: (d: Date) => d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    worn: (n: number) => (n === 0 ? t('neverWorn') : n === 1 ? t('wornOnce') : t('wornTimes', { n })),
  };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Italian colours agree with the garment: giacca nera, pantaloni neri, scarpe nere. */
function italianColor(color: ColorName, c: Category): string {
  const plural = c === 'bottom' || c === 'shoes';
  const feminine = c === 'top' || c === 'outer' || c === 'bag' || c === 'shoes';
  const word = COLOR.it[color];
  if (['beige', 'blue', 'navy', 'purple', 'pink'].includes(color)) return word;
  if (word.endsWith('e')) return plural ? `${word.slice(0, -1)}i` : word;
  const stem = word.slice(0, -1);
  if (!plural) return stem + (feminine ? 'a' : 'o');
  if (color === 'white') return feminine ? 'bianche' : 'bianchi';
  if (color === 'grey') return feminine ? 'grigie' : 'grigi';
  return stem + (feminine ? 'e' : 'i');
}

const CACHE = { it: words('it'), en: words('en') };
export const useWords = (): Words => CACHE[useStore((s) => s.language)];
