import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";

const db = getDatabase();

export default async (req: Request) => {
  if (req.method === "GET") {
    const [bookingStats] = await db.sql`
      SELECT
        COUNT(*)::int AS "totalBookings",
        COUNT(*) FILTER (WHERE status = 'completed')::int AS "completedBookings",
        COUNT(*) FILTER (WHERE status IN ('pending', 'confirmed', 'in_progress', 'ready'))::int AS "activeBookings"
      FROM bookings
    `;
    const [quoteStats] = await db.sql`
      SELECT COUNT(*)::int AS "totalQuotes" FROM quote_logs
    `;

    return Response.json({
      totalBookings: Number(bookingStats?.totalBookings || 0),
      completedBookings: Number(bookingStats?.completedBookings || 0),
      activeBookings: Number(bookingStats?.activeBookings || 0),
      totalQuotes: Number(quoteStats?.totalQuotes || 0),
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

    const [logged] = await db.sql`
      INSERT INTO quote_logs (
        device,
        services_json,
        est_min_inr,
        est_max_inr,
        est_hours,
        speed_gain_pct
      ) VALUES (
        ${device},
        ${JSON.stringify(services)},
        ${estMinInr},
        ${estMaxInr},
        ${estHours},
        ${speedGainPct}
      )
      RETURNING id, created_at AS "createdAt"
    `;

    return Response.json({ ok: true, lead: logged }, { status: 201 });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/leads",
  method: ["GET", "POST"],
};
