import { PilotPage } from '@/components/PilotPage'

export const metadata = {
  title: 'Your pilot invitation',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function Page({ params, searchParams }: { params: { token: string }; searchParams: { preview?: string } }) {
  return <PilotPage token={params.token} preview={searchParams.preview === '1'} />
}
