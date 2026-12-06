import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/app.css';
import { Providers } from '@/app/Providers';
import { DemoBrowser } from './DemoBrowser';
import { getEnv } from '@/app/env';

getEnv();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <DemoBrowser />
    </Providers>
  </StrictMode>,
);
