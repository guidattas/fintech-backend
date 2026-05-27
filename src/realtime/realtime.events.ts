export const RealtimeEvent = {
  BALANCE_UPDATED: 'balance_updated',
  PIX_RECEIVED: 'pix_received',
  NOTIFICATION: 'notification',
} as const

export type BalanceUpdatedPayload = {
  walletId: string
  saldo: number
  balance: number
}

export type PixReceivedPayload = {
  chargeId: string
  amount: number
  transactionId: string
  saldo: number
}

export type NotificationPayload = {
  type: 'success' | 'info' | 'warning'
  title: string
  message: string
}
