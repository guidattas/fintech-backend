import { Injectable } from '@nestjs/common'
import { Server } from 'socket.io'
import {
  BalanceUpdatedPayload,
  NotificationPayload,
  PixReceivedPayload,
  RealtimeEvent,
} from './realtime.events'

@Injectable()
export class RealtimeService {
  private server: Server | null = null

  setServer(server: Server) {
    this.server = server
  }

  private emitToUser(userId: string, event: string, payload: unknown) {
    if (!this.server) return
    this.server.to(`user:${userId}`).emit(event, payload)
  }

  balanceUpdated(userId: string, payload: BalanceUpdatedPayload) {
    this.emitToUser(userId, RealtimeEvent.BALANCE_UPDATED, payload)
  }

  pixReceived(userId: string, payload: PixReceivedPayload) {
    this.emitToUser(userId, RealtimeEvent.PIX_RECEIVED, payload)
  }

  notification(userId: string, payload: NotificationPayload) {
    this.emitToUser(userId, RealtimeEvent.NOTIFICATION, payload)
  }
}
