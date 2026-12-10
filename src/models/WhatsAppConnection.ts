import mongoose, { Schema, Document, Model } from 'mongoose';

/** The business WhatsApp number linked through Embedded Signup (coexistence). One active row. */
export interface IWhatsAppConnection extends Document {
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  /** Business integration token, AES-256-GCM encrypted (see lib/secretBox). */
  encryptedToken: string;
  coexistence: boolean;
  active: boolean;
  connectedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppConnectionSchema = new Schema<IWhatsAppConnection>(
  {
    wabaId: { type: String, required: true },
    phoneNumberId: { type: String, required: true, unique: true },
    displayPhoneNumber: String,
    verifiedName: String,
    encryptedToken: { type: String, required: true },
    coexistence: { type: Boolean, default: true },
    active: { type: Boolean, default: true, index: true },
    connectedBy: String,
  },
  { timestamps: true }
);

const WhatsAppConnection: Model<IWhatsAppConnection> =
  mongoose.models.WhatsAppConnection ||
  mongoose.model<IWhatsAppConnection>('WhatsAppConnection', WhatsAppConnectionSchema);

export default WhatsAppConnection;
