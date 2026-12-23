import type { Metadata } from 'next'
import { DM_Serif_Display, Inter } from 'next/font/google'
import { Nav } from '@/components/Nav'
import { Footer } from '@/components/Footer'
import { ScrollReveal } from '@/components/ScrollReveal'
import './globals.css'

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-dm-serif',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'SaccoSphere — The AI-powered platform for SACCOs',
    template: '%s — SaccoSphere',
  },
  description:
    'Explore SaccoSphere for Kenyan SACCOs. Try the dashboard, review sample loans, track savings and see the member app without signing in.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSerif.variable} ${inter.variable}`}>
      <body className="font-sans antialiased">
        <Nav />
        {children}
        <Footer />
        <ScrollReveal />
      </body>
    </html>
  )
}
