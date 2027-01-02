import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowRight, Crosshair, List, Map as MapIcon, MapPin, Phone, Search } from 'lucide-react'
import { api } from '../api'
import { MapLocation } from '../types'
import { useApp } from '../context/AppContext'
import { PageMeta } from '../components/PageMeta'

const CAT_COLOR: Record<string, string> = {
  'Cold Storage': '#38f9d7',
  'APMC Mandi': '#b4ff39',
  'B2B Processor': '#ff9f1c',
}

export function MapPage() {
  const { toast } = useApp()
  const [locations, setLocations] = useState<MapLocation[]>([])
  const [origin, setOrigin] = useState<[number, number]>([27.3266, 78.0812])
  const [category, setCategory] = useState<string>('ALL')
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map')
  const [selected, setSelected] = useState<MapLocation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mapZoom, setMapZoom] = useState(7)

  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)

  const loadLocations = () => {
    setLoading(true)
    setError(null)
    api
      .mapLocations()
      .then((res) => {
        setLocations(res.locations)
        setOrigin(res.corridor_origin)
        setSelected((prev) => prev ?? res.locations[0] ?? null)
      })
      .catch((e: any) => setError(e?.message ?? 'Failed to load map locations.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadLocations()
  }, [])

  const filtered = useMemo(() => {
    const t = query.trim().toLowerCase()
    return locations.filter((loc) => {
      if (category !== 'ALL' && loc.category !== category) return false
      if (!t) return true
      return loc.name.toLowerCase().includes(t) || loc.district.toLowerCase().includes(t) || loc.category.toLowerCase().includes(t)
    })
  }, [locations, category, query])

  // Initialize Leaflet map once when map view is active
  useEffect(() => {
    if (viewMode !== 'map' || !mapContainerRef.current) return
    if (mapRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [27.18, 78.65],
      zoom: 7,
      zoomControl: true,
    })

    // Standard OpenStreetMap tiles (free, zero API key) styled dark via CSS .leaflet-tile-pane filter
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    map.on('zoomend', () => setMapZoom(map.getZoom()))
    const raf = requestAnimationFrame(() => map.invalidateSize())

    return () => {
      cancelAnimationFrame(raf)
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [viewMode])

  // Render dynamic markers, glowing freight corridors & lightweight spatial clustering at zoom < 8
  useEffect(() => {
    const group = layerGroupRef.current
    if (!group || viewMode !== 'map') return
    group.clearLayers()

    // Always draw subtle freight corridors from Agra origin to APMC Mandis
    filtered.forEach((loc) => {
      if (loc.category === 'APMC Mandi') {
        const isSelected = selected?.loc_id === loc.loc_id
        L.polyline([origin, [loc.lat, loc.lon]], {
          color: '#b4ff39',
          weight: isSelected ? 3 : 1.5,
          opacity: isSelected ? 0.9 : 0.35,
          dashArray: '6 8',
        }).addTo(group)
      }
    })

    const shouldCluster = mapZoom < 8 && filtered.length > 6
    if (shouldCluster) {
      const buckets = new Map<string, MapLocation[]>()
      filtered.forEach((loc) => {
        const key = `${Math.round(loc.lat / 0.4)}:${Math.round(loc.lon / 0.4)}`
        const list = buckets.get(key)
        if (list) list.push(loc)
        else buckets.set(key, [loc])
      })
      buckets.forEach((nodes) => {
        if (nodes.length === 1) {
          const loc = nodes[0]
          const color = loc.live_status === 'CRITICAL' ? '#ff3b30' : CAT_COLOR[loc.category] ?? '#38f9d7'
          const isSelected = selected?.loc_id === loc.loc_id
          const icon = L.divIcon({
            html: `<div style="width:${isSelected ? 22 : 15}px;height:${isSelected ? 22 : 15}px;border-radius:9999px;background:${color};border:2.5px solid #040608;box-shadow:0 0 ${isSelected ? 20 : 10}px ${color};"></div>`,
            className: 'sheetsetu-map-pin',
            iconSize: [isSelected ? 22 : 15, isSelected ? 22 : 15],
            iconAnchor: [isSelected ? 11 : 7.5, isSelected ? 11 : 7.5],
          })
          const marker = L.marker([loc.lat, loc.lon], { icon }).addTo(group)
          marker.bindTooltip(
            `<div style="font-family:JetBrains Mono,monospace;font-size:11px;"><strong>${loc.name}</strong><br/>${loc.category} · ${loc.district}</div>`,
            { direction: 'top', offset: [0, -10] },
          )
          marker.on('click', () => {
            setSelected(loc)
            mapRef.current?.flyTo([loc.lat, loc.lon], Math.max(mapRef.current.getZoom(), 9), { duration: 0.55 })
          })
        } else {
          const lat = nodes.reduce((s, n) => s + n.lat, 0) / nodes.length
          const lon = nodes.reduce((s, n) => s + n.lon, 0) / nodes.length
          const hasCrit = nodes.some((n) => n.live_status === 'CRITICAL')
          const cColor = hasCrit ? '#ff3b30' : '#38f9d7'
          const icon = L.divIcon({
            html: `<div style="width:34px;height:34px;border-radius:9999px;background:rgba(4,6,8,0.88);border:2.5px solid ${cColor};color:#fff;font-family:JetBrains Mono,monospace;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 0 18px ${cColor}66;">${nodes.length}</div>`,
            className: 'sheetsetu-map-pin',
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          })
          const marker = L.marker([lat, lon], { icon }).addTo(group)
          marker.bindTooltip(
            `<div style="font-family:JetBrains Mono,monospace;font-size:11px;"><strong>${nodes.length} nodes clustered</strong><br/>Click to zoom &amp; expand</div>`,
            { direction: 'top', offset: [0, -14] },
          )
          marker.on('click', () => {
            mapRef.current?.flyTo([lat, lon], 10, { duration: 0.6 })
          })
        }
      })
      return
    }

    filtered.forEach((loc) => {
      const color = loc.live_status === 'CRITICAL' ? '#ff3b30' : CAT_COLOR[loc.category] ?? '#38f9d7'
      const isSelected = selected?.loc_id === loc.loc_id
      const markerHtml = `<div style="width:${isSelected ? 22 : 15}px;height:${isSelected ? 22 : 15}px;border-radius:9999px;background:${color};border:2.5px solid #040608;box-shadow:0 0 ${isSelected ? 20 : 10}px ${color};"></div>`
      const icon = L.divIcon({
        html: markerHtml,
        className: 'sheetsetu-map-pin',
        iconSize: [isSelected ? 22 : 15, isSelected ? 22 : 15],
        iconAnchor: [isSelected ? 11 : 7.5, isSelected ? 11 : 7.5],
      })
      const marker = L.marker([loc.lat, loc.lon], { icon }).addTo(group)
      marker.bindTooltip(
        `<div style="font-family:JetBrains Mono,monospace;font-size:11px;"><strong>${loc.name}</strong><br/>${loc.category} · ${loc.district}</div>`,
        { direction: 'top', offset: [0, -10] },
      )
      marker.on('click', () => {
        setSelected(loc)
        mapRef.current?.flyTo([loc.lat, loc.lon], Math.max(mapRef.current.getZoom(), 9), { duration: 0.55 })
      })
    })
  }, [filtered, selected, origin, viewMode, mapZoom])

  const locateMe = () => {
    if (!navigator.geolocation) {
      toast('warning', 'Geolocation unavailable in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        mapRef.current?.flyTo([latitude, longitude], 10, { duration: 0.8 })
        toast('success', `Centered near your location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`)
      },
      () => toast('warning', 'Location permission declined — showing Agra corridor.'),
    )
  }

  const focusLocation = (loc: MapLocation) => {
    setSelected(loc)
    if (viewMode === 'map') {
      mapRef.current?.flyTo([loc.lat, loc.lon], 10, { duration: 0.7 })
    }
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-10 space-y-6 tab-stage">
      <PageMeta
        title="Interactive Cold-Chain Map"
        description="Explore Agra cold storages, UP APMC mandis, B2B dehydration processors, and live freight corridors on an interactive Leaflet OpenStreetMap network."
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7] mb-1.5">
            // Geospatial Cold-Chain Network · Leaflet + OpenStreetMap
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-white tracking-tight">
            UP Cold-Chain <span className="stroke-title">Map.</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {filtered.length} active nodes — zoom, pan, search, filter corridors, and inspect live chamber &amp; mandi telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={locateMe}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-mono text-white"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#38f9d7]" /> Near Me
          </button>
          <div className="flex rounded-full bg-black/50 p-1 border border-white/10">
            <button
              onClick={() => setViewMode('map')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${viewMode === 'map' ? 'bg-[#b4ff39] text-[#040608]' : 'text-slate-400'}`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${viewMode === 'list' ? 'bg-[#b4ff39] text-[#040608]' : 'text-slate-400'}`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 glass-panel rounded-full px-4 py-2 border-white/15">
          <Search className="w-4 h-4 text-[#b4ff39]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Khandoli, Kanpur, Mathura, mandi..."
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>
        {['ALL', 'Cold Storage', 'APMC Mandi', 'B2B Processor'].map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3.5 py-2 rounded-full font-mono text-[11px] border transition ${
              category === c ? 'bg-white text-[#040608] border-white font-bold' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {c === 'ALL' ? 'All Nodes' : c}
          </button>
        ))}
        <button
          onClick={() => {
            setCategory('ALL')
            setQuery('')
            mapRef.current?.flyTo([27.18, 78.65], 7, { duration: 0.6 })
          }}
          className="px-3 py-2 rounded-full text-[11px] font-mono text-slate-400 hover:text-white"
        >
          Reset View
        </button>
      </div>

      {/* Map + Detail Split */}
      {viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 glass-panel rounded-xl overflow-hidden border-white/15 relative min-h-[380px] sm:min-h-[540px]">
            <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[540px] z-0" />
            {loading && (
              <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono text-xs text-[#38f9d7]">
                Loading UP geospatial nodes...
              </div>
            )}
            {error && !loading && (
              <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-3 p-6 text-center z-[500]">
                <div className="font-mono text-xs text-[#ff8a82]">{error}</div>
                <button onClick={loadLocations} className="px-4 py-1.5 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-bold">
                  Retry Map Load
                </button>
              </div>
            )}
            {/* Legend */}
            <div className="absolute bottom-3 left-3 z-[400] glass-panel rounded-lg px-3 py-2 flex flex-wrap gap-3 font-mono text-[10px] border-white/15">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#38f9d7]" /> Cold Storage</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#b4ff39]" /> APMC Mandi</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#ff9f1c]" /> B2B Processor</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#ff3b30]" /> Critical Alert</span>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Selected Marker Panel */}
            {selected && (
              <div className="glass-panel rounded-xl p-6 border-[#38f9d7]/30 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: CAT_COLOR[selected.category] }}>
                      {selected.category} · {selected.district}
                    </span>
                    <h2 className="font-display font-bold text-xl text-white mt-1">{selected.name}</h2>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/15 text-slate-200">
                    {selected.live_status ?? selected.status}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{selected.notes}</p>

                <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums text-xs">
                  <div className="bg-black/45 border border-white/10 rounded-lg p-3">
                    <div className="text-[9px] text-slate-400 uppercase">Capacity</div>
                    <div className="text-sm font-bold text-white mt-0.5">{selected.capacity_mt.toLocaleString('en-IN')} MT</div>
                  </div>
                  {selected.live_temp_c !== undefined ? (
                    <div className="bg-black/45 border border-white/10 rounded-lg p-3">
                      <div className="text-[9px] text-slate-400 uppercase">Live Temp / RSL</div>
                      <div className="text-sm font-bold text-[#38f9d7] mt-0.5">
                        {selected.live_temp_c}°C · {selected.avg_rsl_days}d
                      </div>
                    </div>
                  ) : selected.spot_qtl !== undefined ? (
                    <div className="bg-black/45 border border-white/10 rounded-lg p-3">
                      <div className="text-[9px] text-slate-400 uppercase">Spot / +60d P50</div>
                      <div className="text-sm font-bold text-[#b4ff39] mt-0.5">
                        ₹{Math.round(selected.spot_qtl)} / ₹{Math.round(selected.p50_60d ?? 0)}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-black/45 border border-white/10 rounded-lg p-3">
                      <div className="text-[9px] text-slate-400 uppercase">Status</div>
                      <div className="text-sm font-bold text-[#ff9f1c] mt-0.5">{selected.status}</div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                  <Phone className="w-3.5 h-3.5 text-[#38f9d7]" /> {selected.phone}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  Lat {selected.lat.toFixed(4)}°N · Lon {selected.lon.toFixed(4)}°E
                </div>

                <Link
                  to={
                    selected.category === 'Cold Storage'
                      ? '/dashboard/twin'
                      : selected.category === 'APMC Mandi'
                        ? '/dashboard/optimizer'
                        : '/explore'
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
                >
                  {selected.category === 'Cold Storage'
                    ? 'Inspect Chamber Twin'
                    : selected.category === 'APMC Mandi'
                      ? 'Open Price Forecast'
                      : 'Find Divertable Lots'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Quick Location Jump List */}
            <div className="glass-panel rounded-xl p-4 border-white/10 max-h-[250px] overflow-y-auto space-y-1.5">
              {filtered.map((loc) => (
                <button
                  key={loc.loc_id}
                  onClick={() => focusLocation(loc)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    selected?.loc_id === loc.loc_id ? 'bg-white/10 border border-white/20' : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: CAT_COLOR[loc.category] }} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{loc.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">{loc.district}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 shrink-0">{loc.loc_id}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((loc) => (
            <div key={loc.loc_id} className="glass-panel rounded-xl p-5 border-white/10 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-mono text-[10px] uppercase" style={{ color: CAT_COLOR[loc.category] }}>
                    {loc.category}
                  </div>
                  <h3 className="font-display font-bold text-lg text-white mt-0.5">{loc.name}</h3>
                  <div className="text-xs text-slate-400">{loc.district} · {loc.capacity_mt.toLocaleString('en-IN')} MT</div>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/15 text-slate-300">{loc.status}</span>
              </div>
              <p className="text-xs text-slate-300">{loc.notes}</p>
              <button
                onClick={() => {
                  setViewMode('map')
                  setTimeout(() => focusLocation(loc), 150)
                }}
                className="font-mono text-[11px] text-[#38f9d7] hover:underline"
              >
                Show on Map →
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
