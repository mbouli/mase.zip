'use client'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import PhotoFill from '@/components/PhotoFill'
import { FULL_SIZES, PAPER, TILE_SIZES, mixHex, pad2, type Photo } from '@/lib/archive'

type Box = { left: number; top: number; width: number; height: number }

type Props = {
    order: string[]
    photos: Record<string, Photo>
    startId: string
    origin: DOMRect
    reduced: boolean
    findRect: (id: string) => DOMRect | null
    onClosed: () => void
}

const mod = (n: number, m: number) => ((n % m) + m) % m
const fromRect = (r: DOMRect): Box => ({ left: r.left, top: r.top, width: r.width, height: r.height })

function fitBox(p: Photo): Box {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const padX = vw < 768 ? 16 : 56
    const padY = vw < 768 ? 88 : 72
    const a = p.width / p.height
    const width = Math.min(vw - padX * 2, (vh - padY * 2) * a)
    const height = width / a
    return { left: (vw - width) / 2, top: (vh - height) / 2, width, height }
}

export default function Viewer({ order, photos, startId, origin, reduced, findRect, onClosed }: Props) {
    const [index, setIndex] = useState(() => Math.max(0, order.indexOf(startId)))
    const [dir, setDir] = useState(0)
    const [closing, setClosing] = useState<Box | 'fade' | null>(null)
    const [sharp, setSharp] = useState<string | null>(null)
    const [, setViewport] = useState(0)
    const dragged = useRef(false)

    const id = order[index]
    const photo = photos[id]
    const n = order.length
    const target = fitBox(photo)

    const go = (d: 1 | -1) => {
        if (closing) return
        setDir(d)
        setIndex((i) => mod(i + d, n))
    }
    const close = () => {
        if (closing) return
        const r = reduced ? null : findRect(id)
        setClosing(r ? fromRect(r) : 'fade')
    }

    const keys = useRef({ go, close })
    useEffect(() => {
        keys.current = { go, close }
    })
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') keys.current.close()
            else if (e.key === 'ArrowRight') keys.current.go(1)
            else if (e.key === 'ArrowLeft') keys.current.go(-1)
        }
        const onResize = () => setViewport((v) => v + 1)
        window.addEventListener('keydown', onKey)
        window.addEventListener('resize', onResize)
        return () => {
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('resize', onResize)
        }
    }, [])

    const onDragEnd = (_: unknown, { offset: o, velocity: v }: PanInfo) => {
        if (Math.abs(o.y) > Math.abs(o.x)) {
            if (o.y > 110 || v.y > 700) close()
        } else if (o.x < -70 || v.x < -500) go(1)
        else if (o.x > 70 || v.x > 500) go(-1)
    }

    const spring = reduced ? { duration: 0.2 } : { type: 'spring' as const, stiffness: 230, damping: 30 }
    const animate =
        closing === 'fade'
            ? { ...target, opacity: 0, scale: 0.94 }
            : closing
              ? { ...closing, opacity: 1, scale: 1 }
              : { ...target, opacity: 1, scale: 1, x: 0 }
    const isFirst = id === startId && dir === 0

    return (
        <div className="fixed inset-0 z-50 touch-none" role="dialog" aria-modal aria-label={`Photo ${index + 1} of ${n}`}>
            <motion.div
                className="absolute inset-0"
                style={{ backgroundColor: mixHex(PAPER, photo.color, 0.14), transition: 'background-color .6s' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: closing ? 0 : 1 }}
                transition={{ duration: closing ? 0.3 : 0.35 }}
                onClick={close}
            />

            <AnimatePresence initial custom={dir}>
                <motion.div
                    key={id}
                    custom={dir}
                    className="absolute cursor-zoom-out overflow-hidden"
                    initial={
                        isFirst && !reduced
                            ? { ...fromRect(origin), opacity: 1, scale: 1 }
                            : { ...target, x: dir * 80, opacity: 0, scale: 1 }
                    }
                    animate={animate}
                    exit="leave"
                    variants={{ leave: (d: number) => ({ x: -d * 80, opacity: 0, transition: { duration: 0.25 } }) }}
                    transition={spring}
                    drag={!closing}
                    dragSnapToOrigin
                    dragElastic={0.5}
                    onPointerDown={() => (dragged.current = false)}
                    onDragStart={() => (dragged.current = true)}
                    onDragEnd={onDragEnd}
                    onTap={() => !dragged.current && close()}
                    onAnimationComplete={(def) => {
                        if (closing && typeof def === 'object' && def !== null && 'left' in def) onClosed()
                    }}
                >
                    <PhotoFill photo={photo} alt={`Photo ${index + 1}`} sizes={TILE_SIZES} eager />
                    <PhotoFill
                        photo={photo}
                        alt=""
                        sizes={FULL_SIZES}
                        eager
                        bare
                        onLoad={() => setSharp(id)}
                        className={`transition-opacity duration-300 ${sharp === id ? 'opacity-100' : 'opacity-0'}`}
                    />
                </motion.div>
            </AnimatePresence>

            <motion.div
                className="pointer-events-none absolute inset-0 font-display text-[11px] tracking-wide lowercase text-ink/70"
                initial={{ opacity: 0 }}
                animate={{ opacity: closing ? 0 : 1, transition: { delay: closing ? 0 : 0.2, duration: 0.25 } }}
            >
                <button
                    onClick={close}
                    className="pointer-events-auto absolute top-[max(env(safe-area-inset-top),18px)] right-5 px-1 py-2 hover:text-ink md:right-9 md:top-6"
                >
                    close
                </button>
                <div className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),18px)] flex items-center justify-between px-5 md:px-9">
                    <button onClick={() => go(-1)} className="pointer-events-auto px-1 py-2 hover:text-ink">
                        ← prev
                    </button>
                    <span className="tabular-nums">
                        {pad2(index + 1)} / {pad2(n)}
                    </span>
                    <button onClick={() => go(1)} className="pointer-events-auto px-1 py-2 hover:text-ink">
                        next →
                    </button>
                </div>
            </motion.div>
        </div>
    )
}
