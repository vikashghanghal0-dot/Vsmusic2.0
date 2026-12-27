import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { UpdatePopup } from './components/UpdatePopup.tsx';
import { VipProvider } from './context/VipContext.tsx';
import './index.css';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new Event('vs-pwa-update'));
  },
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <VipProvider>
      <App />
      <UpdatePopup
        onSwReload={() => {
          updateSW(true).catch(() => window.location.reload());
        }}
      />
    </VipProvider>
  </ErrorBoundary>,
);
