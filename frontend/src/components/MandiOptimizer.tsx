import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { MapPin } from 'lucide-react'
import { api } from '../api'
import { Lot, MandiSummary, MarketForecast } from '../types'
import { Reveal, TiltCard } from './InteractivePrimitives'

interface Props {
  lots: Lot[]
  mandis: MandiSummary[]
  forecasts: Record<string, MarketForecast>
  preselectedLotId: string | null
  crashPct: number
}

const MAP_NODES: Record<string, { x: number; y: number }> = {
  'Delhi Azadpur': { x: 112, y: 58 },
  Agra: { x: 140, y: 120 },
  Farrukhabad: { x: 205, y: 106 },
  Kanpur: { x: 235, y: 152 },
  Lucknow: { x: 274, y: 132 },
  Kolkata: { x: 386, y: 206 },
}

export function MandiOptimizer({ lots, mandis, forecasts, preselectedLotId, crashPct }: Props) {
  const [selectedLotId, setSelectedLotId] = useState<string>(preselectedLotId ?? lots[0]?.lot_id ?? 'LOT-401')
  const [market, setMarket] = useState<string>('Kanpur')
  const [history, setHistory] = useState<{ date: string; price_qtl: number }[]>([])

  useEffect(() => {
    if (preselectedLotId) setSelectedLotId(preselectedLotId)
  }, [preselectedLotId])

  useEffect(() => {
    let active = true
    api
      .forecast(market)
      .then((res) => {
        if (active) setHistory(res.history_90d?.slice(-45) ?? [])
      })
      .catch(() => {
        if (active) setHistory([])
      })
    return () => {
      active = false
    }
  }, [market, crashPct])

  const lot = useMemo(() => lots.find((l) => l.lot_id === selectedLotId) ?? lots[0], [lots, selectedLotId])
  const fc = forecasts[market]

  const chartData = useMemo(() => {
    const histPts = history
      .filter((_, i) => i % 4 === 0 || i === history.length - 1)
      .map((h) => ({
        label: h.date.slice(5),
        actual: h.price_qtl,
        p50: undefined as number | undefined,
        bandRange: undefined as [number, number] | undefined,
      }))
    const fcPts = (fc?.forecast ?? []).map((p) => ({
      label: p.label,
      actual: p.horizon_days === 0 ? p.p50 : undefined,
      p50: p.p50,
      bandRange: [p.p10, p.p90] as [number, number],
    }))
    return [...histPts, ...fcPts]
  }, [history, fc])

  if (!lot) return null

  const spread = (fc?.spot_qtl ?? 0) - lot.break_even_qtl

  return (
    <div className="space-y-7 tab-stage">
      {/* Header */}
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff9f1c] mb-2">
              // Engine 03 · Conformalized Forecasting + HiGHS LP
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
              Market <span className="stroke-title">Arbitrage.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedLotId}
              onChange={(e) => setSelectedLotId(e.target.value)}
              className="bg-black/70 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#b4ff39]"
            >
              {lots
                .slice()
                .sort((a, b) => b.ari_score - a.ari_score)
                .map((l) => (
                  <option key={l.lot_id} value={l.lot_id}>
                    {l.lot_id} · {l.farmer_name} (ARI {l.ari_score})
                  </option>
                ))}
            </select>

            <select
              value={market}
              onChange={(e) => setMarket(e.target.value)}
              className="bg-black/70 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#38f9d7]"
            >
              {mandis.map((m) => (
                <option key={m.market} value={m.market}>
                  {m.market} (₹{m.spot_qtl}/qtl)
                </option>
              ))}
            </select>
          </div>
        </div>
      </Reveal>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Fan Chart */}
        <div className="lg:col-span-8 glass-panel rounded-md p-6 border-white/12 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                {market} Spot vs. Break-Even Spread
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className={`font-display font-bold text-3xl tabular-nums ${spread >= 0 ? 'text-[#b4ff39]' : 'text-[#ff3b30]'}`}>
                  {spread >= 0 ? '+' : ''}₹{Math.round(spread)}/qtl
                </span>
                <span className="font-mono text-xs text-slate-400">
                  Spot ₹{fc?.spot_qtl} vs Break-even ₹{lot.break_even_qtl}
                </span>
              </div>
            </div>
            <div className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#38f9d7]/12 text-[#38f9d7] border border-[#38f9d7]/35">
              CQR 80% BAND · P10–P90
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 4" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{ background: '#070a0f', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 6, fontSize: 12 }}
                />
                <ReferenceLine
                  y={lot.break_even_qtl}
                  stroke="#ff3b30"
                  strokeDasharray="6 5"
                  strokeWidth={1.5}
                  label={{ value: `BREAK-EVEN ₹${lot.break_even_qtl}`, fill: '#ff8a82', fontSize: 10, fontFamily: 'JetBrains Mono', position: 'insideTopLeft' }}
                />
                <Area
                  type="monotone"
                  dataKey="bandRange"
                  stroke="none"
                  fill="#38f9d7"
                  fillOpacity={0.18}
                  isAnimationActive={false}
                  name="P10–P90 Band"
                />
                <Line type="monotone" dataKey="actual" stroke="#e2e8f0" strokeWidth={2} dot={false} isAnimationActive={false} name="Historical ₹/qtl" />
                <Line
                  type="monotone"
                  dataKey="p50"
                  stroke="#b4ff39"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#b4ff39', stroke: '#040608', strokeWidth: 2 }}
                  isAnimationActive={false}
                  name="Median Forecast (P50)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Animated Corridor SVG */}
        <TiltCard maxTilt={3.5} spotColor="rgba(56,249,215,0.16)" className="lg:col-span-4 glass-panel rounded-md p-5 border-white/12 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#38f9d7] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Agra Freight Corridor
            </span>
            <span className="font-mono text-[10px] text-slate-400">LIVE</span>
          </div>

          <svg viewBox="0 0 430 245" className="w-full h-56 rounded-[4px] bg-[#040608] border border-white/10">
            <defs>
              <filter id="glowLine">
                <feGaussianBlur stdDeviation="2.5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {mandis
              .filter((m) => m.market !== 'Agra' && MAP_NODES[m.market])
              .map((m) => {
                const from = MAP_NODES.Agra
                const to = MAP_NODES[m.market]
                const isBest = lot.best_channel === m.market
                const isActive = m.market === market
                return (
                  <line
                    key={m.market}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={isBest ? '#b4ff39' : isActive ? '#38f9d7' : 'rgba(255,255,255,0.14)'}
                    strokeWidth={isBest ? 2.6 : isActive ? 2 : 1.2}
                    className={isBest || isActive ? 'route-flow' : undefined}
                    filter={isBest ? 'url(#glowLine)' : undefined}
                  />
                )
              })}
            {mandis
              .filter((m) => MAP_NODES[m.market])
              .map((m) => {
                const pos = MAP_NODES[m.market]
              const isOrigin = m.market === 'Agra'
              const isBest = lot.best_channel === m.market
              return (
                <g key={m.market} className="cursor-pointer" onClick={() => setMarket(m.market)}>
                  {isBest && (
                    <circle cx={pos.x} cy={pos.y} r="13" fill="#b4ff39" fillOpacity="0.16" />
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isOrigin ? 7.5 : isBest ? 6.5 : 4.5}
                    fill={isBest ? '#b4ff39' : isOrigin ? '#ff9f1c' : '#38f9d7'}
                    stroke="#040608"
                    strokeWidth={2}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - 12}
                    textAnchor="middle"
                    fill="#f5f7fa"
                    fontSize="10"
                    fontFamily="Space Grotesk, sans-serif"
                    fontWeight={isBest || isOrigin ? '700' : '500'}
                  >
                    {m.market.replace('Delhi ', '')}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 19}
                    textAnchor="middle"
                    fill={isBest ? '#b4ff39' : '#94a3b8'}
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    ₹{Math.round(m.spot_qtl)}
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="border-t border-white/10 pt-3 space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">OPTIMAL ROUTE</span>
              <span className="text-[#b4ff39] font-bold">{lot.best_action} → {lot.best_channel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">GAIN VS FIFO</span>
              <span className="text-[#38f9d7] font-bold">+₹{Math.round(lot.gain_vs_fifo_inr).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </TiltCard>
      </div>

      {/* Ledger Table */}
      <div className="glass-panel rounded-md overflow-hidden border-white/12">
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-300">
            Immediate Dispatch Ledger — {lot.lot_id}
          </span>
          <span className="font-mono text-[11px] text-[#38f9d7]">GRADE MULT ×{lot.grade_multiplier}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-black/50 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3">Channel</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3 text-right">Gross ₹/qtl</th>
                <th className="px-5 py-3 text-right">Freight</th>
                <th className="px-5 py-3 text-right">Rent</th>
                <th className="px-5 py-3 text-right">Net Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono tabular-nums">
              {lot.route_table.map((r, i) => (
                <tr key={r.id} className={i === 0 ? 'bg-[#b4ff39]/[0.07]' : 'hover:bg-white/[0.03] transition-colors'}>
                  <td className="px-5 py-3 font-grotesk font-semibold text-white">
                    {r.channel}
                    {i === 0 && (
                      <span className="ml-2 font-mono text-[9px] uppercase px-2 py-0.5 rounded-full bg-[#b4ff39] text-[#040608] font-bold">
                        Best Spot
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 font-sans text-slate-300">{r.action}</td>
                  <td className="px-5 py-3 text-right text-slate-200">₹{r.gross_price_qtl}</td>
                  <td className="px-5 py-3 text-right text-slate-500">-₹{r.freight_qtl}</td>
                  <td className="px-5 py-3 text-right text-slate-500">-₹{lot.accrued_rent_qtl}</td>
                  <td className={`px-5 py-3 text-right font-bold ${r.expected_net_qtl >= 0 ? 'text-[#b4ff39]' : 'text-[#ff5e54]'}`}>
                    {r.expected_net_qtl >= 0 ? '+' : ''}₹{r.expected_net_qtl}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
