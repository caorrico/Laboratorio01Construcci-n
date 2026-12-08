module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.spec.ts"],
  collectCoverageFrom: [
    "src/persona/persona.service.ts",
    "src/rol/rol.service.ts",
  ],
  coverageReporters: ["text", "lcov", "json-summary"],
  coverageThreshold: {
    global: { statements: 80, branches: 80 },
    "./src/persona/persona.service.ts": { statements: 80, branches: 80 },
    "./src/rol/rol.service.ts": { statements: 80, branches: 80 },
  },
};
