export type Photo = {
    id: string
    src: string
    width: number
    height: number
    color: string
    blur: string
}

export const PAPER = '#F3EFE8'
export const PURPLE = '#A05AF9'

export const TILE_SIZES = '(max-width: 768px) 40vw, 300px'
export const FULL_SIZES = '(max-width: 768px) 100vw, 1100px'

export function shuffled<T>(items: T[]): T[] {
    const a = items.slice()
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

export function mixHex(a: string, b: string, t: number): string {
    const pa = parseInt(a.slice(1), 16)
    const pb = parseInt(b.slice(1), 16)
    const ch = (p: number, s: number) => (p >> s) & 255
    const mix = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t)
    return '#' + [16, 8, 0].map((s) => mix(s).toString(16).padStart(2, '0')).join('')
}

export const pad2 = (n: number) => String(n).padStart(2, '0')
