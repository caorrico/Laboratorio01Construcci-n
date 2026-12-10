import { UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
} from "@nestjs/common";
import { RolService } from "./rol.service";
import { CreateRolDto } from "./dto/create-rol.dto";
import { UpdateRolDto } from "./dto/update-rol.dto";
@UseGuards(AuthGuard("jwt"), RolesGuard)
@Roles("ADMINISTRADOR")
@Controller("rol")
export class RolController {
  constructor(private readonly rolService: RolService) {}
  @Post() create(@Body() dto: CreateRolDto) {
    return this.rolService.create(dto);
  }
  @Get() findAll() {
    return this.rolService.findAll();
  }
  @Get(":id") findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.rolService.findOne(id);
  }
  @Patch(":id") update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateRolDto,
  ) {
    return this.rolService.update(id, dto);
  }
  @Delete(":id") remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.rolService.remove(id);
  }
}
