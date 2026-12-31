import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerServiceWorker } from './lib/sw-register';
import { applyTheme, loadTheme } from './lib/theme';
import './index.css';

applyTheme(loadTheme());

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('عنصر root غير موجود');
createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();
