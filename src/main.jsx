import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/special-elite/latin-400.css';
import './styles.css';
import App from './App.jsx';
import { FxProvider } from './components/ui.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode><FxProvider><App /></FxProvider></StrictMode>
);

// Service Worker nur im echten Hosting (nicht in Vorschauen ohne eigene Herkunft)
if ('serviceWorker' in navigator && import.meta.env.PROD && window.isSecureContext && window.top === window.self) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true, onNeedRefresh() { window.dispatchEvent(new Event('lp-updated')); } });
  }).catch(() => {});
}
