/**
 * shipment-channels.ts — messaging channels and messages for shipments.
 *
 * Channels are lightweight conversation containers between stakeholders.
 */

import type { Db } from "mongodb";
import { getDb } from "./mongodb";

export interface Channel {
  id?: string;
  shipmentId: string;
  companyId?: string;
  participants?: string[]; // user ids
  createdAt: string;
  createdBy?: string;
  subject?: string;
}

export interface Message {
  id?: string;
  channelId: string;
  shipmentId?: string;
  companyId?: string;
  senderId?: string;
  text: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export async function createChannel(ch: Omit<Channel, 'createdAt'> & { createdAt?: string }): Promise<string> {
  const db: Db = await getDb();
  const col = db.collection<Channel>('shipment_channels');

  const doc: Channel = { ...ch, createdAt: ch.createdAt ?? new Date().toISOString() };
  const res = await col.insertOne(doc as any);
  return String(res.insertedId);
}

export async function getChannelsForShipment(shipmentId: string, companyId?: string): Promise<Channel[]> {
  const db: Db = await getDb();
  const col = db.collection<Channel>('shipment_channels');
  const filter: Record<string, unknown> = { shipmentId };
  if (companyId) filter.companyId = companyId;
  return col.find(filter).sort({ createdAt: -1 }).toArray();
}

export async function postMessage(msg: Omit<Message, 'createdAt'> & { createdAt?: string }): Promise<string> {
  const db: Db = await getDb();
  const col = db.collection<Message>('shipment_messages');
  const doc: Message = { ...msg, createdAt: msg.createdAt ?? new Date().toISOString() };
  const res = await col.insertOne(doc as any);
  return String(res.insertedId);
}

export async function listMessages(channelId: string, companyId?: string, limit = 200): Promise<Message[]> {
  const db = await getDb();
  const col = db.collection<Message>('shipment_messages');
  const filter: Record<string, unknown> = { channelId };
  if (companyId) filter.companyId = companyId;
  return col.find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
}

export default { createChannel, getChannelsForShipment, postMessage, listMessages };
