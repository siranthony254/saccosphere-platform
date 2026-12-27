import { retryRead } from '@saccosphere/api-client'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { router } from './router'
import { useAuthBootstrap } from './hooks/useAuth'
import { AdminThemeProvider, ADMIN_TOAST_OPTIONS } from '@saccosphere/ui'
import { ErrorBoundary } from './components/error/ErrorBoundary'
import './index.css'

// A previously shipped cache-first service worker pinned browsers to stale
// code. Remove any registration and its caches on every load; public/sw.js
// is now a kill-switch for browsers that fetch it before this runs.
function unregisterStaleServiceWorkers() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
    .catch(() => undefined)
  if ('caches' in window) {
    void caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => undefined)
  }
}

unregisterStaleServiceWorkers()

const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { retry: false },
    queries: {
      retry: retryRead,
      // 0 refetched every list (all pages) on each window focus.
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
  },
})

function App() {
  useAuthBootstrap()
  return <RouterProvider router={router} />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AdminThemeProvider defaultThemeId="mint" glass>
        <ErrorBoundary>
          <App />
          <Toaster position="top-right" toastOptions={ADMIN_TOAST_OPTIONS} />
        </ErrorBoundary>
      </AdminThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
)

