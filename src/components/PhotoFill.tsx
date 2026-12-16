'use client'
import Image from 'next/image'
import { useState } from 'react'
import type { Photo } from '@/lib/archive'

type Props = {
    photo: Photo
    alt: string
    sizes: string
    eager?: boolean
    onLoad?: () => void
    className?: string
    bare?: boolean
}

export default function PhotoFill({ photo, alt, sizes, eager, onLoad, className = '', bare }: Props) {
    const [failed, setFailed] = useState(false)
    return (
        <div
            className={`absolute inset-0 overflow-hidden ${className}`}
            style={
                bare
                    ? undefined
                    : {
                          backgroundColor: photo.color,
                          backgroundImage: `url(${photo.blur})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                      }
            }
        >
            {!failed && (
                <Image
                    src={photo.src}
                    alt={alt}
                    fill
                    sizes={sizes}
                    loading={eager ? 'eager' : 'lazy'}
                    draggable={false}
                    onLoad={onLoad}
                    onError={() => setFailed(true)}
                    className="pointer-events-none select-none object-cover"
                />
            )}
        </div>
    )
}
