import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { PageMeta } from '../components/PageMeta'

export function NotFoundPage() {
  return (
    <div className="min-h-[72vh] flex flex-col items-center justify-center px-5 text-center space-y-6 tab-stage">
      <PageMeta title="404 · Page Not Found" />
      <div className="font-display font-extrabold text-[clamp(5rem,18vw,11rem)] leading-none stroke-title select-none">
        404
      </div>
      <div className="space-y-2 max-w-md">
        <h1 className="font-display font-bold text-2xl text-white">Chamber Not Found</h1>
        <p className="text-sm text-slate-400">
          The route you requested does not exist inside the Agra SheetSetu network.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs">
          <ArrowLeft className="w-3.5 h-3.5" /> Return Home
        </Link>
        <Link to="/explore" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-white/20 text-white font-grotesk font-semibold text-xs hover:bg-white/10">
          <Compass className="w-3.5 h-3.5" /> Explore Lots
        </Link>
      </div>
    </div>
  )
}
