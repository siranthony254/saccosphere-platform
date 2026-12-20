import { APP_TOPICS, SACCO_TOPICS, shortDate, supportError } from '../supportTopics'

describe('support topics', () => {
  it('has no topic that could go to both a SACCO and SaccoSphere', () => {
    const values = [...SACCO_TOPICS, ...APP_TOPICS].map((topic) => topic.value)
    expect(new Set(values).size).toBe(values.length)
  })
})

describe('supportError', () => {
  it('points to the request that is already open', () => {
    expect(supportError({ message: 'Invalid', fields: { request_id: ['abc'], detail: ['You already have an open request about this.'] } }))
      .toEqual({ message: 'You already have an open request about this.', requestId: 'abc' })
  })
  it('falls back to the message, then to plain words', () => {
    expect(supportError({ message: 'No connection' }).message).toBe('No connection')
    expect(supportError(undefined).message).toBe('Could not send. Please try again.')
  })
})

it('shows dates in Nairobi time', () => expect(shortDate('2026-12-20T22:30:00Z')).toContain('21'))
