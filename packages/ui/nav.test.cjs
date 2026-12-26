// Run with node --test packages/ui/nav.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')

require.extensions['.ts'] = (mod, file) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  })
  mod._compile(outputText, file)
}
const { groupItems, matchItem, sectionOf, searchItems, relatedItems } = require('./src/nav/model.ts')

const item = (path, label, extra = {}) => ({ path, label, icon: 'users', description: label + ' page', ...extra })
const areas = [
  { id: 'members', label: 'Members', icon: 'users', description: '', paths: ['/members', '/kyc', '/applications'] },
  { id: 'loans', label: 'Loans and credit', icon: 'coins', description: '', paths: ['/loans', '/credit-bureau'] },
  { id: 'empty', label: 'Nothing allowed', icon: 'gem', description: '', paths: ['/dividends'] },
]

test('an area shows only the pages the role allows, in the area order, and hides when empty', () => {
  const allowed = [item('/loans', 'Loan approvals'), item('/kyc', 'KYC Review'), item('/members', 'Members')]
  const sections = groupItems(allowed, areas)
  assert.deepEqual(sections.map(s => [s.id, s.items.map(i => i.path)]), [['members', ['/members', '/kyc']], ['loans', ['/loans']]])
})

test('a page no area names still appears, under More', () => {
  const sections = groupItems([item('/members', 'Members'), item('/new-page', 'New page')], areas)
  assert.deepEqual(sections.at(-1).items.map(i => i.path), ['/new-page'])
  assert.equal(sections.at(-1).label, 'More')
})

test('a nested page belongs to the closest menu item', () => {
  const items = [item('/reports', 'Reports'), item('/reports/archive', 'Past reports'), item('/members', 'Members')]
  assert.equal(matchItem(items, '/reports/archive/').path, '/reports/archive')
  assert.equal(matchItem(items, '/members/123').path, '/members')
  assert.equal(matchItem(items, '/membership'), undefined)
  const sections = groupItems([item('/kyc', 'KYC Review')], areas)
  assert.equal(sectionOf(sections, '/kyc').section.id, 'members')
})

test('search finds a page by name first, then by what it does', () => {
  const sections = groupItems([
    item('/kyc', 'KYC Review', { keywords: 'IPRS ID identity' }), item('/loans', 'Loan approvals'),
    item('/credit-bureau', 'Credit Bureau', { keywords: 'CRB loans score' }),
  ], areas)
  assert.deepEqual(searchItems(sections, 'iprs').map(r => r.item.path), ['/kyc'])
  assert.equal(searchItems(sections, 'loan')[0].item.path, '/loans')
  assert.equal(searchItems(sections, 'nothing like this').length, 0)
})

test('related shortcuts only name pages the role allows', () => {
  const items = [item('/applications', 'Applications'), item('/kyc', 'KYC Review')]
  const related = { '/applications': ['/kyc', '/credit-bureau'] }
  assert.deepEqual(relatedItems(related, items, '/applications/42').map(i => i.path), ['/kyc'])
})
