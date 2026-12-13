import { timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

export interface ReviewRecord {
  id: string;
  author: string;
  locality: string;
  service: string;
  rating: number;
  comment: string;
  verifiedBooking: boolean;
  createdAt: string;
}

const STARTER_REVIEWS: ReviewRecord[] = [
  {
    id: "starter-1",
    author: "Amit Verma",
    locality: "Karandih, Jamshedpur",
    service: "SSD & RAM Upgrades",
    rating: 5,
    comment:
      "My old Dell laptop used to take almost 2 minutes to boot. After an NVMe SSD upgrade and clean Windows setup here, it boots in under 15 seconds with all my old files preserved.",
    verifiedBooking: false,
    createdAt: "2026-11-18T14:30:00.000Z",
  },
  {
    id: "starter-2",
    author: "Sneha Mahato",
    locality: "Jugsalai, Jamshedpur",
    service: "Laptop & Desktop Repair",
    rating: 5,
    comment:
      "Fast and honest diagnostics. Fixed my laptop overheating and fan noise the same evening with thermal paste service and clear pricing upfront.",
    verifiedBooking: false,
    createdAt: "2026-11-26T16:15:00.000Z",
  },
  {
    id: "starter-3",
    author: "Rohan Singh",
    locality: "Bistupur, Jamshedpur",
    service: "Data Recovery & Backup Setup",
    rating: 5,
    comment:
      "My system stopped booting before an important deadline. They recovered every project folder safely and set up an automatic backup drive.",
    verifiedBooking: false,
    createdAt: "2026-12-04T15:45:00.000Z",
  },
];

function getReviewsStore() {
  return getStore({ name: "techany-reviews", consistency: "strong" });
}

function isAuthorizedAdmin(req: Request): boolean {
  const expected = Netlify.env.get("ADMIN_PIN") || "";
  if (!expected) return false;
  const provided = (req.headers.get("x-admin-pin") || "").trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async (req: Request) => {
  const store = getReviewsStore();

  if (req.method === "GET") {
    const { blobs } = await store.list();
    let reviews: ReviewRecord[] = [];

    if (blobs.length === 0) {
      await Promise.all(STARTER_REVIEWS.map((r) => store.setJSON(r.id, r)));
      reviews = [...STARTER_REVIEWS];
    } else {
      const loaded = await Promise.all(
        blobs.map((b) => store.get(b.key, { type: "json", consistency: "strong" }))
      );
      reviews = loaded.filter(Boolean) as ReviewRecord[];
    }

    reviews.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const count = reviews.length;
    const avgRating = count
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / count).toFixed(1))
      : 5.0;

    return Response.json({ reviews, count, avgRating });
  }

  if (req.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const author = String(body.author || "").trim().slice(0, 80);
    const locality = String(body.locality || "Jamshedpur").trim().slice(0, 80);
    const service = String(body.service || "Computer Repair").trim().slice(0, 80);
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating || 5))));
    const comment = String(body.comment || "").trim().slice(0, 600);
    const ticketId = String(body.ticketId || "").trim().toUpperCase();

    if (author.length < 2) {
      return Response.json({ error: "Please enter your name (min 2 characters)." }, { status: 400 });
    }
    if (comment.length < 10) {
      return Response.json({ error: "Please write at least 10 characters in your review." }, { status: 400 });
    }

    let verifiedBooking = false;
    if (/^TA-\d{6}-\d{4}$/.test(ticketId)) {
      const bookingsStore = getStore({ name: "techany-bookings", consistency: "strong" });
      const found = await bookingsStore.get(ticketId, { type: "json" });
      if (found) verifiedBooking = true;
    }

    const id = `rev-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const record: ReviewRecord = {
      id,
      author,
      locality,
      service,
      rating,
      comment,
      verifiedBooking,
      createdAt: new Date().toISOString(),
    };

    await store.setJSON(id, record);
    return Response.json({ ok: true, review: record }, { status: 201 });
  }

  if (req.method === "DELETE") {
    if (!isAuthorizedAdmin(req)) {
      return Response.json({ error: "Invalid Admin PIN." }, { status: 401 });
    }
    const url = new URL(req.url);
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) {
      return Response.json({ error: "Review id is required." }, { status: 400 });
    }
    await store.delete(id);
    return Response.json({ ok: true, deleted: id });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: "/api/reviews",
  method: ["GET", "POST", "DELETE"],
};
