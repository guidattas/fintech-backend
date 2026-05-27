import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator'

export enum EstablishmentStatus {
  ENABLED = 'ENABLED',
  DISABLED = 'DISABLED',
}

export class AddressDto {
  @ApiProperty({ description: 'Rua do estabelecimento' })
  @IsString()
  @IsNotEmpty()
  street: string

  @ApiProperty({ description: 'Número do endereço' })
  @IsString()
  @IsNotEmpty()
  number: string

  @ApiPropertyOptional({ description: 'Complemento do endereço' })
  @IsOptional()
  @IsString()
  complement?: string

  @ApiProperty({ description: 'Bairro' })
  @IsString()
  @IsNotEmpty()
  neighborhood: string

  @ApiProperty({ description: 'Cidade' })
  @IsString()
  @IsNotEmpty()
  city: string

  @ApiProperty({ description: 'Estado' })
  @IsString()
  @IsNotEmpty()
  state: string

  @ApiProperty({ description: 'CEP sem máscara' })
  @IsString()
  @Matches(/^[0-9]{8}$/, { message: 'CEP deve ter 8 dígitos numéricos' })
  zipCode: string
}

export class ResponsibleDto {
  @ApiProperty({ description: 'Nome do responsável' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ description: 'CPF do responsável sem formatação' })
  @IsString()
  @Matches(/^[0-9]{11}$/, { message: 'CPF deve ter 11 dígitos' })
  cpf: string

  @ApiProperty({ description: 'E-mail do responsável' })
  @IsEmail()
  email: string

  @ApiProperty({ description: 'Celular do responsável' })
  @IsString()
  @IsNotEmpty()
  phone: string

  @ApiProperty({ description: 'Data de nascimento do responsável' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Data de nascimento deve estar no formato YYYY-MM-DD',
  })
  birthDate: string
}

export class BankingDto {
  @ApiProperty({ description: 'Nome da instituição financeira' })
  @IsString()
  @IsNotEmpty()
  institution: string

  @ApiProperty({ description: 'Código do banco' })
  @IsString()
  @IsNotEmpty()
  bankCode: string

  @ApiProperty({ description: 'Agência' })
  @IsString()
  @IsNotEmpty()
  branch: string

  @ApiProperty({ description: 'Conta' })
  @IsString()
  @IsNotEmpty()
  account: string

  @ApiProperty({ description: 'Tipo de conta' })
  @IsString()
  @IsNotEmpty()
  accountType: string
}

export class SalesPlanDto {
  @ApiProperty({ description: 'Nome do plano de vendas' })
  @IsString()
  @IsNotEmpty()
  planName: string

  @ApiProperty({ description: 'Valor de trigger 3DS API' })
  @IsNumber()
  @IsPositive()
  apiTrigger3ds: number

  @ApiProperty({ description: 'Valor obrigatório 3DS API' })
  @IsNumber()
  @IsPositive()
  apiRequired3ds: number
}

export class LimitDto {
  @ApiProperty({ description: 'Chave de limite' })
  @IsString()
  @IsNotEmpty()
  key: string

  @ApiProperty({ description: 'Valor do limite' })
  @IsNumber()
  @Min(0)
  value: number
}

export class PermissionDto {
  @ApiProperty({ description: 'Nome da permissão' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ description: 'Permissão habilitada' })
  @IsBoolean()
  enabled: boolean
}

export class DocumentDto {
  @ApiProperty({ description: 'Tipo do documento' })
  @IsString()
  @IsNotEmpty()
  type: string

  @ApiProperty({ description: 'Nome do documento' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiPropertyOptional({ description: 'Link ou identificador do documento' })
  @IsOptional()
  @IsString()
  url?: string
}

export class CreateEstablishmentDto {
  @ApiProperty({ description: 'Nome fantasia' })
  @IsString()
  @IsNotEmpty()
  brandName: string

  @ApiProperty({ description: 'Razão social' })
  @IsString()
  @IsNotEmpty()
  companyName: string

  @ApiProperty({ description: 'CNPJ sem formatação' })
  @IsString()
  @Matches(/^[0-9]{14}$/, { message: 'CNPJ deve ter 14 dígitos' })
  cnpj: string

  @ApiProperty({ description: 'E-mail do estabelecimento' })
  @IsEmail()
  email: string

  @ApiProperty({ description: 'Telefone de contato' })
  @IsString()
  @IsNotEmpty()
  phone: string

  @ApiProperty({ description: 'Código de ativação' })
  @IsString()
  @IsNotEmpty()
  activationCode: string

  @ApiProperty({ description: 'Tipo de empresa' })
  @IsString()
  @IsNotEmpty()
  companyType: string

  @ApiProperty({ description: 'Modalidade da conta' })
  @IsString()
  @IsNotEmpty()
  accountType: string

  @ApiProperty({ description: 'Faturamento mensal' })
  @IsNumber()
  @Min(0)
  monthlyRevenue: number

  @ApiProperty({ description: 'Segmento MCC' })
  @IsString()
  @IsNotEmpty()
  mcc: string

  @ApiProperty({ enum: EstablishmentStatus, default: EstablishmentStatus.ENABLED })
  @IsEnum(EstablishmentStatus)
  @IsOptional()
  status?: EstablishmentStatus

  @ApiProperty({ type: AddressDto })
  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto

  @ApiProperty({ type: ResponsibleDto })
  @ValidateNested()
  @Type(() => ResponsibleDto)
  responsible: ResponsibleDto

  @ApiProperty({ type: BankingDto })
  @ValidateNested()
  @Type(() => BankingDto)
  banking: BankingDto

  @ApiProperty({ type: SalesPlanDto })
  @ValidateNested()
  @Type(() => SalesPlanDto)
  salesPlan: SalesPlanDto

  @ApiProperty({ type: [LimitDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LimitDto)
  limits: LimitDto[]

  @ApiProperty({ type: [PermissionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PermissionDto)
  permissions: PermissionDto[]

  @ApiPropertyOptional({ type: [DocumentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DocumentDto)
  documents?: DocumentDto[]
}
