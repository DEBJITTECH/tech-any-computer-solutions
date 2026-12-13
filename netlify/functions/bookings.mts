import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

export interface BookingRecord {
  ticketId: string;
  customerName: string;
  phone: string;
  area: string;
  device: string;
  service: string;
  mode: string;
  preferredDate: string;
  timeSlot: string;
  notes: string;
  estimatedQuote: string;
  status: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

function getBookingsStore() {
  return getStore({ name: "techany-bookings", consistency: "strong" });
}

function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length > 10 && digits.startsWith("91") ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

function generateTicketId(dateStr: string): string {
  const compactDate = dateStr.replace(/-/g, "").slice(2, 8) || "260101";
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TA-${compactDate}-${rand}`;
}

export default async (req: Request) => {
  const store = getBookingsStore();

  if (req.method === "GET") {
    const url = new URL(req.url);
    const ticket = (url.searchParams.get("ticket") || "").trim().toUpperCase();
    const phoneRaw = (url.searchParams.get("phone") || "").trim();
    const phoneDigits = phoneRaw.replace(/\D/g, "");

    if (!ticket || phoneDigits.length < 4) {
      return Response.json(
        { error: "Provide both ticket ID and phone number (or last 4 digits)." },
        { status: 400 }
      );
    }

    const record = (await store.get(ticket, {
      type: "json",
      consistency: "strong",
    })) as BookingRecord | null;

    const last4 = phoneDigits.slice(-4);
    if (!record || !record.phone.endsWith(last4)) {
      return Response.json(
        { error: "No booking found matching that Ticket ID and phone number." },
        { status: 404 }
      );
    }

    return Response.json({
      booking: {
        ticketId: record.ticketId,
        customerName: record.customerName,
        area: record.area,
        device: record.device,
        service: record.service,
        mode: record.mode,
        preferredDate: record.preferredDate,
        timeSlot: record.timeSlot,
        estimatedQuote: record.estimatedQuote,
        status: record.status,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      },
    });
  }

  if (req.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const customerName = String(body.name || "").trim();
    const phone = normalizeIndianPhone(String(body.phone || ""));
    const area = String(body.area || "").trim();
    const device = String(body.device || "").trim();
    const service = String(body.service || "").trim();
    const mode = String(body.mode || "").trim();
    const preferredDate = String(body.preferredDate || "").trim();
    const timeSlot = String(body.timeSlot || "").trim();
    const notes = String(body.notes || "").trim().slice(0, 1000);
    const estimatedQuote = String(body.estimatedQuote || "").trim().slice(0, 120);
    const source = String(body.source || "website").trim().slice(0, 40);

    if (customerName.length < 2) {
      return Response.json({ error: "Full name is required (min 2 characters)." }, { status: 400 });
    }
    if (!phone) {
      return Response.json({ error: "Valid 10-digit Indian mobile number is required." }, { status: 400 });
    }
    if (!area || !device || !service || !mode || !preferredDate || !timeSlot) {
      return Response.json({ error: "All required booking fields must be provided." }, { status: 400 });
    }

    const requestedTicket = String(body.ticketId || "").trim().toUpperCase();
    let ticketId = /^TA-\d{6}-\d{4}$/.test(requestedTicket)
      ? requestedTicket
      : generateTicketId(preferredDate);

    const now = new Date().toISOString();
    const record: BookingRecord = {
      ticketId,
      customerName,
      phone,
      area,
      device,
      service,
      mode,
      preferredDate,
      timeSlot,
      notes,
      estimatedQuote,
      status: "pending",
      source,
      createdAt: now,
      updatedAt: now,
    };

    const firstWrite = await store.setJSON(ticketId, record, { onlyIfNew: true });
    if (!firstWrite.modified) {
      ticketId = generateTicketId(preferredDate);
      record.ticketId = ticketId;
      await store.setJSON(ticketId, record);
    }

    return Response.json({ ok: true, booking: record }, { status: 201 });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/bookings",
  method: ["GET", "POST"],
};
