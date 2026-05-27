import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsEmail,
  IsIn,
  IsNumberString,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  IsNumber,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class BankAccountDto {
  @ApiProperty({ description: 'Código do banco (3 dígitos)', example: '246' })
  @IsString()
  @Length(1, 10)
  bank_code: string

  @ApiProperty({ description: 'Número da agência (sem dígito)', example: '4587' })
  @IsString()
  @Length(1, 10)
  routing_number: string

  @ApiPropertyOptional({ description: 'Dígito da agência', example: '1' })
  @IsOptional()
  @IsString()
  routing_check_digit?: string

  @ApiProperty({ description: 'Número da conta', example: '14548754' })
  @IsString()
  @Length(1, 20)
  account_number: string

  @ApiProperty({ description: 'Dígito da conta', example: '2' })
  @IsString()
  @Length(1, 2)
  account_check_digit: string

  @ApiProperty({ enum: ['CHECKING', 'SAVINGS'], description: 'Tipo da conta' })
  @IsIn(['CHECKING', 'SAVINGS'])
  type: 'CHECKING' | 'SAVINGS'
}

export class TedOutPrepareDto {
  @ApiProperty({ description: 'Primeiro nome ou razão social do recebedor', example: 'João' })
  @IsString()
  @MaxLength(100)
  first_name: string

  @ApiProperty({ description: 'Sobrenome ou nome fantasia', example: 'Silva' })
  @IsString()
  @MaxLength(100)
  last_name: string

  @ApiProperty({ description: 'CPF ou CNPJ do recebedor (somente números)', example: '93133206060' })
  @IsString()
  @Matches(/^\d{11}$|^\d{14}$/, { message: 'document deve ter 11 (CPF) ou 14 (CNPJ) dígitos' })
  document: string

  @ApiProperty({ description: 'Telefone do recebedor (somente números)', example: '27999999999' })
  @IsString()
  @Length(10, 15)
  phone_number: string

  @ApiProperty({ description: 'E-mail do recebedor', example: 'joao@email.com' })
  @IsEmail()
  email: string

  @ApiProperty({ type: BankAccountDto })
  @ValidateNested()
  @Type(() => BankAccountDto)
  bank_account: BankAccountDto

  @ApiProperty({ description: 'Valor em reais', example: 100.0 })
  @IsNumber()
  @IsPositive()
  amount: number

  @ApiPropertyOptional({ description: 'Data prevista YYYYMMDD', example: '20260501' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8}$/, { message: 'expected_at deve estar no formato YYYYMMDD' })
  expected_at?: string

  @ApiPropertyOptional({ description: 'Descrição da transferência' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  description?: string
}
