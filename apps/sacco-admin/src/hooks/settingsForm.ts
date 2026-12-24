import { z } from 'zod'

const amount = (digits:number) => z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter a non-negative amount with up to two decimal places.').refine(value=>value.split('.')[0].length<=digits,'Amount exceeds the field limit.')
const optionalInteger = (max:number) => z.union([
  z.literal('').transform(()=>null),
  z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max)),
])
export const settingsForm = z.object({
  guarantor_type_allowed:z.enum(['MEMBER_ONLY','EXTERNAL_ONLY','BOTH']),
  min_loan_amount:amount(10),
  max_loan_amount:amount(10),
  loan_multiplier:z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(32767)),
  registration_fee:amount(8),
  monthly_contribution_amount:amount(8),
  minimum_age:optionalInteger(100),
  minimum_share_capital:z.union([z.literal('').transform(()=>null),amount(16)]),
  contribution_day:optionalInteger(31),
  sms_daily_limit:z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().nonnegative()),
}).refine(v=>Number(v.max_loan_amount)>=Number(v.min_loan_amount),{
  path:['max_loan_amount'], message:'Must be at least the minimum loan amount.',
})
