import { Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { JwtPayload } from 'src/auth/strategies/jwt.strategy'
import { RealtimeService } from './realtime.service'

@Injectable()
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? true,
    credentials: true,
  },
  namespace: '/realtime',
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name)

  @WebSocketServer()
  server: Server

  constructor(
    private jwtService: JwtService,
    private realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.setServer(server)
    this.logger.log('Realtime gateway inicializado (/realtime)')
  }

  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        (client.handshake.query?.token as string)

      if (!token) {
        throw new UnauthorizedException('Token ausente')
      }

      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_SECRET,
      })

      const userId = payload.sub
      client.data.userId = userId
      await client.join(`user:${userId}`)

      this.logger.debug(`Cliente conectado: user:${userId}`)
    } catch {
      client.emit('error', { message: 'Não autorizado' })
      client.disconnect()
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId as string | undefined
    if (userId) {
      this.logger.debug(`Cliente desconectado: user:${userId}`)
    }
  }
}
