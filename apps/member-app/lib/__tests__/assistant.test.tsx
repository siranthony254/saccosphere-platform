import { render, fireEvent } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import AssistantScreen from '../../app/(member)/assistant'

const mockMemberships = [{status:'active', sacco_id:'alpha', sacco_name:'Alpha'}]
jest.mock('../../hooks/useMembership', () => ({ useMemberships: () => ({ data: mockMemberships }) }))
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
    getMessages: async (sacco: string, id: string) => [{ id, role: 'USER', content: (sacco === 'beta' ? 'Beta ' : '') + id + ' message' }],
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
  expect(api.assistant.sendMessage).toHaveBeenCalledWith('alpha', 'How do dividends work?', undefined)
  expect(screen.queryByText('latest message')).toBeNull()
  expect(screen.queryByText('older message')).toBeNull()
  screen.unmount()
  client.clear()
}, 120000)

test('chooses a membership before opening history and isolates chat on switch', async () => {
  mockMemberships.push({status:'active', sacco_id:'beta', sacco_name:'Beta'})
  const client = new QueryClient({defaultOptions:{queries:{retry:false, gcTime:Infinity}}})
  const screen = render(<QueryClientProvider client={client}><AssistantScreen /></QueryClientProvider>)
  try {
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    fireEvent.press(screen.getByText('Alpha'))
    await screen.findByText('latest message')
    fireEvent.press(screen.getByText('Alpha · Switch'))
    fireEvent.press(screen.getByText('Beta'))
    await screen.findByText('Beta latest message')
    expect(screen.queryByText('latest message')).toBeNull()
  } finally {
    screen.unmount()
    client.clear()
    mockMemberships.pop()
  }
}, 120000)
