/**
 * trust-layer.ts — Build and persist trust records for explainability.
 *
 * Records are embedded into route_predictions documents by default. This module
 * provides a deterministic representation of inputs, weights, outputs and reasoning.
 */

import { getDb } from "./mongodb";

export interface TrustRecord {
  inputs: Record<string, unknown>;
  weights: Record<string, number>;
  outputs: Record<string, unknown>;
  reasoning: unknown;
  timestamps: Record<string, string>;
  sourceApis?: string[];
  confidence?: number; // 0-100
}

export function buildTrustRecord(rec: TrustRecord): TrustRecord {
  // Defensive copy — keep record deterministic and serializable
  const copy: TrustRecord = {
    inputs: JSON.parse(JSON.stringify(rec.inputs || {})),
    weights: { ...(rec.weights || {}) },
    outputs: JSON.parse(JSON.stringify(rec.outputs || {})),
    reasoning: JSON.parse(JSON.stringify(rec.reasoning || {})),
    timestamps: { ...(rec.timestamps || {}) },
    sourceApis: rec.sourceApis ? [...rec.sourceApis] : [],
    confidence: typeof rec.confidence === "number" ? Math.max(0, Math.min(100, rec.confidence)) : 0,
  };

  return copy;
}

export async function persistTrustRecord(collectionName: string, key: Record<string, unknown>, trust: TrustRecord): Promise<void> {
  const db = await getDb();
  // Append trust record to specified document (non-destructive)
  await db.collection(collectionName).updateOne(key, { $set: { trust } });
}

export default { buildTrustRecord, persistTrustRecord };
