import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import { PaytimeService } from 'src/paytime/paytime.service'
import { EstablishmentsRepository } from './establishments.repository'
import { CreateEstablishmentDto } from './dto/create-establishment.dto'
import { UpdateEstablishmentDto } from './dto/update-establishment.dto'
import { mapPaytimeEstablishment } from './paytime-establishment.mapper'

export type PaytimeImportSummary = {
  fetched: number
  created: number
  updated: number
  skipped: Array<{ paytimeId: number | null; reason: string }>
  errors: Array<{ paytimeId: number | null; message: string }>
}

@Injectable()
export class EstablishmentsService {
  private readonly logger = new Logger(EstablishmentsService.name)

  constructor(
    private repository: EstablishmentsRepository,
    private paytime: PaytimeService,
  ) {}

  async list(params: {
    search?: string
    status?: string
    page?: number
    limit?: number
  }) {
    // Sincronizar com Paytime automaticamente se banco está vazio
    const existingCount = await this.repository.count()
    if (existingCount === 0) {
      this.logger.log('Sincronizando estabelecimentos da Paytime...')
      try {
        await this.importFromPaytime()
      } catch (error) {
        this.logger.warn('Falha ao sincronizar Paytime, continuando com dados locais', error)
      }
    }

    const { total, establishments } = await this.repository.list(params)

    return {
      data: establishments,
      total,
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    }
  }

  async findOne(id: string) {
    const establishment = await this.repository.findById(id)
    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }
    return establishment
  }

  async create(dto: CreateEstablishmentDto) {
    return this.repository.create(dto)
  }

  async update(id: string, dto: UpdateEstablishmentDto) {
    const establishment = await this.repository.findById(id)
    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }
    return this.repository.update(id, dto)
  }

  async remove(id: string) {
    const establishment = await this.repository.findById(id)
    if (!establishment) {
      throw new NotFoundException('Estabelecimento não encontrado')
    }
    return this.repository.remove(id)
  }

  async importFromPaytime(): Promise<PaytimeImportSummary> {
    const remote = await this.paytime.listAllEstablishments({ perPage: 100 })

    const summary: PaytimeImportSummary = {
      fetched: remote.length,
      created: 0,
      updated: 0,
      skipped: [],
      errors: [],
    }

    for (const payload of remote) {
      const mapped = mapPaytimeEstablishment(payload)
      if (!mapped) {
        summary.skipped.push({
          paytimeId: payload.id ?? null,
          reason: 'Payload sem id, document ou first_name — não pôde ser mapeado',
        })
        continue
      }

      try {
        const { action } = await this.repository.upsertFromPaytime(mapped)
        if (action === 'created') summary.created += 1
        else summary.updated += 1
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        this.logger.error(
          `Falha ao importar estabelecimento Paytime ${mapped.paytimeId}: ${message}`,
        )
        summary.errors.push({ paytimeId: mapped.paytimeId, message })
      }
    }

    this.logger.log(
      `Import Paytime concluído: ${summary.created} criados, ${summary.updated} atualizados, ${summary.skipped.length} pulados, ${summary.errors.length} erros`,
    )

    return summary
  }
}
