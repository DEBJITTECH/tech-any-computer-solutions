import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

function getQuotesStore() {
  return getStore({ name: "techany-quotes", consistency: "strong" });
}

function getBookingsStore() {
  return getStore({ name: "techany-bookings", consistency: "strong" });
}

export default async (req: Request) => {
  if (req.method === "GET") {
    const bookingsStore = getBookingsStore();
    const quotesStore = getQuotesStore();

    const [{ blobs: bookingBlobs }, { blobs: quoteBlobs }] = await Promise.all([
      bookingsStore.list(),
      quotesStore.list(),
    ]);

    const bookingEntries = await Promise.all(
      bookingBlobs.slice(0, 100).map((b) => bookingsStore.get(b.key, { type: "json" }))
    );

    let completedBookings = 0;
    let activeBookings = 0;
    for (const item of bookingEntries) {
      const rec = item as { status?: string } | null;
      if (!rec) continue;
      if (rec.status === "completed") completedBookings += 1;
      else if (rec.status && rec.status !== "cancelled") activeBookings += 1;
    }

    return Response.json({
      totalBookings: bookingBlobs.length,
      completedBookings,
      activeBookings,
      totalQuotes: quoteBlobs.length,
    });
  }

  if (req.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const device = String(body.device || "Laptop").trim().slice(0, 60);
    const services = Array.isArray(body.services)
      ? body.services.map((s) => String(s)).slice(0, 12)
      : [];
    const estMinInr = Math.max(0, Math.round(Number(body.estMinInr || 0)));
    const estMaxInr = Math.max(estMinInr, Math.round(Number(body.estMaxInr || 0)));
    const estHours = Math.max(0, Math.round(Number(body.estHours || 0)));
    const speedGainPct = Math.max(0, Math.min(100, Math.round(Number(body.speedGainPct || 0))));
    const createdAt = new Date().toISOString();
    const key = `${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const quotesStore = getQuotesStore();
    await quotesStore.setJSON(key, {
      id: key,
      device,
      servicesJson: JSON.stringify(services),
      estMinInr,
      estMaxInr,
      estHours,
      speedGainPct,
      createdAt,
    });

    return Response.json({ ok: true, lead: { id: key, createdAt } }, { status: 201 });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/leads",
  method: ["GET", "POST"],
};
