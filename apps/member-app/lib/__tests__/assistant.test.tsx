import { render, fireEvent } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import AssistantScreen from '../../app/(member)/assistant'

jest.mock('expo-router', () => ({ router: {} }))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}))
jest.mock('../../components/ui/Icon', () => ({ Icon: () => null }))
jest.mock('../../components/ui/Skeleton', () => ({ Skeleton: () => null }))
jest.mock('../../theme/ThemeProvider', () => ({ useTheme: () => ({ colors: {} }) }))
jest.mock('@saccosphere/api-client', () => ({
  api: { assistant: {
    getConversations: async () => [
      { id: 'latest', last_active_at: '2026-12-02' },
      { id: 'older', last_active_at: '2026-12-01' },
    ],
    getMessages: async (id: string) => [{ id, role: 'USER', content: id + ' message' }],
    sendMessage: jest.fn(async () => ({ conversation_id: 'new', reply: 'New reply' })),
  } },
}))

test('resumes once, switches to older history and starts a distinct new chat', async () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  })
  const screen = render(<QueryClientProvider client={client}><AssistantScreen /></QueryClientProvider>)
  await screen.findByText('latest message')
  fireEvent.press(screen.getByText('History'))
  fireEvent.press(screen.getByText(new Date('2026-12-01').toLocaleString()))
  await screen.findByText('older message')
  fireEvent.press(screen.getByLabelText('New chat'))
  fireEvent.press(await screen.findByText('How do dividends work?'))
  await screen.findByText('New reply')
  expect(api.assistant.sendMessage).toHaveBeenCalledWith('How do dividends work?', undefined)
  expect(screen.queryByText('latest message')).toBeNull()
  expect(screen.queryByText('older message')).toBeNull()
  screen.unmount()
  client.clear()
}, 120000)
