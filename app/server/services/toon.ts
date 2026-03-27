import { encode, decode } from '@toon-format/toon'

export function toToon(data: unknown): string {
  return encode(data)
}

export function fromToon(toon: string): unknown {
  return decode(toon)
}
