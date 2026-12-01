import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";
import { LOGIN_MAX_LENGTH } from "../login-key.js";
import { PASSWORD_MAX_LENGTH } from "../password-hash.js";

export class PasswordLoginDto {
  @ApiProperty({ description: "Student: full name (ФИО). Staff: email.", example: "Сейітова Айгерім Нұрланқызы" })
  @IsString()
  @MinLength(1)
  @MaxLength(LOGIN_MAX_LENGTH)
  login!: string;

  @ApiProperty({ format: "password" })
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX_LENGTH)
  password!: string;
}
