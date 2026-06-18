"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export default function NotificationsPage() {
  const { t } = useI18n();
  const { user } = useUser();
  const [channels, setChannels] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<'email'|'sms'|'push'|'webhook'>('email');
  const [destination, setDestination] = useState('');

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/notification-channels', { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json();
      setChannels(body.items ?? []);
    } catch (e) {
      setChannels([]);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);

  const add = async () => {
    if (!user) return;
    const token = await user.getIdToken();
    await fetch('/api/notification-channels', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type, destination }) });
    setDestination('');
    load();
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="pb-6 border-b border-border mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2 font-bold">Operational</p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('operationalIntelligence.title')}</h1>
        <h2 className="text-lg text-muted-foreground mt-2">Notification Channels</h2>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Channels</CardTitle>
          </CardHeader>
          <CardContent>
            {loading && <p className="text-sm text-muted-foreground">{t('loading')}</p>}
            {!loading && channels.length === 0 && <p className="text-sm text-muted-foreground">No channels configured.</p>}
            {!loading && channels.map((c) => (
              <div key={c.channelId} className="p-3 border-b border-border/30 flex items-center justify-between">
                <div>
                  <div className="font-semibold">{c.name ?? c.destination}</div>
                  <div className="text-xs text-muted-foreground">{c.type} • {c.destination}</div>
                </div>
                <div className="text-xs text-muted-foreground">{new Date(c.createdAt).toLocaleString()}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Type</label>
                <select value={type} onChange={(e) => setType(e.target.value as any)} className="w-full p-2 border rounded">
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                  <option value="push">Push</option>
                  <option value="webhook">Webhook</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Destination</label>
                <Input value={destination} onChange={(e: any) => setDestination(e.target.value)} placeholder="email or phone or url" />
              </div>
              <div className="pt-2">
                <Button onClick={add} disabled={!destination}>{t('save')}</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
