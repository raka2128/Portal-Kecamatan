import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { installRuntimeFetchShim } from './lib/runtimeEnv.ts';
import { ThemeProvider } from './lib/theme.tsx';
import './index.css';

installRuntimeFetchShim();

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>,
);
