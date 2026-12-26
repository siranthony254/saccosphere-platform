// Shared helpers for errors thrown by the api-client.

/** The message to show; empty when there is no error. */
export const errorMessage = (e: unknown): string => (e as Error | null)?.message ?? ''

/** True when the server wants a fresh step-up code (HTTP 428) before it acts. */
export const needsStepUp = (e: unknown): boolean => (e as { status?: number })?.status === 428
