"use client";
import { useEffect, useState } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { AlertTriangle, Check, MapPin } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

interface AlertItem {
  _id: string;
  alertId?: string;
  shipmentId?: string;
  title: string;
  description?: string;
  severity?: number;
  createdAt: string;
  status: string;
}

export default function OperationalIntelligencePage() {
  const { t } = useI18n();
  const { user } = useUser();
  const [alerts, setAlerts] = useState<AlertItem[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchAlerts = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/operational-alerts`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Failed");
      const body = await res.json();
      setAlerts(body.alerts ?? []);
    } catch (err) {
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAlerts(); }, [user]);

  const acknowledge = async (alertId: string) => {
    if (!user) return;
    const token = await user.getIdToken();
    await fetch(`/api/operational-alerts`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ alertId, action: 'ack' }) });
    fetchAlerts();
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="pb-6 border-b border-border mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2 font-bold">Operational</p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("operationalIntelligence.title")}</h1>
        <div className="mt-4 flex items-center gap-3">
          <Link href="/operational-intelligence/incidents">
            <Button variant="ghost" size="sm" className="gap-2">
              {t("operationalIntelligence.incidents.title")}
            </Button>
          </Link>
          <Link href="/operational-intelligence/heatmap">
            <Button variant="ghost" size="sm" className="gap-2">
              <MapPin className="w-4 h-4" /> {t("operationalIntelligence.heatmap.title")}
            </Button>
          </Link>
        </div>
      </div>

      <Card className="bg-card border border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            {t("operationalIntelligence.alerts.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
          {!loading && alerts && alerts.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("operationalIntelligence.alerts.none")}</p>
          )}
          {!loading && alerts && alerts.map((a) => (
            <div key={a._id} className="flex items-start gap-4 py-4 border-b border-border/30">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-foreground">{a.title}</h3>
                  <Badge className="ml-2">{a.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{a.description}</p>
                <p className="text-xs text-muted-foreground mt-2">{t("operationalIntelligence.alerts.shipment").replace("{id}", a.shipmentId ?? "-")}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">{formatDistanceToNow(parseISO(a.createdAt), { addSuffix: true })}</p>
                <div className="mt-3">
                  <Button variant="ghost" size="sm" onClick={() => acknowledge(a._id)} className="gap-2">
                    <Check className="w-4 h-4" /> {t("operationalIntelligence.alerts.acknowledge")}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
