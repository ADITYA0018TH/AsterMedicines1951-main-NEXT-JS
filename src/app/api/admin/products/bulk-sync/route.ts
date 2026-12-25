import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { z } from "zod";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import { logAudit } from "@/lib/audit";
import { slugifyProductName } from "@/lib/productSlug";

const bulkRowSchema = z.object({
  id: z.string().optional(),
  slug: z.string().optional(),
  name: z.string().trim().min(1),
  category: z.string().trim().optional(),
  price: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  featured: z.boolean().optional(),
  strengthVariants: z.array(z.string().trim().min(1)).optional(),
  packagingOptions: z.array(z.string().trim().min(1)).optional(),
  description: z.string().trim().optional(),
});

const bulkSyncSchema = z.object({
  rows: z.array(bulkRowSchema).min(1).max(500),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body: unknown = await req.json();
    const parsed = bulkSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid bulk sync payload",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();

    let updatedCount = 0;
    const unmatched: Array<{
      id?: string;
      slug?: string;
      name: string;
      category?: string;
      price?: number;
      stock?: number;
      featured?: boolean;
      strengthVariants?: string[];
      packagingOptions?: string[];
      description?: string;
    }> = [];
    const updatedNames: string[] = [];

    for (const row of parsed.data.rows) {
      let existing = null;

      if (row.id && mongoose.isValidObjectId(row.id)) {
        existing = await Product.findById(row.id);
      }

      if (!existing && row.slug) {
        const normalizedSlug = slugifyProductName(row.slug);
        if (normalizedSlug) {
          existing = await Product.findOne({ slug: normalizedSlug });
        }
      }

      if (!existing) {
        existing = await Product.findOne({
          name: new RegExp(`^${escapeRegex(row.name)}$`, "i"),
        });
      }

      if (!existing) {
        unmatched.push(row);
        continue;
      }

      const updateFields: Record<string, unknown> = {};
      if (typeof row.price === "number") updateFields.price = row.price;
      if (typeof row.stock === "number") updateFields.stock = row.stock;
      if (typeof row.featured === "boolean") updateFields.featured = row.featured;
      if (row.category) updateFields.category = row.category;
      if (row.description) updateFields.description = row.description;
      if (row.strengthVariants) updateFields.strengthVariants = row.strengthVariants;
      if (row.packagingOptions) updateFields.packagingOptions = row.packagingOptions;

      if (Object.keys(updateFields).length > 0) {
        await Product.updateOne({ _id: existing._id }, { $set: updateFields });
        updatedCount += 1;
        updatedNames.push(existing.name);
        if (existing.slug) {
          revalidatePath(`/products/${existing.slug}`);
        }
      }
    }

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath("/admin/products");

    await logAudit({
      action: "product.bulk_import",
      entity: "Product",
      summary: `Bulk synced ${updatedCount} product(s) from Excel/CSV import`,
      diff: { updatedCount, sample: updatedNames.slice(0, 20) },
      performedBy: session.user?.email || "admin",
    });

    return NextResponse.json({
      updatedCount,
      unmatched,
    });
  } catch (error) {
    console.error("Error in bulk product sync:", error);
    return NextResponse.json(
      { message: "Failed to sync products" },
      { status: 500 }
    );
  }
}
