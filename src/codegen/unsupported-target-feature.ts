export class UnsupportedTargetFeature extends Error {
  constructor(feature: string, public readonly line?: number) {
    super(`${feature} is unavailable on this target. Try the simulator or choose a compatible board.`)
  }
}
