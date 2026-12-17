import { retryRead } from '@saccosphere/api-client'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { router } from './router'
import { useAuthBootstrap } from './hooks/useAuth'
import { AdminThemeProvider } from '@saccosphere/ui'
import { ErrorBoundary } from './components/error/ErrorBoundary'
import './index.css'

function registerServiceWorker() {
  if (typeof window === 'undefined') return
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch(() => undefined)
  })
}


const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { retry: false },
    queries: {
      retry: retryRead,
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  },
})

function App() {
  useAuthBootstrap()
  registerServiceWorker()
  return <RouterProvider router={router} />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <AdminThemeProvider defaultThemeId="indigo">
      <ErrorBoundary>
        <App />
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      </ErrorBoundary>
    </AdminThemeProvider>
  </QueryClientProvider>
)

