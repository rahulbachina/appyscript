# Contributing to AppyScript

Thank you for helping make real physical robotics accessible and safe for kids and young builders!

AppyScript is licensed under the **Apache License 2.0** (`LICENSE`). By submitting a Pull Request, you agree that your contribution is licensed under Apache 2.0 (including its explicit patent grant).

---

## Ways to Contribute
- **Report bugs** — use the Bug Report issue template and include the `.appy` snippet and target board
- **Add a new robot chip / kit backend** — use the Hardware Backend issue template
- **Improve real-hardware runtimes** — test and harden `runtime/esp32/applaa_robot.py`, `runtime/pico/`, and `runtime/arduino/AppyRobot.h`
- **Add lessons & starter robots** — contribute kid-friendly `.appy` programs to `examples/` and `curriculum/`

---

## Development Setup

```bash
git clone https://github.com/rahulbachina/appyscript
cd appyscript
npm install
npm run build
npm test
npx tsc --noEmit --strict
```

---

## Pull Request Guardrails (Automated in CI)
Every PR targeting `main` must pass:
1. **Strict TypeScript check:** `npx tsc --noEmit --strict`
2. **Full unit & simulator test suite:** `npm test` (92+ tests passing)
3. **Browser bundle build:** `dist/index.browser.js` builds cleanly via `esbuild`
4. **Python AST Syntax Gate:** Every `examples/*.appy` compiled to `esp32` and `pico` must parse cleanly under Python `ast.parse()`
5. **Maintainer Review (`CODEOWNERS`):** Core compiler (`src/`) and hardware runtimes (`runtime/`) require maintainer approval before merge.

---

## Adding a New Hardware Backend
1. Create `src/backends/<board>.ts` extending `BaseCodegen`
2. Register it in `src/compiler.ts` and add its `HardwareProfile` in `src/plugins.ts`
3. Expose the target ID in `src/mcp/server.ts`
4. Add its runtime library under `runtime/<board>/`
5. Add unit tests in `src/test/compiler.test.ts`

Please follow our [Code of Conduct](CODE_OF_CONDUCT.md) and [Security & Hardware Safety Policy](SECURITY.md).
