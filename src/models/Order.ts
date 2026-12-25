import mongoose, { Document, Schema } from 'mongoose';

export const ORDER_STATUSES = [
  'Review Pending',
  'Rate Approval Pending',
  'Approved',
  'Rejected',
  'Dispatched',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ['manual', 'whatsapp'] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export type OrderItemFlag = 'unmatched' | 'low-confidence' | 'below-approved-rate' | 'no-rate' | 'no-qty';

export interface IOrderItem {
  /** Product name exactly as the party wrote it */
  rawName: string;
  productId?: string;
  productName?: string;
  /** 0–1 similarity between rawName and the matched product */
  matchScore: number;
  qty: number;
  /** Rate the party wrote in the order (if any) */
  rate?: number;
  /** Rate agreed with this party (Party.approvedRates) or the product list price */
  approvedRate?: number;
  amount: number;
  flags: OrderItemFlag[];
}

export interface IOrder extends Document {
  orderNumber: string;
  partyId?: string;
  partyName: string;
  mobileNumber?: string;
  source: OrderSource;
  /** How the items were read: rules (no AI key) or gemini */
  extractedBy: 'rules' | 'gemini' | 'claude' | 'manual';
  rawText?: string;
  hasImage: boolean;
  /** Cloudinary public_id of the order photo (stored as an authenticated asset) */
  imagePublicId?: string;
  whatsappMessageId?: string;
  items: IOrderItem[];
  totalQty: number;
  totalAmount: number;
  status: OrderStatus;
  /** Same party + same items on the same day → likely duplicate */
  duplicateKey: string;
  possibleDuplicateOf?: string;
  notes?: string;
  approvedBy?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>(
  {
    rawName: { type: String, required: true, maxlength: 300 },
    productId: String,
    productName: String,
    matchScore: { type: Number, default: 0 },
    qty: { type: Number, default: 0, min: 0 },
    rate: { type: Number, min: 0 },
    approvedRate: { type: Number, min: 0 },
    amount: { type: Number, default: 0 },
    flags: { type: [String], default: [] },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    partyId: { type: String, index: true },
    partyName: { type: String, required: true, maxlength: 150 },
    mobileNumber: String,
    source: { type: String, enum: ORDER_SOURCES, default: 'manual' },
    extractedBy: { type: String, enum: ['rules', 'gemini', 'claude', 'manual'], default: 'rules' },
    rawText: { type: String, maxlength: 10000 },
    hasImage: { type: Boolean, default: false },
    imagePublicId: String,
    whatsappMessageId: { type: String, index: true, sparse: true },
    items: { type: [OrderItemSchema], default: [] },
    totalQty: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'Review Pending', index: true },
    duplicateKey: { type: String, index: true },
    possibleDuplicateOf: String,
    notes: { type: String, maxlength: 2000 },
    approvedBy: String,
    approvedAt: Date,
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });

const Order = mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);

export default Order;
