import mongoose, { Document, Schema } from 'mongoose';
import { cartonFaces, type ProductCarton } from '@/data/productCartons';
import { containerFills, containerGlasses, containerKinds, type ProductContainer } from '@/data/productContainers';
import type { ProductPackVariant } from '@/types/product';
import { decodeProductText } from '@/lib/productText';

export interface IProduct extends Document {
  carton?: ProductCarton | null;
  container?: ProductContainer | null;
  packVariants?: ProductPackVariant[];
  sizeGroup?: string;
  packLabel?: string;
  slug?: string;
  name: string;
  description: string;
  price: number;
  category: string;
  images: string[];
  stock: number;
  featured: boolean;
  composition?: string;
  dosageInstructions?: string;
  indications?: string;
  sideEffects?: string;
  precautions?: string;
  isQualityAssured?: boolean;
  isGmpCertified?: boolean;
  isWhoApproved?: boolean;
  /** e.g. ["1g Vial", "500mg Vial"] */
  strengthVariants?: string[];
  /** e.g. ["10 vials/box", "1 vial/box"] */
  packagingOptions?: string[];
  /** e.g. "Store below 25°C, away from light" */
  storageConditions?: string;
  /** e.g. "24 months" */
  shelfLife?: string;
  createdAt: Date;
  updatedAt: Date;
}

const cartonSubSchema = new Schema({
  lengthMm: { type: Number, required: true, min: 0.1 },
  breadthMm: { type: Number, required: true, min: 0.1 },
  heightMm: { type: Number, required: true, min: 0.1 },
  packLabel: String,
  faces: Object.fromEntries(cartonFaces.map(face => [face, { type: String, required: face === 'front' }])),
}, { _id: false });

const containerSubSchema = new Schema({
  kind: { type: String, enum: containerKinds, required: true },
  sizeMl: { type: Number, required: true, min: 0.1 },
  diameterMm: { type: Number, min: 3 },
  heightMm: { type: Number, min: 10 },
  glass: { type: String, enum: containerGlasses },
  fill: { type: String, enum: containerFills },
  accentColor: String,
  label: { type: String, required: true },
  labelWidthMm: { type: Number, min: 1 },
  labelHeightMm: { type: Number, min: 1 },
  packLabel: String,
}, { _id: false });

const packVariantSubSchema = new Schema({
  name: { type: String, trim: true },
  label: { type: String, required: true, trim: true },
  price: { type: Number, min: 0 },
  stock: { type: Number, min: 0 },
  images: { type: [String], default: [] },
  carton: { type: cartonSubSchema, default: undefined },
  container: { type: containerSubSchema, default: undefined },
}, { _id: false });

const ProductSchema: Schema = new Schema({
  carton: {
    type: cartonSubSchema,
    default: undefined,
  },
  container: {
    type: containerSubSchema,
    default: undefined,
  },
  packVariants: {
    type: [packVariantSubSchema],
    default: [],
  },
  sizeGroup: { type: String, index: true },
  packLabel: { type: String, trim: true },
  slug: {
    type: String,
    required: false,
    trim: true,
    lowercase: true,
    unique: true,
    sparse: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  images: {
    type: [String],
    required: true,
  },
  stock: {
    type: Number,
    default: 0,
  },
  featured: {
    type: Boolean,
    default: false,
  },
  composition: {
    type: String,
    required: false,
  },
  dosageInstructions: {
    type: String,
    required: false,
  },
  indications: {
    type: String,
    required: false,
  },
  sideEffects: {
    type: String,
    required: false,
  },
  precautions: {
    type: String,
    required: false,
  },
  isQualityAssured: {
    type: Boolean,
    default: false,
  },
  isGmpCertified: {
    type: Boolean,
    default: false,
  },
  isWhoApproved: {
    type: Boolean,
    default: false,
  },
  strengthVariants: {
    type: [String],
    default: [],
  },
  packagingOptions: {
    type: [String],
    default: [],
  },
  storageConditions: {
    type: String,
    required: false,
  },
  shelfLife: {
    type: String,
    required: false,
  },
}, {
  timestamps: true,
});

// Decode fields written by the old product API as documents are read.
ProductSchema.pre('init', function (record) {
  for (const field of [
    'name', 'description', 'category', 'composition', 'dosageInstructions',
    'indications', 'sideEffects', 'precautions', 'storageConditions', 'shelfLife',
  ]) {
    if (typeof record[field] === 'string') {
      record[field] = decodeProductText(record[field]);
    }
  }
});

// Check if model already exists to prevent OverwriteModelError
// In development, we need to delete the model to allow schema updates to take effect
if (process.env.NODE_ENV === 'development') {
  delete mongoose.models.Product;
}

const Product = mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);

export default Product;
