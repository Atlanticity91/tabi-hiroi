import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import fr from '@/locales/fr.json';

const resources = {
  en: { translation: en },
  fr: { translation: fr },
} as const;

// Temporary persistence in localStorage until the Dexie `meta` table is wired
// (AGENTS.md 8.4: lang is stored in meta.lang). Migrated to DB in milestone 2.
const savedLang = typeof localStorage !== 'undefined' ? localStorage.getItem('tabihiroi-lang') : null;
const initialLang =
  savedLang ?? (navigator.language.startsWith('fr') ? 'fr' : 'en');

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
