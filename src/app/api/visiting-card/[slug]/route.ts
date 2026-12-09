import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Settings, { type StaffVisitingCard } from "@/models/Settings";
import { createVisitingCard } from "../visiting-card";

export const dynamic = "force-dynamic";

const previewAgent =
  /facebookexternalhit|facebot|meta-externalagent|WhatsApp|LinkedInBot|Twitterbot|Slackbot|Discordbot|TelegramBot|SkypeUriPreview|TeamsPreview/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const normalizedSlug = slug.trim().toLowerCase();

  let staff: StaffVisitingCard | undefined;

  if (normalizedSlug === "rupesh-anand" || normalizedSlug === "md") {
    staff = {
      slug: normalizedSlug,
      name: "Rupesh Anand",
      title: "Managing Director",
      phone: "+91 7909071165",
      email: "astermedicinespvtltd@gmail.com",
    };
  } else {
    await connectDB();
    const settings = await Settings.findOne().lean<{ staffCards?: StaffVisitingCard[] }>();
    staff = settings?.staffCards?.find(
      (item) => item.slug.toLowerCase() === normalizedSlug
    );
  }

  if (!staff) {
    return NextResponse.json(
      { message: `Visiting card "${normalizedSlug}" not found` },
      { status: 404 }
    );
  }

  const headers = { Vary: "User-Agent", "Cache-Control": "private, no-store" };
  const pageUrl = `https://astermedicines.com/vc/${normalizedSlug}`;
  const ogImage = "https://astermedicines.com/visiting-card-og.png";
  const cardTitle = `${staff.name} | Aster Medicines`;
  const cardDesc = `Download the visiting card for ${staff.name}, ${staff.title} at Aster Medicines Private Limited.`;

  if (previewAgent.test(request.headers.get("user-agent") ?? "")) {
    const previewHtml = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<title>${escapeHtml(cardTitle)}</title>
<meta property="og:type" content="website">
<meta property="og:url" content="${escapeHtml(pageUrl)}">
<meta property="og:title" content="${escapeHtml(cardTitle)}">
<meta property="og:description" content="${escapeHtml(cardDesc)}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ogImage}">
</head><body><a href="${escapeHtml(pageUrl)}">Download the visiting card</a></body></html>`;

    return new Response(previewHtml, {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const safeFileName = staff.name.replace(/[^a-zA-Z0-9]+/g, "_");
  const buffer = createVisitingCard({
    name: staff.name,
    title: staff.title,
    department: staff.department,
    phone: staff.phone,
    email: staff.email,
    office: staff.office,
  });

  return new Response(buffer, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Aster_Medicines_${safeFileName}_VC.pdf"`,
    },
  });
}
