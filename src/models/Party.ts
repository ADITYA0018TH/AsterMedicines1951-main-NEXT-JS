import mongoose, { Document, Schema } from 'mongoose';

/** Rate agreed with a party for one product. Orders below this rate need MD approval. */
export interface IApprovedRate {
  productId: string;
  productName: string;
  rate: number;
}

export interface IParty extends Document {
  name: string;
  /** WhatsApp number, digits only with country code, e.g. 919876543210 */
  mobileNumber: string;
  city?: string;
  gstin?: string;
  approvedRates: IApprovedRate[];
  notes?: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ApprovedRateSchema = new Schema<IApprovedRate>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    rate: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PartySchema = new Schema<IParty>(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    mobileNumber: { type: String, required: true, unique: true, index: true },
    city: { type: String, maxlength: 100 },
    gstin: { type: String, maxlength: 20 },
    approvedRates: { type: [ApprovedRateSchema], default: [] },
    notes: { type: String, maxlength: 2000 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Party = mongoose.models.Party || mongoose.model<IParty>('Party', PartySchema);

export default Party;
