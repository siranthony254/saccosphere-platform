// How pop-up messages (react-hot-toast) look in both admin portals: rounded,
// a soft shadow tinted with the theme colour, and the success tick in the
// theme colour. Kept free of react-hot-toast types so this package does not
// need it; pass it to <Toaster toastOptions={ADMIN_TOAST_OPTIONS} />.
export const ADMIN_TOAST_OPTIONS = {
  duration: 4000,
  className: 'admin-toast',
  style: {
    borderRadius: '14px',
    padding: '10px 14px',
    fontSize: '14px',
    color: '#0f172a',
    border: '1px solid rgb(var(--accent-100))',
    boxShadow: '0 12px 32px -14px rgb(var(--accent-700) / 0.45), 0 2px 6px rgb(15 23 42 / 0.08)',
  },
  success: { iconTheme: { primary: 'rgb(var(--accent-600))', secondary: '#ffffff' } },
  error: { iconTheme: { primary: '#dc2626', secondary: '#ffffff' } },
}
