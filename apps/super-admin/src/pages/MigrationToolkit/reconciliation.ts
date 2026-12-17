// Match ReconciliationInputSerializer's DecimalField(14, 2) without
// rounding through a floating-point number or discarding member-number zeros.
export function parseTotals(text: string): Record<string, string> {
  const totals = new Map<string, string>()
  for (const [index, line] of text.split('\n').entries()) {
    if (!line.trim()) continue
    const fields = line.split(',').map(value => value.trim())
    const [member, amount] = fields
    if (!totals.size && fields.length === 2 && member === 'member_number' && amount === 'amount') continue
    if (!member || fields.length !== 2 || !/^-?\d{1,12}(?:\.\d{1,2})?$/.test(amount)) {
      throw new Error(`Line ${index + 1} needs a member number and an amount with at most two decimal places.`)
    }
    if (totals.has(member)) throw new Error(`Duplicate member number on line ${index + 1}.`)
    totals.set(member, amount)
  }
  if (!totals.size) throw new Error('Enter at least one member total.')
  return Object.fromEntries(totals)
}
