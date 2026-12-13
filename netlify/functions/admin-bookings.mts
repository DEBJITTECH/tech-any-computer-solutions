import { timingSafeEqual } from "node:crypto";
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";

const db = getDatabase();

const VALID_STATUSES = new Set([
  "pending",
  "confirmed",
  "in_progress",
  "ready",
  "completed",
  "cancelled",
]);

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

  if (req.method === "GET") {
    const url = new URL(req.url);
    const statusFilter = (url.searchParams.get("status") || "all").trim();
    const search = (url.searchParams.get("q") || "").trim().toLowerCase();

    const allBookings = await db.sql`
      SELECT
        id,
        ticket_id AS "ticketId",
        customer_name AS "customerName",
        phone,
        area,
        device,
        service,
        mode,
        preferred_date AS "preferredDate",
        time_slot AS "timeSlot",
        notes,
        estimated_quote AS "estimatedQuote",
        status,
        source,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM bookings
      ORDER BY created_at DESC
      LIMIT 200
    `;

    const quotes = await db.sql`
      SELECT
        id,
        device,
        services_json AS "servicesJson",
        est_min_inr AS "estMinInr",
        est_max_inr AS "estMaxInr",
        est_hours AS "estHours",
        speed_gain_pct AS "speedGainPct",
        created_at AS "createdAt"
      FROM quote_logs
      ORDER BY created_at DESC
      LIMIT 50
    `;

    const counts = {
      total: allBookings.length,
      pending: allBookings.filter((r) => r.status === "pending").length,
      confirmed: allBookings.filter((r) => r.status === "confirmed").length,
      in_progress: allBookings.filter((r) => r.status === "in_progress").length,
      ready: allBookings.filter((r) => r.status === "ready").length,
      completed: allBookings.filter((r) => r.status === "completed").length,
      quotes: quotes.length,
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

    const updated = await db.sql`
      UPDATE bookings
      SET status = ${status}, updated_at = NOW()
      WHERE UPPER(ticket_id) = ${ticketId}
      RETURNING
        ticket_id AS "ticketId",
        status,
        updated_at AS "updatedAt"
    `;

    if (!updated.length) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    return Response.json({ ok: true, booking: updated[0] });
  }

  if (req.method === "DELETE") {
    const url = new URL(req.url);
    const ticketId = (url.searchParams.get("ticketId") || "").trim().toUpperCase();
    if (!ticketId) {
      return Response.json({ error: "ticketId is required." }, { status: 400 });
    }

    const deleted = await db.sql`
      DELETE FROM bookings
      WHERE UPPER(ticket_id) = ${ticketId}
      RETURNING ticket_id AS "ticketId"
    `;

    if (!deleted.length) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    return Response.json({ ok: true, deleted: deleted[0] });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/admin/bookings",
  method: ["GET", "PATCH", "DELETE"],
};
