import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import * as api from '../api';

// Fix for default marker icon missing when bundling Leaflet via Vite.
// See: https://github.com/PaulLeCam/react-leaflet/issues/453
const iconUrl = 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png';
const iconRetinaUrl = 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png';
const shadowUrl = 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface PropertyLeafletMapProps {
  address: string;
  lat?: number | null;
  lng?: number | null;
}

export default function PropertyLeafletMap({ address, lat, lng }: PropertyLeafletMapProps) {
  const hasProvidedCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    hasProvidedCoords ? { lat: lat as number, lng: lng as number } : null
  );
  const [loading, setLoading] = useState(!hasProvidedCoords);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;

    // Prefer stored coordinates when available.
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setCoords({ lat: lat as number, lng: lng as number });
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchCoords = async () => {
      try {
        setLoading(true);
        setError(null);
        try {
          const data = await api.geocodeAddress(address);
          if (cancelled) return;
          if (typeof data?.lat === 'number' && typeof data?.lng === 'number') {
            setCoords({ lat: data.lat, lng: data.lng });
          } else {
            setCoords(null);
            setError('Failed to load map location.');
          }
        } catch (err: unknown) {
          if (cancelled) return;
          const message = err instanceof Error ? err.message : 'Failed to load map location.';
          setCoords(null);
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchCoords();
    return () => {
      cancelled = true;
    };
  }, [address, lat, lng]);

  if (loading) {
    return (
      <div className="w-full h-full bg-slate-100 flex items-center justify-center">
        <p className="text-xs text-slate-500 font-semibold animate-pulse">Loading map...</p>
      </div>
    );
  }

  if (error || !coords) {
    return (
      <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center gap-2 p-4 text-center">
        <MapPin className="w-6 h-6 text-slate-400" />
        <p className="text-xs text-slate-500 font-semibold">{error || 'Location unavailable'}</p>
        <a
          href={`https://www.google.com/maps?q=${encodeURIComponent(address)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline text-xs font-bold"
        >
          Open in Google Maps
        </a>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative z-0">
      <MapContainer
        center={[coords.lat, coords.lng]}
        zoom={15}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[coords.lat, coords.lng]}>
          <Popup>{address}</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
