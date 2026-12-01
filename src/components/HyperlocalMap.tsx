import React, { useMemo } from 'react';
import { ExternalLink, MapPin, Navigation, Store } from 'lucide-react';

interface Point {
  lat: number;
  lng: number;
  label?: string;
}

interface HyperlocalMapProps {
  shopPoint?: Point | null;
  customerPoint?: Point | null;
  driverPoint?: Point | null;
  etaMins?: number | null;
  interactivePick?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
  navigationTarget?: Point | null;
  trackingActive?: boolean;
}

function calcKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function HyperlocalMap({
  shopPoint,
  customerPoint,
  driverPoint,
  etaMins,
  interactivePick = false,
  onPickLocation,
  heightClass = 'h-64',
  navigationTarget,
  trackingActive = false,
}: HyperlocalMapProps) {
  const bounds = useMemo(() => {
    const pts = [shopPoint, customerPoint, driverPoint].filter(Boolean) as Point[];
    if (pts.length === 0) {
      return { minLat: 12.955, maxLat: 12.990, minLng: 77.595, maxLng: 77.655 };
    }
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latPad = Math.max(0.008, (maxLat - minLat) * 0.35);
    const lngPad = Math.max(0.012, (maxLng - minLng) * 0.35);
    return {
      minLat: minLat - latPad,
      maxLat: maxLat + latPad,
      minLng: minLng - lngPad,
      maxLng: maxLng + lngPad,
    };
  }, [shopPoint, customerPoint, driverPoint]);

  const toXY = (lat: number, lng: number) => {
    const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
    const y = (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 100;
    return {
      x: Math.min(92, Math.max(8, x)),
      y: Math.min(88, Math.max(12, y)),
    };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactivePick || !onPickLocation) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const lng = bounds.minLng + relX * (bounds.maxLng - bounds.minLng);
    const lat = bounds.maxLat - relY * (bounds.maxLat - bounds.minLat);
    onPickLocation(Math.round(lat * 10000) / 10000, Math.round(lng * 10000) / 10000);
  };

  const shopXY = shopPoint ? toXY(shopPoint.lat, shopPoint.lng) : null;
  const custXY = customerPoint ? toXY(customerPoint.lat, customerPoint.lng) : null;
  const drvXY = driverPoint ? toXY(driverPoint.lat, driverPoint.lng) : null;

  const distanceKm =
    driverPoint && customerPoint
      ? calcKm(driverPoint.lat, driverPoint.lng, customerPoint.lat, customerPoint.lng)
      : shopPoint && customerPoint
      ? calcKm(shopPoint.lat, shopPoint.lng, customerPoint.lat, customerPoint.lng)
      : null;

  const navUrl = navigationTarget
    ? `https://www.google.com/maps/dir/?api=1&destination=${navigationTarget.lat},${navigationTarget.lng}`
    : null;

  return (
    <div className="rounded-2xl border border-violet-200/80 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#F4F2F9] border-b border-violet-200/70 text-xs">
        <div className="flex items-center gap-3 text-zinc-700 font-medium">
          <span className="inline-flex items-center gap-1.5 text-violet-900 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-violet-700" />
            {trackingActive ? 'Live GPS Tracking Active' : interactivePick ? 'Click map to set coordinates' : 'Hyperlocal Route Map'}
          </span>
          {distanceKm !== null && (
            <span className="font-mono tabular-nums text-zinc-600">{distanceKm} km away</span>
          )}
          {etaMins !== undefined && etaMins !== null && (
            <span className="font-mono tabular-nums text-violet-800 font-semibold">ETA {etaMins} min</span>
          )}
        </div>
        {navUrl && (
          <a
            href={navUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-800 hover:text-violet-950 underline underline-offset-2 whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            Open Google Maps
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className={`relative w-full ${heightClass} bg-[#F8F6FC]`}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          onClick={handleSvgClick}
          className={`w-full h-full block ${interactivePick ? 'cursor-crosshair' : ''}`}
        >
          {/* Architectural neighborhood street grid */}
          <defs>
            <pattern id="zapGrid" width="12.5" height="12.5" patternUnits="userSpaceOnUse">
              <path d="M 12.5 0 L 0 0 0 12.5" fill="none" stroke="#E8E3F3" strokeWidth="0.35" />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#zapGrid)" />
          {/* Major neighborhood avenues */}
          <path d="M 0 28 Q 48 34 100 24" fill="none" stroke="#DDD6FE" strokeWidth="1.2" />
          <path d="M 0 68 Q 55 60 100 72" fill="none" stroke="#DDD6FE" strokeWidth="1.2" />
          <path d="M 30 0 Q 34 52 26 100" fill="none" stroke="#DDD6FE" strokeWidth="1.2" />
          <path d="M 72 0 Q 68 48 76 100" fill="none" stroke="#DDD6FE" strokeWidth="1.2" />

          {/* Route path */}
          {shopXY && custXY && !drvXY && (
            <line
              x1={shopXY.x}
              y1={shopXY.y}
              x2={custXY.x}
              y2={custXY.y}
              stroke="#6D28D9"
              strokeWidth="0.9"
              strokeDasharray="2 1.5"
            />
          )}
          {shopXY && drvXY && custXY && (
            <>
              <line
                x1={shopXY.x}
                y1={shopXY.y}
                x2={drvXY.x}
                y2={drvXY.y}
                stroke="#C4B5FD"
                strokeWidth="0.85"
                strokeDasharray="1.5 1.5"
              />
              <line
                x1={drvXY.x}
                y1={drvXY.y}
                x2={custXY.x}
                y2={custXY.y}
                stroke="#5B21B6"
                strokeWidth="1.15"
                strokeDasharray="2 1.2"
              />
            </>
          )}
          {!shopXY && drvXY && custXY && (
            <line
              x1={drvXY.x}
              y1={drvXY.y}
              x2={custXY.x}
              y2={custXY.y}
              stroke="#5B21B6"
              strokeWidth="1.15"
              strokeDasharray="2 1.2"
            />
          )}
        </svg>

        {/* Shop Marker */}
        {shopXY && shopPoint && (
          <div
            style={{ left: `${shopXY.x}%`, top: `${shopXY.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          >
            <div className="w-8 h-8 rounded-xl bg-violet-900 text-white flex items-center justify-center shadow-md border-2 border-white">
              <Store className="w-4 h-4" />
            </div>
            <span className="mt-1 px-2 py-0.5 rounded-md bg-white/95 border border-violet-200 text-[10px] font-semibold text-zinc-900 whitespace-nowrap shadow-sm">
              {shopPoint.label || 'Shop'}
            </span>
          </div>
        )}

        {/* Customer Marker */}
        {custXY && customerPoint && (
          <div
            style={{ left: `${custXY.x}%`, top: `${custXY.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md border-2 border-white">
              <MapPin className="w-4 h-4" />
            </div>
            <span className="mt-1 px-2 py-0.5 rounded-md bg-white/95 border border-emerald-200 text-[10px] font-semibold text-zinc-900 whitespace-nowrap shadow-sm">
              {customerPoint.label || 'Customer'}
            </span>
          </div>
        )}

        {/* Live Driver Marker */}
        {drvXY && driverPoint && (
          <div
            style={{ left: `${drvXY.x}%`, top: `${drvXY.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center transition-all duration-500"
          >
            <div className="relative">
              {trackingActive && (
                <span className="absolute inset-0 rounded-full bg-purple-500/40 animate-ping" />
              )}
              <div className="relative w-9 h-9 rounded-full bg-purple-700 text-white flex items-center justify-center shadow-lg border-2 border-white">
                <Navigation className="w-4 h-4" />
              </div>
            </div>
            <span className="mt-1 px-2 py-0.5 rounded-md bg-violet-950 text-white text-[10px] font-semibold whitespace-nowrap shadow-sm">
              {driverPoint.label || 'Driver Live'}
            </span>
          </div>
        )}

        {/* Coordinate readout footer inside canvas */}
        <div className="absolute bottom-2 right-2 bg-white/90 backdrop-blur-sm border border-violet-200/80 rounded-lg px-2.5 py-1 text-[10px] font-mono tabular-nums text-zinc-600">
          {driverPoint
            ? `GPS ${driverPoint.lat.toFixed(4)}, ${driverPoint.lng.toFixed(4)}`
            : shopPoint
            ? `${shopPoint.lat.toFixed(4)}, ${shopPoint.lng.toFixed(4)}`
            : customerPoint
            ? `${customerPoint.lat.toFixed(4)}, ${customerPoint.lng.toFixed(4)}`
            : '12.9716, 77.5946'}
        </div>
      </div>
    </div>
  );
}
