import { useState } from 'react'
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, Modal, Image, ScrollView } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { useCurrentUser } from '../../store/useAuthStore'
import { Icon } from '../../components/ui/Icon'
import { PersonalDetailsToggle } from '../../components/ui/PersonalDetailsToggle'
import { useTheme } from '../../theme/ThemeProvider'
import { usePreferencesStore } from '../../store/usePreferencesStore'

export default function PersonalInfoScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const user = useCurrentUser()
  const hidden = usePreferencesStore((s) => s.personalDetailsHidden)

  const [kycModalVisible, setKycModalVisible] = useState(false)
  const [kycImage, setKycImage] = useState<string | null>(null)
  const [uploadingKyc, setUploadingKyc] = useState(false)

  const { data: kycStatus, refetch: refetchKycStatus } = useQuery({
    queryKey: ['kycStatus'],
    queryFn: () => api.kyc.getStatus(),
    staleTime: 30_000,
  })

  const details = [
    { label: 'Name', value: user ? `${user.first_name} ${user.last_name}`.trim() : '' },
    { label: 'Email', value: user?.email },
    { label: 'Phone', value: user?.phone ?? user?.phone_number },
  ]

  const pickImage = async (useCamera: boolean) => {
    const permissionResult = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()

    if (permissionResult.granted === false) {
      Alert.alert('Permission denied', `We need ${useCamera ? 'camera' : 'gallery'} permissions to upload KYC documents.`)
      return
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, quality: 0.7 })

    if (!result.canceled) {
      setKycImage(result.assets[0].uri)
    }
  }

  const handleUploadKyc = async () => {
    if (!kycImage) return
    setUploadingKyc(true)
    try {
      await api.kyc.uploadDocument({
        document_type: 'id_front',
        file: { uri: kycImage, name: 'kyc_id.jpg', type: 'image/jpeg' },
      })
      Alert.alert('Success', 'KYC document uploaded successfully. Our team will review it shortly.')
      refetchKycStatus()
      setKycModalVisible(false)
      setKycImage(null)
    } catch (err: any) {
      Alert.alert('Error', err?.message || err?.response?.data?.message || 'Failed to upload KYC document')
    } finally {
      setUploadingKyc(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ marginBottom: 12 }}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Personal information</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
        <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>Your details</Text>
            <PersonalDetailsToggle size={16} color={c.textMuted} />
          </View>
          {details.map((row) => (
            <View key={row.label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10 }}>
              <Text style={{ color: c.textMuted, fontSize: 13 }}>{row.label}</Text>
              <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{hidden ? '•••••' : row.value || 'Not saved'}</Text>
            </View>
          ))}
        </View>

        {/* KYC status */}
        <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 }}>KYC Status</Text>
              <Text style={{ color: c.textMuted, fontSize: 13 }}>
                {kycStatus?.status_display || kycStatus?.status || user?.kyc_status || 'Not started'}
                {kycStatus?.iprs_verified ? ' - IPRS verified' : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setKycModalVisible(true)} style={{ backgroundColor: c.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text style={{ color: c.onAccent, fontSize: 12, fontWeight: '700' }}>
                {kycStatus?.status === 'rejected' || kycStatus?.status === 'iprs_rejected' ? 'Resubmit' : 'Upload'}
              </Text>
            </TouchableOpacity>
          </View>
          {(kycStatus?.rejection_reason || kycStatus?.admin_review_reason || kycStatus?.iprs_error) ? (
            <Text style={{ color: c.danger, fontSize: 12, lineHeight: 17, marginTop: 10 }}>
              {kycStatus.rejection_reason || kycStatus.admin_review_reason || kycStatus.iprs_error}
            </Text>
          ) : null}
          <Text style={{ color: c.textFaint, fontSize: 12, marginTop: 8 }}>
            Documents on file: {kycStatus?.has_passport ? 'Passport' : [kycStatus?.has_id_front ? 'ID front' : null, kycStatus?.has_id_back ? 'ID back' : null].filter(Boolean).join(', ') || 'None'}
          </Text>
        </View>
      </ScrollView>

      {/* Upload KYC Modal */}
      <Modal visible={kycModalVisible} transparent animationType="slide">
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderTopWidth: 1, borderColor: c.border }}>
            <View style={{ width: 36, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>Upload KYC Document</Text>
            <Text style={{ color: c.textMuted, fontSize: 13, marginBottom: 24 }}>Select a document type to upload for verification.</Text>

            {kycImage ? (
              <View style={{ alignItems: 'center', marginBottom: 24 }}>
                <Image source={{ uri: kycImage }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 12 }} resizeMode="cover" />
                <TouchableOpacity onPress={() => setKycImage(null)}>
                  <Text style={{ color: c.danger, fontSize: 13, fontWeight: '600' }}>Remove Image</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: c.surface, borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: c.border }}
                  onPress={() => pickImage(true)}
                >
                  <Icon name="camera" size={24} color={c.accent} style={{ marginBottom: 8 }} />
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: c.surface, borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: c.border }}
                  onPress={() => pickImage(false)}
                >
                  <Icon name="folder" size={24} color={c.accent} style={{ marginBottom: 8 }} />
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>Choose File</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={{ backgroundColor: kycImage ? c.accent : 'rgba(109, 40, 217, 0.3)', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 }}
              onPress={handleUploadKyc}
              disabled={uploadingKyc || !kycImage}
            >
              {uploadingKyc ? <ActivityIndicator color={c.onAccent} /> : <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '600' }}>Upload Document</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 16, alignItems: 'center' }}
              onPress={() => {
                setKycModalVisible(false)
                setKycImage(null)
              }}
            >
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
