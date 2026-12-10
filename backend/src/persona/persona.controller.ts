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
import { PersonaService } from "./persona.service";
import { CreatePersonaDto } from "./dto/create-persona.dto";
import { UpdatePersonaDto } from "./dto/update-persona.dto";
@UseGuards(AuthGuard("jwt"), RolesGuard)
@Roles("ADMINISTRADOR")
@Controller("persona")
export class PersonaController {
  constructor(private readonly personaService: PersonaService) {}
  @Post() create(@Body() dto: CreatePersonaDto) {
    return this.personaService.create(dto);
  }
  @Get() findAll() {
    return this.personaService.findAll();
  }
  @Get(":id") findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.personaService.findOne(id);
  }
  @Patch(":id") update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdatePersonaDto,
  ) {
    return this.personaService.update(id, dto);
  }
  @Delete(":id") remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.personaService.remove(id);
  }
}
