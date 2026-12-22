export interface SendQQMailVerificationPayload {
    qq: string
    challengeToken?: string
}

export interface VerifyQQPayload {
    qq: string
    oneTimePassword: string
}
