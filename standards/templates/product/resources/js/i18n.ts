import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './locales/product/de.json';
import en from './locales/product/en.json';
import it from './locales/product/it.json';
import qiickDe from './locales/qiick/de.json';
import qiickEn from './locales/qiick/en.json';
import qiickIt from './locales/qiick/it.json';

// The app can switch language with the instance and account preference later.
void i18n.use(initReactI18next).init({
    fallbackLng: 'en',
    lng: typeof document === 'undefined' ? 'en' : document.documentElement.lang,
    interpolation: { escapeValue: false },
    resources: {
        en: { translation: { ...qiickEn, ...en } },
        it: { translation: { ...qiickIt, ...it } },
        de: { translation: { ...qiickDe, ...de } },
    },
});
