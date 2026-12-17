---
title: Tools Reference
nav_order: 2
---

# AppyScript MCP Tools Reference

Version: **2.0.0**

All tools are called via JSON-RPC 2.0 over stdio. Parameters are passed as a single JSON object. All responses are JSON objects.

---

## 1. `appyscript_compile`

Compile AppyScript source code to the output language for a specific hardware target.

### Parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `source` | `string` | yes | AppyScript source code to compile |
| `target` | `string` | yes | Target backend identifier. Must be one of the values returned by `appyscript_list_targets`. |

### Return Type

```ts
{
  success: boolean
  code?: string          // generated output code (present when success is true)
  errors?: Diagnostic[]  // compile errors (present when success is false)
}

type Diagnostic = {
  line: number
  column: number
  message: string
  severity: "error" | "warning"
}
```

### Example — Success

Request:
```json
{
  "source": "pin led = 2\nloop:\n  led.on()\n  wait 500ms\n  led.off()\n  wait 500ms",
  "target": "esp32"
}
```

Response:
```json
{
  "success": true,
  "code": "#define LED_PIN 2\nvoid setup() { pinMode(LED_PIN, OUTPUT); }\nvoid loop() { digitalWrite(LED_PIN, HIGH); delay(500); digitalWrite(LED_PIN, LOW); delay(500); }"
}
```

### Example — Compile Error

Response:
```json
{
  "success": false,
  "errors": [
    {
      "line": 3,
      "column": 5,
      "message": "Unknown identifier 'blink' — did you mean 'led.on()'?",
      "severity": "error"
    }
  ]
}
```

---

## 2. `appyscript_validate`

Parse and semantically check AppyScript source without compiling to any specific target. Useful for early error detection before the target is known.

### Parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `source` | `string` | yes | AppyScript source code to validate |

### Return Type

```ts
{
  valid: boolean
  diagnostics: Diagnostic[]  // empty array when valid is true
}

type Diagnostic = {
  line: number
  column: number
  message: string
  severity: "error" | "warning"
}
```

### Example — Valid Code

Request:
```json
{
  "source": "pin led = 13\nloop:\n  led.on()\n  wait 1s\n  led.off()\n  wait 1s"
}
```

Response:
```json
{
  "valid": true,
  "diagnostics": []
}
```

### Example — Invalid Code

Response:
```json
{
  "valid": false,
  "diagnostics": [
    {
      "line": 2,
      "column": 1,
      "message": "Expected block keyword ('loop', 'setup', 'on') but found 'lop'",
      "severity": "error"
    }
  ]
}
```

---

## 3. `appyscript_explain`

Return a plain-English explanation of what an AppyScript program does. Useful for commenting generated code or summarising user-submitted programs.

### Parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `source` | `string` | yes | AppyScript source code to explain |

### Return Type

```ts
{
  explanation: string   // human-readable description
  summary: string       // one-sentence summary
  steps: string[]       // ordered list of what the program does
}
```

### Example

Request:
```json
{
  "source": "pin button = 5\npin led = 13\non button.press:\n  led.toggle()"
}
```

Response:
```json
{
  "explanation": "This program watches a button on pin 5. Each time the button is pressed, it toggles an LED on pin 13 — turning it on if it was off, or off if it was on.",
  "summary": "Toggle an LED whenever a button is pressed.",
  "steps": [
    "Declare pin 5 as a button input",
    "Declare pin 13 as an LED output",
    "Register a press event handler on the button",
    "Inside the handler, toggle the LED state"
  ]
}
```

---

## 4. `appyscript_simulate`

Provide the program and inputs as top-level arguments. This example waits for a visitor.

```json
{
  "source": "when start\n  wait until distance < 10cm\n  say \"Near\"\nend",
  "target": "esp32",
  "sensors": {"distance": 40},
  "sensorTimeline": [{"timeMs": 150, "sensors": {"distance": 8}}],
  "seed": 42,
  "maxTicks": 20
}
```

The reply contains JSON text. Check `success`, `elapsedMs`, `events`, `finalState` and the first 20 entries of `executionTrace`. The example emits a single speech event at 150 ms. Each event identifies the source line when available. Conditional waits report their last reading and check time. Without a matching reading this example fails after 1,000 ms.

Optional inputs include `buttons` with boolean keys `a` and `b` and `triggerEvents` containing `shaken`, `tilted` or `received`. They fire on the first poll. Set `maxTicks` between 1 and 1000. The default is 50 polls. Each conditional wait has its own poll limit. Timed actions advance the virtual clock independently.

---

## 5. `appyscript_hardware_info`

Return the `HardwareProfile` for a specific target. Use this before writing code to understand pin layout, available peripherals, and board constraints.

### Parameters

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `target` | `string` | yes | Target backend identifier |

### Return Type

```ts
type HardwareProfile = {
  target: string
  displayName: string
  clockMhz: number
  flashKb: number
  ramKb: number
  pins: PinDefinition[]
  peripherals: string[]      // e.g. ["i2c", "spi", "uart", "pwm", "adc"]
  outputLanguage: string     // e.g. "arduino-cpp", "micropython", "typescript"
  notes: string[]
}

type PinDefinition = {
  number: number
  name: string               // e.g. "LED_BUILTIN", "A0"
  modes: ("input" | "output" | "pwm" | "adc" | "i2c" | "spi" | "uart")[]
  defaultFunction?: string
}
```

### Example

Request:
```json
{ "target": "esp32" }
```

Response:
```json
{
  "target": "esp32",
  "displayName": "ESP32 (generic)",
  "clockMhz": 240,
  "flashKb": 4096,
  "ramKb": 520,
  "pins": [
    { "number": 2,  "name": "LED_BUILTIN", "modes": ["output", "pwm"], "defaultFunction": "onboard LED" },
    { "number": 4,  "name": "D4",          "modes": ["input", "output", "pwm"] },
    { "number": 34, "name": "A0",          "modes": ["input", "adc"] }
  ],
  "peripherals": ["i2c", "spi", "uart", "pwm", "adc", "wifi", "bluetooth"],
  "outputLanguage": "arduino-cpp",
  "notes": [
    "Pins 34–39 are input-only",
    "PWM is available on most output pins via ledc",
    "WiFi and Bluetooth share the same radio"
  ]
}
```

---

## 6. `appyscript_list_targets`

List all supported compilation targets. Call this first to get the valid values for the `target` parameter in other tools.

### Parameters

None.

### Return Type

```ts
{
  targets: TargetSummary[]
}

type TargetSummary = {
  id: string             // use this as the target argument in other tools
  displayName: string
  outputLanguage: string
  description: string
}
```

### Example

Request:
```json
{}
```

Response:
```json
{
  "targets": [
    {
      "id": "esp32",
      "displayName": "ESP32",
      "outputLanguage": "arduino-cpp",
      "description": "Espressif ESP32 family — WiFi + Bluetooth, 240 MHz, compiled via Arduino framework"
    },
    {
      "id": "arduino-uno",
      "displayName": "Arduino Uno",
      "outputLanguage": "arduino-cpp",
      "description": "Classic ATmega328P board, 16 MHz, 32 KB flash"
    },
    {
      "id": "rpi-pico",
      "displayName": "Raspberry Pi Pico",
      "outputLanguage": "micropython",
      "description": "RP2040 dual-core board, outputs MicroPython"
    },
    {
      "id": "microbit",
      "displayName": "BBC micro:bit",
      "outputLanguage": "micropython",
      "description": "micro:bit v2 with onboard 5x5 LED matrix, accelerometer, and radio"
    },
    {
      "id": "simulator",
      "displayName": "JS Simulator",
      "outputLanguage": "typescript",
      "description": "Browser/Node.js simulator for testing without hardware"
    },
    {
      "id": "embedded",
      "displayName": "Generic Embedded",
      "outputLanguage": "c",
      "description": "Portable C output for any bare-metal target without a specific profile"
    }
  ]
}
```

---

## 7. `appyscript_list_keywords`

List all AppyScript language keywords. Use this to avoid inventing syntax and to understand what the language supports.

### Parameters

None.

### Return Type

```ts
{
  keywords: Keyword[]
}

type Keyword = {
  name: string
  category: string       // e.g. "control", "io", "timing", "events", "data", "math"
  description: string
  syntax: string         // usage template
  example?: string
}
```

### Example

Request:
```json
{}
```

Response (excerpt):
```json
{
  "keywords": [
    {
      "name": "pin",
      "category": "io",
      "description": "Declare a named hardware pin",
      "syntax": "pin <name> = <number>",
      "example": "pin led = 13"
    },
    {
      "name": "loop",
      "category": "control",
      "description": "Repeat a block forever",
      "syntax": "loop:\n  <body>",
      "example": "loop:\n  led.on()\n  wait 1s"
    },
    {
      "name": "on",
      "category": "events",
      "description": "Register an event handler for a pin event",
      "syntax": "on <pin>.<event>:\n  <body>",
      "example": "on button.press:\n  led.toggle()"
    },
    {
      "name": "wait",
      "category": "timing",
      "description": "Pause execution for a duration",
      "syntax": "wait <number><unit>  (units: ms, s)",
      "example": "wait 500ms"
    },
    {
      "name": "if",
      "category": "control",
      "description": "Conditional branch",
      "syntax": "if <condition>:\n  <body>\nelse:\n  <body>",
      "example": "if sensor.value > 100:\n  led.on()"
    },
    {
      "name": "print",
      "category": "io",
      "description": "Send a value to the serial output",
      "syntax": "print <value>",
      "example": "print sensor.value"
    }
  ]
}
```

---

## 8. `appyscript_test_suite`

Run 1 to 32 isolated scenarios for one program. Include an optional target or use the default ESP32.

```json
{
  "source": "when start\n  wait until distance < 10cm\n  say \"Near\"\nend",
  "scenarios": [{
    "name": "Visitor approaches",
    "inputs": {"sensors": {"distance": 40}, "sensorTimeline": [{"timeMs": 150, "sensors": {"distance": 8}}]},
    "expected": [{"type": "say", "timeMs": 150, "data": {"text": "Near"}}]
  }]
}
```

Inputs use the simulation fields above. The suite uses seed 0 unless overridden. The expected array must match the event count and order. Each event requires a type. Time and individual data fields are optional checks. Results include the first mismatch per failing case with a zero-based event index or a runtime error.

## Error handling

Check the MCP `isError` flag before using a tool result. Simulation failures and mismatched suites set this flag. Read the returned text for validation details or the failing scenario.

## Recommended Call Order for Code Generation

```
1. appyscript_list_targets()            → pick a target id
2. appyscript_hardware_info(target)     → learn pin layout + peripherals
3. appyscript_list_keywords()           → know valid syntax
4. [write AppyScript source]
5. appyscript_validate(source)          → catch errors early
6. appyscript_compile(source, target)   → get output code
7. appyscript_simulate({source, sensors})    → confirm behaviour (optional)
8. appyscript_explain(source)           → generate user-facing description
```
