import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { branches, transfers } from '@saccosphere/api-client'
import { View, Text, TextInput, TouchableOpacity } from 'react-native'
import { useTheme } from '../theme/ThemeProvider'

export function MoveBranch({sacco,slug,home}:{sacco:string;slug:string;home?:string}) {
  const {colors:c}=useTheme()
  const [open,toggle]=useState(false)
  const [target,choose]=useState('')
  const [reason,explain]=useState('')
  const list=useQuery({queryKey:['public-branches',slug],queryFn:()=>branches.publicList(slug),retry:false})
  const current=useQuery({queryKey:['member-transfer',sacco],queryFn:()=>transfers.mine(sacco),enabled:open,retry:false})
  const send=useMutation({mutationFn:()=>transfers.ask(sacco,target,reason),onSuccess:()=>current.refetch()})
  if (!list.data || list.data.length<2) return null
  return <View style={{paddingVertical:10}}>
    <TouchableOpacity onPress={()=>toggle(!open)}><Text style={{color:c.accent}}>{open?'Close':'Ask to move branch'}</Text></TouchableOpacity>
    {open && (send.isSuccess || current.data ? <Text style={{color:c.text}}>Transfer requested · {current.data?.status ?? 'Waiting for approval'}</Text> :
      current.isLoading || current.error ? <Text style={{color:c.text}}> {current.isLoading?'Checking requests…':'Unable to verify open requests.'}</Text> :
      <View>{list.data.filter(b=>b.id!==home).map(b=><TouchableOpacity key={b.id} onPress={()=>choose(b.id)}>
        <Text style={{paddingVertical:8,color:c.text}}>{target===b.id?'● ':'○ '}{b.name}</Text>
      </TouchableOpacity>)}
      <TextInput placeholder="Reason for moving" value={reason} onChangeText={explain} style={{padding:12,color:c.text,borderColor:c.border,borderWidth:1}}/>
      <TouchableOpacity disabled={!target||!reason.trim()||send.isPending} onPress={()=>send.mutate()}>
        <Text style={{color:c.accent,paddingVertical:12}}>Submit request</Text>
      </TouchableOpacity>
      {send.error && <Text style={{color:c.text}}>{send.error.message}</Text>}
    </View>)}
  </View>
}
