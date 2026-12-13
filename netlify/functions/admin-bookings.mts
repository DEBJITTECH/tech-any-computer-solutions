import { timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import type { BookingRecord } from "./bookings.mts";

const VALID_STATUSES = new Set([
  "pending",
  "confirmed",
  "in_progress",
  "ready",
  "completed",
  "cancelled",
]);

function getBookingsStore() {
  return getStore({ name: "techany-bookings", consistency: "strong" });
}

function getQuotesStore() {
  return getStore({ name: "techany-quotes", consistency: "strong" });
}

function isAuthorized(req: Request): { ok: boolean; misconfigured?: boolean } {
  const expected = Netlify.env.get("ADMIN_PIN");
  if (!expected) {
    return { ok: false, misconfigured: true };
  }
  const provided = (req.headers.get("x-admin-pin") || "").trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return { ok: false };
  return { ok: timingSafeEqual(a, b) };
}

export default async (req: Request) => {
  const auth = isAuthorized(req);
  if (auth.misconfigured) {
    return Response.json(
      { error: "ADMIN_PIN environment variable is not configured." },
      { status: 503 }
    );
  }
  if (!auth.ok) {
    return Response.json({ error: "Invalid Admin PIN." }, { status: 401 });
  }

  const bookingsStore = getBookingsStore();

  if (req.method === "GET") {
    const url = new URL(req.url);
    const statusFilter = (url.searchParams.get("status") || "all").trim();
    const search = (url.searchParams.get("q") || "").trim().toLowerCase();

    const quotesStore = getQuotesStore();
    const [{ blobs: bookingBlobs }, { blobs: quoteBlobs }] = await Promise.all([
      bookingsStore.list(),
      quotesStore.list(),
    ]);

    const [bookingItems, quoteItems] = await Promise.all([
      Promise.all(
        bookingBlobs.map((b) => bookingsStore.get(b.key, { type: "json", consistency: "strong" }))
      ),
      Promise.all(
        quoteBlobs
          .slice(-50)
          .map((q) => quotesStore.get(q.key, { type: "json", consistency: "strong" }))
      ),
    ]);

    const allBookings = (bookingItems.filter(Boolean) as BookingRecord[]).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );

    const quotes = (quoteItems.filter(Boolean) as Array<Record<string, unknown>>).sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );

    const counts = {
      total: allBookings.length,
      pending: allBookings.filter((r) => r.status === "pending").length,
      confirmed: allBookings.filter((r) => r.status === "confirmed").length,
      in_progress: allBookings.filter((r) => r.status === "in_progress").length,
      ready: allBookings.filter((r) => r.status === "ready").length,
      completed: allBookings.filter((r) => r.status === "completed").length,
      quotes: quoteBlobs.length,
    };

    const filtered = allBookings.filter((row) => {
      const matchesStatus = statusFilter === "all" || row.status === statusFilter;
      const matchesSearch =
        !search ||
        String(row.ticketId).toLowerCase().includes(search) ||
        String(row.customerName).toLowerCase().includes(search) ||
        String(row.phone).toLowerCase().includes(search) ||
        String(row.service).toLowerCase().includes(search) ||
        String(row.area).toLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    });

    return Response.json({ bookings: filtered, quotes, counts });
  }

  if (req.method === "PATCH") {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const ticketId = String(body.ticketId || "").trim().toUpperCase();
    const status = String(body.status || "").trim();
    if (!ticketId || !VALID_STATUSES.has(status)) {
      return Response.json({ error: "Valid ticketId and status are required." }, { status: 400 });
    }

    const existing = (await bookingsStore.get(ticketId, {
      type: "json",
      consistency: "strong",
    })) as BookingRecord | null;

    if (!existing) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    const updated: BookingRecord = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    await bookingsStore.setJSON(ticketId, updated);

    return Response.json({ ok: true, booking: updated });
  }

  if (req.method === "DELETE") {
    const url = new URL(req.url);
    const ticketId = (url.searchParams.get("ticketId") || "").trim().toUpperCase();
    if (!ticketId) {
      return Response.json({ error: "ticketId is required." }, { status: 400 });
    }

    const existing = await bookingsStore.get(ticketId, { type: "json", consistency: "strong" });
    if (!existing) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    await bookingsStore.delete(ticketId);
    return Response.json({ ok: true, deleted: { ticketId } });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/admin/bookings",
  method: ["GET", "PATCH", "DELETE"],
};
