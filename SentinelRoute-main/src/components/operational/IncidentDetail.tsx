"use client";
import dynamic from "next/dynamic";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow, parseISO } from "date-fns";
import { useI18n } from "@/lib/i18n";

const MapContainer = dynamic(() => import("react-leaflet").then((m) => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import("react-leaflet").then((m) => m.TileLayer), { ssr: false });
const Marker = dynamic(() => import("react-leaflet").then((m) => m.Marker), { ssr: false });
const Popup = dynamic(() => import("react-leaflet").then((m) => m.Popup), { ssr: false });

interface Incident {
  _id: string;
  title?: string;
  description?: string;
  category?: string;
  severity?: number;
  source?: string;
  createdAt?: string;
  lastUpdated?: string;
  latitude?: number;
  longitude?: number;
}

export default function IncidentDetail({ incident, open, onOpenChange }: { incident: Incident | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  if (!incident) return null;
  const { t } = useI18n();

  const hasGeo = typeof incident.latitude === "number" && typeof incident.longitude === "number";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{incident.title ?? 'Incident'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('operationalIntelligence.incidents.category')}</p>
              <div className="font-medium">{incident.category ?? incident.source ?? '-'}</div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('operationalIntelligence.incidents.severity')}</p>
              <div className="font-medium">{incident.severity ?? '-'}</div>
            </div>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">{t('operationalIntelligence.incidents.description')}</p>
            <div className="mt-1 text-sm">{incident.description ?? '-'}</div>
          </div>

          {hasGeo ? (
            <div className="h-64 rounded overflow-hidden">
              <MapContainer center={[incident.latitude as number, incident.longitude as number]} zoom={12} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
                <Marker position={[incident.latitude as number, incident.longitude as number]}>
                  <Popup>{incident.title}</Popup>
                </Marker>
              </MapContainer>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">{t('operationalIntelligence.incidents.noLocation')}</div>
          )}

          <div className="text-xs text-muted-foreground">{t('operationalIntelligence.incidents.reported',)} {incident.createdAt ? formatDistanceToNow(parseISO(incident.createdAt), { addSuffix: true }) : '-'}</div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t('app.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
