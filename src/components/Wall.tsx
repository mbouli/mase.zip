'use client'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import PhotoFill from '@/components/PhotoFill'
import { TILE_SIZES, type Photo } from '@/lib/archive'

export type WallHandle = {
    rectOf: (id: string) => DOMRect | null
}

type Props = {
    photos: Record<string, Photo>
    order: string[]
    ready: boolean
    paused: boolean
    reduced: boolean
    onCenter: (id: string) => void
    onOpen: (id: string, rect: DOMRect) => void
    ref?: Ref<WallHandle>
}

const ROW_STEP = 7
const TAP_SLOP = 6
const FLING = 320
const SPILL_MS = 650

type Metrics = { vw: number; vh: number; pitch: number; tile: number; lensR: number }
type Range = { c0: number; c1: number; r0: number; r1: number }
type Tile = {
    el: HTMLElement
    key: string
    c: number
    r: number
    id: string
    hover: number
    tf: string
    op: number
}

function measure(): Metrics {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cols = vw < 768 ? 2.9 : vw < 1100 ? 5 : 7
    const pitch = Math.min(vw / cols, 250)
    return { vw, vh, pitch, tile: Math.round(pitch * 0.76), lensR: 0.45 * Math.min(vw, vh) }
}

const photoRect = (t: Tile) => (t.el.firstElementChild as HTMLElement).getBoundingClientRect()

function fit(p: Photo) {
    const a = p.width / p.height
    return a >= 1 ? { w: 1, h: 1 / a } : { w: a, h: 1 }
}

const mod = (n: number, m: number) => ((n % m) + m) % m
const sameRange = (a: Range | null, b: Range) =>
    !!a && a.c0 === b.c0 && a.c1 === b.c1 && a.r0 === b.r0 && a.r1 === b.r1
const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2)

export default function Wall({ photos, order, ready, paused, reduced, onCenter, onOpen, ref }: Props) {
    const layer = useRef<HTMLDivElement>(null)
    const tiles = useRef(new Map<string, Tile>())
    const metrics = useRef<Metrics | null>(null)
    const cam = useRef({ x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, speed: 0 })
    const spillAt = useRef<number | null>(null)
    const hovered = useRef<string | null>(null)
    const center = useRef<string | null>(null)
    const rangeRef = useRef<Range | null>(null)
    const dirty = useRef(true)
    const drag = useRef<{
        sx: number
        sy: number
        x: number
        y: number
        moved: boolean
        key: string | null
        samples: { x: number; y: number; t: number }[]
    } | null>(null)

    const [range, setRange] = useState<Range | null>(null)
    const [tileSize, setTileSize] = useState(0)

    const live = useRef({ paused, reduced, ready, onCenter, onOpen })
    useEffect(() => {
        live.current = { paused, reduced, ready, onCenter, onOpen }
    })

    const photoAt = useCallback((c: number, r: number) => order[mod(c + ROW_STEP * r, order.length)], [order])

    const place = useCallback((t: Tile, now: number, stretch: number) => {
        const m = metrics.current
        if (!m) return 0
        const c = cam.current
        const { reduced } = live.current
        const sx = (t.c * m.pitch - c.x) * stretch
        const sy = (t.r * m.pitch - c.y) * stretch
        const d = Math.hypot(sx, sy)

        let s = reduced ? 1 : 0.84 + 0.42 * Math.exp(-((d / m.lensR) ** 2))
        s *= 1 + 0.07 * t.hover
        let o = 1
        const spill = spillAt.current
        if (spill === null) {
            s = 0
            o = 0
        } else if (!reduced) {
            const local = (now - spill - d * 0.9) / SPILL_MS
            if (local < 1) {
                s *= local <= 0 ? 0 : easeOutBack(local)
                o = Math.min(1, Math.max(0, local * 2.5))
            }
        }
        const tf = `translate3d(${(m.vw / 2 + sx - m.tile / 2).toFixed(2)}px,${(m.vh / 2 + sy - m.tile / 2).toFixed(2)}px,0) scale(${s.toFixed(4)})`
        if (tf !== t.tf) {
            t.el.style.transform = tf
            t.tf = tf
        }
        const op = Math.round(o * 1000) / 1000
        if (op !== t.op) {
            t.el.style.opacity = String(op)
            t.op = op
        }
        return d
    }, [])

    const visibleRange = (m: Metrics): Range => {
        const c = cam.current
        const reach = m.tile * 0.6 + m.pitch * 0.25
        const lead = (v: number) => Math.min(m.pitch * 2, Math.abs(v) * 4)
        const left = c.x - m.vw / 2 - reach - (c.vx < 0 ? lead(c.vx) : 0)
        const right = c.x + m.vw / 2 + reach + (c.vx > 0 ? lead(c.vx) : 0)
        const top = c.y - m.vh / 2 - reach - (c.vy < 0 ? lead(c.vy) : 0)
        const bottom = c.y + m.vh / 2 + reach + (c.vy > 0 ? lead(c.vy) : 0)
        return {
            c0: Math.ceil(left / m.pitch),
            c1: Math.floor(right / m.pitch),
            r0: Math.ceil(top / m.pitch),
            r1: Math.floor(bottom / m.pitch),
        }
    }

    useEffect(() => {
        const onResize = () => {
            const m = measure()
            metrics.current = m
            setTileSize(m.tile)
            const r = visibleRange(m)
            rangeRef.current = r
            setRange(r)
            dirty.current = true
        }
        onResize()
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
    }, [])

    useEffect(() => {
        if (ready && spillAt.current === null) {
            spillAt.current = performance.now()
            dirty.current = true
        }
    }, [ready])

    useEffect(() => {
        let raf = 0
        let last = performance.now()
        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            const m = metrics.current
            if (!m) return
            const dt = Math.min(64, now - last) / 16.67
            last = now
            const { reduced } = live.current
            const c = cam.current

            const ease = 1 - Math.pow(1 - (reduced ? 0.35 : 0.13), dt)
            const px = c.x
            const py = c.y
            c.x += (c.tx - c.x) * ease
            c.y += (c.ty - c.y) * ease
            c.vx = (c.x - px) / dt
            c.vy = (c.y - py) / dt
            c.speed += (Math.hypot(c.vx, c.vy) - c.speed) * 0.12

            let hoverMoving = false
            for (const t of tiles.current.values()) {
                const target = hovered.current === t.key ? 1 : 0
                if (Math.abs(target - t.hover) > 0.002) {
                    t.hover += (target - t.hover) * Math.min(1, 0.2 * dt)
                    hoverMoving = true
                } else t.hover = target
            }
            const spilling = spillAt.current !== null && now - spillAt.current < SPILL_MS + 1600
            const moving = Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) > 0.05 || c.speed > 0.02
            if (!moving && !hoverMoving && !spilling && !dirty.current) return
            dirty.current = false

            const r = visibleRange(m)
            if (!sameRange(rangeRef.current, r)) {
                rangeRef.current = r
                setRange(r)
            }

            const stretch = reduced ? 1 : 1 + Math.min(0.22, c.speed * 0.006)
            let best = Infinity
            let bestId: string | null = null
            for (const t of tiles.current.values()) {
                const d = place(t, now, stretch)
                if (d < best) {
                    best = d
                    bestId = t.id
                }
            }
            if (bestId && bestId !== center.current) {
                center.current = bestId
                live.current.onCenter(bestId)
            }
        }
        raf = requestAnimationFrame(frame)
        return () => cancelAnimationFrame(raf)
    }, [place])

    useEffect(() => {
        const el = layer.current
        if (!el) return
        const onWheel = (e: WheelEvent) => {
            e.preventDefault()
            if (live.current.paused || !live.current.ready || e.ctrlKey) return
            const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
            cam.current.tx += e.deltaX * f
            cam.current.ty += e.deltaY * f
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => el.removeEventListener('wheel', onWheel)
    }, [])

    const nearestTile = useCallback((id?: string) => {
        let best: Tile | null = null
        let bestD = Infinity
        const m = metrics.current
        if (!m) return null
        for (const t of tiles.current.values()) {
            if (id && t.id !== id) continue
            const d = Math.hypot(t.c * m.pitch - cam.current.x, t.r * m.pitch - cam.current.y)
            if (d < bestD) {
                bestD = d
                best = t
            }
        }
        return best
    }, [])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const { paused, ready } = live.current
            const m = metrics.current
            if (paused || !ready || !m || e.metaKey || e.ctrlKey || e.altKey) return
            const c = cam.current
            const step = m.pitch
            if (e.key === 'ArrowLeft') c.tx -= step
            else if (e.key === 'ArrowRight') c.tx += step
            else if (e.key === 'ArrowUp') c.ty -= step
            else if (e.key === 'ArrowDown') c.ty += step
            else if (e.key === 'Enter') {
                const t = nearestTile()
                if (t) live.current.onOpen(t.id, photoRect(t))
                return
            } else return
            e.preventDefault()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [nearestTile])

    useImperativeHandle(
        ref,
        () => ({
            rectOf: (id: string) => {
                const t = nearestTile(id)
                if (!t) return null
                const r = photoRect(t)
                const onScreen = r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight
                return onScreen ? r : null
            },
        }),
        [nearestTile],
    )

    const refCache = useRef(new Map<string, (el: HTMLDivElement | null) => void>())
    const tileRef = (key: string, c: number, r: number, id: string) => {
        let fn = refCache.current.get(key)
        if (!fn) {
            fn = (el: HTMLDivElement | null) => {
                if (el) {
                    const t: Tile = { el, key, c, r, id, hover: 0, tf: '', op: -1 }
                    tiles.current.set(key, t)
                    place(t, performance.now(), 1 + Math.min(0.22, cam.current.speed * 0.006))
                } else {
                    tiles.current.delete(key)
                    refCache.current.delete(key)
                }
            }
            refCache.current.set(key, fn)
        }
        return fn
    }

    useEffect(() => {
        if (paused) hovered.current = null
    }, [paused])

    const keyAt = (target: EventTarget | null) =>
        (target as HTMLElement | null)?.closest<HTMLElement>('[data-key]')?.dataset.key ?? null

    const onPointerDown = (e: React.PointerEvent) => {
        if (paused || !ready) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {
            sx: e.clientX,
            sy: e.clientY,
            x: e.clientX,
            y: e.clientY,
            moved: false,
            key: keyAt(e.target),
            samples: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }],
        }
    }

    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current
        if (!d) {
            if (e.pointerType === 'mouse' && !paused) hovered.current = keyAt(e.target)
            return
        }
        cam.current.tx -= e.clientX - d.x
        cam.current.ty -= e.clientY - d.y
        d.x = e.clientX
        d.y = e.clientY
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > TAP_SLOP) {
            d.moved = true
            hovered.current = null
        }
        d.samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp })
        while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > 100) d.samples.shift()
    }

    const onPointerUp = (e: React.PointerEvent) => {
        const d = drag.current
        drag.current = null
        if (!d) return
        if (!d.moved) {
            const t = d.key ? tiles.current.get(d.key) : null
            if (t) onOpen(t.id, photoRect(t))
            return
        }
        const first = d.samples[0]
        const dt = Math.max(16, e.timeStamp - first.t)
        const clamp = (v: number) => Math.max(-2400, Math.min(2400, v))
        cam.current.tx -= clamp(((e.clientX - first.x) / dt) * FLING)
        cam.current.ty -= clamp(((e.clientY - first.y) / dt) * FLING)
    }

    const cells: { key: string; c: number; r: number; id: string }[] = []
    if (range && order.length) {
        for (let r = range.r0; r <= range.r1; r++)
            for (let c = range.c0; c <= range.c1; c++) cells.push({ key: `${c}:${r}`, c, r, id: photoAt(c, r) })
    }

    return (
        <div
            ref={layer}
            className="wall-mask fixed inset-0 z-10 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => (hovered.current = null)}
            aria-label="Photo wall. Drag, scroll or use the arrow keys to move; Enter opens the photo in the middle."
            role="application"
        >
            {cells.map(({ key, c, r, id }) => {
                const { w, h } = fit(photos[id])
                return (
                    <div
                        key={key}
                        data-key={key}
                        ref={tileRef(key, c, r, id)}
                        className="pointer-events-none absolute top-0 left-0 will-change-transform"
                        style={{ width: tileSize, height: tileSize }}
                    >
                        <div
                            className="pointer-events-auto absolute cursor-pointer"
                            style={{ left: `${(1 - w) * 50}%`, top: `${(1 - h) * 50}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
                        >
                            <PhotoFill photo={photos[id]} alt="" sizes={TILE_SIZES} eager />
                        </div>
                    </div>
                )
            })}
        </div>
    )
}
