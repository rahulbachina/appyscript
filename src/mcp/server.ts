#!/usr/bin/env node
// AppyScript MCP Server — v2
// Any AI agent (Claude, GPT, Gemini) can use this to generate, compile,
// validate, explain, and simulate AppyScript programs.
//
// Start:   node dist/mcp/server.js
// Claude Desktop: add to claude_desktop_config.json

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { compile, validate, explain, TARGETS, KEYWORDS, type Target } from '../compiler'
import { runScenarios, type Scenario } from '../simulation/scenarios'
import { simulate, type SensorSample } from '../simulation/simulator'
import { formatDiagnostics } from '../diagnostics'
import { HARDWARE_PROFILES } from '../plugins'

const timelineSchema = {
  type:'array', maxItems:10000, description:'Time-ordered virtual sensor readings in milliseconds.',
  items:{type:'object', required:['timeMs','sensors'], properties:{
    timeMs:{type:'integer', minimum:0}, sensors:{type:'object',additionalProperties:{type:'number'}}
  }}
}

const server = new Server(
  { name: 'appyscript', version: '2.0.0' },
  { capabilities: { tools: {} } }
)

// ── Tool definitions ──────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'appyscript_compile',
      description: [
        'Compile AppyScript source code to hardware-ready code for a specific robot chip.',
        'Returns MicroPython (ESP32, Pico, micro:bit) or Arduino C++ ready to flash.',
        'Also returns structured diagnostics — errors AND warnings — so you can fix issues before presenting to the student.',
        'Use appyscript_validate first to check syntax, then appyscript_compile to generate code.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          source: { type: 'string', description: 'AppyScript source code to compile' },
          target: {
            type: 'string',
            enum: ['esp32', 'arduino', 'pico', 'microbit', 'circuitpython', 'home'],
            description: 'Target hardware platform',
          },
          strict: {
            type: 'boolean',
            description: 'Treat warnings as errors (default false)',
          },
        },
        required: ['source', 'target'],
      },
    },
    {
      name: 'appyscript_validate',
      description: [
        'Check if AppyScript source code is valid — syntax AND semantic checks.',
        'Returns errors with line numbers and fix suggestions.',
        'Also returns warnings (e.g. infinite loops without wait, unused behaviours).',
        'Always validate before presenting code to a student.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          source: { type: 'string', description: 'AppyScript source code to validate' },
          target: {
            type: 'string',
            enum: ['esp32', 'arduino', 'pico', 'microbit', 'circuitpython', 'home'],
            description: 'Optional: target hardware for hardware-specific checks (e.g. sensor availability)',
          },
        },
        required: ['source'],
      },
    },
    {
      name: 'appyscript_explain',
      description: [
        'Explain what an AppyScript program does in plain English.',
        'Useful for showing students a summary of their robot\'s behaviour before flashing.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          source: { type: 'string', description: 'AppyScript source code to explain' },
        },
        required: ['source'],
      },
    },
    {
      name: 'appyscript_simulate',
      description: [
        'Simulate an AppyScript program in JavaScript — no hardware required.',
        'Runs the program and returns: all events the robot would emit (say, show, move, turn, etc.),',
        'the final robot state (position, expression, variables), and an execution trace.',
        'Use this to verify a program behaves correctly before presenting it to a student.',
        'You can inject sensor values and button presses to test conditional logic.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          source: { type: 'string', description: 'AppyScript source code to simulate' },
          target: {
            type: 'string',
            enum: ['esp32', 'arduino', 'pico', 'microbit', 'circuitpython', 'home'],
            description: 'Check program compatibility with this target before simulation. Defaults to esp32.',
          },
          sensors: {
            type: 'object',
            description: 'Override sensor readings: { distance: 20, light: 80, temperature: 25 }',
            properties: {
              distance:     { type: 'number' },
              light:        { type: 'number' },
              temperature:  { type: 'number' },
              touch:        { type: 'number' },
              acceleration: { type: 'number' },
            },
          },
          buttons: {
            type: 'object',
            description: 'Button states: { a: true, b: false }',
            properties: {
              a: { type: 'boolean' },
              b: { type: 'boolean' },
            },
          },
          triggerEvents: {
            type: 'array',
            items: { type: 'string', enum: ['shaken', 'tilted', 'received'] },
            description: 'Which event triggers to fire',
          },
          sensorTimeline: timelineSchema,
          seed: { type:'integer', description:'Replay random choices with this seed.' },
          maxTicks: {
            type: 'integer', minimum:1, maximum:1000,
            description: 'Max simulation loop iterations (default 50)',
          },
        },
        required: ['source'],
      },
    },
    {
      name: 'appyscript_test_suite',
      description: 'Compare simulated events in order for up to 32 scenarios. Include optional timeMs and data fields to check. Returns the first mismatch per case.',
      inputSchema: {
        type:'object', required:['source','scenarios'], properties:{
          source:{type:'string'}, target:{type:'string',default:'esp32'},
          scenarios:{type:'array',minItems:1,maxItems:32,items:{
            type:'object',required:['name','expected'],properties:{
              name:{type:'string'},
              inputs:{type:'object',properties:{
                sensors:{type:'object'}, sensorTimeline:timelineSchema,
                buttons:{type:'object'},triggerEvents:{type:'array',items:{type:'string'}},
                seed:{type:'integer'},maxTicks:{type:'integer',minimum:1,maximum:1000}
              }},
              expected:{type:'array',items:{type:'object',required:['type'],properties:{
                type:{type:'string'},timeMs:{type:'number'},data:{type:'object'}
              }}}
            }
          }}
        }
      }
    },
    {
      name: 'appyscript_hardware_info',
      description: [
        'Get detailed hardware capability information for a specific target.',
        'Shows: available sensors, memory (flash/RAM), async support, display, radio.',
        'Use this to know which sensors are available before writing sensor-based code.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          target: {
            type: 'string',
            enum: ['esp32', 'arduino', 'pico', 'microbit', 'circuitpython', 'home'],
          },
        },
        required: ['target'],
      },
    },
    {
      name: 'appyscript_list_targets',
      description: 'List all supported robot hardware platforms that AppyScript can compile for.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'appyscript_list_keywords',
      description: [
        'List all valid AppyScript keywords.',
        'Use this to check what words are available when generating AppyScript programs.',
      ].join(' '),
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}))

// ── Tool handlers ─────────────────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params

  try {
    switch (name) {

      // ── compile ─────────────────────────────────────────────────────────────
      case 'appyscript_compile': {
        const source  = args?.source as string
        const target  = args?.target as Target
        const strict  = (args?.strict as boolean) ?? false
        const result  = compile(source, target, { strict })

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success:    result.ok,
              target,
              code:       result.code ?? null,
              errors:     result.errors.map(d => ({
                code: d.code, message: d.message,
                line: d.span?.line, col: d.span?.col,
                hint: d.hint, fix: d.fix?.description,
              })),
              warnings:   result.warnings.map(d => ({
                code: d.code, message: d.message,
                line: d.span?.line, hint: d.hint,
              })),
              formatted:  result.formattedDiagnostics ?? null,
            }, null, 2),
          }],
          isError: !result.ok,
        }
      }

      // ── validate ─────────────────────────────────────────────────────────────
      case 'appyscript_validate': {
        const source = args?.source as string
        const target = (args?.target as Target | undefined) ?? 'esp32'
        const result = compile(source, target, { skipLint: false })

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              valid:    result.ok,
              errors:   result.errors.map(d => ({
                code: d.code, message: d.message,
                line: d.span?.line, col: d.span?.col,
                hint: d.hint, fix: d.fix?.description,
              })),
              warnings: result.warnings.map(d => ({
                code: d.code, message: d.message,
                line: d.span?.line, hint: d.hint,
              })),
            }, null, 2),
          }],
        }
      }

      // ── explain ───────────────────────────────────────────────────────────────
      case 'appyscript_explain': {
        const source = args?.source as string
        const description = explain(source)
        return { content: [{ type: 'text', text: description }] }
      }

      // ── simulate ──────────────────────────────────────────────────────────────
      case 'appyscript_test_suite':
      case 'appyscript_simulate': {
        const source = args?.source as string

        // First validate
        const target = (args?.target as string) ?? 'esp32'
        const valResult = compile(source, target, { skipLint: true })
        if (!valResult.ok || !valResult.ast) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                success: false,
                error: 'Program failed validation for the requested target',
                errors: valResult.errors.map(d => ({ message: d.message, line: d.span?.line })),
              }, null, 2),
            }],
            isError: true,
          }
        }

        if (name === 'appyscript_test_suite') {
          const results = runScenarios(valResult.ast, args?.scenarios as Scenario[])
          const success = results.every(test => test.passed)
          return {isError:!success, content:[{type:'text',text:JSON.stringify({success,results})}]}
        }
        const result = simulate(valResult.ast, {
          sensorTimeline: args?.sensorTimeline as SensorSample[] | undefined,
          seed: args?.seed as number | undefined,
          sensors:      (args?.sensors as any) ?? {},
          buttons:      (args?.buttons as any) ?? {},
          triggerEvents: (args?.triggerEvents as string[]) ?? [],
          maxTicks:     (args?.maxTicks as number) ?? 50,
        })

        return {
          isError: !result.success,
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: result.success,
              elapsedMs: result.elapsedMs,
              target,
              ticks:   result.ticks,
              error:   result.error ?? null,
              events:  result.events.map(e => ({
                tick: e.tick, timeMs: e.timeMs, line: e.sourceLine,
                type: e.type,
                ...e.data,
              })),
              finalState: {
                position:    result.finalState.position,
                expression:  result.finalState.expression,
                displayText: result.finalState.displayText,
                servos: result.finalState.servos,
                outputs: result.finalState.outputs,
                variables:   Object.fromEntries(result.finalState.variables),
              },
              executionTrace: result.executionTrace.slice(0, 20).map(t => ({
                tick:    t.tick, timeMs: t.timeMs, conditionMet: t.conditionMet, checkedAtMs: t.checkedAtMs, sensors: t.stateSnapshot.sensors,
                block:   t.blockKind,
                stmt:    t.statementKind,
                line:    t.sourceLine,
              })),
            }, null, 2),
          }],
        }
      }

      // ── hardware_info ─────────────────────────────────────────────────────────
      case 'appyscript_hardware_info': {
        const target  = args?.target as string
        const profile = HARDWARE_PROFILES[target]
        if (!profile) {
          return {
            content: [{ type: 'text', text: `Unknown target: ${target}` }],
            isError: true,
          }
        }
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              id:           profile.id,
              name:         profile.name,
              runtime:      profile.runtime,
              description:  profile.description,
              sensors: {
                distance:     { available: profile.sensors.distance,     note: profile.sensors.distance ? 'HC-SR04 compatible' : 'Not built-in' },
                light:        { available: profile.sensors.light },
                temperature:  { available: profile.sensors.temperature },
                touch:        { available: profile.sensors.touch },
                acceleration: { available: profile.sensors.acceleration, note: profile.sensors.acceleration ? 'Built-in IMU' : 'No built-in IMU' },
              },
              memory: {
                flashKB: profile.memory.flashKB,
                ramKB:   profile.memory.ramKB,
              },
              features: {
                asyncEventHandlers: profile.supportsAsync,
                builtInDisplay:     profile.hasDisplay,
                wirelessRadio:      profile.hasRadio,
              },
              agentGuidance: [
                profile.sensors.distance ? null : `⚠ No distance sensor — avoid "when distance < Xcm"`,
                profile.sensors.acceleration ? null : `⚠ No accelerometer — avoid "when shaken"`,
                !profile.hasDisplay ? `ℹ No built-in display — show/say commands use serial output` : null,
                profile.memory.ramKB < 10 ? `⚠ Very limited RAM (${profile.memory.ramKB}KB) — keep programs short` : null,
              ].filter(Boolean),
            }, null, 2),
          }],
        }
      }

      // ── list_targets ──────────────────────────────────────────────────────────
      case 'appyscript_list_targets': {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(TARGETS, null, 2),
          }],
        }
      }

      // ── list_keywords ─────────────────────────────────────────────────────────
      case 'appyscript_list_keywords': {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ keywords: KEYWORDS }, null, 2),
          }],
        }
      }

      default:
        return {
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
          isError: true,
        }
    }
  } catch (err) {
    return {
      content: [{ type: 'text', text: `Internal error: ${err}` }],
      isError: true,
    }
  }
})

// ── Start ─────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('AppyScript MCP server v2 running on stdio')
}

main().catch(console.error)
