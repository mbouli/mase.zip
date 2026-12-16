'use client';
import Image from "next/image";
import { motion } from "framer-motion";

const Navbar = () => {
    return (
        <nav className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),18px)] md:px-9 md:pt-6">
            <div className="pointer-events-auto flex items-center gap-3">
                <Image src="/logo/logo.png" alt="mase.zip" width={4000} height={800} priority className="h-auto w-[128px] md:w-[168px]" />
                <p className="hidden text-sm text-ink/60 md:block">Mason Boulier&apos;s Photo Archive</p>
            </div>
            <div className="pointer-events-auto space-x-4 text-sm text-ink md:space-x-8">
                <StaggeredLink href="https://github.com/mbouli">DEV&nbsp;WORK</StaggeredLink>
                <StaggeredLink href="mailto:mbouli@protonmail.com">CONTACT</StaggeredLink>
            </div>
        </nav>
    )
}

const DURATION = 0.25;
const STAGGER = 0.025;

const StaggeredLink = ({ children, href }: { children: string; href: string }) => {
    return (
        <motion.a
            initial="inital"
            whileHover="hovered"
            className="relative font-display inline-block overflow-hidden whitespace-nowrap lowercase"
            href={href}
            style={{
                lineHeight: 0.85,
                letterSpacing: '.03em'
            }}
        >
            <div>
                {children.split("").map((letter, i) => {
                    return <motion.span
                        variants={{
                            inital: { y: 0 },
                            hovered: { y: '-100%' }
                        }}
                        transition={{
                            duration: DURATION,
                            ease: 'easeInOut',
                            delay: STAGGER * i
                        }}
                        className="inline-block antialiased"
                        key={i}
                    >
                        {letter}
                    </motion.span>
                })}
            </div>
            <div className="absolute inset-0">
                {children.split("").map((letter, i) => {
                    return <motion.span
                        variants={{
                            inital: { y: '100%' },
                            hovered: { y: 0 }
                        }}
                        transition={{
                            duration: DURATION,
                            ease: 'easeInOut',
                            delay: STAGGER * i
                        }}
                        className="inline-block antialiased"
                        key={i}
                    >
                        {letter}
                    </motion.span>
                })}
            </div>
        </motion.a>
    )
}

export default Navbar