import {
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, QueryFailedError } from "typeorm";
import { Rol } from "./entities/rol.entity";
import { CreateRolDto } from "./dto/create-rol.dto";
import { UpdateRolDto } from "./dto/update-rol.dto";
@Injectable()
export class RolService {
  constructor(
    @InjectRepository(Rol) private readonly repository: Repository<Rol>,
  ) {}
  private databaseError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const code = (error.driverError as { code?: string }).code;
      if (code === "23505")
        throw new ConflictException("El nombre del rol ya existe");
      if (code === "23503")
        throw new ConflictException("El rol está asociado a un usuario");
    }
    throw error;
  }
  async create(dto: CreateRolDto) {
    try {
      return await this.repository.save(this.repository.create(dto));
    } catch (error) {
      this.databaseError(error);
    }
  }
  findAll() {
    return this.repository.find();
  }
  async findOne(id: string) {
    const rol = await this.repository.findOneBy({ id_rol: id });
    if (!rol) throw new NotFoundException("Rol no encontrado");
    return rol;
  }
  async update(id: string, dto: UpdateRolDto) {
    const rol = await this.findOne(id);
    try {
      return await this.repository.save({ ...rol, ...dto });
    } catch (error) {
      this.databaseError(error);
    }
  }
  async remove(id: string) {
    await this.findOne(id);
    try {
      await this.repository.delete(id);
      return { message: "Rol eliminado correctamente" };
    } catch (error) {
      this.databaseError(error);
    }
  }
}
