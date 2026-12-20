import { existsSync, readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { phoneUrl, whatsappUrl } from '../contactLinks'
import { isMainTabPath, tabForPath, toExploreSection } from '../navigation'

describe('tabForPath', () => {
  it.each([
    ['/', 'index'],
    ['/activity', 'index'],
    ['/notifications', 'index'],
    ['/explore', 'explore'],
    ['/discover/umoja-sacco/apply', 'explore'],
    ['/standing-orders', 'explore'],
    ['/governance/election', 'explore'],
    ['/(member)/credit-score', 'explore'],
    ['/account', 'account'],
    ['/security', 'account'],
    ['/ussd-pin', 'account'],
    ['/support', 'account'],
    ['/report-problem', 'account'],
    ['/support-requests', 'account'],
    ['/support-request', 'account'],
    ['/settings', 'settings'],
  ])('%s lights %s', (path, tab) => expect(tabForPath(path)).toBe(tab))

  it('leaves the current tab lit for the assistant', () => expect(tabForPath('/assistant')).toBeNull())
})

describe('isMainTabPath', () => {
  it.each(['/', '/explore', '/account', '/settings'])('%s shows the assistant button', (path) => expect(isMainTabPath(path)).toBe(true))
  it.each(['/withdraw', '/assistant', '/discover/umoja', '/support'])('%s hides it', (path) => expect(isMainTabPath(path)).toBe(false))
})

describe('toExploreSection', () => {
  it('keeps known sections and falls back to SACCOs', () => {
    expect(toExploreSection('financials')).toBe('financials')
    expect(toExploreSection(['services'])).toBe('services')
    expect(toExploreSection('nonsense')).toBe('saccos')
    expect(toExploreSection(undefined)).toBe('saccos')
  })
})

// Expo Router turns every unregistered file here into a stray, blank tab.
it('registers every member page in the tab layout', () => {
  const root = join(__dirname, '../../app/(member)')
  const layout = readFileSync(join(root, '_layout.tsx'), 'utf8')
  const pages = (dir: string, prefix = ''): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      if (entry.isDirectory()) {
        // A folder with its own layout counts as one page.
        if (existsSync(join(dir, entry.name, '_layout.tsx'))) return [prefix + entry.name]
        return pages(join(dir, entry.name), `${prefix}${entry.name}/`)
      }
      return entry.name === '_layout.tsx' ? [] : [prefix + entry.name.replace('.tsx', '')]
    })
  const missing = pages(root).filter((page) => !layout.includes(`name="${page}"`) && !layout.includes(`name: '${page}'`))
  expect(missing).toEqual([])
})

describe('contact links', () => {
  it('turns local numbers into WhatsApp links', () => {
    expect(whatsappUrl('0712 345 678')).toBe('https://wa.me/254712345678')
    expect(whatsappUrl('+254 712 345 678')).toBe('https://wa.me/254712345678')
  })
  it('strips spaces for calls', () => expect(phoneUrl('+254 712 526 489')).toBe('tel:+254712526489'))
})
