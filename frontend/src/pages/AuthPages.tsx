import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { PageMeta } from '../components/PageMeta'
import { MagneticButton } from '../components/InteractivePrimitives'

export function LoginPage() {
  const { loginWithToken, signInDemo, toast } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const rawNext = params.get('next')
  const nextParam = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    try {
      const res = await api.login(email.trim(), password)
      await loginWithToken(res.token, res.user, res.preferences)
      toast('success', `Signed in as ${res.user.full_name} (${res.user.role}).`)
      const target = nextParam || (res.user.role === 'ADMIN' ? '/admin' : '/dashboard')
      navigate(target)
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  const onDemo = async () => {
    setErr(null)
    setBusy(true)
    try {
      await signInDemo()
      navigate(nextParam && !nextParam.startsWith('/admin') ? nextParam : '/dashboard')
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md mx-auto px-5 py-16 space-y-6 tab-stage">
      <PageMeta title="Sign In" description="Sign in to SheetSetu as a cold-storage USER or provisioned ADMIN." />
      <div className="text-center space-y-2">
        <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">// Secure Authentication</div>
        <h1 className="font-display font-extrabold text-4xl text-white">Welcome back.</h1>
        <p className="text-xs text-slate-400">Role-based routing: <span className="text-[#b4ff39]">USER</span> → Dashboard · <span className="text-blue-400">ADMIN</span> → Control Console.</p>
      </div>

      <form onSubmit={onSubmit} className="glass-panel rounded-2xl p-7 border-white/12 space-y-4">
        {err && <div className="p-3 rounded-lg bg-[#ff3b30]/10 border border-[#ff3b30]/40 text-[#ff8a82] text-xs font-mono">{err}</div>}
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@sheetgrah.in" className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Password</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
        </div>
        <MagneticButton type="submit" disabled={busy} className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-sm">
          <KeyRound className="w-4 h-4" />
          {busy ? 'Authenticating...' : 'Sign In'}
        </MagneticButton>

        <div className="relative py-2 flex items-center gap-3 text-[10px] font-mono text-slate-500">
          <span className="h-px flex-1 bg-white/10" />
          STANDARD USER DEMO
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <button type="button" disabled={busy} onClick={onDemo} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full border border-[#38f9d7]/40 bg-[#38f9d7]/10 hover:bg-[#38f9d7]/20 text-[#38f9d7] text-xs font-grotesk font-semibold transition">
          <ShieldCheck className="w-4 h-4" /> Continue as Demo User (role: USER)
        </button>

        <p className="text-[10px] text-center font-mono text-slate-500 pt-1">
          Admins: sign in with credentials provisioned via <code className="text-slate-300">backend.provision_admin</code>.
        </p>

        <p className="text-center text-xs text-slate-400 pt-1">
          New operator? <Link to="/signup" className="text-[#b4ff39] hover:underline font-semibold">Create a USER account</Link>
        </p>
      </form>
    </div>
  )
}

export function SignupPage() {
  const { loginWithToken, toast } = useApp()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sheetgrah, setSheetgrah] = useState('')
  const [district, setDistrict] = useState('Agra')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const strength = password.length >= 10 ? 3 : password.length >= 6 ? 2 : password.length > 0 ? 1 : 0

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      setErr('Password must be at least 6 characters.')
      return
    }
    setErr(null)
    setBusy(true)
    try {
      const res = await api.register({
        full_name: fullName,
        email,
        password,
        sheetgrah_name: sheetgrah || 'Agra Agro Cold Storage',
        district,
        phone,
      })
      await loginWithToken(res.token, res.user, res.preferences)
      toast('success', `Account created! Welcome, ${res.user.full_name}.`)
      navigate('/dashboard')
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto px-5 py-14 space-y-6 tab-stage">
      <PageMeta title="Create Account" description="Register a new cold storage operator account (role: USER)." />
      <div className="text-center space-y-2">
        <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7]">// User Registration</div>
        <h1 className="font-display font-extrabold text-4xl text-white">Create your node.</h1>
        <p className="text-xs text-slate-400">New accounts are provisioned server-side with role <code>USER</code>.</p>
      </div>

      <form onSubmit={onSubmit} className="glass-panel rounded-2xl p-7 border-white/12 space-y-4">
        {err && <div className="p-3 rounded-lg bg-[#ff3b30]/10 border border-[#ff3b30]/40 text-[#ff8a82] text-xs font-mono">{err}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Full Name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Verma" className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98370 00000" className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
          </div>
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Work Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@sheetgrah.in" className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Sheetgrah Name</label>
            <input value={sheetgrah} onChange={(e) => setSheetgrah(e.target.value)} placeholder="Fatehabad Cold Chain" className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">District</label>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full bg-black/60 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white">
              {['Agra', 'Farrukhabad', 'Kannauj', 'Kanpur', 'Hathras', 'Lucknow'].map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Password</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 6 characters" className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]" />
          <div className="flex gap-1.5 mt-2">
            {[1, 2, 3].map((lvl) => (
              <div key={lvl} className={`h-1 flex-1 rounded-full ${strength >= lvl ? (strength === 3 ? 'bg-[#b4ff39]' : strength === 2 ? 'bg-[#ff9f1c]' : 'bg-[#ff3b30]') : 'bg-white/10'}`} />
            ))}
          </div>
        </div>

        <MagneticButton type="submit" disabled={busy} className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-sm">
          {busy ? 'Creating Account...' : 'Create Account'} <ArrowRight className="w-4 h-4" />
        </MagneticButton>
        <p className="text-center text-xs text-slate-400 pt-1">
          Already registered? <Link to="/login" className="text-[#38f9d7] hover:underline font-semibold">Sign in</Link>
        </p>
      </form>
    </div>
  )
}
