import { readdir, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = process.cwd()
const PHOTO_DIR = path.join(ROOT, 'public', 'photos')
const OUT = path.join(ROOT, 'src', 'data', 'photos.json')
const EXT = /\.(jpe?g|png|webp|avif)$/i

const toHex = ({ r, g, b }) =>
    '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

function mainColor(rgb) {
    const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }))
    const mean = { r: 0, g: 0, b: 0 }
    const n = rgb.length / 3
    for (let i = 0; i < rgb.length; i += 3) {
        const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2]
        mean.r += r / n; mean.g += g / n; mean.b += b / n
        const max = Math.max(r, g, b), min = Math.min(r, g, b)
        if (max === min) continue
        const sat = (max - min) / max
        const v = max / 255
        const w = sat * (v > 0.15 && v < 0.97 ? 1 : 0.2)
        let h
        if (max === r) h = ((g - b) / (max - min) + 6) % 6
        else if (max === g) h = (b - r) / (max - min) + 2
        else h = (r - g) / (max - min) + 4
        const bin = bins[Math.floor(h * 2) % 12]
        bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w
    }
    const best = bins.reduce((a, b) => (b.w > a.w ? b : a))
    if (best.w < n * 0.02) return mean
    return { r: best.r / best.w, g: best.g / best.w, b: best.b / best.w }
}

async function describe(file) {
    const full = path.join(PHOTO_DIR, file)
    const meta = await sharp(full).metadata()
    const turned = (meta.orientation ?? 1) >= 5
    const width = turned ? meta.height : meta.width
    const height = turned ? meta.width : meta.height

    const { data } = await sharp(full)
        .rotate()
        .resize(48, 48, { fit: 'fill' })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

    const blurBuf = await sharp(full).rotate().resize(16).webp({ quality: 40 }).toBuffer()

    return {
        id: file.replace(EXT, ''),
        src: `/photos/${file}`,
        width,
        height,
        color: toHex(mainColor(data)),
        blur: `data:image/webp;base64,${blurBuf.toString('base64')}`,
    }
}

async function main() {
    let files = []
    if (existsSync(PHOTO_DIR)) {
        files = (await readdir(PHOTO_DIR))
            .filter((f) => EXT.test(f))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    }
    if (files.length === 0) {
        console.warn('[photos] no photos found in public/photos, writing an empty manifest')
    }

    const photos = await Promise.all(files.map(describe))
    await mkdir(path.dirname(OUT), { recursive: true })
    await writeFile(OUT, JSON.stringify(photos, null, 2) + '\n')
    console.log(`[photos] wrote ${photos.length} photos to ${path.relative(ROOT, OUT)}`)
}

main().catch((err) => {
    console.error('[photos] failed:', err)
    process.exit(1)
})
