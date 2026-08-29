import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'

export interface PushMessage {
  title: string
  body: string
  data?: Record<string, unknown>
}

@Injectable()
export class DevicesService {
  private readonly logger = new Logger(DevicesService.name)

  constructor(private prisma: PrismaService) {}

  async register(responsibleId: string, token: string, platform: 'ios' | 'android') {
    // upsert por token (unique)
    const device = await this.prisma.device.upsert({
      where: { token },
      update: { responsibleId, platform },
      create: { responsibleId, token, platform },
    })
    return { id: device.id, ok: true }
  }

  async sendToResponsible(responsibleId: string, msg: PushMessage) {
    const devices = await this.prisma.device.findMany({ where: { responsibleId } })
    if (devices.length === 0) return { sent: 0 }

    const messages = devices.map((d) => ({
      to: d.token,
      sound: 'default',
      title: msg.title,
      body: msg.body,
      data: msg.data ?? {},
    }))

    try {
      const resp = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      })
      const json = await resp.json().catch(() => null)
      if (!resp.ok) {
        this.logger.warn(`Expo push falhou (${resp.status}): ${JSON.stringify(json)}`)
        return { sent: 0, error: json }
      }
      return { sent: devices.length, result: json }
    } catch (e) {
      this.logger.error('Erro enviando push Expo', e as Error)
      return { sent: 0, error: String(e) }
    }
  }
}
