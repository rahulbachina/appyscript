// AppyScript AST — v5 (final)
// New: wait_until, stop_all statements; round, abs, min, max, length values

export type Direction = 'forward' | 'backward' | 'left' | 'right'
export type FaceExpression =
  | 'happy' | 'sad' | 'thinking' | 'excited' | 'angry'
  | 'alert' | 'sleep' | 'calm' | 'confused' | 'dizzy'
export type CompareOp = '<' | '>' | '==' | '!=' | '<=' | '>='
export type ArithOp   = '+' | '-' | '*' | '/'
export interface SourceLocation { line: number; col: number }
export interface Duration { value: number; unit: 'ms' | 's' | 'm' }

// ── Values ────────────────────────────────────────────────────────────────────

export type Value =
  | { kind: 'number';    value: number }
  | { kind: 'string';    value: string }
  | { kind: 'bool';      value: boolean }
  | { kind: 'variable';  name: string }
  | { kind: 'sensor';    sensor: SensorName }
  | { kind: 'binary';    op: ArithOp; left: Value; right: Value }
  | { kind: 'random';    min: Value; max: Value }
  | { kind: 'list' }
  | { kind: 'list_item'; list: string; index: Value }
  | { kind: 'list_size'; list: string }
  | { kind: 'ask';       prompt: Value }
  | { kind: 'round';     value: Value }               // round distance  → 42
  | { kind: 'abs';       value: Value }               // abs -5          → 5
  | { kind: 'min';       left: Value; right: Value }  // min of x and y
  | { kind: 'max';       left: Value; right: Value }  // max of x and y
  | { kind: 'length';    value: Value }               // length of name  → 5

export type SensorName = 'distance' | 'light' | 'temperature' | 'touch' | 'acceleration'

// ── Triggers ──────────────────────────────────────────────────────────────────

export type Trigger =
  | { kind: 'button_a' }
  | { kind: 'button_b' }
  | { kind: 'shaken' }
  | { kind: 'tilted'; direction?: Direction }
  | { kind: 'start' }
  | { kind: 'timer'; interval: Duration }
  | { kind: 'received'; variable?: string }
  | { kind: 'sensor'; sensor: SensorName; op: CompareOp; threshold: number; unit?: string }

// ── Conditions ────────────────────────────────────────────────────────────────

export type Condition =
  | { kind: 'sensor';   sensor: SensorName; op: CompareOp; threshold: number; unit?: string }
  | { kind: 'variable'; name: string; op: CompareOp; value: Value }
  | { kind: 'bool';     value: boolean }
  | { kind: 'not';      condition: Condition }
  | { kind: 'and';      left: Condition; right: Condition }
  | { kind: 'or';       left: Condition; right: Condition }

// ── Statements ────────────────────────────────────────────────────────────────

export type Statement = StatementNode & { loc?: SourceLocation }

export type StatementNode =
  | { kind: 'move';        direction: Direction; speed?: number; duration?: Duration }
  | { kind: 'turn';        direction: 'left' | 'right'; degrees: number }
  | { kind: 'servo';       channel: string; angle: Value }
  | { kind: 'gpio_write';  target: string; state: boolean }
  | { kind: 'stop' }
  | { kind: 'stop_all' }                              // stop all  → emergency stop
  | { kind: 'say';         text: Value }
  | { kind: 'play';        sound: string }
  | { kind: 'show';        expression: FaceExpression }
  | { kind: 'show_text';   text: Value }
  | { kind: 'show_number'; value: Value }
  | { kind: 'wait';        duration: Duration }
  | { kind: 'wait_until';  condition: Condition }     // wait until distance < 30cm
  | { kind: 'if';          condition: Condition; then: Statement[]; else?: Statement[] }
  | { kind: 'repeat';      count: Value; body: Statement[] }
  | { kind: 'while';       condition: Condition; body: Statement[] }
  | { kind: 'let';         name: string; value: Value }
  | { kind: 'set';         name: string; value: Value }
  | { kind: 'remember';    name: string }
  | { kind: 'save';        name: string }
  | { kind: 'load';        name: string }
  | { kind: 'do';          name: string; args?: Value[] }
  | { kind: 'send';        message: Value }
  | { kind: 'list_add';    list: string; value: Value }

// ── Blocks ────────────────────────────────────────────────────────────────────

export type Block =
  | { kind: 'when';    trigger: Trigger; body: Statement[]; loc?: SourceLocation }
  | { kind: 'forever'; body: Statement[]; loc?: SourceLocation }
  | { kind: 'define';  name: string; params?: string[]; body: Statement[]; loc?: SourceLocation }

export interface Program { blocks: Block[]; source?: string }
