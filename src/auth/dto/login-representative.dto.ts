import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsString, MinLength } from 'class-validator'

export class LoginRepresentativeDto {
  @ApiProperty({ example: 'guilherme@dattas.com.br' })
  @IsEmail()
  email: string

  @ApiProperty({ example: '••••••••' })
  @IsString()
  @MinLength(1)
  password: string
}
