"use client";
import { useEffect, useState } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export default function Timeline({ shipmentId }: { shipmentId: string }) {
  const { user } = useUser();
  const [items, setItems] = useState<any[] | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      try {
        const token = await user.getIdToken();
        const res = await fetch(`/api/shipments/timelines?shipmentId=${encodeURIComponent(shipmentId)}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Failed');
        const body = await res.json();
        setItems(body.timeline ?? []);
      } catch (e) {
        setItems([]);
      }
    };
    load();
  }, [user, shipmentId]);

  const { t } = useI18n();

  return (
    <Card className="panel p-6 mt-6">
      <CardHeader>
        <CardTitle>{t('operationalIntelligence.timeline.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {items === null && <div className="text-sm text-muted-foreground">{t('loading')}</div>}
        {items && items.length === 0 && <div className="text-sm text-muted-foreground">{t('operationalIntelligence.timeline.noEvents')}</div>}
        {items && items.map((it) => (
          <div key={it.createdAt + JSON.stringify(it.payload)} className="py-3 border-b last:border-b-0">
            <div className="text-sm font-medium">{t(`operationalIntelligence.timeline.types.${it.type}`) || it.type.replace(/_/g, ' ')}</div>
            <div className="text-xs text-muted-foreground">{it.payload ? JSON.stringify(it.payload) : ''}</div>
            <div className="text-xs text-muted-foreground mt-1">{it.createdAt ? formatDistanceToNow(parseISO(it.createdAt), { addSuffix: true }) : ''}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
