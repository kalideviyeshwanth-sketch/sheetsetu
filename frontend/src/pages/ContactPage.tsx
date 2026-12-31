import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { ContactReceipt } from '../types'
import { PageMeta } from '../components/PageMeta'
import { MagneticButton, Reveal } from '../components/InteractivePrimitives'

export function ContactPage() {
  const { toast, refreshNotifications } = useApp()
  const [step, setStep] = useState<1 | 2>(1)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [sheetgrah, setSheetgrah] = useState('')
  const [district, setDistrict] = useState('Agra')
  const [capacityMt, setCapacityMt] = useState(5000)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<ContactReceipt | null>(null)

  const validateStep1 = () => {
    if (fullName.trim().length < 2) return 'Enter your full name.'
    if (!email.includes('@') || !email.includes('.')) return 'Enter a valid email address.'
    if (phone.trim().length < 7) return 'Enter a valid phone number.'
    return null
  }

  const next = () => {
    const msg = validateStep1()
    if (msg) {
      setErr(msg)
      return
    }
    setErr(null)
    setStep(2)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sheetgrah.trim().length < 2) {
      setErr('Enter your cold storage / FPO name.')
      return
    }
    setErr(null)
    setSubmitting(true)
    try {
      const res = await api.submitContact({
        full_name: fullName,
        email,
        phone,
        sheetgrah_name: sheetgrah,
        district,
        capacity_mt: capacityMt,
        message,
      })
      setReceipt(res)
      await refreshNotifications()
      toast('success', `Pilot request logged (${res.ref_code})!`)
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-5 lg:px-8 py-14 space-y-10">
      <PageMeta title="Contact & Pilot Request" description="Book a 2026 SheetSetu cold-storage pilot in Agra, Farrukhabad, Kannauj, or Kanpur." />

      <Reveal>
        <div className="text-center space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">// Book Your 90-Day Pilot</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white tracking-tight">
            Let’s protect your <span className="text-cryo-gradient">next harvest.</span>
          </h1>
          <p className="text-sm text-slate-400">Inquiries persist directly to the SheetSetu backend with a tracked reference code.</p>
        </div>
      </Reveal>

      {receipt ? (
        <div className="glass-panel rounded-2xl p-10 border-[#b4ff39]/40 text-center space-y-4 tab-stage">
          <CheckCircle2 className="w-12 h-12 text-[#b4ff39] mx-auto" />
          <h2 className="font-display font-bold text-2xl text-white">Pilot Request Received</h2>
          <div className="inline-block font-mono text-lg font-bold px-4 py-1.5 rounded-full bg-[#b4ff39]/15 border border-[#b4ff39]/50 text-[#b4ff39]">
            REF: {receipt.ref_code}
          </div>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            Saved for <strong>{sheetgrah}</strong> ({district}, {capacityMt.toLocaleString('en-IN')} MT). Our pilot notification center has been updated.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/dashboard" className="px-5 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs">
              Open Dashboard
            </Link>
            <button
              onClick={() => {
                setReceipt(null)
                setStep(1)
              }}
              className="px-5 py-2.5 rounded-full border border-white/20 text-white font-grotesk font-semibold text-xs"
            >
              Submit Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="glass-panel rounded-2xl p-7 sm:p-9 border-white/12 space-y-6">
          {/* Progress */}
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className={`px-3 py-1 rounded-full ${step === 1 ? 'bg-[#b4ff39] text-[#040608] font-bold' : 'bg-white/10 text-slate-300'}`}>
              01 · Operator Details
            </span>
            <span className="h-px flex-1 bg-white/10" />
            <span className={`px-3 py-1 rounded-full ${step === 2 ? 'bg-[#b4ff39] text-[#040608] font-bold' : 'bg-white/10 text-slate-400'}`}>
              02 · Cold Storage Specs
            </span>
          </div>

          {err && (
            <div className="p-3 rounded-lg border border-[#ff3b30]/45 bg-[#ff3b30]/10 text-[#ff8a82] text-xs font-mono">
              {err}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Rajesh Chauhan"
                  className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@agrasheetgrah.in"
                    className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Phone / WhatsApp</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98370 00000"
                    className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <MagneticButton
                  type="button"
                  onClick={next}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
                >
                  Next Step <ArrowRight className="w-3.5 h-3.5" />
                </MagneticButton>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Cold Storage / FPO Name</label>
                <input
                  value={sheetgrah}
                  onChange={(e) => setSheetgrah(e.target.value)}
                  placeholder="Khandoli Kisan Sheetgrah Pvt. Ltd."
                  className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">UP District</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white"
                  >
                    {['Agra', 'Farrukhabad', 'Kannauj', 'Kanpur', 'Hathras', 'Firozabad', 'Mainpuri', 'Other'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Capacity (MT)</label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    value={capacityMt}
                    onChange={(e) => setCapacityMt(Math.max(100, Math.min(100000, Number(e.target.value) || 100)))}
                    className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-[#b4ff39]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Key Challenge / Notes</label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share chamber count, varieties stored, or power outage frequency..."
                  className="w-full bg-black/50 border border-white/15 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b4ff39]"
                />
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <MagneticButton
                  disabled={submitting}
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Pilot Request'}
                </MagneticButton>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  )
}
