/**
 * What the recovery page shows:
 *
 *   address             no flow in the address: ask which address to mail
 *   code                a flow that takes the code of the mail
 *   address-after-flow  a flow that takes none, such as one that replaced an
 *                       expired flow: its messages, then the address
 *   link-expired        Kratos no longer has the flow, or not for this browser
 *   link-used           the code of this flow was accepted before
 *   unreachable         Kratos did not say: the link may still be good
 */
export type RecoveryStep =
  | "address"
  | "loading"
  | "code"
  | "address-after-flow"
  | "link-expired"
  | "link-used"
  | "unreachable"

interface RecoveryPageState {
  hasFlow: boolean
  loading: boolean
  failed: boolean
  /** The status Kratos refused the flow with, null when it did not answer. */
  failedStatus: number | null
  /** The flow's state, "" when Kratos sent none. */
  state: string
  /** The names of the inputs the flow shows. */
  fieldNames: readonly string[]
}

const FLOW_GONE_STATUSES: readonly number[] = [403, 404, 410]

export function resolveRecoveryStep(page: RecoveryPageState): RecoveryStep {
  if (!page.hasFlow) return "address"
  if (page.loading) return "loading"
  if (page.failed) {
    return page.failedStatus !== null && FLOW_GONE_STATUSES.includes(page.failedStatus) ? "link-expired" : "unreachable"
  }
  // Kratos still shows the code form of a finished flow, and refuses its code.
  if (page.state === "passed_challenge") return "link-used"
  return page.fieldNames.includes("code") ? "code" : "address-after-flow"
}

const LONGEST_ADDRESS_BYTES = 254

/**
 * Whether the backend takes this for an address: the same check as its own,
 * and looser than `isValidEmail`. Recovery is the last way into an account, so
 * an unusual address must not be stopped here.
 */
export function isRecoveryAddress(address: string): boolean {
  return /^[^@ \t\r\n]+@[^ \t\r\n]+$/.test(address) && new TextEncoder().encode(address).length <= LONGEST_ADDRESS_BYTES
}

/**
 * Whether a settings flow is the one that Kratos opens after a recovery. The
 * backend can take every sign-in method off the account just before that, but
 * the flow still lists them: only its password form is up to date.
 */
export function isSettingsFlowOfRecovery(requestUrl: string): boolean {
  return /^[^?#]*\/self-service\/recovery(?:[?#]|$)/.test(requestUrl)
}
