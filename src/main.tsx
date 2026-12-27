import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'خطای غیرمنتظره رخ داد.' };
  }

  handleReset = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      localStorage.removeItem('barbibash_cart_v1');
      localStorage.removeItem('barbibash_wishlist_v1');
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#FFF7FA] text-[#2A1320] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-[#F1DBE4] rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <h1 className="text-lg font-bold">خطا در نمایش صفحه</h1>
            <p className="text-xs text-[#6C4F5E] leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => void this.handleReset()}
              className="px-5 py-2.5 rounded-lg bg-[#C62872] text-white text-xs font-semibold cursor-pointer"
            >
              پاکسازی کش و بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Keep existing service worker updated & never trap users on stale cached HTML
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        void reg.update();
      })
      .catch(() => {
        // Ignore service worker registration errors in restricted iframes
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
