import { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@saccosphere/api-client'
import { KeyboardAwareScreen } from '../../components/ui/KeyboardAwareScreen'
import { useTheme } from '../../theme/ThemeProvider'

// Fixed gutter: screens sit in a phone-width column on web (app/_layout.tsx),
// so there is no need to measure the window (a one-time module-level
// Dimensions read was stale on web and sized to the full desktop width).
const PADDING_H = 20

export default function ResetPassword() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const { identifier } = useLocalSearchParams()
  const phoneOrEmail = Array.isArray(identifier) ? identifier[0] : identifier ?? ''
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleConfirmReset = async () => {
    if (code.length !== 6) {
      Alert.alert('Error', 'Enter the 6-digit code sent to your phone.')
      return
    }
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Enter and confirm your new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'The two passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await api.auth.confirmPasswordReset({
        phone_number: String(phoneOrEmail),
        code,
        new_password: newPassword,
        new_password2: confirmPassword,
      })
      Alert.alert('Success', 'Your password has been reset successfully. You can now log in.', [
        { text: 'OK', onPress: () => router.replace('/(auth)/login') },
      ])
    } catch (err: any) {
      Alert.alert(
        'Error',
        err?.message || 'Failed to reset password. Check the code and try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAwareScreen
      contentContainerStyle={{ paddingHorizontal: PADDING_H, paddingBottom: insets.bottom + 20, paddingTop: insets.top + 20 }}
    >
      <Text style={{ color: c.accent, fontWeight: '700', fontSize: 20, marginBottom: 8 }}>Reset Password</Text>
      <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 32 }}>
        Enter the 6-digit code sent to {phoneOrEmail || 'your phone'} and choose a new password.
      </Text>

      <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '500', marginBottom: 6 }}>6-digit code</Text>
      <TextInput
        style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 16, color: c.text, backgroundColor: c.surface, letterSpacing: 4 }}
        value={code}
        onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        autoCapitalize="none"
        placeholderTextColor={c.textMuted}
      />

      <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '500', marginBottom: 6 }}>New password</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.border, borderRadius: 12, marginBottom: 16, backgroundColor: c.surface }}>
        <TextInput
          style={{ flex: 1, padding: 12, fontSize: 15, color: c.text }}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="At least 8 characters, with a number"
          secureTextEntry={!showPassword}
          placeholderTextColor={c.textMuted}
        />
        <TouchableOpacity style={{ padding: 12 }} onPress={() => setShowPassword(!showPassword)}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>{showPassword ? 'Hide' : 'Show'}</Text>
        </TouchableOpacity>
      </View>

      <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '500', marginBottom: 6 }}>Confirm new password</Text>
      <TextInput
        style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 24, color: c.text, backgroundColor: c.surface }}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Re-enter your new password"
        secureTextEntry={!showPassword}
        placeholderTextColor={c.textMuted}
      />

      <TouchableOpacity
        className={`rounded-xl p-3.5 items-center mb-4 ${(code.length !== 6 || !newPassword || !confirmPassword) ? 'opacity-50' : ''}`} style={{ backgroundColor: c.accent }}
        onPress={handleConfirmReset}
        disabled={code.length !== 6 || !newPassword || !confirmPassword || loading}
      >
        {loading ? <ActivityIndicator color={c.onAccent} /> : <Text className="text-xs font-semibold" style={{ color: c.onAccent }}>Confirm Reset</Text>}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={{ alignItems: 'center' }}>
        <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back to login</Text>
      </TouchableOpacity>
    </KeyboardAwareScreen>
  )
}
