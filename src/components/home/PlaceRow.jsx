import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { IconArrowRight } from '../Icons'
import { rise } from './motion'

/**
 * One line of the cover page's list of places to go: a large title, a sentence,
 * something real from that page, and a live picture of it.
 */
export default function PlaceRow({ to, title, description, detail, art }) {
  return (
    <motion.li variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="border-t border-white/12">
      <Link to={to} className="group grid items-center gap-x-10 gap-y-2 py-6 sm:py-8 sm:grid-cols-[1fr_16rem] lg:grid-cols-[17rem_1fr_20rem]">
        <h3 className="flex items-center gap-3 font-display text-xl font-semibold text-ink group-hover:text-accent-soft sm:text-2xl">
          {title}
          <IconArrowRight className="h-5 w-5 shrink-0 text-accent-soft transition-transform duration-300 group-hover:translate-x-1.5" />
        </h3>
        <div className="sm:col-start-1 lg:col-start-2 lg:row-start-1">
          <p className="max-w-[52ch] text-mist">{description}</p>
          {detail && <p className="mt-2 text-sm text-haze">{detail}</p>}
        </div>
        <div className="max-sm:order-first sm:col-start-2 sm:row-span-2 sm:row-start-1 lg:col-start-3 lg:row-span-1">{art}</div>
      </Link>
    </motion.li>
  )
}
