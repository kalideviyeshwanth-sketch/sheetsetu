import { Component, ErrorInfo, ReactNode } from 'react'

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, message: err?.message || 'Unexpected runtime error' }
  }

  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error('SheetSetu ErrorBoundary caught:', err, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="min-h-screen bg-[#040608] text-[#f5f7fa] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#ff3b30]/40 bg-[#0b0f16] p-6 space-y-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff6961]">Runtime Recovery</div>
          <h1 className="font-display font-bold text-2xl text-white">Something interrupted rendering</h1>
          <p className="text-xs text-slate-300 leading-relaxed break-words">{this.state.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full py-2.5 px-4 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
          >
            Reload SheetSetu
          </button>
        </div>
      </div>
    )
  }
}
