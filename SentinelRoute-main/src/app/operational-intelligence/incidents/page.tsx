"use client";
import { useEffect, useState } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import IncidentDetail from "@/components/operational/IncidentDetail";

interface IncidentItem {
  _id: string;
  incidentId?: string;
  title: string;
  category?: string;
  severity?: number;
  confidence?: number;
  source?: string;
  createdAt: string;
  lastUpdated?: string;
}

export default function IncidentCenterPage() {
  const { t } = useI18n();
  const { user } = useUser();
  const [incidents, setIncidents] = useState<IncidentItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const fetchIncidents = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/incidents?limit=50`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Failed");
      const body = await res.json();
      setIncidents(body.items ?? []);
    } catch (err) {
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchIncidents(); }, [user]);

  return (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="pb-6 border-b border-border mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2 font-bold">Operational</p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("operationalIntelligence.incidents.title")}</h1>
      </div>

      <Card className="bg-card border border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-sky-400" />
            {t("operationalIntelligence.incidents.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
          {!loading && incidents && incidents.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("operationalIntelligence.incidents.none")}</p>
          )}
          {!loading && incidents && incidents.map((it) => (
            <div key={it._id} className="flex items-start gap-4 py-4 border-b border-border/30">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-foreground">{it.title}</h3>
                  <Badge className="ml-2">{it.category ?? it.source ?? "-"}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{it.severity ? `Severity: ${it.severity}` : ''}</p>
                <p className="text-xs text-muted-foreground mt-2">{it.source}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">{formatDistanceToNow(parseISO(it.lastUpdated ?? it.createdAt), { addSuffix: true })}</p>
                <div className="mt-3">
                  <Button variant="ghost" size="sm" className="gap-2" onClick={() => { setSelectedIncident(it); setDetailOpen(true); }}>{t("view")}</Button>
                </div>
              </div>
            </div>
          ))}
          <IncidentDetail incident={selectedIncident} open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) setSelectedIncident(null); }} />
        </CardContent>
      </Card>
    </div>
  );
}
