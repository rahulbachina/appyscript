import type { Program } from '../ast'
import { simulate, type SimEvent, type SimulationOptions } from './simulator'

export interface Scenario {
  name: string
  inputs?: Pick<SimulationOptions, 'sensors'|'sensorTimeline'|'buttons'|'triggerEvents'|'maxTicks'|'seed'>
  expected: Array<Pick<SimEvent, 'type'> & Partial<Pick<SimEvent, 'timeMs'|'data'>>>
}

// Use fresh simulator state for each case. An omitted field is a wildcard,
// but an extra or missing event always fails the comparison.
export function runScenarios(program: Program, cases: readonly Scenario[]) {
  if (!Array.isArray(cases) || !cases.length || cases.length > 32)
    throw new Error('Provide 1 to 32 scenarios.')
  return cases.map((scenario: Scenario) => {
    const {name, inputs = {}, expected} = scenario
    const checkKeys = (value: object, keys: string[]) => {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k)))
        throw new Error('Unexpected scenario fields. Allowed fields are ' + keys.join(', '))
    }
    checkKeys(scenario, ['name','inputs','expected'])
    checkKeys(inputs, ['sensors','sensorTimeline','buttons','triggerEvents','maxTicks','seed'])
    if (typeof name !== 'string' || !name.trim() || !Array.isArray(expected))
      throw new Error('Each scenario needs a name and an expected event array.')
    for (const event of expected) {
      checkKeys(event, ['type','timeMs','data'])
      if (typeof event.type !== 'string' || (event.data !== undefined &&
          (!event.data || typeof event.data !== 'object' || Array.isArray(event.data))))
        throw new Error('Each expected event needs a type and optional data object.')
    }
    const {sensors, sensorTimeline, buttons, triggerEvents, maxTicks, seed=0} = inputs
    const run = simulate(program, {sensors, sensorTimeline, buttons, triggerEvents, maxTicks, seed})
    const summary = {name, elapsedMs:run.elapsedMs, eventCount:run.events.length}
    if (!run.success) return {...summary, passed:false, error:run.error}
    for (let i=0; i<Math.max(expected.length,run.events.length); i++) {
      const want = expected[i], actual = run.events[i]
      if (!want || !actual || actual.type !== want.type ||
          (want.timeMs !== undefined && actual.timeMs !== want.timeMs) ||
          Object.entries(want.data ?? {}).some(([key,value]) => !Object.hasOwn(actual.data,key) || actual.data[key] !== value)) {
        return {...summary, passed:false, eventIndex:i, expected:want ?? null, actual:actual ?? null}
      }
    }
    return {...summary, passed:true}
  })
}
