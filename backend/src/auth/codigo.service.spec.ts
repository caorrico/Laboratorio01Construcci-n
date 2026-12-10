import { CodigoService } from "./codigo.service";
import { ConfigService } from "@nestjs/config";

describe("CodigoService - pruebas unitarias", () => {
  const service = new CodigoService({
    getOrThrow: () => "semilla-solo-de-pruebas-con-suficiente-longitud",
  } as unknown as ConfigService);

  it("U01 genera un código de seis dígitos", () => {
    expect(service.generar()).toMatch(/^\d{6}$/);
  });

  it("U02 nunca almacena el código en texto plano", () => {
    const resumen = service.resumen("123456");
    expect(resumen).toMatch(/^[a-f0-9]{64}$/);
    expect(resumen).not.toBe("123456");
  });

  it("U03 distingue un código correcto de otro incorrecto", () => {
    const resumen = service.resumen("123456");
    expect(service.coincide("123456", resumen)).toBe(true);
    expect(service.coincide("999999", resumen)).toBe(false);
  });

  it("U04 rechaza codigos que no tienen seis digitos", () => {
    const resumen = service.resumen("123456");
    for (const codigo of ["", "12345", "1234567", "abcdef"]) {
      expect(service.coincide(codigo, resumen)).toBe(false);
    }
  });

  it("U05 rechaza resumenes mal formados sin lanzar errores", () => {
    for (const resumen of ["", "abc", "g".repeat(64), "a".repeat(63)]) {
      expect(service.coincide("123456", resumen)).toBe(false);
    }
  });

  it("U06 cambiar el pepper cambia el resumen", () => {
    const otro = new CodigoService({
      getOrThrow: () => "otro-pepper-solo-de-pruebas",
    } as unknown as ConfigService);
    expect(otro.resumen("123456")).not.toBe(service.resumen("123456"));
  });
});
