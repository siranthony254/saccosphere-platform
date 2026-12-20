import { Redirect } from 'expo-router'
import { exploreHref } from '../lib/navigation'

/** Old address, kept so existing links still work. */
export default function DiscoverRedirect() {
  return <Redirect href={exploreHref('saccos')} />
}
