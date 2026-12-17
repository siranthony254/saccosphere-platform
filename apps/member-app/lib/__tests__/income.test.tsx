import { render, fireEvent, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import IncomeVerification from '../../app/(member)/income-verification'

jest.mock('expo-router', () => ({ router: {}, useLocalSearchParams: () => ({ slug: 'test' }) }))
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }))
jest.mock('../../theme/ThemeProvider', () => ({ useTheme: () => ({ colors: {} }) }))
jest.mock('../../hooks/useMembership', () => ({
  useMembershipBySacco: () => ({
    data: { id: 'member', sacco_id: 'selected', sacco_name: 'Test', status: 'active' },
  }),
}))
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: async () => ({
    canceled: false,
    assets: [{ uri: 'file://image.jpg', mimeType: 'image/jpeg' }],
  }),
}))
jest.mock('@saccosphere/api-client', () => ({
  api: {
    lending: {
      getMyIncomeVerifications: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValue([{ id: 'pending', status: 'PENDING', months: [], evidence: [] }]),
      submitIncomeVerification: jest.fn(),
      addIncomeVerificationEvidence: jest.fn(),
    },
  },
}))
test('income submission switches to evidence for the pending review at the selected SACCO', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  })
  const screen = render(
    <QueryClientProvider client={client}>
      <IncomeVerification />
    </QueryClientProvider>
  )
  fireEvent.changeText(await screen.findByLabelText('Month (YYYY-MM)'), '2026-10')
  fireEvent.changeText(screen.getByLabelText('Net income (KES)'), '300.00')
  fireEvent.changeText(screen.getByLabelText('Monthly obligations (KES)'), '0')
  fireEvent.press(screen.getByText(/Submit income for review/i))
  await screen.findByLabelText('Period start (YYYY-MM-DD)')
  expect(api.lending.submitIncomeVerification).toHaveBeenCalledWith('selected', 'member', {
    months: [{ month: '2026-10-01', net_income: '300.00' }],
    declared_monthly_obligations: '0',
  })
  expect(screen.queryByText(/Submit income for review/i)).toBeNull()
  await screen.findByText('Submitted. Attach your evidence below.')
  fireEvent.changeText(screen.getByLabelText('Period start (YYYY-MM-DD)'), '2026-10-01')
  fireEvent.changeText(screen.getByLabelText('Period end (YYYY-MM-DD)'), '2026-10-31')
  await waitFor(() => {
    expect(screen.getByLabelText('Period start (YYYY-MM-DD)').props.value).toBe('2026-10-01')
    expect(screen.getByLabelText('Period end (YYYY-MM-DD)').props.value).toBe('2026-10-31')
    expect(screen.getByRole('button', { name: /Choose and upload/i }).props.accessibilityState?.disabled).not.toBe(true)
  }, { timeout: 10000 })
  fireEvent.press(screen.getByRole('button', { name: /Choose and upload/i }))
  await screen.findByText('Evidence uploaded.', {}, { timeout: 10000 })
  expect(api.lending.addIncomeVerificationEvidence).toHaveBeenCalledWith('selected', 'pending', {
      kind: 'BANK_STATEMENT',
      period_start: '2026-10-01',
      period_end: '2026-10-31',
      file: expect.objectContaining({ uri: 'file://image.jpg' }),
    })
  screen.unmount()
  client.clear()
}, 120000)
