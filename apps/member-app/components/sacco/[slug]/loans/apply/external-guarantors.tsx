import * as ImagePicker from 'expo-image-picker'
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@saccosphere/api-client'
import { useLoan } from '../../../../../hooks/useLoans'
import { useQuery, useMutation } from '@tanstack/react-query'
import { DeepSpaceBackground } from '../../../../DeepSpaceBackground'
import { useTheme } from '../../../../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

export default function ExternalGuarantorsScreen() {
  const { slug, loanId } = useLocalSearchParams<{ slug: string; loanId?: string }>()
  const insets = useSafeAreaInsets()
  const { colors: c } = useTheme()
  const { data: loan } = useLoan(loanId ?? '')

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [employmentStatus, setEmploymentStatus] = useState('')
  const [monthlyIncome, setMonthlyIncome] = useState('')
  type Photo = {uri:string;name:string;type:string;file?:File}
  const [photos,setPhotos] = useState<{id_front?:Photo;id_back?:Photo}>({})
  async function pick(side:'id_front'|'id_back'){
    try {
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images']})
      if(result.canceled)return
      const image=result.assets[0]
      if(!['image/jpeg','image/png'].includes(image.mimeType || '') || (image.fileSize ?? 0)>=5*1024*1024){
        Alert.alert('Choose a JPEG or PNG under 5 MB.')
        return
      }
      const photo={uri:image.uri,type:image.mimeType!,name:side+(image.mimeType==='image/png'?'.png':'.jpg'),file:image.file}
      setPhotos(prev=>({...prev,[side]:photo}))
    } catch {Alert.alert('Could not read the image.')}
  }
  const [amount, setAmount] = useState('')

  useEffect(() => {
    if (!loanId) {
      router.replace({ pathname: '/sacco/[slug]/loans', params: { slug } })
    }
  }, [loanId, slug])

  const { data: existingExternal = [], isError, refetch } = useQuery({
    queryKey: ['externalGuarantors', loanId],
    queryFn: () => api.loans.getExternalGuarantors(loanId!),
    enabled: !!loanId,
  })

  const { mutate: submitExternal, isPending } = useMutation({
    mutationFn: () =>
      api.loans.submitExternalGuarantor(loanId!, {
        full_name: fullName,
        phone_number: phone,
        id_number: idNumber,
        employment_status: employmentStatus.trim().toUpperCase().replace(/[ -]+/g, '_'),
        monthly_income: monthlyIncome, guarantee_amount: amount, ...photos,
      }),
    onSuccess: result => {
      setPhotos({})
      Alert.alert('Request recorded', result.status==='PENDING_SMS'?'SMS delivery is pending.':'SMS sent.')
      setFullName('')
      setPhone('')
      setIdNumber('')
      setEmploymentStatus('')
      setMonthlyIncome('')
      setAmount('')
      refetch()
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  })

  if (!loanId) return null

  const isValid = loan?.id === loanId && loan?.status === 'guarantors_pending' &&
    fullName.trim().length > 2 && phone.length > 8 && /^\d{8}$/.test(idNumber) &&
    ['EMPLOYED','SELF_EMPLOYED','BUSINESS_OWNER','RETIRED','OTHER'].includes(employmentStatus.trim().toUpperCase().replace(/[ -]+/g, '_')) &&
    /^\d{1,8}(?:\.\d{1,2})?$/.test(monthlyIncome) && /^\d{1,8}(?:\.\d{1,2})?$/.test(amount) &&
    Number(amount) >= 100 && Number(amount) <= loan.amount_requested

  return (
    <DeepSpaceBackground>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, paddingTop: insets.top }}
      >
        <View className="flex-row items-center mb-6">
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" className="mr-3">
            <Text className="text-lg" style={{ color: c.textMuted }}>←</Text>
          </TouchableOpacity>
          <View>
            <Text className="text-xl font-bold" style={{ color: c.text }}>Loan guarantors</Text>
            <Text className="text-[12px] font-bold uppercase tracking-wider" style={{ color: c.textFaint }}>Ref {loanId}</Text>
          </View>
        </View>

        <View className="flex-row gap-2 mb-6">
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.border }} />
        </View>

      <Text className="text-sm font-semibold mb-2" style={{ color: c.text }}>Add External Guarantor</Text>
      <Text className="text-xs leading-[20px] mb-5" style={{ color: c.textMuted }}>
        Provide details of someone who is not a member of the SACCO but is willing to guarantee your loan. They will be contacted to provide their consent and KYC details.
      </Text>

      {isError && <Text style={{ color: c.danger }}>Unable to load existing requests.</Text>}
      {existingExternal.length > 0 && (
        <View className="mb-6 border rounded-xl p-4" style={{ backgroundColor: c.surfaceAlt, borderColor: c.border }}>
          <Text className="text-xs font-semibold mb-3" style={{ color: c.text }}>Requested External Guarantors ({existingExternal.length})</Text>
          <View className="gap-2">
            {existingExternal.map((g: any, i: number) => (
              <View key={g.id || i} className="flex-row justify-between items-center py-2 border-b" style={{ borderColor: c.border }}>
                <View>
                  <Text className="text-xs font-medium" style={{ color: c.text }}>{g.full_name || g.guarantor_name}</Text>
                  <Text className="text-[12px]" style={{ color: c.textMuted }}>{g.phone_number || g.guarantor_phone} · ID: ••••{String(g.id_number || '').slice(-4)} · {currencyCode()} {g.guarantee_amount}</Text>
                </View>
                <View className="px-2 py-1 rounded border" style={{ backgroundColor: c.accentSoft, borderColor: c.border }}>
                  <Text className="text-[12px] font-bold uppercase" style={{ color: c.accent }}>{g.status?.replace(/_/g,' ') || 'Unavailable'}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View className="gap-4 mb-6">
        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>Full Name <Text style={{ color: c.danger }}>*</Text></Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="John Doe"
            placeholderTextColor={c.textFaint}
            value={fullName}
            onChangeText={setFullName}
          />
        </View>

        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>Phone Number <Text style={{ color: c.danger }}>*</Text></Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="+254 700 000000"
            placeholderTextColor={c.textFaint}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>

        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>ID Number <Text style={{ color: c.danger }}>*</Text></Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="8-digit ID number"
            placeholderTextColor={c.textFaint}
            keyboardType="numeric"
            maxLength={8}
            value={idNumber}
            onChangeText={setIdNumber}
          />
        </View>

        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>Employment Status</Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="Employed, self-employed, business owner, retired or other"
            placeholderTextColor={c.textFaint}
            value={employmentStatus}
            onChangeText={setEmploymentStatus}
          />
        </View>

        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>Monthly Income</Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="e.g. 50000"
            placeholderTextColor={c.textFaint}
            keyboardType="numeric"
            value={monthlyIncome}
            onChangeText={setMonthlyIncome}
          />
        </View>

        <View>
          <Text className="text-xs font-medium mb-1.5" style={{ color: c.textMuted }}>Guarantee amount ({currencyCode()} 100 minimum, up to the loan amount)</Text>
          <TextInput
            className="border rounded-xl p-3 text-xs"
            style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }}
            placeholder="e.g. 50000"
            placeholderTextColor={c.textFaint}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
      </View>

      {(['id_front','id_back'] as const).map(side=><TouchableOpacity key={side} disabled={isPending}
        onPress={()=>photos[side]?setPhotos(prev=>({...prev,[side]:undefined})):pick(side)} style={{paddingVertical:12}}>
        <Text style={{color:c.accent}}>{photos[side]?'Remove':'Attach'} ID {side==='id_front'?'front':'back'} (optional)</Text>
      </TouchableOpacity>)}
      <TouchableOpacity
        className={`rounded-xl p-3.5 items-center mb-4 ${(!isValid || isPending) ? 'opacity-50' : ''}`} style={{ backgroundColor: c.accent }}
        onPress={() => submitExternal()}
        disabled={!isValid || isPending}
      >
        {isPending ? <ActivityIndicator color={c.onAccent} /> : <Text className="text-xs font-semibold" style={{ color: c.onAccent }}>Submit External Guarantor</Text>}
      </TouchableOpacity>

      <TouchableOpacity
        className="border rounded-xl p-3.5 items-center"
        style={{ backgroundColor: c.surfaceAlt, borderColor: c.border }}
        onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back"
      >
        <Text className="text-xs font-semibold" style={{ color: c.text }}>Back to loan</Text>
      </TouchableOpacity>
      </ScrollView>
    </DeepSpaceBackground>
  )
}
