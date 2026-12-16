'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useIsPresent, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'framer-motion'
import { PAPER, PURPLE } from '@/lib/archive'

const TAPE = '#8F47F0'
const TEETH = '#E6D6FF'
const AUTO_AFTER = 1200
const COMMIT_AT = 0.35
const START_Y = 64
const AUTO_EASE = [0.65, 0, 0.3, 1] as const
const RELEASE_EASE = [0.2, 0.7, 0.3, 1] as const
const PEEL_EASE = [0.7, 0, 0.2, 1] as const

export default function Unzip({ count, onDone }: { count: number; onDone: () => void }) {
    const reduced = useReducedMotion()
    const isPresent = useIsPresent()
    const [size, setSize] = useState<{ w: number; h: number } | null>(null)
    const p = useMotionValue(0)

    const leftHalf = useRef<SVGPathElement>(null)
    const rightHalf = useRef<SVGPathElement>(null)
    const leftTape = useRef<SVGPolylineElement>(null)
    const rightTape = useRef<SVGPolylineElement>(null)
    const leftTeeth = useRef<SVGPolylineElement>(null)
    const rightTeeth = useRef<SVGPolylineElement>(null)
    const slider = useRef<SVGGElement>(null)
    const hint = useRef<SVGTextElement>(null)

    const done = useRef(false)
    const anim = useRef<AnimationPlaybackControls | null>(null)
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const drag = useRef<{ y: number; p: number } | null>(null)

    useLayoutEffect(() => {
        const measure = () => setSize({ w: window.innerWidth, h: window.innerHeight })
        measure()
        window.addEventListener('resize', measure)
        return () => window.removeEventListener('resize', measure)
    }, [])

    useEffect(() => {
        if (!size) return
        const { w, h } = size
        const cx = w / 2
        const end = h + 120
        const draw = (v: number) => {
            const y = START_Y + v * (end - START_Y)
            const open = (y / h) * w * 0.5 + 10
            leftHalf.current?.setAttribute('d', `M0 0 L${cx - open} 0 L${cx} ${y} L${cx} ${h} L0 ${h} Z`)
            rightHalf.current?.setAttribute('d', `M${w} 0 L${cx + open} 0 L${cx} ${y} L${cx} ${h} L${w} ${h} Z`)
            const side = (s: number, off: number) => `${cx + s * off},${h} ${cx + s * off},${y} ${cx + s * (open + off)},0`
            leftTape.current?.setAttribute('points', side(-1, 11))
            rightTape.current?.setAttribute('points', side(1, 11))
            leftTeeth.current?.setAttribute('points', side(-1, 3))
            rightTeeth.current?.setAttribute('points', side(1, 3))
            slider.current?.setAttribute('transform', `translate(${cx} ${y})`)
            hint.current?.setAttribute('opacity', String(Math.max(0, 1 - v * 4)))
        }
        draw(p.get())
        return p.on('change', draw)
    }, [size, p])

    const finish = useCallback(() => {
        if (done.current) return
        done.current = true
        onDone()
    }, [onDone])

    const runTo = useCallback(
        (target: 0 | 1, auto = false) => {
            anim.current?.stop()
            const from = p.get()
            anim.current =
                target === 1
                    ? animate(p, 1, {
                          duration: auto ? 1.05 : 0.25 + (1 - from) * 0.45,
                          ease: auto ? AUTO_EASE : RELEASE_EASE,
                          onComplete: finish,
                      })
                    : animate(p, 0, { type: 'spring', stiffness: 300, damping: 26 })
        },
        [p, finish],
    )

    const schedule = useCallback(() => {
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => runTo(1, true), AUTO_AFTER)
    }, [runTo])

    useEffect(() => {
        if (reduced) {
            finish()
            return
        }
        schedule()
        return () => {
            if (timer.current) clearTimeout(timer.current)
        }
    }, [reduced, schedule, finish])

    const onPointerDown = (e: React.PointerEvent) => {
        if (done.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        if (timer.current) clearTimeout(timer.current)
        anim.current?.stop()
        drag.current = { y: e.clientY, p: p.get() }
    }
    const onPointerMove = (e: React.PointerEvent) => {
        if (!drag.current || !size) return
        const travel = size.h + 120 - START_Y
        p.set(Math.min(1, Math.max(0, drag.current.p + (e.clientY - drag.current.y) / travel)))
    }
    const onPointerUp = () => {
        if (!drag.current) return
        drag.current = null
        if (p.get() > COMMIT_AT) runTo(1)
        else {
            runTo(0)
            schedule()
        }
    }

    const peel = (dir: -1 | 1) =>
        reduced
            ? { opacity: 0, transition: { duration: 0.2 } }
            : { x: dir * (size?.w ?? 800) * 0.75, rotate: dir * 9, transition: { duration: 0.75, ease: PEEL_EASE } }

    return (
        <motion.div
            className="fixed inset-0 z-[60] touch-none select-none"
            style={{ pointerEvents: isPresent ? 'auto' : 'none' }}
            role="dialog"
            aria-label="Opening mase.zip"
        >
            {!size ? (
                <div className="absolute inset-0" style={{ background: PURPLE }}>
                    <div
                        className="absolute inset-y-0 left-1/2 w-[16px] -translate-x-1/2"
                        style={{ background: `repeating-linear-gradient(${TEETH} 0 6px, transparent 6px 12px)` }}
                    />
                </div>
            ) : (
                <svg
                    width={size.w}
                    height={size.h}
                    viewBox={`0 0 ${size.w} ${size.h}`}
                    className="absolute inset-0 overflow-visible"
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                >
                    <motion.g initial={{ opacity: 1, x: 0, rotate: 0 }} exit={peel(-1)} style={{ originX: 0, originY: 0 }}>
                        <path ref={leftHalf} fill={PURPLE} />
                        <polyline ref={leftTape} fill="none" stroke={TAPE} strokeWidth={14} />
                        <polyline ref={leftTeeth} fill="none" stroke={TEETH} strokeWidth={10} strokeDasharray="6 6" />
                    </motion.g>
                    <motion.g initial={{ opacity: 1, x: 0, rotate: 0 }} exit={peel(1)} style={{ originX: 1, originY: 0 }}>
                        <path ref={rightHalf} fill={PURPLE} />
                        <polyline ref={rightTape} fill="none" stroke={TAPE} strokeWidth={14} />
                        <polyline
                            ref={rightTeeth}
                            fill="none"
                            stroke={TEETH}
                            strokeWidth={10}
                            strokeDasharray="6 6"
                            strokeDashoffset={6}
                        />
                    </motion.g>

                    <motion.g initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                        <g ref={slider} className="cursor-grab active:cursor-grabbing" onPointerDown={onPointerDown}>
                            <rect x={-48} y={-44} width={96} height={190} fill="transparent" />
                            <rect x={-18} y={-30} width={36} height={46} rx={11} fill={PAPER} />
                            <rect x={-15} y={10} width={30} height={96} rx={15} fill={PAPER} />
                            <circle cx={0} cy={23} r={5} fill={PURPLE} />
                            <text
                                transform="translate(-4 66) rotate(90)"
                                textAnchor="middle"
                                fontSize={12}
                                fill={PURPLE}
                                className="font-display"
                                style={{ letterSpacing: '0.04em' }}
                            >
                                MASE.ZIP
                            </text>
                            <text
                                ref={hint}
                                x={30}
                                y={66}
                                textAnchor="start"
                                fontSize={13}
                                fill={PAPER}
                                className="font-display lowercase"
                            >
                                pull to unzip ↓
                            </text>
                        </g>
                    </motion.g>
                </svg>
            )}

            <motion.p
                className="pointer-events-none absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),20px)] text-center font-display text-xs lowercase tracking-wide text-[#F3EFE8]/80"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
                mase.zip · {count} files
            </motion.p>
        </motion.div>
    )
}
