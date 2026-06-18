"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { formatDistanceToNow, parseISO } from "date-fns";

export default function CorridorPage() {
  const { corridorId } = useParams() as { corridorId: string };
  const { t } = useI18n();
  const { user } = useUser();
  const [trend, setTrend] = useState<any[]>([]);
  const [explain, setExplain] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!user || !corridorId) return;
      setLoading(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch(`/api/corridor-detail?corridorId=${encodeURIComponent(corridorId)}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Failed');
        const body = await res.json();
        setTrend(body.trend ?? []);
        setExplain(body.explain ?? []);
      } catch (e) {
        setTrend([]);
        setExplain([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, corridorId]);

  const sparkline = (values: number[]) => {
    if (values.length === 0) return null;
    const w = 160, h = 40;
    const max = Math.max(...values, 1);
    const points = values.map((v, i) => `${(i / (values.length - 1 || 1)) * w},${h - (v / max) * h}`).join(' ');
    return <svg width={w} height={h} className="block"><polyline fill="none" stroke="#ef4444" strokeWidth={2} points={points} /></svg>;
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="pb-6 border-b border-border mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2 font-bold">Operational</p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('operationalIntelligence.title')}</h1>
        <h2 className="text-lg text-muted-foreground mt-2">Corridor: {corridorId}</h2>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {loading && <p className="text-sm text-muted-foreground">{t('loading')}</p>}
            {!loading && trend.length === 0 && <p className="text-sm text-muted-foreground">No recent predictions</p>}
            {!loading && trend.length > 0 && (
              <div className="space-y-4">
                {sparkline(trend.map((r:any) => r.delayProbability))}
                <div className="grid grid-cols-3 gap-2">
                  {trend.map((r:any) => (
                    <div key={r.generatedAt} className="p-2 border border-border/30 rounded">
                      <div className="text-xs text-muted-foreground">{formatDistanceToNow(parseISO(r.generatedAt), { addSuffix: true })}</div>
                      <div className="text-sm font-semibold">Delay {Math.round(r.delayProbability)}%</div>
                      <div className="text-xs text-muted-foreground">Conf {Math.round(r.overallOperationalConfidence)}%</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Contributing Factors</CardTitle>
          </CardHeader>
          <CardContent>
            {explain.length === 0 && <p className="text-sm text-muted-foreground">No explainability data</p>}
            {explain.map((e:any) => (
              <div key={e.reason} className="mb-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">{e.reason}</div>
                  <div className="text-xs text-muted-foreground">{Math.round(e.totalWeight)}</div>
                </div>
                <div className="text-xs text-muted-foreground">Avg conf: {Math.round(e.avgConfidence)}%</div>
                <div className="text-xs text-muted-foreground">Occur: {e.occurrences}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
