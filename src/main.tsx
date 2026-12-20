import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker with automatic safe updates (public static assets only)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError(err) {
      if (import.meta.env.DEV) {
        console.warn('PWA SW registration skipped:', err);
      }
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
