import { create } from 'zustand'

interface LayoutState {
  sidebarCollapsed: boolean
  activeNav: string
  /** Set once the backend refuses a change with BILLING_SUSPENDED. */
  billingSuspended: boolean
  toggleSidebar: () => void
  setActiveNav: (nav: string) => void
  setBillingSuspended: (suspended: boolean) => void
}

export const useLayoutStore = create<LayoutState>((set) => ({
  sidebarCollapsed: false,
  activeNav: 'dashboard',
  billingSuspended: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setActiveNav: (activeNav) => set({ activeNav }),
  setBillingSuspended: (billingSuspended) => set({ billingSuspended }),
}))
