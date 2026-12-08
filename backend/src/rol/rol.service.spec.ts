import { Test } from "@nestjs/testing";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { getRepositoryToken } from "@nestjs/typeorm";
import { QueryFailedError } from "typeorm";
import { RolService } from "./rol.service";
import { Rol } from "./entities/rol.entity";

const id = "550e8400-e29b-41d4-a716-446655440001";
const dto = { nombre: "Operador" };
const rol: Rol = { id_rol: id, ...dto, descripcion: null, estado: true };
const dbError = (code: string) =>
  new QueryFailedError(
    "SQL simulado",
    [],
    Object.assign(new Error("Error simulado"), { code }),
  );

describe("RolService", () => {
  let service: RolService;
  let repo: Record<
    "create" | "save" | "find" | "findOneBy" | "delete",
    jest.Mock
  >;

  beforeEach(async () => {
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      delete: jest.fn(),
    };
    const module = await Test.createTestingModule({
      providers: [
        RolService,
        { provide: getRepositoryToken(Rol), useValue: repo },
      ],
    }).compile();
    service = module.get(RolService);
  });

  it("R01: crea y guarda un rol", async () => {
    // ARRANGE
    repo.create.mockReturnValue(rol);
    repo.save.mockResolvedValue(rol);
    // ACT
    const result = await service.create(dto);
    // ASSERT
    expect(result).toBeNull();
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(rol);
    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it("R02: rechaza nombres duplicados y propaga errores de creacion", async () => {
    // ARRANGE
    repo.create.mockReturnValue(rol);
    const duplicado = dbError("23505");
    const desconocido = dbError("99999");
    const error = new Error("sin conexion");
    repo.save
      .mockRejectedValueOnce(duplicado)
      .mockRejectedValueOnce(desconocido)
      .mockRejectedValueOnce(error);
    // ACT / ASSERT
    await expect(service.create(dto)).rejects.toThrow(
      new ConflictException("El nombre del rol ya existe"),
    );
    await expect(service.create(dto)).rejects.toBe(desconocido);
    await expect(service.create(dto)).rejects.toBe(error);
    expect(repo.save).toHaveBeenCalledTimes(3);
  });

  it("R03: lista roles y admite una lista vacia", async () => {
    // ARRANGE
    repo.find.mockResolvedValueOnce([rol]).mockResolvedValueOnce([]);
    // ACT / ASSERT
    await expect(service.findAll()).resolves.toEqual([rol]);
    await expect(service.findAll()).resolves.toEqual([]);
    expect(repo.find).toHaveBeenCalledWith();
    expect(repo.find).toHaveBeenCalledTimes(2);
  });

  it("R04: propaga el error de consulta", async () => {
    // ARRANGE
    const error = new Error("consulta fallida");
    repo.find.mockRejectedValue(error);
    // ACT / ASSERT
    await expect(service.findAll()).rejects.toBe(error);
  });

  it("R05: encuentra un rol por UUID", async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(rol);
    // ACT
    const result = await service.findOne(id);
    // ASSERT
    expect(result).toBe(rol);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });

  it("R06: rechaza un UUID inexistente", async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);
    // ACT / ASSERT
    await expect(service.findOne(id)).rejects.toThrow(
      new NotFoundException("Rol no encontrado"),
    );
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });

  it("R07: actualiza conservando los campos no enviados", async () => {
    // ARRANGE
    const updated = { ...rol, descripcion: "Gestion del catalogo" };
    repo.findOneBy.mockResolvedValue(rol);
    repo.save.mockResolvedValue(updated);
    // ACT
    const result = await service.update(id, {
      descripcion: updated.descripcion,
    });
    // ASSERT
    expect(result).toBe(updated);
    expect(repo.save).toHaveBeenCalledWith(updated);
    expect(rol.descripcion).toBeNull();
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });

  it("R08: no actualiza UUID inexistente y rechaza nombre duplicado", async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValueOnce(null);
    // ACT / ASSERT
    await expect(service.update(id, {})).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
    // ARRANGE
    repo.findOneBy.mockResolvedValue(rol);
    repo.save.mockRejectedValue(dbError("23505"));
    // ACT / ASSERT
    await expect(service.update(id, { nombre: "Duplicado" })).rejects.toThrow(
      ConflictException,
    );
  });

  it("R09: elimina un rol existente", async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(rol);
    repo.delete.mockResolvedValue({ affected: 1 });
    // ACT
    const result = await service.remove(id);
    // ASSERT
    expect(result).toEqual({ message: "Rol eliminado correctamente" });
    expect(repo.delete).toHaveBeenCalledWith(id);
    expect(repo.delete).toHaveBeenCalledTimes(1);
  });

  it("R10: no elimina UUID inexistente y rechaza roles asignados", async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValueOnce(null);
    // ACT / ASSERT
    await expect(service.remove(id)).rejects.toThrow(NotFoundException);
    expect(repo.delete).not.toHaveBeenCalled();
    // ARRANGE
    repo.findOneBy.mockResolvedValue(rol);
    repo.delete.mockRejectedValue(dbError("23503"));
    // ACT / ASSERT
    await expect(service.remove(id)).rejects.toThrow(
      new ConflictException("El rol está asociado a un usuario"),
    );
  });
});
