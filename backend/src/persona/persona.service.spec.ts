import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { PersonaService } from './persona.service';
import { Persona } from './entities/persona.entity';

const id = '550e8400-e29b-41d4-a716-446655440000';
const dto = { nombres: 'Ana', apellidos: 'Perez', identificacion: 'LAB02-001', correo: 'ana@example.com' };
const persona: Persona = { id_persona: id, ...dto, telefono: null, estado: true };
const dbError = (code: string) => new QueryFailedError('SQL simulado', [], Object.assign(new Error('Error simulado'), { code }));

describe('PersonaService', () => {
  let service: PersonaService;
  let repo: Record<'create' | 'save' | 'find' | 'findOneBy' | 'delete', jest.Mock>;
  beforeEach(async () => {
    repo = { create: jest.fn(), save: jest.fn(), find: jest.fn(), findOneBy: jest.fn(), delete: jest.fn() };
    const module = await Test.createTestingModule({ providers: [PersonaService, { provide: getRepositoryToken(Persona), useValue: repo }] }).compile();
    service = module.get(PersonaService);
  });
  it('C01: crea y guarda una persona', async () => {
    // ARRANGE
    repo.create.mockReturnValue(persona); repo.save.mockResolvedValue(persona);
    // ACT
    const result = await service.create(dto);
    // ASSERT
    expect(result).toBe(persona); expect(repo.create).toHaveBeenCalledWith(dto); expect(repo.save).toHaveBeenCalledWith(persona);
    expect(repo.create).toHaveBeenCalledTimes(1); expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('C02: traduce duplicados y propaga errores de creacion', async () => {
    // ARRANGE
    repo.create.mockReturnValue(persona);
    for (const error of [dbError('23505'), dbError('99999'), new Error('sin conexion')]) {
      repo.save.mockRejectedValueOnce(error);
      // ACT / ASSERT
      if (error instanceof QueryFailedError && error.driverError.code === '23505') {
        await expect(service.create(dto)).rejects.toThrow(new ConflictException('La identificación ya existe'));
      } else { await expect(service.create(dto)).rejects.toBe(error); }
    }
    expect(repo.save).toHaveBeenCalledTimes(3);
  });
  it('C03: lista personas y admite una lista vacia', async () => {
    // ARRANGE
    repo.find.mockResolvedValueOnce([persona]).mockResolvedValueOnce([]);
    // ACT / ASSERT
    await expect(service.findAll()).resolves.toEqual([persona]);
    await expect(service.findAll()).resolves.toEqual([]);
    expect(repo.find).toHaveBeenCalledWith(); expect(repo.find).toHaveBeenCalledTimes(2);
  });
  it('C04: propaga el error de consulta', async () => {
    // ARRANGE
    const error = new Error('consulta fallida'); repo.find.mockRejectedValue(error);
    // ACT / ASSERT
    await expect(service.findAll()).rejects.toBe(error);
  });
  it('C05: encuentra una persona por UUID', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(persona);
    // ACT
    const result = await service.findOne(id);
    // ASSERT
    expect(result).toBe(persona); expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: id });
  });
  it('C06: rechaza un ID que no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);
    // ACT / ASSERT
    await expect(service.findOne(id)).rejects.toThrow(new NotFoundException('Persona no encontrada'));
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: id });
  });
  it('C07: actualiza conservando los campos no enviados', async () => {
    // ARRANGE
    const updated = { ...persona, telefono: '0991234567' }; repo.findOneBy.mockResolvedValue(persona); repo.save.mockResolvedValue(updated);
    // ACT
    const result = await service.update(id, { telefono: updated.telefono });
    // ASSERT
    expect(result).toBe(updated); expect(repo.save).toHaveBeenCalledWith(updated); expect(persona.telefono).toBeNull();
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: id });
  });
  it('C08: no guarda un ID inexistente y traduce errores al actualizar', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValueOnce(null);
    // ACT / ASSERT
    await expect(service.update(id, {})).rejects.toThrow(NotFoundException); expect(repo.save).not.toHaveBeenCalled();
    // ARRANGE
    repo.findOneBy.mockResolvedValue(persona); repo.save.mockRejectedValue(dbError('23505'));
    // ACT / ASSERT
    await expect(service.update(id, { identificacion: 'duplicada' })).rejects.toThrow(ConflictException);
  });
  it('C09: elimina una persona existente', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(persona); repo.delete.mockResolvedValue({ affected: 1 });
    // ACT
    const result = await service.remove(id);
    // ASSERT
    expect(result).toEqual({ message: 'Persona eliminada correctamente' }); expect(repo.delete).toHaveBeenCalledWith(id); expect(repo.delete).toHaveBeenCalledTimes(1);
  });
  it('C10: no elimina un ID inexistente y traduce la referencia a usuario', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValueOnce(null);
    // ACT / ASSERT
    await expect(service.remove(id)).rejects.toThrow(NotFoundException); expect(repo.delete).not.toHaveBeenCalled();
    // ARRANGE
    repo.findOneBy.mockResolvedValue(persona); repo.delete.mockRejectedValue(dbError('23503'));
    // ACT / ASSERT
    await expect(service.remove(id)).rejects.toThrow(new ConflictException('La persona está asociada a un usuario'));
  });
});
