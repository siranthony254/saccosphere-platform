import { useState, useEffect } from 'react'
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, Modal, ScrollView, TextInput, Platform } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { api } from '@saccosphere/api-client'
import { loadRefreshToken } from '../../hooks/useAuth'
import { useTheme } from '../../theme/ThemeProvider'
import { usePreferencesStore } from '../../store/usePreferencesStore'

const BIOMETRIC_TOKEN_KEY = 'saccosphere_biometric_refresh_token'
const INSTALL_ID_KEY = 'saccosphere_install_id'

function generateRandomId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

// A stable per-install identifier for trusted-device registration.
// Device.osBuildId/modelName are shared by every unit of the same phone
// model/firmware — using them as a "device ID" lets two different physical
// phones collide and corrupt each other's trusted-device/revocation state.
async function getOrCreateInstallId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(INSTALL_ID_KEY)
  if (existing) return existing
  const id = generateRandomId()
  await SecureStore.setItemAsync(INSTALL_ID_KEY, id)
  return id
}


export default function SecurityScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const [biometricSupported, setBiometricSupported] = useState(false)
  const [biometricEnabled, setBiometricEnabled] = useState(false)
  const [loadingBiometrics, setLoadingBiometrics] = useState(false)
  const autoLockEnabled = usePreferencesStore((s) => s.autoLockEnabled)
  const setAutoLockEnabled = usePreferencesStore((s) => s.setAutoLockEnabled)

  const [passwordModalVisible, setPasswordModalVisible] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const [devices, setDevices] = useState<any[]>([])
  const [loadingDevices, setLoadingDevices] = useState(false)
  const [devicesLoadError, setDevicesLoadError] = useState(false)

  useEffect(() => {
    checkBiometricStatus()
    loadDevices()
  }, [])

  const loadDevices = async () => {
    setLoadingDevices(true)
    setDevicesLoadError(false)
    try {
      const res = await api.auth.getDevices()
      setDevices(Array.isArray(res) ? res : [])
    } catch (err) {
      console.warn('Failed to load trusted devices:', err)
      setDevicesLoadError(true)
    } finally {
      setLoadingDevices(false)
    }
  }

  const handleRevokeDevice = (deviceId: string, deviceName: string) => {
    Alert.alert(
      'Revoke Device',
      `Are you sure you want to revoke trusted access for "${deviceName || deviceId}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.auth.revokeDevice(deviceId)
              Alert.alert('Success', 'Device revoked successfully.')
              loadDevices()
            } catch (err) {
              Alert.alert('Error', 'Failed to revoke device access.')
            }
          },
        },
      ]
    )
  }

  const checkBiometricStatus = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync()
    const enrolled = await LocalAuthentication.isEnrolledAsync()
    setBiometricSupported(compatible && enrolled)

    if (compatible && enrolled) {
      const stored = await SecureStore.getItemAsync(BIOMETRIC_TOKEN_KEY)
      setBiometricEnabled(!!stored)
    }
  }

  const toggleBiometric = async () => {
    if (!biometricSupported) {
      Alert.alert('Unsupported', 'Biometric authentication is not set up on this device.')
      return
    }

    if (biometricEnabled) {
      setLoadingBiometrics(true)
      try {
        // Tell the server first — only clear the local token once it's
        // confirmed, so a failed request can't desync local/server state
        // (local token gone but server still thinks biometric is enabled).
        const deviceId = await getOrCreateInstallId()
        await api.auth.registerDevice({
          device_id: deviceId,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          biometric_enabled: false,
        })
        await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY)
        setBiometricEnabled(false)
      } catch (err) {
        console.error(err)
        Alert.alert('Error', 'Failed to disable biometric login on the server. Please try again.')
      } finally {
        setLoadingBiometrics(false)
      }
    } else {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Enable Biometric Login',
      })
      if (result.success) {
        setLoadingBiometrics(true)
        try {
          // Persist the real refresh token (SecureStore on native, localStorage
          // on web — both handled by loadRefreshToken) so biometric login can
          // exchange it later.
          const currentRefreshToken = (await loadRefreshToken()) || ''
          if (!currentRefreshToken) {
            Alert.alert('Sign in again', 'Please sign out and back in before enabling biometric login.')
            return
          }
          await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, currentRefreshToken, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          })

          const deviceId = await getOrCreateInstallId()
          await api.auth.registerDevice({
            device_id: deviceId,
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
            biometric_enabled: true,
          })
          setBiometricEnabled(true)
          Alert.alert('Success', 'Biometric login is now enabled.')
        } catch (err) {
          console.error(err)
          await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY).catch(() => {})
          Alert.alert('Error', 'Failed to enable biometric login on the server.')
        } finally {
          setLoadingBiometrics(false)
        }
      }
    }
  }

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match')
      return
    }
    setChangingPassword(true)
    try {
      await api.auth.changePassword({ old_password: oldPassword, new_password: newPassword, new_password2: confirmPassword })
      Alert.alert('Success', 'Password changed successfully')
      setPasswordModalVisible(false)
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to change password')
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ marginBottom: 12 }}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Security</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
        {/* Biometrics */}
        <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: c.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, paddingRight: 16 }}>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>Biometric Login</Text>
              <Text style={{ color: c.textMuted, fontSize: 13 }}>Use FaceID or Fingerprint to log in securely without entering your password.</Text>
            </View>
            <TouchableOpacity 
              style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: biometricEnabled ? c.success : c.surface, borderWidth: 1, borderColor: biometricEnabled ? c.success : c.border, padding: 2, justifyContent: 'center' }}
              onPress={toggleBiometric}
              disabled={loadingBiometrics}
            >
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: biometricEnabled ? 'flex-end' : 'flex-start' }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Auto-lock */}
        {biometricSupported && (
          <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: c.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>Auto-lock</Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>Require FaceID or Fingerprint again if the app has been in the background for a while.</Text>
              </View>
              <TouchableOpacity
                style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: autoLockEnabled ? c.success : c.surface, borderWidth: 1, borderColor: autoLockEnabled ? c.success : c.border, padding: 2, justifyContent: 'center' }}
                onPress={() => setAutoLockEnabled(!autoLockEnabled)}
                accessibilityRole="switch"
                accessibilityState={{ checked: autoLockEnabled }}
              >
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: autoLockEnabled ? 'flex-end' : 'flex-start' }} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Change Password */}
        <TouchableOpacity 
          style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}
          onPress={() => setPasswordModalVisible(true)}
        >
          <View>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>Change Password</Text>
            <Text style={{ color: c.textMuted, fontSize: 13 }}>Update your account password securely.</Text>
          </View>
          <Text style={{ color: c.textMuted, fontSize: 18 }}>{'>'}</Text>
        </TouchableOpacity>

        {/* USSD PIN */}
        <TouchableOpacity
          style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}
          onPress={() => router.push('/(member)/ussd-pin')}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>USSD PIN</Text>
            <Text style={{ color: c.textMuted, fontSize: 13 }}>Set or change the PIN you use to dial in from a feature phone.</Text>
          </View>
          <Text style={{ color: c.textMuted, fontSize: 18 }}>{'>'}</Text>
        </TouchableOpacity>

        {/* Trusted Registered Devices */}
        <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>Trusted Devices</Text>
              <Text style={{ color: c.textMuted, fontSize: 13 }}>Manage devices with biometric/trusted access.</Text>
            </View>
            {loadingDevices && <ActivityIndicator color={c.success} size="small" />}
          </View>

          {devicesLoadError && !loadingDevices ? (
            <View>
              <Text style={{ color: c.danger, fontSize: 13, fontStyle: 'italic', marginBottom: 6 }}>Couldn&apos;t load trusted devices.</Text>
              <TouchableOpacity onPress={loadDevices}>
                <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : devices.length === 0 && !loadingDevices ? (
            <Text style={{ color: c.textMuted, fontSize: 13, fontStyle: 'italic' }}>No registered trusted devices found.</Text>
          ) : (
            devices.map((d: any) => (
              <View key={d.device_id || d.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 0.5, borderTopColor: c.border }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{d.device_name || d.device_id || 'Device'}</Text>
                  <Text style={{ color: c.textMuted, fontSize: 12 }}>Platform: {d.platform || 'Mobile'} · Biometric: {d.biometric_enabled ? 'Yes' : 'No'}</Text>
                </View>
                <TouchableOpacity
                  style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.4)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}
                  onPress={() => handleRevokeDevice(d.device_id || d.id, d.device_name || d.device_id)}
                >
                  <Text style={{ color: c.danger, fontSize: 12, fontWeight: '600' }}>Revoke</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Change Password Modal */}
      <Modal visible={passwordModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}
          behavior="padding"
        >
          <View style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderTopWidth: 1, borderColor: c.border }}>
            <View style={{ width: 36, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', marginBottom: 16 }}>Change Password</Text>

            <TextInput
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 12, color: c.text, backgroundColor: c.surface }}
              placeholder="Current Password"
              placeholderTextColor={c.textMuted}
              secureTextEntry
              value={oldPassword}
              onChangeText={setOldPassword}
            />
            <TextInput
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 12, color: c.text, backgroundColor: c.surface }}
              placeholder="New Password"
              placeholderTextColor={c.textMuted}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TextInput
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 24, color: c.text, backgroundColor: c.surface }}
              placeholder="Confirm New Password"
              placeholderTextColor={c.textMuted}
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <TouchableOpacity
              style={{ backgroundColor: c.accent, borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 }}
              onPress={handleChangePassword}
              disabled={changingPassword || !oldPassword || !newPassword || !confirmPassword}
            >
              {changingPassword ? <ActivityIndicator color={c.onAccent} /> : <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '600' }}>Save Changes</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 16, alignItems: 'center' }}
              onPress={() => {
                setPasswordModalVisible(false)
                setOldPassword('')
                setNewPassword('')
                setConfirmPassword('')
              }}
            >
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  )
}

