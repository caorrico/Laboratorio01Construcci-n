import { IsString, IsOptional, IsBoolean, Length } from "class-validator";

export class CreateRolDto {
  @IsString()
  @Length(1, 50)
  nombre!: string;

  @IsOptional()
  @IsString()
  @Length(0, 255)
  descripcion?: string;

  @IsOptional()
  @IsBoolean()
  estado?: boolean;
}
