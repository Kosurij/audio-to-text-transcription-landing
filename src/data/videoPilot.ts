import type { Locale } from '../i18n/locale';

export interface VideoFormCopy {
  allowance: string
  processing: string
  linkHint?: string
}

// Keep the comparison pages unchanged until the two pilots have been evaluated.
export function videoPilot(page: string, locale: Locale) {
  if (page === 'mp4_to_text' && locale === 'en') return {
    form: {
      allowance: 'No sign-up. Up to {minutes} minutes free every {hours} hours across uploads and recordings.',
      processing: 'For videos over {directMB} MB, only the audio is sent.',
    },
    intro: 'Choose an MP4 and click Transcribe. Search for a word to copy one sentence, or click Copy text for the whole transcript. You can play the video here to check what you heard.',
    example: 'Try a six-second MP4',
    download: 'Download sample MP4',
    note: 'Search for “Friday” to find the review date. Listen for “four thirty” and compare it with “4.30” in the text.',
    checked: 'Web demo output on 23 December 2026 · Synthetic English voice',
  }
  if (page === 'video_to_text' && locale === 'de') return {
    form: {
      linkHint: 'Verfügbare Untertitel abrufen, ohne Minuten zu verbrauchen.',
      allowance: 'Ohne Anmeldung kannst du in {hours} Stunden insgesamt bis zu {minutes} Minuten kostenlos transkribieren.',
      processing: 'Bei Videos über {directMB} MB wird nur der Ton übertragen.',
    },
    intro: 'Wähle „Videodatei“, lade dein Video hoch und klicke auf „Transkribieren“. Anschließend kannst du das Transkript durchsuchen und kopieren. Für einen YouTube-Link rufen wir verfügbare Untertitel ab. Das kostet keine Transkriptionsminuten.',
    example: 'MP4-Beispiel · 6 Sekunden',
    download: 'Beispiel-MP4 herunterladen',
    note: 'Suche nach „Friday“, um den Termin zu finden. Die Uhrzeit „four thirty“ erscheint im Transkript als „4.30“.',
    checked: 'Ergebnis der Webdemo vom 23. Dezember 2026 · Synthetische englische Stimme',
  }
}
