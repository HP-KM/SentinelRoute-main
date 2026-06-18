"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

const MapContainer = dynamic(() => import("react-leaflet").then((m) => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import("react-leaflet").then((m) => m.TileLayer), { ssr: false });
const Circle = dynamic(() => import("react-leaflet").then((m) => m.Circle), { ssr: false });

export default function HeatmapPage() {
  const { t } = useI18n();
  const { user } = useUser();
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/heatmap?limit=200', { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Failed');
        const body = await res.json();
        setData(body.items ?? []);
      } catch (e) {
        setData([]);
      }
    };
    load();
  }, [user]);

  const center: [number, number] = [20.5937, 78.9629];

  return (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="pb-6 border-b border-border mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2 font-bold">Operational</p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('operationalIntelligence.heatmap.title')}</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('operationalIntelligence.heatmap.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[600px] rounded overflow-hidden">
            <MapContainer center={center} zoom={5} style={{ height: '100%', width: '100%' }}>
              <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
              {data.map((d) => (
                <Circle key={`${d.lat}-${d.lon}`} center={[d.lat, d.lon]} radius={Math.max(500, d.count * 200)} pathOptions={{ color: d.avgSeverity > 5 ? 'red' : 'orange', opacity: 0.6 }} />
              ))}
            </MapContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
