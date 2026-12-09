/** Shared HTTP route constants between the Host plugin and Browser client. */

/** Absolute pathname registered on the Host connection router. */
export const PEAK_CONTEXT_STATUS_PATH = '/api/peak-context.status'

/** Document-relative route addressed by the browser client. */
export const PEAK_CONTEXT_STATUS_ROUTE = PEAK_CONTEXT_STATUS_PATH.slice(1)
