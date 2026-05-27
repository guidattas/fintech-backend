import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsString, MinLength } from 'class-validator'

export class RegisterDto {
  @ApiProperty({ example: 'João Silva' })
  @IsString()
  name: string

  @ApiProperty({ example: 'joao@email.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: '123456', minLength: 6 })
  @MinLength(6)
  password: string
}
