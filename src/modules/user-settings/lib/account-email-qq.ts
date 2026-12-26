/**
 * The QQ number whose own mailbox the address is, or "" when it is none.
 * Other names of a QQ mailbox do not say the number, and eleven digits can be
 * a phone number. The backend applies the same rule to the address it has.
 */
export function qqOfAccountEmail(email: string | null | undefined): string {
  return /^([1-9][0-9]{4,9})@qq\.com$/.exec(email?.trim().toLowerCase() ?? "")?.[1] ?? ""
}
