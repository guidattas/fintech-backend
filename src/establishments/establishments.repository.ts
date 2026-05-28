import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'
import { CreateEstablishmentDto } from './dto/create-establishment.dto'
import { UpdateEstablishmentDto } from './dto/update-establishment.dto'
import { MappedEstablishment } from './paytime-establishment.mapper'

@Injectable()
export class EstablishmentsRepository {
  constructor(private prisma: PrismaService) {}

  async list(options: {
    search?: string
    status?: string
    page?: number
    limit?: number
  }) {
    const take = options.limit ?? 10
    const page = options.page ?? 1
    const skip = (page - 1) * take

    const where: Record<string, unknown> = {}

    if (options.status) {
      where.status = options.status
    }

    if (options.search) {
      where.OR = [
        { brandName: { contains: options.search, mode: 'insensitive' } },
        { companyName: { contains: options.search, mode: 'insensitive' } },
        { cnpj: { contains: options.search, mode: 'insensitive' } },
        { email: { contains: options.search, mode: 'insensitive' } },
        { phone: { contains: options.search, mode: 'insensitive' } },
        { activationCode: { contains: options.search, mode: 'insensitive' } },
      ]
    }

    const [total, establishments] = await Promise.all([
      this.prisma.establishment.count({ where }),
      this.prisma.establishment.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
    ])

    return { total, establishments }
  }

  async findById(id: string) {
    return this.prisma.establishment.findUnique({
      where: { id },
      include: {
        address: true,
        responsible: true,
        banking: true,
        salesPlan: true,
        limits: true,
        permissions: true,
        documents: true,
      },
    })
  }

  async create(data: CreateEstablishmentDto) {
    return this.prisma.establishment.create({
      data: {
        brandName: data.brandName,
        companyName: data.companyName,
        cnpj: data.cnpj,
        email: data.email,
        phone: data.phone,
        activationCode: data.activationCode,
        companyType: data.companyType,
        accountType: data.accountType,
        monthlyRevenue: data.monthlyRevenue,
        mcc: data.mcc,
        status: data.status ?? 'ENABLED',
        address: {
          create: data.address,
        },
        responsible: {
          create: {
            ...data.responsible,
            birthDate: new Date(data.responsible.birthDate),
          },
        },
        banking: {
          create: data.banking,
        },
        salesPlan: {
          create: data.salesPlan,
        },
        limits: {
          create: data.limits,
        },
        permissions: {
          create: data.permissions,
        },
        documents: data.documents
          ? {
              create: data.documents,
            }
          : undefined,
      },
    })
  }

  async update(id: string, dto: UpdateEstablishmentDto) {
    const updatePayload: Record<string, unknown> = {}

    if (dto.brandName !== undefined) updatePayload.brandName = dto.brandName
    if (dto.companyName !== undefined) updatePayload.companyName = dto.companyName
    if (dto.cnpj !== undefined) updatePayload.cnpj = dto.cnpj
    if (dto.email !== undefined) updatePayload.email = dto.email
    if (dto.phone !== undefined) updatePayload.phone = dto.phone
    if (dto.activationCode !== undefined)
      updatePayload.activationCode = dto.activationCode
    if (dto.companyType !== undefined) updatePayload.companyType = dto.companyType
    if (dto.accountType !== undefined) updatePayload.accountType = dto.accountType
    if (dto.monthlyRevenue !== undefined)
      updatePayload.monthlyRevenue = dto.monthlyRevenue
    if (dto.mcc !== undefined) updatePayload.mcc = dto.mcc
    if (dto.status !== undefined) updatePayload.status = dto.status

    if (dto.address) {
      updatePayload.address = {
        upsert: {
          create: dto.address,
          update: dto.address,
        },
      }
    }

    if (dto.responsible) {
      updatePayload.responsible = {
        upsert: {
          create: {
            ...dto.responsible,
            birthDate: new Date(dto.responsible.birthDate),
          },
          update: {
            ...dto.responsible,
            birthDate: new Date(dto.responsible.birthDate),
          },
        },
      }
    }

    if (dto.banking) {
      updatePayload.banking = {
        upsert: {
          create: dto.banking,
          update: dto.banking,
        },
      }
    }

    if (dto.salesPlan) {
      updatePayload.salesPlan = {
        upsert: {
          create: dto.salesPlan,
          update: dto.salesPlan,
        },
      }
    }

    if (dto.limits) {
      updatePayload.limits = {
        deleteMany: {},
        create: dto.limits,
      }
    }

    if (dto.permissions) {
      updatePayload.permissions = {
        deleteMany: {},
        create: dto.permissions,
      }
    }

    if (dto.documents) {
      updatePayload.documents = {
        deleteMany: {},
        create: dto.documents,
      }
    }

    return this.prisma.establishment.update({
      where: { id },
      data: updatePayload,
      include: {
        address: true,
        responsible: true,
        banking: true,
        salesPlan: true,
        limits: true,
        permissions: true,
        documents: true,
      },
    })
  }

  async remove(id: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.address.deleteMany({ where: { establishmentId: id } })
      await tx.responsible.deleteMany({ where: { establishmentId: id } })
      await tx.banking.deleteMany({ where: { establishmentId: id } })
      await tx.salesPlan.deleteMany({ where: { establishmentId: id } })
      await tx.limit.deleteMany({ where: { establishmentId: id } })
      await tx.permission.deleteMany({ where: { establishmentId: id } })
      await tx.document.deleteMany({ where: { establishmentId: id } })

      return tx.establishment.delete({ where: { id } })
    })
  }

  async count() {
    return this.prisma.establishment.count()
  }

  async findForPaytimeUpsert(paytimeId: number, cnpj: string) {
    const byPaytimeId = await this.prisma.establishment.findUnique({
      where: { paytimeId },
    })
    if (byPaytimeId) return byPaytimeId
    return this.prisma.establishment.findUnique({ where: { cnpj } })
  }

  async upsertFromPaytime(payload: MappedEstablishment) {
    const existing = await this.findForPaytimeUpsert(
      payload.paytimeId,
      payload.cnpj,
    )

    const scalarFields = {
      brandName: payload.brandName,
      companyName: payload.companyName,
      cnpj: payload.cnpj,
      email: payload.email,
      phone: payload.phone,
      activationCode: payload.activationCode,
      companyType: payload.companyType,
      accountType: payload.accountType,
      monthlyRevenue: payload.monthlyRevenue,
      mcc: payload.mcc,
      status: payload.status,
      credenciadoraNome: payload.credenciadoraNome,
      credenciadoraCnpj: payload.credenciadoraCnpj,
      paytimeId: payload.paytimeId,
      paytimeRisk: payload.paytimeRisk,
      paytimeStatus: payload.paytimeStatus,
      paytimeCategory: payload.paytimeCategory,
      paytimeSyncedAt: payload.paytimeSyncedAt,
    }

    const addressRelation = payload.address
      ? {
          upsert: {
            create: payload.address,
            update: payload.address,
          },
        }
      : undefined

    const responsibleRelation = payload.responsible
      ? {
          upsert: {
            create: payload.responsible,
            update: payload.responsible,
          },
        }
      : undefined

    if (!existing) {
      return {
        action: 'created' as const,
        establishment: await this.prisma.establishment.create({
          data: {
            ...scalarFields,
            address: payload.address ? { create: payload.address } : undefined,
            responsible: payload.responsible
              ? { create: payload.responsible }
              : undefined,
          },
        }),
      }
    }

    return {
      action: 'updated' as const,
      establishment: await this.prisma.establishment.update({
        where: { id: existing.id },
        data: {
          ...scalarFields,
          address: addressRelation,
          responsible: responsibleRelation,
        },
      }),
    }
  }
}
