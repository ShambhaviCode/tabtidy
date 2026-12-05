import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/app.css';
import { Providers } from '@/app/Providers';
import { WorkspaceApp } from './WorkspaceApp';
import { getEnv } from '@/app/env';

getEnv();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <WorkspaceApp />
    </Providers>
  </StrictMode>,
);
