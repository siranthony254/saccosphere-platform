import { Stack } from 'expo-router'

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerBackTitle: 'Back',
        headerShadowVisible: false,
        contentStyle: { backgroundColor: 'transparent' },
      }}
    />
  )
}
