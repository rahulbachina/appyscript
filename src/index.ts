// AppyScript — Public API v2

export { compile, validate, explain, getHardwareProfile, TARGETS, KEYWORDS } from './compiler'
export type { Target, CompileResult, CompileOptions } from './compiler'
export type { TargetInfo } from './compiler'

export { tokenize } from './lexer'
export { parse } from './parser'

export type { Program, Block, Statement, Trigger, Condition, Value, SourceLocation } from './ast'

export { simulate, Simulator } from './simulation/simulator'
export type { SimulationResult, SimulationOptions, RobotState, SimEvent, SensorSample, TraceEntry } from './simulation/simulator'

export { DiagnosticBag, formatDiagnostics, CODES } from './diagnostics'
export type { Diagnostic, DiagnosticSeverity } from './diagnostics'

export { registry, HARDWARE_PROFILES } from './plugins'
export type { BackendPlugin, HardwareProfile, GenerateResult } from './plugins'

export { SourceMap } from './sourcemap'

export { SemanticAnalyser } from './analysis/semantic'
export { Linter } from './analysis/linter'

export { runScenarios, type Scenario } from './simulation/scenarios'
