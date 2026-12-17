// AppyScript Simulation Engine

import type { Program, Block, Statement, Condition, Value, Duration, SensorName } from '../ast'

export interface RobotState {
  position: { x: number; y: number; heading: number }
  speed: number; moving: boolean; expression: string; displayText: string
  variables: Map<string, number | string | boolean>
  lists: Map<string, Array<number | string | boolean>>
  memory: Map<string, number | string | boolean>
  sensors: Record<SensorName, number>
  servos: Record<string, number>
  outputs: Record<string, boolean>
}
export interface SimEvent {
  type: 'say'|'play'|'show'|'show_text'|'move'|'turn'|'stop'|'send'|'wait'|'log'|'servo'|'gpio'
  data: Record<string, unknown>; tick: number; timeMs: number; sourceLine?: number
}
export interface SimulationResult {
  success: boolean; events: SimEvent[]; finalState: RobotState
  ticks: number; elapsedMs: number; error?: string; executionTrace: TraceEntry[]
}
export interface TraceEntry {
  tick: number; timeMs: number; conditionMet?: boolean; checkedAtMs?: number; blockKind: string; statementKind: string
  sourceLine?: number; stateSnapshot: Partial<RobotState>
}
export interface SensorSample {
  timeMs: number
  sensors: Partial<Record<SensorName, number>>
}
export interface SimulationOptions {
  sensorTimeline?: readonly SensorSample[]
  seed?: number
  /** Optional virtual world. Resolve each pose and sample its forward sensor before the next statement. */
  world?: (pose: Readonly<RobotState['position']>, eventCount: number) => {x:number; y:number; distance:number}
  maxTicks?: number
  sensors?: Partial<Record<SensorName, number>>
  buttons?: { a?: boolean; b?: boolean }
  triggerEvents?: string[]
  askResponses?: Record<string, string>
}

const ms = (d: Duration) => d.unit==='ms'?d.value: d.unit==='s'?d.value*1000:d.value*60000
const POLL_INTERVAL_MS = 50

export class Simulator {
  private state!: RobotState
  private events: SimEvent[] = []
  private trace: TraceEntry[] = []
  private elapsedMs = 0
  private get tick() { return Math.floor(this.elapsedMs / POLL_INTERVAL_MS) }
  private sampleIndex = 0
  private randomState = 0
  private firstPoll = false
  private previousPollMs = 0
  private pollMs = 0
  private stopped = false
  private statementsRun = 0
  private callDepth = 0
  private opts: SimulationOptions
  private max: number

  constructor(opts: SimulationOptions = {}) {
    this.opts = opts
    this.max = opts.maxTicks ?? 50
  }

  private validateSensors(values: SensorSample['sensors']) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Expected sensor readings.')
    for (const [key, value] of Object.entries(values)) {
      if (!Object.hasOwn(this.state.sensors, key) || !Number.isFinite(value))
        throw new Error(`Invalid reading for sensor ${key}.`)
    }
  }

  private prepareInputs() {
    if (!Number.isInteger(this.max) || this.max < 1 || this.max > 1000)
      throw new Error('maxTicks must be an integer from 1 to 1000.')
    if (this.opts.seed !== undefined && !Number.isSafeInteger(this.opts.seed))
      throw new Error('Use an integer seed.')
    this.randomState = (this.opts.seed ?? 0) >>> 0
    this.sampleIndex = 0
    const samples = this.opts.sensorTimeline === undefined ? [] : this.opts.sensorTimeline
    if (!Array.isArray(samples) || samples.length > 10000) throw new Error('Use up to 10000 sensor samples.')
    let previous = 0
    for (const sample of samples) {
      if (!sample || !Number.isSafeInteger(sample.timeMs) || sample.timeMs < previous)
        throw new Error('Use sensor times in increasing order, starting at zero or later.')
      this.validateSensors(sample.sensors)
      previous = sample.timeMs
    }
    const initial = this.opts.sensors ?? {}
    this.validateSensors(initial)
    Object.assign(this.state.sensors, initial)
    this.updateWorld()
    this.advance(0)
  }

  private advance(duration: number) {
    if (!Number.isFinite(duration) || duration < 0 || this.elapsedMs + duration > Number.MAX_SAFE_INTEGER)
      throw new Error('Invalid simulation duration.')
    this.elapsedMs += duration
    const samples = this.opts.sensorTimeline
    while (samples && this.sampleIndex < samples.length && samples[this.sampleIndex].timeMs <= this.elapsedMs) {
      Object.assign(this.state.sensors, samples[this.sampleIndex++].sensors)
    }
  }

  private random() {
    if (this.opts.seed === undefined) return Math.random()
    this.randomState = (Math.imul(1664525, this.randomState) + 1013904223) >>> 0
    return this.randomState / 4294967296
  }

  private countStep() {
    if (++this.statementsRun > 10000) throw new Error('The simulation reached its instruction limit.')
  }

  private updateWorld() {
    if (!this.opts.world) return
    const p=this.state.position
    const {x,y,distance}=this.opts.world({...p},this.events.length)
    if (![x,y,distance].every(Number.isFinite) || distance<0) throw new Error('Invalid virtual world reading')
    p.x=x; p.y=y; this.state.sensors.distance=distance
  }

  run(program: Program): SimulationResult {
    this.state = {
      position:{x:0,y:0,heading:0}, speed:0, moving:false,
      expression:'calm', displayText:'', variables:new Map(),
      lists:new Map(), memory:new Map(),
      sensors:{distance:100,light:50,temperature:20,touch:0,acceleration:0},
      servos:{gripper:60}, outputs:{},
    }
    this.events=[]; this.trace=[]; this.stopped=false; this.statementsRun=0; this.callDepth=0
    this.elapsedMs=0; this.pollMs=0; this.previousPollMs=0; this.firstPoll=false
    try {
      this.prepareInputs()
      const defs=new Map<string,Block>(), starts:Block[]=[], polls:Block[]=[], fors:Block[]=[]
      for (const b of program.blocks) {
        if (b.kind==='define') defs.set(b.name,b)
        else if (b.kind==='when'&&b.trigger.kind==='start') starts.push(b)
        else if (b.kind==='when') polls.push(b)
        else if (b.kind==='forever') fors.push(b)
      }
      for (const b of starts) this.run_stmts(b.body, defs, 'start')
      for (let c=0; c<this.max && !this.stopped && (polls.length || fors.length); c++) {
        this.advance(POLL_INTERVAL_MS)
        this.firstPoll = c === 0
        this.previousPollMs = this.pollMs
        this.pollMs = this.elapsedMs
        for (const b of polls) if (b.kind==='when'&&this.evalTrigger(b.trigger)) this.run_stmts(b.body,defs,`when:${b.trigger.kind}`)
        for (const b of fors)  if (b.kind==='forever') this.run_stmts(b.body,defs,'forever')
      }
      return {success:true,events:this.events,finalState:this.state,ticks:this.tick,elapsedMs:this.elapsedMs,executionTrace:this.trace}
    } catch(e) {
      this.state.moving = false
      this.state.speed = 0
      return {success:false,events:this.events,finalState:this.state,ticks:this.tick,elapsedMs:this.elapsedMs,error:e instanceof Error?e.message:String(e),executionTrace:this.trace}
    }
  }

  private evalTrigger(t: any): boolean {
    switch(t.kind) {
      case 'button_a': return this.firstPoll && (this.opts.buttons?.a??false)
      case 'button_b': return this.firstPoll && (this.opts.buttons?.b??false)
      case 'shaken':   return this.firstPoll && (this.opts.triggerEvents??[]).includes('shaken')
      case 'tilted':   return this.firstPoll && (this.opts.triggerEvents??[]).includes('tilted')
      case 'received': return this.firstPoll && (this.opts.triggerEvents??[]).includes('received')
      case 'timer': {
        const interval = ms(t.interval)
        return interval > 0 && Math.floor(this.pollMs / interval) > Math.floor(this.previousPollMs / interval)
      }
      case 'sensor':   return this.cmp(this.state.sensors[t.sensor as SensorName]??0, t.op, t.threshold)
      default: return false
    }
  }

  private run_stmts(ss: Statement[], defs: Map<string,Block>, ctx: string) {
    this.callDepth++
    try {
      if (this.callDepth > 64) throw new Error('The program calls too many nested behaviors.')
      for (const s of ss) {
        if (this.stopped) break
        this.countStep()
        this.run_stmt(s,defs,ctx)
      }
    } finally {
      this.callDepth--
    }
  }

  private run_stmt(s: Statement, defs: Map<string,Block>, ctx: string) {
    const entry: TraceEntry = {
      tick:this.tick, timeMs:this.elapsedMs, blockKind:ctx, statementKind:s.kind, sourceLine:s.loc?.line,
      stateSnapshot:{position:{...this.state.position},expression:this.state.expression,sensors:{...this.state.sensors}}
    }
    this.trace.push(entry)
    switch(s.kind) {
      case 'move': {
        const sp=s.speed??50, dur=s.duration?ms(s.duration):0
        this.state.moving=true; this.state.speed=sp
        this.ev('move',{direction:s.direction,speed:sp,durationMs:dur})
        if (dur>0) {
          const d=(sp/100)*(dur/1000)*20, h=this.state.position.heading*(Math.PI/180), sign=s.direction==='backward'?-1:1
          this.state.position.x+=Math.sin(h)*d*sign; this.state.position.y+=Math.cos(h)*d*sign
          this.advance(dur)
          this.updateWorld()
          this.state.moving=false; this.state.speed=0
        }; break }
      case 'turn': {
        const delta=s.direction==='right'?s.degrees:-s.degrees
        this.state.position.heading=(this.state.position.heading+delta+360)%360
        this.ev('turn',{direction:s.direction,degrees:s.degrees}); this.updateWorld(); break }
      case 'servo': {
        const angle=Math.max(0,Math.min(180,Number(this.val(s.angle))))
        this.state.servos[s.channel]=angle
        this.ev('servo',{channel:s.channel,angle}); break }
      case 'gpio_write': {
        this.state.outputs[s.target]=s.state
        this.ev('gpio',{target:s.target,state:s.state}); break }
      case 'stop':     this.state.moving=false; this.state.speed=0; this.ev('stop',{}); break
      case 'stop_all': this.stopped=true; this.state.moving=false; this.state.speed=0; this.ev('stop',{all:true}); break
      case 'say': {    const text=String(this.val(s.text)); this.state.displayText=text; this.ev('say',{text}); break }
      case 'play':     this.ev('play',{sound:s.sound}); break
      case 'show':     this.state.expression=s.expression; this.ev('show',{expression:s.expression}); break
      case 'show_text':{ const text=String(this.val(s.text)); this.state.displayText=text; this.ev('show_text',{text}); break }
      case 'show_number':{ const text=String(this.val(s.value)); this.state.displayText=text; this.ev('show_text',{text}); break }
      case 'wait': {
        const duration = ms(s.duration)
        this.ev('wait', {ms:duration})
        this.advance(duration)
        break
      }
      case 'wait_until': {
        for (let polls=0; ; polls++) {
          entry.checkedAtMs = this.elapsedMs
          entry.stateSnapshot.sensors = {...this.state.sensors}
          entry.conditionMet = this.evalCond(s.condition)
          if (entry.conditionMet) break
          if (polls >= this.max)
            throw new Error(`Line ${s.loc?.line ?? '?'} timed out waiting for a condition after ${polls * POLL_INTERVAL_MS} ms.`)
          this.countStep()
          this.advance(POLL_INTERVAL_MS)
        }
        break
      }
      case 'send':     this.ev('send',{message:this.val(s.message)}); break
      case 'let': {    const v=this.val(s.value); Array.isArray(v)?this.state.lists.set(s.name,v as any[]):this.state.variables.set(s.name,v as any); break }
      case 'set':      this.state.variables.set(s.name,this.val(s.value) as any); break
      case 'remember': this.state.memory.set(s.name,this.state.variables.get(s.name)??0); break
      case 'save':     this.state.memory.set(s.name,this.state.variables.get(s.name)??0); break
      case 'load': {   const saved=this.state.memory.get(s.name)??0; this.state.variables.set(s.name,saved as any); break }
      case 'list_add':{ const lst=this.state.lists.get(s.list)??[]; lst.push(this.val(s.value) as any); this.state.lists.set(s.list,lst); break }
      case 'do': {
        const def=defs.get(s.name)
        if (def?.kind==='define') {
          if (def.params && s.args) {
            def.params.forEach((p, idx) => {
              if (s.args && s.args[idx]) this.state.variables.set(p, this.val(s.args[idx]) as any)
            })
          }
          this.run_stmts(def.body,defs,`define:${s.name}`)
        }
        break }
      case 'if':
        entry.conditionMet = this.evalCond(s.condition)
        if (entry.conditionMet) this.run_stmts(s.then,defs,ctx)
        else if (s.else) this.run_stmts(s.else,defs,ctx)
        break
      case 'repeat': {
        const count = Number(this.val(s.count))
        if (!Number.isSafeInteger(count) || count < 0) throw new Error('Use a non-negative whole repeat count.')
        for (let i=0; i<count && !this.stopped; i++) {
          this.countStep()
          this.run_stmts(s.body,defs,ctx)
        }
        break
      }
      case 'while': {
        let iterations = 0
        while (!this.stopped && this.evalCond(s.condition)) {
          if (++iterations > 1000) throw new Error('The while loop exceeded 1000 iterations.')
          this.countStep()
          this.run_stmts(s.body,defs,ctx)
          if (!this.stopped) this.advance(POLL_INTERVAL_MS)
        }
        break
      }
    }
  }

  private evalCond(c: Condition): boolean {
    switch(c.kind) {
      case 'sensor':   return this.cmp(this.state.sensors[c.sensor]??0, c.op, c.threshold)
      case 'variable': return this.cmp(this.state.variables.get(c.name)??0, c.op, this.val(c.value))
      case 'bool':     return c.value
      case 'not':      return !this.evalCond(c.condition)
      case 'and':      return this.evalCond(c.left)&&this.evalCond(c.right)
      case 'or':       return this.evalCond(c.left)||this.evalCond(c.right)
    }
  }

  private val(v: Value): number|string|boolean|any[] {
    switch(v.kind) {
      case 'number':    return v.value
      case 'string':    return v.value
      case 'bool':      return v.value
      case 'variable':  return this.state.variables.get(v.name)??0
      case 'sensor':    return this.state.sensors[v.sensor]??0
      case 'list':      return []
      case 'list_item': { const l=this.state.lists.get(v.list)??[]; return l[Number(this.val(v.index))-1]??0 }
      case 'list_size': return (this.state.lists.get(v.list)??[]).length
      case 'ask':       return this.opts.askResponses?.[String(this.val(v.prompt))]??''
      case 'round':     return Math.round(Number(this.val(v.value)))
      case 'abs':       return Math.abs(Number(this.val(v.value)))
      case 'min':       return Math.min(Number(this.val(v.left)), Number(this.val(v.right)))
      case 'max':       return Math.max(Number(this.val(v.left)), Number(this.val(v.right)))
      case 'length':    return String(this.val(v.value)).length
      case 'random':    { const mn=Number(this.val(v.min)),mx=Number(this.val(v.max)); return Math.floor(this.random()*(mx-mn+1))+mn }
      case 'binary':    {
        const l=this.val(v.left), r=this.val(v.right)
        if (v.op==='+'&&(typeof l==='string'||typeof r==='string')) return String(l)+String(r)
        const ln=Number(l),rn=Number(r)
        return v.op==='+'?ln+rn: v.op==='-'?ln-rn: v.op==='*'?ln*rn: rn?ln/rn:0
      }
    }
  }

  private cmp(l: unknown, op: string, r: unknown): boolean {
    if (op === '!=') return String(l) !== String(r) && Number(l) !== Number(r)
    if (op === '==') return l === r || (Number.isFinite(Number(l)) && Number.isFinite(Number(r)) && Number(l) === Number(r))
    const ln=Number(l),rn=Number(r)
    return op==='<'?ln<rn: op==='>'?ln>rn: op==='<='?ln<=rn: op==='>='?ln>=rn: ln===rn
  }

  private ev(type: SimEvent['type'], data: Record<string,unknown>) {
    this.events.push({type,data,tick:this.tick,timeMs:this.elapsedMs,sourceLine:this.trace.at(-1)?.sourceLine})
  }
}

export function simulate(program: Program, options: SimulationOptions={}): SimulationResult {
  return new Simulator(options).run(program)
}
