import { Redirect } from 'expo-router'
import { exploreHref } from '../lib/navigation'

/** Old address, kept so existing links still work. */
export default function ServicesRedirect() {
  return <Redirect href={exploreHref('services')} />
}
