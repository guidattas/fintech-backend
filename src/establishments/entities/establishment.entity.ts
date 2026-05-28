import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class EstablishmentAddressEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  street: string

  @ApiProperty()
  number: string

  @ApiPropertyOptional()
  complement?: string

  @ApiProperty()
  neighborhood: string

  @ApiProperty()
  city: string

  @ApiProperty()
  state: string

  @ApiProperty()
  zipCode: string
}

export class EstablishmentResponsibleEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  cpf: string

  @ApiProperty()
  email: string

  @ApiProperty()
  phone: string

  @ApiProperty()
  birthDate: string
}

export class EstablishmentBankingEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  institution: string

  @ApiProperty()
  bankCode: string

  @ApiProperty()
  branch: string

  @ApiProperty()
  account: string

  @ApiProperty()
  accountType: string
}

export class EstablishmentSalesPlanEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  planName: string

  @ApiProperty()
  apiTrigger3ds: number

  @ApiProperty()
  apiRequired3ds: number
}

export class EstablishmentLimitEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  key: string

  @ApiProperty()
  value: number
}

export class EstablishmentPermissionEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  enabled: boolean
}

export class EstablishmentDocumentEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  type: string

  @ApiProperty()
  name: string

  @ApiPropertyOptional()
  url?: string
}

export class EstablishmentEntity {
  @ApiProperty()
  id: string

  @ApiProperty()
  brandName: string

  @ApiProperty()
  companyName: string

  @ApiProperty()
  cnpj: string

  @ApiProperty()
  email: string

  @ApiProperty()
  phone: string

  @ApiProperty()
  activationCode: string

  @ApiProperty()
  companyType: string

  @ApiProperty()
  accountType: string

  @ApiProperty()
  monthlyRevenue: number

  @ApiProperty()
  mcc: string

  @ApiProperty()
  status: string

  @ApiPropertyOptional()
  credenciadoraNome?: string

  @ApiPropertyOptional()
  credenciadoraCnpj?: string

  @ApiProperty({ type: EstablishmentAddressEntity })
  address: EstablishmentAddressEntity

  @ApiProperty({ type: EstablishmentResponsibleEntity })
  responsible: EstablishmentResponsibleEntity

  @ApiProperty({ type: EstablishmentBankingEntity })
  banking: EstablishmentBankingEntity

  @ApiProperty({ type: EstablishmentSalesPlanEntity })
  salesPlan: EstablishmentSalesPlanEntity

  @ApiProperty({ type: [EstablishmentLimitEntity] })
  limits: EstablishmentLimitEntity[]

  @ApiProperty({ type: [EstablishmentPermissionEntity] })
  permissions: EstablishmentPermissionEntity[]

  @ApiProperty({ type: [EstablishmentDocumentEntity] })
  documents: EstablishmentDocumentEntity[]

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}
