import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function ToastStack() {
  const { toasts, dismissToast } = useApp()
  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#b4ff39] shrink-0" />
          ) : t.kind === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#ff3b30] shrink-0" />
          ) : t.kind === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#ff9f1c] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#38f9d7] shrink-0" />
          )
        const border =
          t.kind === 'success'
            ? 'border-[#b4ff39]/40'
            : t.kind === 'error'
              ? 'border-[#ff3b30]/45'
              : t.kind === 'warning'
                ? 'border-[#ff9f1c]/45'
                : 'border-[#38f9d7]/40'
        return (
          <div
            key={t.id}
            className={`pointer-events-auto glass-panel rounded-lg px-4 py-3 flex items-center gap-3 border ${border} tab-stage`}
          >
            {icon}
            <span className="text-xs text-slate-100 flex-1 leading-snug">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
