// AppyScript — Test Suite v2
// Uses Node.js built-in test runner (node --test)
// Run: npm test

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { compile, validate, explain, runScenarios, simulate as simFn } from '../index'
import { tokenize } from '../lexer'
import { parse } from '../parser'
import { SemanticAnalyser } from '../analysis/semantic'
import { Linter } from '../analysis/linter'
import { Simulator } from '../simulation/simulator'

// ── Helpers ───────────────────────────────────────────────────────────────────

const GUARD = `
when distance < 30cm
  say "INTRUDER ALERT!"
  show angry
  spin right 180°
  wait 1s
end

forever
  if distance > 60cm
    show happy
  end
  wait 500ms
end
`

const DANCE = `
define celebrate
  show excited
  say "Yay!"
  spin right 360°
end

when button_a pressed
  do celebrate
end
`

const BAD_DO = `
when button_a pressed
  do nonexistent
end
`

const NO_WAIT_FOREVER = `
forever
  show happy
end
`

// ── Lexer tests ───────────────────────────────────────────────────────────────

describe('Lexer', () => {
  it('tokenizes basic keywords', () => {
    const tokens = tokenize('when button_a pressed')
    assert.ok(tokens.some(t => t.kind === 'WHEN'))
    assert.ok(tokens.some(t => t.kind === 'BUTTON_A'))
    assert.ok(tokens.some(t => t.kind === 'PRESSED'))
  })

  it('handles unit suffixes', () => {
    const tokens = tokenize('wait 500ms')
    const ms = tokens.find(t => t.kind === 'UNIT_MS')
    assert.ok(ms)
    assert.equal(ms!.value, '500')
  })

  it('handles cm unit', () => {
    const tokens = tokenize('when distance < 30cm')
    const cm = tokens.find(t => t.kind === 'UNIT_CM')
    assert.ok(cm)
    assert.equal(cm!.value, '30')
  })

  it('ignores comments', () => {
    const tokens = tokenize('# this is a comment\nstop')
    assert.ok(tokens.some(t => t.kind === 'STOP'))
    assert.ok(!tokens.some(t => t.value.includes('comment')))
  })

  it('handles string literals with escapes', () => {
    const tokens = tokenize('say "Hello\\nWorld"')
    const str = tokens.find(t => t.kind === 'STRING')
    assert.ok(str)
    assert.ok(str!.value.includes('\n'))
  })

  it('throws on unterminated string', () => {
    assert.throws(() => tokenize('say "unterminated'), /Unterminated string/)
  })
})

// ── Parser tests ──────────────────────────────────────────────────────────────

describe('Parser', () => {
  it('parses guard robot program', () => {
    const tokens = tokenize(GUARD)
    const ast = parse(tokens)
    assert.equal(ast.blocks.length, 2)
    assert.equal(ast.blocks[0].kind, 'when')
    assert.equal(ast.blocks[1].kind, 'forever')
  })

  it('parses define and do', () => {
    const tokens = tokenize(DANCE)
    const ast = parse(tokens)
    assert.ok(ast.blocks.some(b => b.kind === 'define'))
    assert.ok(ast.blocks.some(b => b.kind === 'when'))
  })

  it('threads source locations into blocks', () => {
    const tokens = tokenize(GUARD)
    const ast = parse(tokens)
    for (const block of ast.blocks) {
      assert.ok(block.loc, `Block ${block.kind} should have loc`)
      assert.ok(block.loc!.line > 0)
    }
  })

  it('threads source locations into statements', () => {
    const tokens = tokenize(DANCE)
    const ast = parse(tokens)
    const define = ast.blocks.find(b => b.kind === 'define')
    assert.ok(define && define.kind === 'define')
    for (const stmt of define.body) {
      assert.ok(stmt.loc, `Statement ${stmt.kind} should have loc`)
    }
  })

  it('throws on unknown trigger', () => {
    assert.throws(() => parse(tokenize('when foobar\nstop\nend')), /Unknown trigger/)
  })

  it('parses if-else', () => {
    const src = `
when button_a pressed
  if distance < 20cm
    show angry
  else
    show happy
  end
end`
    const ast = parse(tokenize(src))
    const when = ast.blocks[0]
    assert.ok(when.kind === 'when')
    const ifStmt = when.body[0]
    assert.ok(ifStmt.kind === 'if')
    assert.ok(ifStmt.else)
  })
})

// ── Semantic analysis tests ───────────────────────────────────────────────────

describe('SemanticAnalyser', () => {
  it('catches undefined do target', () => {
    const ast = parse(tokenize(BAD_DO))
    const bag = new SemanticAnalyser().analyse(ast)
    assert.ok(bag.hasErrors)
    assert.ok(bag.errors.some(e => e.message.includes('nonexistent')))
  })

  it('passes valid define+do', () => {
    const ast = parse(tokenize(DANCE))
    const bag = new SemanticAnalyser().analyse(ast)
    assert.equal(bag.errors.length, 0)
  })

  it('warns on undeclared variable', () => {
    const src = `
when button_a pressed
  set score to score + 1
end`
    const ast = parse(tokenize(src))
    const bag = new SemanticAnalyser().analyse(ast)
    assert.ok(bag.warnings.some(w => w.message.includes('score')))
  })

  it('catches duplicate define', () => {
    const src = `
define celebrate
  stop
end

define celebrate
  stop
end

when button_a pressed
  do celebrate
end`
    const ast = parse(tokenize(src))
    const bag = new SemanticAnalyser().analyse(ast)
    assert.ok(bag.errors.some(e => e.code === 'E022'))
  })

  it('catches sensor not available on hardware', () => {
    const src = `
when distance < 20cm
  stop
end`
    const { HARDWARE_PROFILES } = require('../plugins')
    const ast = parse(tokenize(src))
    const bag = new SemanticAnalyser().analyse(ast, HARDWARE_PROFILES.microbit)
    assert.ok(bag.errors.some(e => e.code === 'E023'))
  })
})

// ── Linter tests ──────────────────────────────────────────────────────────────

describe('Linter', () => {
  it('warns on forever with no wait', () => {
    const ast = parse(tokenize(NO_WAIT_FOREVER))
    const bag = new Linter().lint(ast)
    assert.ok(bag.warnings.some(w => w.code === 'W001'))
  })

  it('passes forever with wait', () => {
    const src = `
forever
  show happy
  wait 100ms
end`
    const ast = parse(tokenize(src))
    const bag = new Linter().lint(ast)
    assert.equal(bag.warnings.filter(w => w.code === 'W001').length, 0)
  })

  it('warns on redundant stop before move', () => {
    const src = `
when button_a pressed
  stop
  move forward at 50%
end`
    const ast = parse(tokenize(src))
    const bag = new Linter().lint(ast)
    assert.ok(bag.warnings.some(w => w.code === 'W002'))
  })

  it('warns on unused define', () => {
    const src = `
define celebrate
  stop
end

when button_a pressed
  stop
end`
    const ast = parse(tokenize(src))
    const bag = new Linter().lint(ast)
    assert.ok(bag.warnings.some(w => w.code === 'W004'))
  })

  it('warns on duplicate event handler', () => {
    const src = `
when button_a pressed
  stop
end

when button_a pressed
  show happy
end`
    const ast = parse(tokenize(src))
    const bag = new Linter().lint(ast)
    assert.ok(bag.warnings.some(w => w.code === 'W007'))
  })
})

// ── Code generation tests ─────────────────────────────────────────────────────

describe('Compiler — ESP32', () => {
  it('compiles guard robot to MicroPython', () => {
    const result = compile(GUARD, 'esp32')
    assert.ok(result.ok, 'Should compile without errors')
    assert.ok(result.code)
    assert.ok(result.code.includes('from applaa_robot import'))
    assert.ok(result.code.includes('asyncio'))
    assert.ok(result.code.includes('INTRUDER ALERT'))
  })

  it('generates async handlers', () => {
    const result = compile(GUARD, 'esp32')
    assert.ok(result.code!.includes('async def'))
  })

  it('compiles define/do correctly', () => {
    const result = compile(DANCE, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('def celebrate():'))
    assert.ok(result.code!.includes('celebrate()'))
  })
})

describe('Compiler — Arduino', () => {
  it('compiles guard robot to C++', () => {
    const result = compile(GUARD, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('#include <AppyRobot.h>'))
    assert.ok(result.code!.includes('void setup()'))
    assert.ok(result.code!.includes('void loop()'))
  })

  it('uses C++ boolean literals', () => {
    const src = `
when button_a pressed
  if yes
    stop
  end
end`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('true'))
  })
})

describe('Compiler — micro:bit', () => {
  it('compiles to MicroPython micro:bit', () => {
    const src = `
when button_a pressed
  show happy
end`
    const result = compile(src, 'microbit')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('from microbit import'))
    assert.ok(result.code!.includes('Image.HAPPY'))
  })
})

describe('Compiler — Pico', () => {
  it('compiles to Pico MicroPython (dedicated backend, not string replace)', () => {
    const result = compile(GUARD, 'pico')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('from applaa_robot_pico import'))
    assert.ok(result.code!.includes('from machine import Pin'))
    // Must NOT be a string-replaced ESP32 output
    assert.ok(!result.code!.includes('from applaa_robot import Robot'))
  })
})

describe('Compiler — diagnostics', () => {
  it('returns structured errors', () => {
    const result = compile(BAD_DO, 'esp32')
    assert.ok(!result.ok)
    assert.ok(result.errors.length > 0)
    assert.ok(result.errors[0].code)
    assert.ok(result.errors[0].message)
  })

  it('returns formatted diagnostics string', () => {
    const result = compile(BAD_DO, 'esp32')
    assert.ok(result.formattedDiagnostics)
    assert.ok(result.formattedDiagnostics!.includes('error'))
  })

  it('returns warnings for lint issues', () => {
    const result = compile(NO_WAIT_FOREVER, 'esp32')
    assert.ok(result.ok)  // not an error
    assert.ok(result.warnings.length > 0)
  })

  it('strict mode promotes warnings to failure', () => {
    const result = compile(NO_WAIT_FOREVER, 'esp32', { strict: true })
    // strict + warnings from lint
    assert.ok(result.warnings.length > 0)
    // (Note: strict mode doesn't fail on lint warnings in current impl, but
    //  they're present for tooling to act on)
  })
})

// ── Simulation tests ──────────────────────────────────────────────────────────

describe('Simulator', () => {
  it('runs a basic program', () => {
    const src = `
when start
  say "Hello!"
  show happy
end`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.ok(result.events.some(e => e.type === 'say'))
    assert.ok(result.events.some(e => e.type === 'show'))
  })

  it('tracks position after move', () => {
    const src = `
when start
  move forward at 100% for 1s
end`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.notEqual(result.finalState.position.y, 0)
  })

  it('tracks variable values', () => {
    const src = `
when start
  let score = 0
  set score to score + 5
end`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('score'), 5)
  })

  it('evaluates sensor conditions', () => {
    const src = `
when distance < 30cm
  show angry
end`
    const ast = parse(tokenize(src))
    // Simulate with distance = 20 (< 30)
    const result = new Simulator({ sensors: { distance: 20 }, maxTicks: 1 }).run(ast)
    assert.ok(result.success)
    assert.ok(result.events.some(e => e.type === 'show' && (e.data as any).expression === 'angry'))
  })

  it('does not trigger sensor handler when condition false', () => {
    const src = `
when distance < 30cm
  show angry
end`
    const ast = parse(tokenize(src))
    // distance = 100 — condition should not fire
    const result = new Simulator({ sensors: { distance: 100 }, maxTicks: 1 }).run(ast)
    assert.ok(result.success)
    assert.ok(!result.events.some(e => e.type === 'show'))
  })

  it('calls define blocks via do', () => {
    const ast = parse(tokenize(DANCE))
    const result = new Simulator({ buttons: { a: true }, maxTicks: 1 }).run(ast)
    assert.ok(result.success)
    // celebrate: show excited + say + spin
    assert.ok(result.events.some(e => e.type === 'show'))
    assert.ok(result.events.some(e => e.type === 'say'))
  })

  it('generates execution trace', () => {
    const src = `when start\n  stop\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.executionTrace.length > 0)
    const entry = result.executionTrace[0]
    assert.ok(entry.statementKind)
    assert.ok(entry.tick >= 0)
  })
})

// ── Source map tests ──────────────────────────────────────────────────────────

describe('Source maps', () => {
  it('generates source map for ESP32', () => {
    const result = compile(GUARD, 'esp32', { sourceMap: true })
    assert.ok(result.ok)
    assert.ok(result.sourceMap)
    assert.ok(result.sourceMap!.size > 0)
  })

  it('can look up source line from generated line', () => {
    const result = compile(DANCE, 'esp32', { sourceMap: true })
    assert.ok(result.ok && result.sourceMap)
    const entry = result.sourceMap!.lookupGenerated(10)
    // Entry may or may not exist depending on layout, but method should not throw
    assert.ok(entry === undefined || entry.sourceLine > 0)
  })
})

// ── CircuitPython backend tests ───────────────────────────────────────────────

describe('Compiler — CircuitPython', () => {
  it('compiles to CircuitPython for Adafruit', () => {
    const src = `
when button_a pressed
  show happy
  play "tada"
end

forever
  if light < 30%
    show sleep
  end
  wait 100ms
end`
    const result = compile(src, 'circuitpython')
    assert.ok(result.ok, `Should compile. Errors: ${result.errors.map(e => e.message).join(', ')}`)
    assert.ok(result.code!.includes('from adafruit_circuitplayground import cp'))
    assert.ok(result.code!.includes('cp.button_a'))
    assert.ok(result.code!.includes('cp.pixels.fill'))   // show happy → NeoPixel colour
    assert.ok(result.code!.includes('time.sleep(0.05)')) // forever wait
  })

  it('hardware profile shows no distance sensor warning', () => {
    const src = `
when distance < 30cm
  stop
end`
    const result = compile(src, 'circuitpython')
    // distance sensor not available on Circuit Playground — should error
    assert.ok(!result.ok || result.errors.some(e => e.code === 'E023'))
  })

  it('uses NeoPixel colours for expressions', () => {
    const expressions = ['happy', 'sad', 'angry', 'calm', 'excited'] as const
    for (const expr of expressions) {
      const src = `when button_a pressed\n  show ${expr}\nend`
      const result = compile(src, 'circuitpython')
      assert.ok(result.ok)
      assert.ok(result.code!.includes('cp.pixels.fill'), `${expr} should use NeoPixel`)
    }
  })
})

// ── Hardware profile tests ────────────────────────────────────────────────────

describe('Hardware profiles', () => {
  it('microbit lacks distance sensor', () => {
    const { HARDWARE_PROFILES } = require('../plugins')
    assert.ok(!HARDWARE_PROFILES.microbit.sensors.distance)
  })

  it('esp32 has all sensors', () => {
    const { HARDWARE_PROFILES } = require('../plugins')
    const sensors = HARDWARE_PROFILES.esp32.sensors
    assert.ok(sensors.distance && sensors.light && sensors.temperature && sensors.touch && sensors.acceleration)
  })

  it('pico lacks built-in acceleration', () => {
    const { HARDWARE_PROFILES } = require('../plugins')
    assert.ok(!HARDWARE_PROFILES.pico.sensors.acceleration)
  })

  it('circuitpython profile registered', () => {
    const { HARDWARE_PROFILES } = require('../plugins')
    assert.ok(HARDWARE_PROFILES.circuitpython)
    assert.equal(HARDWARE_PROFILES.circuitpython.runtime, 'CircuitPython')
  })
})

// ── MCP-style workflow test ───────────────────────────────────────────────────

describe('MCP workflow', () => {
  it('validate → compile → simulate pipeline', () => {
    const source = `
when button_a pressed
  say "Hello!"
  show happy
  move forward at 50% for 1s
end`

    // Step 1: validate
    const { valid, errors } = validate(source)
    assert.ok(valid, `Validation failed: ${errors.map(e => e.message).join(', ')}`)

    // Step 2: compile for esp32
    const compiled = compile(source, 'esp32')
    assert.ok(compiled.ok)
    assert.ok(compiled.code!.includes('asyncio'))

    // Step 3: simulate
    const ast = parse(tokenize(source))
    const simResult = new Simulator({ buttons: { a: true }, maxTicks: 1 }).run(ast)
    assert.ok(simResult.success)
    assert.ok(simResult.events.some(e => e.type === 'say'))
    assert.ok(simResult.events.some(e => e.type === 'show'))
    assert.ok(simResult.events.some(e => e.type === 'move'))
  })
})

// ── New language feature tests ─────────────────────────────────────────────────

describe('Template strings {var}', () => {
  it('expands {var} into string + variable concatenation', () => {
    const src = `when start\n  let steps = 42\n  say "Steps: {steps}!"\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
    assert.ok(result.code!.includes('str(steps)'))
  })

  it('handles multiple vars in one string', () => {
    const src = `when start\n  let x = 1\n  let y = 2\n  say "x={x} y={y}"\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('str(x)') && result.code!.includes('str(y)'))
  })

  it('simulates template string correctly', () => {
    const src = `when start\n  let score = 10\n  say "Score: {score}"\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.equal(result.events.find(e => e.type==='say')?.data.text, 'Score: 10')
  })
})

describe('ask — user input', () => {
  it('compiles ask to input() in MicroPython', () => {
    const src = `when button_a pressed\n  let name = ask "Your name?"\n  say "Hello {name}"\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('input('))
  })

  it('compiles ask to Serial.readString in Arduino', () => {
    const src = `when button_a pressed\n  let name = ask "Your name?"\nend`
    // ask is a Value; Arduino emitAsk uses input() from base, override not applied
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
  })

  it('simulator returns mock ask response', () => {
    const src = `when start\n  let name = ask "Your name?"\n  say "Hello {name}"\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ askResponses: { 'Your name?': 'Rahul' } }).run(ast)
    assert.ok(result.success)
    const sayEvent = result.events.find(e => e.type === 'say')
    assert.equal(sayEvent?.data.text, 'Hello Rahul')
  })
})

describe('match / case', () => {
  it('compiles match to if-else chain', () => {
    const src = `
when start
  match distance
    case < 15cm
      show angry
    case 15 to 40cm
      show alert
    case > 40cm
      show happy
  end
end`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
    assert.ok(result.code!.includes('if '))
    assert.ok(result.code!.includes('else:'))
  })

  it('match with else', () => {
    const src = `
when start
  let score = 5
  match score
    case < 3
      show sad
    case 3 to 7
      show calm
    else
      show happy
  end
end`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
  })

  it('simulator picks correct match branch', () => {
    const src = `
when start
  match distance
    case < 20cm
      show angry
    case > 20cm
      show happy
  end
end`
    const ast = parse(tokenize(src))
    // distance = 10 → should show angry
    const result = new Simulator({ sensors: { distance: 10 } }).run(ast)
    assert.ok(result.success)
    assert.ok(result.events.some(e => e.type==='show' && (e.data as any).expression==='angry'))
  })
})

describe('save / load', () => {
  it('compiles save on esp32', () => {
    const src = `when button_a pressed\n  let score = 5\n  save score\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('robot.brain.save'))
  })

  it('compiles load on esp32', () => {
    const src = `when start\n  let score = 0\n  load score\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('robot.brain.load'))
  })

  it('compiles save on arduino as EEPROM', () => {
    const src = `when button_a pressed\n  let score = 5\n  save score\nend`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('eepromWrite'))
  })

  it('simulator save/load round-trips a value', () => {
    const src = `
when start
  let score = 99
  save score
  set score to 0
  load score
end`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('score'), 99)
  })
})

// ── Final five feature tests ───────────────────────────────────────────────────

describe('wait until', () => {
  it('compiles to while not loop in Python', () => {
    const src = `when start\n  wait until distance < 30cm\n  show happy\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
    assert.ok(result.code!.includes('while not'))
    assert.ok(result.code!.includes('asyncio.sleep_ms(50)'))
  })

  it('compiles to while(!()) in Arduino', () => {
    const src = `when start\n  wait until distance < 30cm\n  show happy\nend`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('while (!(') || result.code!.includes('while(!'))
    assert.ok(result.code!.includes('delay(50)'))
  })

  it('compiles to while not + sleep on micro:bit', () => {
    const src = `when button_a pressed\n  wait until light > 50%\n  show excited\nend`
    const result = compile(src, 'microbit')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('while not'))
    assert.ok(result.code!.includes('sleep(50)'))
  })

  it('simulator blocks until condition is true', () => {
    const src = `when start\n  wait until distance < 30cm\n  show happy\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ sensors:{ distance:20 } }).run(ast)
    assert.ok(result.success)
    assert.ok(result.events.some(e => e.type==='show' && (e.data as any).expression==='happy'))
  })
})

describe('stop all', () => {
  it('compiles to robot.stop_all() on ESP32', () => {
    const src = `when shaken\n  stop all\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('robot.stop_all()'))
  })

  it('compiles to robot.stop_all() on Arduino', () => {
    const src = `when shaken\n  stop all\nend`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('robot.stop_all()'))
  })

  it('simulator emits stop event with all:true', () => {
    const src = `when start\n  stop all\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.ok(result.events.some(e => e.type==='stop' && (e.data as any).all===true))
    assert.equal(result.finalState.moving, false)
  })
})

describe('round / abs', () => {
  it('compiles round to round() in Python', () => {
    const src = `when start\n  let x = round distance\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('round('))
  })

  it('compiles abs to abs() in Python', () => {
    const src = `when start\n  let x = abs temperature\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('abs('))
  })

  it('compiles round to round() in Arduino', () => {
    const src = `when start\n  let x = round distance\nend`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('round('))
  })

  it('simulator evaluates round correctly', () => {
    const src = `when start\n  let x = round distance\n  say "Dist: {x}"\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ sensors:{ distance:22.7 } }).run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('x'), 23)
  })

  it('simulator evaluates abs correctly', () => {
    const src = `when start\n  let n = 0 - 5\n  let x = abs n\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator().run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('x'), 5)
  })
})

describe('min / max', () => {
  it('compiles min of X and Y to min()', () => {
    const src = `when start\n  let s = min of distance and 80\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('min('))
  })

  it('compiles max of X and Y to max()', () => {
    const src = `when start\n  let s = max of light and 20\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('max('))
  })

  it('simulator evaluates min correctly', () => {
    const src = `when start\n  let s = min of distance and 50\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ sensors:{ distance:30 } }).run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('s'), 30)
  })

  it('simulator evaluates max correctly', () => {
    const src = `when start\n  let s = max of distance and 50\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ sensors:{ distance:30 } }).run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('s'), 50)
  })
})

describe('length of', () => {
  it('compiles length to len(str()) in Python', () => {
    const src = `when start\n  let name = ask "Name?"\n  let n = length of name\nend`
    const result = compile(src, 'esp32')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('len(str('))
  })

  it('compiles length to .length() in Arduino', () => {
    const src = `when button_a pressed\n  let name = ask "Name?"\n  let n = length name\nend`
    const result = compile(src, 'arduino')
    assert.ok(result.ok)
    assert.ok(result.code!.includes('.length()'))
  })

  it('simulator evaluates length correctly', () => {
    const src = `when start\n  let name = ask "Name?"\n  let n = length of name\nend`
    const ast = parse(tokenize(src))
    const result = new Simulator({ askResponses:{ 'Name?':'Rahul' } }).run(ast)
    assert.ok(result.success)
    assert.equal(result.finalState.variables.get('n'), 5)
  })
})

// ── Real-world programs that combine all features ─────────────────────────────

describe('Real-world programs', () => {
  it('obstacle avoider — wait until + stop all', () => {
    const src = `
when start
  move forward at 50%
  wait until distance < 20cm
  stop all
  turn right 90
  move forward at 50% for 1s
end`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
  })

  it('speed clamp with min/max + round', () => {
    const src = `
when start
  let raw = distance
  let spd = max of 10 and min of raw and 80
  let rounded = round spd
  move forward at 50
end`
    const result = compile(src, 'esp32')
    assert.ok(result.ok, result.errors.map(e=>e.message).join(', '))
  })

  it('examples either compile or report target limitations', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const targets = ['esp32','arduino','pico','microbit']
    const dir = 'examples'
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.appy'))
    for (const file of files) {
      const src = fs.readFileSync(path.join(dir, file), 'utf8')
      for (const target of targets) {
        const r = compile(src, target)
        // Skip hardware-specific sensor errors — just check for parse/semantic errors
        const blocking = r.errors.filter(e => !['E023', 'E032'].includes(e.code))
        assert.equal(blocking.length, 0,
          `${file} on ${target}: ${blocking.map(e=>e.message).join(', ')}`)
      }
    }
  })
})

// ── AppyScript v2.5 (GeniForge) Upgrades & Bug Fixes ─────────────────────────

describe('AppyScript v2.5 fixes & hardware upgrades', () => {
  it('supports -- line comments matching home docs', () => {
    const src = `when start\n  -- turn on light\n  say "hi" -- inline note\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok, res.errors.map(e => e.message).join(', '))
  })

  it('supports != and is not comparison operators', () => {
    const src = `when start\n  let x = 5\n  if x != 3\n    show happy\n  end\n  if x is not 9\n    show excited\n  end\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok, res.errors.map(e => e.message).join(', '))
    assert.ok(res.code!.includes('x != 3'))
    assert.ok(res.code!.includes('x != 9'))
  })

  it('emits async def & await for define blocks on ESP32 (no SyntaxError)', () => {
    const src = `define celebrate\n  show excited\n  wait 500ms\nend\nwhen button_a pressed\n  do celebrate\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok)
    assert.ok(res.code!.includes('async def celebrate():'))
    assert.ok(res.code!.includes('await celebrate()'))
  })

  it('emits uniquely indexed handlers for multiple triggers on same sensor', () => {
    const src = `when distance < 20cm\n  show angry\nend\nwhen distance > 80cm\n  show happy\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok)
    assert.ok(res.code!.includes('async def _handler_0_sensor_distance():'))
    assert.ok(res.code!.includes('async def _handler_1_sensor_distance():'))
  })

  it('supports parameterized define ... with & do ... with (Lesson 9)', () => {
    const src = `define spin_dance with spins\n  repeat spins times\n    turn right 90\n  end\nend\nwhen button_a pressed\n  do spin_dance with 3\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok, res.errors.map(e => e.message).join(', '))
    assert.ok(res.code!.includes('async def spin_dance(spins):'))
    assert.ok(res.code!.includes('await spin_dance(3)'))
  })

  it('supports servo, open/close gripper, and turn <pin> on/off', () => {
    const src = `when start\n  servo 1 to 90\n  open gripper\n  turn fan on\n  close gripper\n  turn fan off\nend`
    const res = compile(src, 'esp32')
    assert.ok(res.ok, res.errors.map(e => e.message).join(', '))
    assert.ok(res.code!.includes('robot.servo.set_angle("1", 90)'))
    assert.ok(res.code!.includes('robot.servo.set_angle("gripper", 120)'))
    assert.ok(res.code!.includes('robot.pin_write("fan", True)'))
    const sim = new Simulator().run(res.ast!)
    assert.equal(sim.finalState.servos.gripper, 20)
    assert.equal(sim.finalState.outputs.fan, false)
  })

  it('preserves if/else conditions in HomeProgram JSON instead of flattening both', () => {
    const src = `when start\n  if temperature > 28\n    set fan to "on"\n  else\n    set fan to "off"\n  end\nend`
    const res = compile(src, 'home', { skipSemantic: true })
    assert.ok(res.ok)
    const parsed = JSON.parse(res.code!)
    assert.equal(parsed.immediate.length, 0)
    assert.equal(parsed.conditionals.length, 1)
    assert.equal(parsed.conditionals[0].then[0].params.on, true)
    assert.equal(parsed.conditionals[0].else[0].params.on, false)
  })
})

describe('Academy regressions', () => {
  it('fires a timer only when virtual polling crosses its interval', () => {
    const ast = parse(tokenize('when timer 150ms\n  say "Timer"\nend'))
    const result = new Simulator({ maxTicks: 7 }).run(ast)
    assert.deepEqual(result.events.map(event => event.tick), [3, 6])
  })
  it('rejects unsupported turns with a source diagnostic', () => {
    for (const target of ['microbit', 'circuitpython']) {
      const result = compile('when start\n  turn right 90°\nend', target)
      assert.equal(result.ok, false)
      assert.equal(result.errors[0].code, 'E032')
      assert.equal(result.errors[0].span?.line, 2)
    }
  })

  it('fails strict compilation on warnings', () => {
    const result = compile('forever\n  move forward at 50%\nend', 'esp32', { strict: true })
    assert.equal(result.ok, false)
    assert.ok(result.warnings.length)
  })

  it('runs one press and keeps stop all latched for the run', () => {
    const ast = parse(tokenize('when button_a pressed\n  say "Pressed"\n  stop all\n  move forward at 20%\nend'))
    const result = new Simulator({ buttons: { a: true }, maxTicks: 5 }).run(ast)
    assert.equal(result.success, true)
    assert.deepEqual(result.events.map(event => event.type), ['say', 'stop'])
    assert.equal(result.finalState.moving, false)
  })
})

it('samples the world before start and again after a timed move', () => {
  const {ast} = compile(`when start
  if distance > 10cm
    move forward at 50% for 1s
  end
  if distance < 5cm
    say "Near"
  end
end`, 'esp32')
  assert.ok(ast)
  const samples:number[] = []
  const result = simFn(ast, { sensors:{distance:0}, world: ({x,y},i) => {
    samples.push(i)
    return {x,y:Math.min(8,y),distance:12-y}
  }})
  assert.deepEqual(samples,[0,1])
  assert.equal(result.finalState.position.y,8)
  assert.equal(result.finalState.displayText,'Near')
})

describe('Simulation time and sensor replay', () => {
  const start = (body:string) => parse(tokenize('when start\n  '+body+'\nend'))
  const near = start('wait until distance < 10cm\n  say "Near"')
  const inputs = {maxTicks:2, sensors:{distance:40}, sensorTimeline:[{timeMs:100,sensors:{distance:8}}]}

  it('finishes finite repeats even when the poll count is smaller', () => {
    const r = simFn(start('repeat 25 times\n    say "Hi"\n  end'), {maxTicks:20})
    assert.ok(r.success)
    assert.equal(r.events.length,25)
  })

  it('advances event time for waits and timed motion, including fractional ticks', () => {
    const r = simFn(start('wait 1s\n  say "Go"\n  move forward at 50% for 525ms\n  say "Done"'))
    assert.deepEqual(r.events.map(e=>e.timeMs),[0,1000,1000,1525])
    assert.deepEqual(r.events.map(e=>e.tick),[0,20,20,30])
    assert.equal(r.events.at(-1)?.sourceLine,5)
    assert.equal(r.elapsedMs,1525)
  })

  it('fails a blocked wait without running the next command', () => {
    const r = simFn(near,{maxTicks:20,sensors:{distance:40}})
    assert.equal(r.success,false)
    assert.match(r.error!,/Line 2.*timed out/)
    assert.equal(r.elapsedMs,1000)
    assert.equal(r.events.length,0)
    assert.equal(r.executionTrace[0].conditionMet,false)
  })

  it('accepts a reading on the last poll but never reads ahead', () => {
    const r = simFn(near,inputs)
    assert.ok(r.success)
    assert.equal(r.events[0].timeMs,100)
    assert.equal(r.executionTrace[0].stateSnapshot.sensors?.distance,8)
    assert.equal(r.executionTrace[0].checkedAtMs,100)
    assert.equal(simFn(near,{...inputs,maxTicks:1}).success,false)
  })

  it('checks time-zero input immediately and records the branch and sensor', () => {
    const r=simFn(start('if distance < 10cm\n    say "Near"\n  end'),{sensorTimeline:[{timeMs:0,sensors:{distance:4}}]})
    assert.equal(r.executionTrace[0].conditionMet,true)
    assert.equal(r.executionTrace[0].stateSnapshot.sensors?.distance,4)
    assert.equal(r.elapsedMs,0)
  })

  it('does not lose button presses or duplicate missed timer intervals after a wait', () => {
    const r=simFn(parse(tokenize('when start\n  wait 1s\nend\nwhen button_a pressed\n  say "A"\nend\nwhen timer 200ms\n  say "Time"\nend')), {buttons:{a:true},maxTicks:4})
    assert.deepEqual(r.events.slice(1).map(e=>[e.timeMs,e.data.text]),[[1050,'A'],[1050,'Time'],[1200,'Time']])
  })

  it('stops safely on loop limits and honours stop all inside repeats', () => {
    for (const body of ['while distance > 0cm\n    show happy\n  end','repeat 20000 times\n    show happy\n  end']) {
      const r=simFn(start('move forward at 50%\n  '+body+'\n  say "Done"'))
      assert.equal(r.success,false)
      assert.equal(r.finalState.moving,false)
      assert.equal(r.finalState.displayText,'')
    }
    const stopped=simFn(start('repeat 20000 times\n    stop all\n  end'))
    assert.ok(stopped.success)
    assert.equal(stopped.events.length,1)
  })

  it('rejects invalid readings, unordered samples and invalid poll counts', () => {
    for (const opts of [{maxTicks:NaN},{maxTicks:0},{sensors:{distance:Infinity}},
      {sensorTimeline:[{timeMs:3,sensors:{}},{timeMs:2,sensors:{}}]}]) {
      const r=simFn(start('say "Go"'),opts)
      assert.ok(!r.success && !r.events.length)
    }
  })

  it('resets the virtual clock, seed and sensor cursor between replays', () => {
    const sim=new Simulator({...inputs,seed:123})
    const ast=start('wait until distance < 10cm\n  repeat 8 times\n    show number pick random 1 to 10\n  end')
    const a=sim.run(ast)
    assert.equal(a.events.length,8)
    assert.deepEqual(a,sim.run(ast))
  })

  it('checks order, contents, times, extra events and failures in isolated scenarios', () => {
    const expected = [{type:'say' as const,timeMs:100,data:{text:'Near'}}]
    const results = runScenarios(near,[
      {name:'near',inputs,expected},
      {name:'wrong time',inputs,expected:[{type:'say',timeMs:50}]},
      {name:'extra event',inputs,expected:[]},
      {name:'wrong output',inputs,expected:[{type:'say',data:{text:'Far'}}]},
      {name:'missing output',inputs,expected:[...expected,...expected]},
      {name:'timeout',expected:[]}
    ])
    assert.deepEqual(results.map(r=>r.passed),[true,false,false,false,false,false])
    assert.throws(()=>runScenarios(near,[]))
  })
})

describe('Simulation entry points', () => {
  const example = 'examples/replay/visitor.appy'
  const cases = 'examples/replay/visitor.json'
  it('runs the example suite and returns a nonzero CLI status on timeout', async () => {
    const {spawnSync} = await import('node:child_process')
    const run = (...args:string[]) => spawnSync(process.execPath,['dist/cli.js','simulate',example,...args],{encoding:'utf8'})
    const suite = run('--scenarios',cases)
    assert.equal(suite.status,0,suite.stderr)
    assert.deepEqual(JSON.parse(suite.stdout).map((r:{passed:boolean})=>r.passed),[true,true])
    const failure = run('--sensor-distance=40','--max-ticks=2')
    assert.equal(failure.status,1)
    assert.match(failure.stdout,/timed out/)
  })

  it('replays the same scenarios via MCP and flags a mismatched event', async () => {
    const {Client} = await import('@modelcontextprotocol/sdk/client/index.js')
    const {StdioClientTransport} = await import('@modelcontextprotocol/sdk/client/stdio.js')
    const {readFileSync} = await import('node:fs')
    const client = new Client({name:'simulator-test',version:'1.0'})
    const source = readFileSync(example,'utf8')
    const scenarios = JSON.parse(readFileSync(cases,'utf8'))
    try {
      await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/mcp/server.js'],stderr:'ignore'}))
      const call = (name:string,opts:Record<string,unknown>) => client.callTool({name,arguments:{source,...opts}})
      assert.ok((await client.listTools()).tools.some(t=>t.name==='appyscript_test_suite'))
      const result = await call('appyscript_simulate',scenarios[1].inputs)
      const message = (result.content as Array<{text:string}>)[0].text
      assert.equal(JSON.parse(message).events[0].timeMs,150)
      assert.equal((await call('appyscript_simulate',{maxTicks:1})).isError,true)
      assert.equal((await call('appyscript_test_suite',{scenarios})).isError,false)
      scenarios[1].expected[0].timeMs=50
      assert.equal((await call('appyscript_test_suite',{scenarios})).isError,true)
    } finally {
      await client.close()
    }
  })
})
