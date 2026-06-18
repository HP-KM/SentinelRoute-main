/**
 * route-predictions.ts — Deterministic, explainable route prediction engine.
 *
 * Extends existing `computeRiskScore` with additional operational metrics
 * and persists `route_predictions` documents with embedded trust records.
 */

import { getDb } from "./mongodb";
import { computeRiskScore } from "./risk";
import type { Incident } from "./incidents";
import { buildTrustRecord } from "./trust-layer";

export interface ExplainEntry {
  reason: string;
  contributingFactors: Record<string, number | string>;
  weight: number;
  confidence: number; // 0-100
}

export interface RoutePrediction {
  predictionId: string;
  shipmentId: string;
  companyId?: string;
  generatedAt: string; // ISO UTC
  // Core metrics
  delayProbability: number; // 0-100
  disruptionProbability: number; // 0-100
  etaConfidence: number; // 0-100
  corridorVolatility: number; // 0-100
  weatherConfidence: number; // 0-100
  incidentDensity: number; // incidents per 100km
  trafficStability: number; // 0-100
  historicalCorridorReliability: number; // 0-100
  riskTrend: number; // -100..100
  expectedDelayMinutes: number;
  recommendedRouteConfidence: number; // 0-100
  overallOperationalConfidence: number; // 0-100
  explainability: ExplainEntry[];
  trust?: unknown;
}

function clamp01(v: number) {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/**
 * Deterministic computation combining existing risk pieces with incident/traffic stats.
 */
export async function computeAndStorePrediction(params: {
  shipmentId: string;
  companyId?: string;
  distanceKm: number;
  etaMinutes: number;
  staticEtaMinutes: number;
  cargoType: string;
  urgency: string;
  trafficScore?: number; // 0-100
  weatherScore?: number; // 0-100
  incidents?: Incident[];
}): Promise<RoutePrediction> {
  const {
    shipmentId,
    companyId,
    distanceKm,
    etaMinutes,
    staticEtaMinutes,
    cargoType,
    urgency,
    trafficScore = 0,
    weatherScore = 0,
    incidents = [],
  } = params;

  // Base disruption & risk from existing engine
  const base = computeRiskScore({
    trafficScore,
    weatherScore,
    warnings: [],
    distanceKm,
    etaMinutes,
    staticEtaMinutes,
    cargoType,
    urgency,
  });

  // Incident density: incidents per 100 km (simple deterministic measure)
  const incidentDensity = clamp01((incidents.length / Math.max(1, distanceKm)) * 100);

  // DelayProbability: weighted by traffic and incident density
  const delayProbability = clamp01(trafficScore * 0.6 + incidentDensity * 0.3 + base.riskScore * 0.1);

  // DisruptionProbability: emphasizes disruption and weather
  const disruptionProbability = clamp01(base.riskBreakdown.disruption * 0.5 + weatherScore * 0.4 + incidentDensity * 0.1);

  // ETA confidence: inverse of delayRatio and traffic instability
  const delayRatio = staticEtaMinutes > 0 ? (etaMinutes - staticEtaMinutes) / staticEtaMinutes : 0;
  const etaConfidence = clamp01(100 - Math.min(100, Math.abs(delayRatio) * 100) - (100 - trafficScore) * 0.2);

  const corridorVolatility = clamp01(Math.abs(delayRatio) * 100 * 0.8 + incidentDensity * 0.2);
  const weatherConfidence = clamp01(100 - Math.abs(50 - weatherScore));
  const trafficStability = clamp01(100 - Math.abs(50 - trafficScore));

  // expectedDelayMinutes: simple linear estimate from delayProbability
  const expectedDelayMinutes = Math.round((delayProbability / 100) * Math.max(5, etaMinutes * 0.25));

  // recommendedRouteConfidence: inverse of overall risk
  const recommendedRouteConfidence = clamp01(100 - base.riskScore);

  const overallOperationalConfidence = clamp01((etaConfidence + weatherConfidence + trafficStability + recommendedRouteConfidence) / 4);

  const explainability: ExplainEntry[] = [
    {
      reason: "Delay probability calculation",
      contributingFactors: { trafficScore, incidentDensity, baseRisk: base.riskScore },
      weight: 0.6,
      confidence: 88,
    },
    {
      reason: "Disruption probability calculation",
      contributingFactors: { disruptionBase: base.riskBreakdown.disruption, weatherScore, incidentDensity },
      weight: 0.6,
      confidence: 86,
    },
    {
      reason: "ETA confidence calculation",
      contributingFactors: { etaMinutes, staticEtaMinutes, delayRatio, trafficScore },
      weight: 0.5,
      confidence: 80,
    },
    {
      reason: "Corridor volatility",
      contributingFactors: { delayRatio, incidentDensity },
      weight: 0.4,
      confidence: 75,
    },
    {
      reason: "Weather confidence",
      contributingFactors: { weatherScore },
      weight: 0.25,
      confidence: 82,
    },
    {
      reason: "Traffic stability",
      contributingFactors: { trafficScore },
      weight: 0.3,
      confidence: 78,
    },
    {
      reason: "Recommendation confidence",
      contributingFactors: { recommendedRouteConfidence, overallOperationalConfidence },
      weight: 0.4,
      confidence: 85,
    },
  ];

  // Historical reliability and trend: look at recent predictions for the same shipment
  const db = await getDb();
  const recent = await db
    .collection("route_predictions")
    .find({ shipmentId })
    .sort({ generatedAt: -1 })
    .limit(5)
    .toArray();

  const avgRecentDelay = recent.length ? recent.reduce((s, r) => s + (r.delayProbability || 0), 0) / recent.length : delayProbability;
  const historicalCorridorReliability = clamp01(100 - avgRecentDelay);
  const riskTrend = Math.round(delayProbability - avgRecentDelay); // -100..100-ish

  // add historical explainability entry
  explainability.push({
    reason: "Historical corridor reliability",
    contributingFactors: { recentCount: recent.length, avgRecentDelay },
    weight: 0.35,
    confidence: recent.length ? 88 : 60,
  });

  const prediction: RoutePrediction = {
    predictionId: `rp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    shipmentId,
    companyId,
    generatedAt: new Date().toISOString(),
    delayProbability,
    disruptionProbability,
    etaConfidence,
    corridorVolatility,
    weatherConfidence,
    incidentDensity,
    trafficStability,
    historicalCorridorReliability,
    riskTrend,
    expectedDelayMinutes,
    recommendedRouteConfidence,
    overallOperationalConfidence,
    explainability,
  };

  // Build and attach trust record (inputs/weights/outputs)
  const trust = buildTrustRecord({
    inputs: { trafficScore, weatherScore, incidentsCount: incidents.length, distanceKm, etaMinutes, staticEtaMinutes },
    weights: { baseRisk: 0.4, trafficIncidents: 0.35, weather: 0.25 },
    outputs: { delayProbability, disruptionProbability, etaConfidence },
    reasoning: explainability,
    timestamps: { generatedAt: prediction.generatedAt },
    sourceApis: ["internal:risk", "incidents"],
    confidence: overallOperationalConfidence,
  });

  prediction.trust = trust;

  // Persist prediction
  await db.collection("route_predictions").insertOne({ ...prediction });

  return prediction;
}

export default { computeAndStorePrediction };
