import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { initPwaInstallListener } from './utils/pwaInstall';
import './styles.css';

initPwaInstallListener();

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    const check = () => {
      if (document.visibilityState === 'visible') {
        void registration.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', check);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
