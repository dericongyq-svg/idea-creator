import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './styles/ui.css';
import { App } from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find #root mount element.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
