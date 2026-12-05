import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/app.css';
import { Providers } from '@/app/Providers';
import { PopupApp } from './PopupApp';
import { getEnv } from '@/app/env';

// Start loading tabs before React mounts: the popup should feel instant.
getEnv();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <PopupApp />
    </Providers>
  </StrictMode>,
);
