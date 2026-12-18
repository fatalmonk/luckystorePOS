import React from 'react';
import ReactDOM from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import './styles/fonts.css';
import './lib/i18n';
import './index.css';
import { Layout } from './components/Layout';
import { AuthProvider } from './lib/AuthContext.preview';

const cards = ['Today Sales', 'To Receive', 'To Give', 'Total Revenue', 'Net Position'];

function PreviewHome() {
  return (
    <div className="dashboard-container">
      <h1 className="text-h1 font-bold">Welcome back, Preview Manager</h1>
      <p className="text-body-sm text-warm-muted">Shell layout preview for desktop and mobile checks.</p>
      <div className="dashboard-grid" style={{ marginTop: 24 }}>
        {cards.map((card) => (
          <div key={card} className="card">
            <p className="text-label-sm text-warm-muted">{card}</p>
            <p className="text-h2 font-bold">৳ 12,345</p>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginTop: 24 }}>
        <h2 className="text-h3 font-bold">Content column check</h2>
        <p className="text-body-sm">
          This card should stay fully inside the content column when the desktop drawer is expanded and should not be
          clipped on 320px or 390px mobile viewports.
        </p>
      </div>
    </div>
  );
}

function Preview() {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<PreviewHome />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Preview />);
