'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, useReducedMotion } from 'framer-motion'
import Wall, { type WallHandle } from '@/components/Wall'
import Viewer from '@/components/Viewer'
import Unzip from '@/components/Unzip'
import Corners from '@/components/Corners'
import { PAPER, mixHex, shuffled, type Photo } from '@/lib/archive'

export default function Archive({ photos }: { photos: Photo[] }) {
    const reduced = Boolean(useReducedMotion())
    const byId = useMemo(() => Object.fromEntries(photos.map((p) => [p.id, p])), [photos])

    const [order, setOrder] = useState<string[] | null>(null)
    const [ready, setReady] = useState(false)
    const [center, setCenter] = useState<string | null>(null)
    const [open, setOpen] = useState<{ id: string; rect: DOMRect } | null>(null)
    const wall = useRef<WallHandle>(null)

    useEffect(() => {
        setOrder(shuffled(photos.map((p) => p.id)))
    }, [photos])

    const onOpen = useCallback((id: string, rect: DOMRect) => setOpen({ id, rect }), [])
    const onClosed = useCallback(() => setOpen(null), [])
    const findRect = useCallback((id: string) => wall.current?.rectOf(id) ?? null, [])
    const onDone = useCallback(() => setReady(true), [])

    const tint = center ? mixHex(PAPER, byId[center].color, 0.2) : PAPER

    return (
        <>
            <div
                aria-hidden
                className="fixed inset-0 -z-10 transition-[background-color] duration-[1200ms] ease-out"
                style={{ backgroundColor: tint }}
            />

            {order && order.length > 0 && (
                <Wall
                    ref={wall}
                    photos={byId}
                    order={order}
                    ready={ready}
                    paused={open !== null}
                    reduced={reduced}
                    onCenter={setCenter}
                    onOpen={onOpen}
                />
            )}

            {photos.length === 0 && (
                <div className="fixed inset-0 grid place-items-center text-center">
                    <p className="font-display text-sm lowercase">this zip is empty</p>
                </div>
            )}

            <Corners count={photos.length} />

            {open && order && (
                <Viewer
                    order={order}
                    photos={byId}
                    startId={open.id}
                    origin={open.rect}
                    reduced={reduced}
                    findRect={findRect}
                    onClosed={onClosed}
                />
            )}

            <AnimatePresence>
                {!ready && photos.length > 0 && <Unzip key="unzip" count={photos.length} onDone={onDone} />}
            </AnimatePresence>

            <div aria-hidden className="grain" />
        </>
    )
}
