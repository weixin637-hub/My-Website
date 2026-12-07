import { AnimatePresence, motion } from 'framer-motion'
import { GLOBE_THEMES } from '../../three/globeShaders'

/** Stage background that "melts" into the page (R-4), cross-fading between stages. */
export default function StageBackdrop({ stage, index }) {
  const color = GLOBE_THEMES[index % GLOBE_THEMES.length].mid
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <AnimatePresence>
        <motion.div
          key={stage ? `${stage.id}-${stage.image ? 'img' : 'neb'}` : 'none'}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        >
          {stage?.image ? (
            <img src={stage.image} alt="" className="h-full w-full scale-105 object-cover opacity-40 blur-[3px]" />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: `radial-gradient(60% 55% at 70% 45%, ${color}33, transparent 70%), radial-gradient(40% 40% at 20% 80%, ${color}1f, transparent 70%)`,
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>
      {/* Overlays in the page background colour keep text readable (≥ 4.5:1). */}
      <div className="absolute inset-0 bg-gradient-to-b from-space-950/80 via-space-950/30 to-space-950/90" />
      <div className="absolute inset-0 bg-gradient-to-r from-space-950/85 via-space-950/20 to-transparent" />
    </div>
  )
}
