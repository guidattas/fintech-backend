import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from 'src/prisma/prisma.service'
import { AuditActionType } from './audit.constants'

export type AuditLogOptions = {
  userId?: string
  ip?: string
  tx?: Prisma.TransactionClient
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(
    action: AuditActionType | string,
    payload: Record<string, unknown>,
    options?: AuditLogOptions,
  ) {
    const db = options?.tx ?? this.prisma

    return db.auditLog.create({
      data: {
        action,
        payload: payload as Prisma.InputJsonValue,
        userId: options?.userId,
        ip: options?.ip,
      },
    })
  }
}
