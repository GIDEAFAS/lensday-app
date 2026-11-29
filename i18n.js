// User-facing texts. The language follows the phone unless the user picks one in the settings.

const both = (lenses) => lenses.length === 2;

const en = {
  locale: 'en-GB',
  tagline: 'Never forget to replace your lenses',
  settings: 'Settings',
  close: 'Close',
  lensesLabel: 'Your lenses',
  lensName: { L: 'Left lens', R: 'Right lens' },
  lensOption: { L: 'Left', R: 'Right', LR: 'Both' },
  lensGroupName: (lenses) => (both(lenses) ? 'Both lenses' : lenses[0] === 'L' ? 'Left lens' : 'Right lens'),
  lensPhrase: (lenses) => (both(lenses) ? 'both lenses' : lenses[0] === 'L' ? 'left lens' : 'right lens'),
  ringLabel(daysLeft) {
    if (daysLeft > 1) return 'days left';
    if (daysLeft === 1) return 'day left';
    if (daysLeft === 0) return 'replace today';
    return daysLeft === -1 ? 'day late' : 'days late';
  },
  changeOn: 'Replace on',
  inSince: 'In since',
  bannerOverdue: (lenses, n) =>
    `Time for ${both(lenses) ? 'new lenses' : `a new ${en.lensPhrase(lenses)}`}! ${n} ${n === 1 ? 'day' : 'days'} late.`,
  bannerDue: (lenses) => `Today is lens day: put in ${both(lenses) ? 'new lenses' : `a new ${en.lensPhrase(lenses)}`}.`,
  bannerTomorrow: (lenses) => `Tomorrow ${both(lenses) ? 'your lenses need' : `your ${en.lensPhrase(lenses)} needs`} replacing.`,
  bannerNext: (lenses, n, date) =>
    `${both(lenses) ? 'Next change' : `Next change: ${en.lensPhrase(lenses)}`} in ${n} days · ${date}`,
  btnNewLenses: 'I put in new lenses',
  btnBroken: 'A lens broke or got lost',
  replaceTitle: 'New lenses',
  replaceIntro: 'A fresh pair, or just one new lens? The countdown starts again for that lens.',
  brokenTitle: 'Lens broke or lost',
  brokenIntro: 'Only the lens you pick gets a new date. The other one keeps its own schedule.',
  whichLens: 'Which lens?',
  whenLabel: 'When?',
  brokenDateHint: 'The day you put in the replacement lens.',
  reasonLabel: 'What happened?',
  reasons: { start: 'Start', replaced: 'New lens', broken: 'Broken or torn', lost: 'Lost', other: 'Other reason' },
  errorLens: 'Choose which lens.',
  errorDate: 'Choose a date that is not in the future.',
  cancel: 'Cancel',
  save: 'Save',
  done: 'Done',
  ok: 'OK',
  savedTitle: 'Saved!',
  nextChangeOn: 'next change on',
  savedCalendarHint: 'Put the next change in your Google Calendar, so your phone reminds you.',
  allSet: 'Your reminders in Google Calendar are up to date.',
  remindersTitle: 'Reminders in Google Calendar',
  remindersIntro: 'Tap the button, then tap Save in Google Calendar. Your phone will remind you on the day itself.',
  noUpcoming: 'First log your new lenses, then you can add the next reminder.',
  addToCalendar: 'Add to Google Calendar',
  added: 'In your calendar',
  addAgain: 'Add again',
  outdatedFull: (date) => `The reminder of ${date} is no longer needed. You can delete it in Google Calendar.`,
  outdatedPartial: (date, lenses) => `The reminder of ${date} is now only for your ${en.lensPhrase(lenses)}.`,
  eventTitle: (lenses) =>
    both(lenses) ? '👁️ New contact lenses (left + right)' : `👁️ New contact lens (${lenses[0] === 'L' ? 'left' : 'right'})`,
  eventDetails: (lenses, since, url) =>
    `Time for ${both(lenses) ? 'new lenses' : `a new ${en.lensPhrase(lenses)}`}. ` +
    `The current ${both(lenses) ? 'ones have' : 'one has'} been in since ${since}.\n\n` +
    (url ? `Afterwards, log it in LensDay: ${url}` : 'Afterwards, log it in the LensDay app.'),
  historyTitle: 'History',
  deleteEntry: 'Delete',
  confirmDelete: 'Delete this line from your history?',
  deleted: 'Deleted',
  welcomeTitle: 'Welcome!',
  welcomeText: 'When did you put in your current lenses? The app counts down the days for each eye and reminds you in time.',
  welcomeMissing: (lens) => `When did you put in your current ${lens === 'L' ? 'left' : 'right'} lens?`,
  dateLabel: 'Date',
  separateDates: 'Left and right were put in on different days',
  lifespanHint: (days) => `Counting ${days} days per lens. You can change this in the settings.`,
  startButton: 'Start',
  settingsTitle: 'Settings',
  lifespanLabel: 'Days per lens',
  lifespanHelp: 'Monthly lenses: 30 · two-weekly lenses: 14',
  reminderTimeLabel: 'Time of the reminder in Google Calendar',
  languageLabel: 'Language',
  languageAuto: 'Automatic',
  errorLifespan: 'Enter a number of days between 1 and 365.',
  errorTime: 'Enter a time.',
  settingsSaved: 'Settings saved',
  resetData: 'Delete all data',
  confirmReset: 'Delete all your lens data on this phone?',
  resetDone: 'All data deleted',
  installTitle: 'Put the app on your phone',
  installPrompt: 'Install it and open it from your home screen, just like any other app. It also works without internet.',
  installManual: "In Chrome, tap the menu ⋮ and choose 'Add to Home screen' or 'Install app'.",
  installDesktop: 'Open this page in Chrome on your Android phone to install the app.',
  installButton: 'Install',
  privacyNote: 'Your data stays on this phone.',
  storageError: 'Saving did not work. Is your phone storage full?',
};

const nl = {
  locale: 'nl-BE',
  tagline: 'Vergeet nooit meer je lenzen te vervangen',
  settings: 'Instellingen',
  close: 'Sluiten',
  lensesLabel: 'Je lenzen',
  lensName: { L: 'Linkerlens', R: 'Rechterlens' },
  lensOption: { L: 'Links', R: 'Rechts', LR: 'Allebei' },
  lensGroupName: (lenses) => (both(lenses) ? 'Beide lenzen' : lenses[0] === 'L' ? 'Linkerlens' : 'Rechterlens'),
  lensPhrase: (lenses) => (both(lenses) ? 'beide lenzen' : lenses[0] === 'L' ? 'linkerlens' : 'rechterlens'),
  ringLabel(daysLeft) {
    if (daysLeft > 1) return 'dagen over';
    if (daysLeft === 1) return 'dag over';
    if (daysLeft === 0) return 'vandaag vervangen';
    return daysLeft === -1 ? 'dag te laat' : 'dagen te laat';
  },
  changeOn: 'Vervangen op',
  inSince: 'In sinds',
  bannerOverdue: (lenses, n) =>
    `Tijd voor ${both(lenses) ? 'nieuwe lenzen' : `een nieuwe ${nl.lensPhrase(lenses)}`}! ${n} ${n === 1 ? 'dag' : 'dagen'} te laat.`,
  bannerDue: (lenses) => `Vandaag is het lenzendag: zet ${both(lenses) ? 'nieuwe lenzen' : `een nieuwe ${nl.lensPhrase(lenses)}`} in.`,
  bannerTomorrow: (lenses) => `Morgen ${both(lenses) ? 'zijn je lenzen' : `is je ${nl.lensPhrase(lenses)}`} aan vervanging toe.`,
  bannerNext: (lenses, n, date) =>
    `${both(lenses) ? 'Volgende wissel' : `Volgende wissel: ${nl.lensPhrase(lenses)}`} over ${n} dagen · ${date}`,
  btnNewLenses: 'Ik heb nieuwe lenzen ingezet',
  btnBroken: 'Lens kapot of verloren',
  replaceTitle: 'Nieuwe lenzen',
  replaceIntro: 'Een nieuw paar, of maar één nieuwe lens? Voor die lens begint het aftellen opnieuw.',
  brokenTitle: 'Lens kapot of verloren',
  brokenIntro: 'Alleen de lens die je kiest krijgt een nieuwe datum. De andere lens houdt haar eigen planning.',
  whichLens: 'Welke lens?',
  whenLabel: 'Wanneer?',
  brokenDateHint: 'De dag waarop je de vervangende lens hebt ingezet.',
  reasonLabel: 'Wat is er gebeurd?',
  reasons: { start: 'Start', replaced: 'Nieuwe lens', broken: 'Kapot of gescheurd', lost: 'Verloren', other: 'Andere reden' },
  errorLens: 'Kies welke lens.',
  errorDate: 'Kies een datum die niet in de toekomst ligt.',
  cancel: 'Annuleren',
  save: 'Opslaan',
  done: 'Klaar',
  ok: 'OK',
  savedTitle: 'Opgeslagen!',
  nextChangeOn: 'volgende wissel op',
  savedCalendarHint: 'Zet de volgende wissel in je Google Agenda, dan herinnert je gsm je eraan.',
  allSet: 'Je herinneringen in Google Agenda zijn in orde.',
  remindersTitle: 'Herinneringen in Google Agenda',
  remindersIntro: 'Tik op de knop en daarna in Google Agenda op Opslaan. Je gsm herinnert je dan op de dag zelf.',
  noUpcoming: 'Duid eerst je nieuwe lenzen aan, daarna kan je de volgende herinnering toevoegen.',
  addToCalendar: 'Zet in Google Agenda',
  added: 'Staat in je agenda',
  addAgain: 'Opnieuw toevoegen',
  outdatedFull: (date) => `De herinnering van ${date} is niet meer nodig. Je mag ze verwijderen in Google Agenda.`,
  outdatedPartial: (date, lenses) => `De herinnering van ${date} geldt nu enkel nog voor je ${nl.lensPhrase(lenses)}.`,
  eventTitle: (lenses) =>
    both(lenses) ? '👁️ Nieuwe lenzen (links + rechts)' : `👁️ Nieuwe lens (${lenses[0] === 'L' ? 'links' : 'rechts'})`,
  eventDetails: (lenses, since, url) =>
    `Tijd voor ${both(lenses) ? 'nieuwe lenzen' : `een nieuwe ${nl.lensPhrase(lenses)}`}. ` +
    `${both(lenses) ? 'De huidige zitten' : 'De huidige zit'} er in sinds ${since}.\n\n` +
    (url ? `Duid het daarna aan in LensDay: ${url}` : 'Duid het daarna aan in de LensDay-app.'),
  historyTitle: 'Geschiedenis',
  deleteEntry: 'Verwijderen',
  confirmDelete: 'Deze regel uit je geschiedenis verwijderen?',
  deleted: 'Verwijderd',
  welcomeTitle: 'Welkom!',
  welcomeText: 'Wanneer heb je je huidige lenzen ingezet? De app telt per oog de dagen af en herinnert je op tijd.',
  welcomeMissing: (lens) => `Wanneer heb je je huidige ${lens === 'L' ? 'linkerlens' : 'rechterlens'} ingezet?`,
  dateLabel: 'Datum',
  separateDates: 'Links en rechts zijn op een andere dag ingezet',
  lifespanHint: (days) => `Per lens tellen we ${days} dagen. Dat kan je aanpassen in de instellingen.`,
  startButton: 'Starten',
  settingsTitle: 'Instellingen',
  lifespanLabel: 'Dagen per lens',
  lifespanHelp: 'Maandlenzen: 30 · tweeweekse lenzen: 14',
  reminderTimeLabel: 'Uur van de herinnering in Google Agenda',
  languageLabel: 'Taal',
  languageAuto: 'Automatisch',
  errorLifespan: 'Vul een aantal dagen in tussen 1 en 365.',
  errorTime: 'Vul een uur in.',
  settingsSaved: 'Instellingen opgeslagen',
  resetData: 'Alle gegevens wissen',
  confirmReset: 'Al je lensgegevens op deze gsm wissen?',
  resetDone: 'Alle gegevens gewist',
  installTitle: 'Zet de app op je gsm',
  installPrompt: 'Installeer ze en open ze vanaf je startscherm, net als elke andere app. Ze werkt ook zonder internet.',
  installManual: "Tik in Chrome op het menu ⋮ en kies 'Toevoegen aan startscherm' of 'App installeren'.",
  installDesktop: 'Open deze pagina in Chrome op je Android-gsm om de app te installeren.',
  installButton: 'Installeren',
  privacyNote: 'Je gegevens blijven op deze gsm.',
  storageError: 'Opslaan lukte niet. Is het geheugen van je gsm vol?',
};

export const STRINGS = { en, nl };

/** Uses the chosen language, or the first of the phone's languages that the app supports. */
export function resolveLang(setting, preferredLanguages = []) {
  if (setting === 'en' || setting === 'nl') return setting;
  for (const language of preferredLanguages) {
    const code = String(language).toLowerCase().slice(0, 2);
    if (code === 'nl' || code === 'en') return code;
  }
  return 'en';
}
