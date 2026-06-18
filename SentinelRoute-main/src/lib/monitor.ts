/**
 * monitor.ts — Continuous polling monitor for active shipments (Module 3).
 *
 * This module runs a configurable loop that scans active shipments and
 * recomputes route predictions. It is intentionally conservative and must be
 * enabled explicitly via `MODULE3_WORKER=true` in the process environment to
 * avoid duplicate workers in multi-process deployments.
 */

import { getDb } from "./mongodb";
import { computeAndStorePrediction } from "./route-predictions";
import { fetchMapplsIncidents } from "./mappls";
import { fetchOpenWeatherIncidents } from "./openweather";
import { fetchNhaiIncidents } from "./nhai";
import { fetchGovIncidents } from "./gov-feeds";
import { upsertIncident } from "./incidents";
import { createAlert } from "./operational-alerts";
import { appendTimelineEvent } from "./shipment-timelines";

const DEFAULT_INTERVAL_MS = Number(process.env.MODULE3_POLL_INTERVAL_MS ?? "60000");
const LEASE_ID = process.env.MODULE3_LEASE_ID ?? "module3_monitor";
const LEASE_TTL_MS = Number(process.env.MODULE3_LEASE_TTL_MS ?? "60000");

export async function startMonitorLoop(): Promise<void> {
  if (process.env.MODULE3_WORKER !== "true") {
    console.info("[monitor] MODULE3_WORKER not enabled — monitor not started.");
    return;
  }

  console.info("[monitor] Starting Module 3 monitor loop, interval:", DEFAULT_INTERVAL_MS);

  async function cycle() {
    // Helper functions for lease handling are declared outside the try so they are
    // available in the finally block where we attempt to renew.
    async function tryAcquireLease(): Promise<boolean> {
      const db = await getDb();
      const holderId = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
      const now = Date.now();
      const expires = now + LEASE_TTL_MS;
      try {
        const res = await db.collection("module3_leases").findOneAndUpdate(
          { _id: LEASE_ID as any, $or: [{ lockedUntil: { $lt: now } }, { holderId }] } as any,
          { $set: { holderId, lockedUntil: expires, updatedAt: new Date() } },
          { upsert: true, returnDocument: "after" as any }
        );
        if (res && (res as any).value && (res as any).value.holderId === holderId) {
          // store holderId on the returned object for later checks
          (res as any)._holderId = holderId;
          return true;
        }
      } catch (e) {
        console.warn("[monitor] lease acquire error", e);
      }
      return false;
    }

    async function renewLeaseIfNeeded(currentHolder: string | undefined): Promise<boolean> {
      try {
        const db = await getDb();
        const now = Date.now();
        const doc = await db.collection("module3_leases").findOne({ _id: LEASE_ID as any } as any);
        if (!doc) return false;
        if (doc.holderId !== currentHolder) return false;
        // extend lease
        const expires = now + LEASE_TTL_MS;
        await db.collection("module3_leases").updateOne({ _id: LEASE_ID as any, holderId: currentHolder } as any, { $set: { lockedUntil: expires, updatedAt: new Date() } });
        return true;
      } catch (e) {
        console.warn('[monitor] lease renew error', e);
        return false;
      }
    }

    try {
      const db = await getDb();
      const holderId = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

      // Attempt to acquire the lease; if not held, skip this cycle
      const leaseOk = await tryAcquireLease();
      if (!leaseOk) {
        console.info('[monitor] lease not acquired; skipping cycle');
        setTimeout(cycle, DEFAULT_INTERVAL_MS);
        return;
      }
      // Find active shipments that have a companyId (tenant-scoped)
      const col = db.collection("shipments");
      const active = await col.find({ status: { $in: ["active", "at-risk"] }, companyId: { $exists: true } }).limit(50).toArray();

      for (const s of active) {
        try {
          // Best-effort: derive minimal parameters from the shipment record
          const shipmentId = s.id;
          const companyId = s.companyId;
          const distanceKm = typeof s.distance === "number" ? s.distance : 0;
          const etaMinutes = typeof s.eta === "string" ? parseInt(s.eta, 10) || 0 : (typeof s.eta === "number" ? s.eta : 0);
          const staticEtaMinutes = typeof s.staticEtaMinutes === "number" ? s.staticEtaMinutes : etaMinutes;
          const cargoType = s.cargoType ?? "General Freight";
          const urgency = s.urgency ?? "Normal";
          const trafficScore = s.riskBreakdown?.traffic ?? 0;
          const weatherScore = s.riskBreakdown?.weather ?? 0;

          // Attempt to derive a center point from common shipment fields
          const center = (s.currentLocation && { lat: s.currentLocation.lat, lon: s.currentLocation.lon })
            || (s.currentLat && s.currentLon && { lat: s.currentLat, lon: s.currentLon })
            || (s.location && s.location.lat && s.location.lon && { lat: s.location.lat, lon: s.location.lon })
            || (s.origin && s.origin.lat && s.origin.lon && { lat: s.origin.lat, lon: s.origin.lon })
            || (s.destination && s.destination.lat && s.destination.lon && { lat: s.destination.lat, lon: s.destination.lon })
            || undefined;

          let incidents: any[] = [];

          if (center && typeof center.lat === "number" && typeof center.lon === "number") {
            // Build a small bbox around the center (0.1 degree ~ ~11km) to scope queries
            const delta = 0.1;
            const bbox: [number, number, number, number] = [center.lon - delta, center.lat - delta, center.lon + delta, center.lat + delta];

            const [mappls, ow, nhai, gov] = await Promise.all([
              fetchMapplsIncidents(bbox).catch(() => []),
              fetchOpenWeatherIncidents(center.lat, center.lon).catch(() => []),
              fetchNhaiIncidents(bbox).catch(() => []),
              fetchGovIncidents(bbox).catch(() => []),
            ]);

            incidents = ([] as any[]).concat(mappls, ow, nhai, gov).filter(Boolean);

            // Persist fetched public incidents into the canonical incidents collection.
            for (const inc of incidents) {
              try {
                // Attach tenant scope where appropriate (public feeds often have no companyId)
                const toSave = { ...inc, companyId: inc.companyId ?? companyId };
                await upsertIncident(toSave as any);
              } catch (e) {
                console.warn("[monitor] failed to upsert incident", e);
              }
            }
          }

          const prediction = await computeAndStorePrediction({ shipmentId, companyId, distanceKm, etaMinutes, staticEtaMinutes, cargoType, urgency, trafficScore, weatherScore, incidents });

          // Generate operational alerts for high-risk predictions
          const delayThreshold = Number(process.env.ALERT_DELAY_PROB_THRESHOLD ?? "60");
          const disruptionThreshold = Number(process.env.ALERT_DISRUPTION_PROB_THRESHOLD ?? "50");

          if (prediction.delayProbability >= delayThreshold || prediction.disruptionProbability >= disruptionThreshold) {
            try {
              const title = `Shipment ${shipmentId} risk alert`;
              const desc = `DelayProb=${prediction.delayProbability} DisruptionProb=${prediction.disruptionProbability}`;
              const alertId = await createAlert({ companyId, shipmentId, title, description: desc, severity: Math.max(prediction.delayProbability, prediction.disruptionProbability), sourcePredictionId: prediction.predictionId });

              // Append timeline event documenting the alert
              await appendTimelineEvent({ shipmentId, companyId, type: 'alert_generated', payload: { alertId, predictionId: prediction.predictionId, delayProbability: prediction.delayProbability, disruptionProbability: prediction.disruptionProbability } });
            } catch (e) {
              console.warn('[monitor] failed to create operational alert', e);
            }
          }
        } catch (err) {
          console.error("[monitor] prediction error for shipment", s.id, err);
        }
      }
    } catch (err) {
      console.error("[monitor] cycle error:", err);
    } finally {
      // attempt to renew lease for next cycle
      try {
        await renewLeaseIfNeeded(undefined);
      } catch (e) {
        /* best-effort */
      }
      setTimeout(cycle, DEFAULT_INTERVAL_MS);
    }
  }

  // Kick off the first cycle
  setTimeout(cycle, 1000);
}

export default { startMonitorLoop };
