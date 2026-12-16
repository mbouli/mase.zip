import { pad2 } from '@/lib/archive'

export default function Corners({ count }: { count: number }) {
    return (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between gap-4 px-5 pb-[max(env(safe-area-inset-bottom),16px)] font-display text-[11px] tracking-wide lowercase text-ink/60 md:px-9 md:pb-6">
            <span className="hidden sm:block">© mason boulier</span>
            <span className="ml-auto whitespace-nowrap tabular-nums">
                <span className="hidden sm:inline">mase.zip · </span>
                {pad2(count)} files
            </span>
        </div>
    )
}
