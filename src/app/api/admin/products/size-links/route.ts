import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { z } from "zod";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import { requireAdmin } from "@/lib/adminAuth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/rateLimit";
import { getProductPath } from "@/lib/productSlug";

const objectId = z.string().refine(value => mongoose.isValidObjectId(value), "Invalid product id");

const sizeLinksSchema = z.object({
  productId: objectId,
  /** The edited product's own size, e.g. "100 mL". */
  packLabel: z.string().trim().max(100).optional().default(""),
  /** The other products that are sizes of it. The list replaces the whole group. */
  links: z.array(z.object({ productId: objectId, label: z.string().trim().max(100).optional().default("") }).strict()).max(20),
}).strict();

/**
 * Links separate products as sizes of one another. Every product in the group
 * keeps its own page and URL; the pages link to each other by size.
 */
export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const parsed = sizeLinksSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Validation Error", errors: parsed.error.format() }, { status: 400 });
  }
  const { productId, packLabel, links } = parsed.data;
  const linked = links.filter((link, index) =>
    link.productId !== productId && links.findIndex(other => other.productId === link.productId) === index
  );

  try {
    await connectDB();
    const product = await Product.findById(productId, "_id name slug sizeGroup");
    if (!product) return NextResponse.json({ message: "Product not found" }, { status: 404 });

    const found = await Product.countDocuments({ _id: { $in: linked.map(link => link.productId) } });
    if (found !== linked.length) {
      return NextResponse.json({ message: "One of the linked products no longer exists" }, { status: 400 });
    }

    const group = product.sizeGroup || new mongoose.Types.ObjectId().toString();
    const memberIds = [productId, ...linked.map(link => link.productId)].map(id => new mongoose.Types.ObjectId(id));
    const affected = await Product.find(
      { $or: [{ sizeGroup: group }, { _id: { $in: memberIds } }] },
      "_id name slug"
    );

    // Products taken out of the group stop linking to it.
    await Product.updateMany({ sizeGroup: group, _id: { $nin: memberIds } }, { $unset: { sizeGroup: 1 } });

    if (linked.length === 0) {
      await Product.updateOne(
        { _id: productId },
        packLabel ? { $set: { packLabel }, $unset: { sizeGroup: 1 } } : { $unset: { sizeGroup: 1, packLabel: 1 } }
      );
    } else {
      await Product.bulkWrite([
        { updateOne: { filter: { _id: productId }, update: packLabel ? { $set: { sizeGroup: group, packLabel } } : { $set: { sizeGroup: group }, $unset: { packLabel: 1 } } } },
        ...linked.map(link => ({
          updateOne: {
            filter: { _id: link.productId },
            update: link.label ? { $set: { sizeGroup: group, packLabel: link.label } } : { $set: { sizeGroup: group } },
          },
        })),
      ]);
    }

    for (const item of affected) revalidatePath(getProductPath({ name: item.name, slug: item.slug }));

    await logAudit({
      action: "product.size_links",
      summary: linked.length
        ? `Linked "${product.name}" with ${linked.length} other size${linked.length === 1 ? "" : "s"}`
        : `Removed size links from "${product.name}"`,
      entity: "Product",
      entityId: productId,
      performedBy: "admin",
      ip: getClientIp(request),
    });

    return NextResponse.json({ sizeGroup: linked.length ? group : null });
  } catch (error) {
    console.error("Error saving size links:", error);
    return NextResponse.json({ message: "Error saving size links" }, { status: 500 });
  }
}
