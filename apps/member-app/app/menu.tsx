import { Redirect } from 'expo-router'

/** Old address, kept so existing links still work. */
export default function MenuRedirect() {
  return <Redirect href={'/(member)/account'} />
}
