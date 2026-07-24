import React from 'react';
import ReactDOM from 'react-dom/client';
import { initSentry } from './lib/sentry.js';
import { App } from './App.jsx';
import './index.css';

initSentry();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
