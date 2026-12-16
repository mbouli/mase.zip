import Navbar from '@/components/Navbar'
import Archive from '@/components/Archive'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Analytics } from '@vercel/analytics/next'
import photos from '@/data/photos.json'
import type { Photo } from '@/lib/archive'

export default function Home() {
  return (
    <main>
      <Navbar />
      <Archive photos={photos as Photo[]} />
      <SpeedInsights />
      <Analytics />
    </main>
  )
}
