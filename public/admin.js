(() => {
  const SESSION_PIN_KEY = "techAnyAdminPin_v1";
  const qs = (sel, root = document) => root.querySelector(sel);

  let currentPin = sessionStorage.getItem(SESSION_PIN_KEY) || "";
  let cachedBookings = [];

  function showToast(msg) {
    const toast = qs("#toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function apiFetch(path, options = {}) {
    const headers = {
      ...(options.headers || {}),
      "x-admin-pin": currentPin,
    };
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function renderBookings(rows) {
    const container = qs("#admin-bookings-list");
    if (!container) return;

    if (!rows.length) {
      container.innerHTML = `<div class="glass-card admin-empty">No bookings match the current filter.</div>`;
      return;
    }

    container.innerHTML = rows
      .map((b) => {
        const waMsg = `Hi ${b.customerName}, update from Tech Any Computer Solutions for your ${b.device} (${b.service}, Ticket ${b.ticketId}): Current status is ${String(b.status).replace("_", " ").toUpperCase()}.`;
        const waHref = `https://wa.me/91${String(b.phone).replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(waMsg)}`;
        const created = b.createdAt ? new Date(b.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
        return `
          <article class="glass-card admin-booking-card">
            <div class="admin-booking-head">
              <div>
                <span class="mono text-amber">${escapeHtml(b.ticketId)}</span>
                <h3>${escapeHtml(b.customerName)} — <a href="tel:+91${escapeHtml(b.phone)}" class="mono text-cyan">${escapeHtml(b.phone)}</a></h3>
              </div>
              <span class="status-tag status-${escapeHtml(b.status)} mono">${escapeHtml(b.status.replace("_", " ").toUpperCase())}</span>
            </div>
            <div class="admin-booking-meta">
              <span><strong>Service:</strong> ${escapeHtml(b.service)} (${escapeHtml(b.device)})</span>
              <span><strong>Area:</strong> ${escapeHtml(b.area)}</span>
              <span><strong>Slot:</strong> ${escapeHtml(b.preferredDate)} • ${escapeHtml(b.timeSlot)}</span>
              <span><strong>Mode:</strong> ${escapeHtml(b.mode)}</span>
              ${b.estimatedQuote ? `<span><strong>Quote:</strong> ${escapeHtml(b.estimatedQuote)}</span>` : ""}
              <span><strong>Created:</strong> ${escapeHtml(created)}</span>
            </div>
            ${b.notes ? `<p class="admin-booking-notes"><strong>Notes:</strong> ${escapeHtml(b.notes)}</p>` : ""}
            <div class="admin-booking-actions">
              <select class="admin-status-select" data-ticket="${escapeHtml(b.ticketId)}" aria-label="Update status for ${escapeHtml(b.ticketId)}">
                ${["pending", "confirmed", "in_progress", "ready", "completed", "cancelled"]
                  .map((s) => `<option value="${s}" ${b.status === s ? "selected" : ""}>${s.replace("_", " ").toUpperCase()}</option>`)
                  .join("")}
              </select>
              <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">WhatsApp Customer</a>
              <button type="button" class="btn btn-secondary btn-sm admin-delete-btn" data-ticket="${escapeHtml(b.ticketId)}">Delete</button>
            </div>
          </article>`;
      })
      .join("");

    container.querySelectorAll(".admin-status-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const ticketId = sel.dataset.ticket;
        const status = sel.value;
        try {
          await apiFetch("/api/admin/bookings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ticketId, status }),
          });
          showToast(`Updated ${ticketId} to ${status.toUpperCase()}`);
          await loadDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    container.querySelectorAll(".admin-delete-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ticketId = btn.dataset.ticket;
        try {
          await apiFetch(`/api/admin/bookings?ticketId=${encodeURIComponent(ticketId)}`, {
            method: "DELETE",
          });
          showToast(`Deleted ${ticketId}`);
          await loadDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function renderQuotes(quotes) {
    const el = qs("#admin-quotes-list");
    if (!el) return;
    if (!quotes.length) {
      el.innerHTML = `<p class="empty-history">No estimator quotes logged yet.</p>`;
      return;
    }
    el.innerHTML = quotes
      .slice(0, 15)
      .map((q) => {
        let services = [];
        try {
          services = JSON.parse(q.servicesJson || "[]");
        } catch {
          services = [];
        }
        const dt = q.createdAt ? new Date(q.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "";
        return `
          <div class="admin-quote-row">
            <span><strong>${escapeHtml(q.device)}</strong> — ${escapeHtml(services.join(", "))}</span>
            <span class="mono text-cyan">₹${Number(q.estMinInr).toLocaleString("en-IN")}–₹${Number(q.estMaxInr).toLocaleString("en-IN")} • ~${q.estHours}h (+${q.speedGainPct}%)</span>
            <span class="mono" style="color:var(--text-muted)">${escapeHtml(dt)}</span>
          </div>`;
      })
      .join("");
  }

  function renderReviews(reviews) {
    const el = qs("#admin-reviews-list");
    if (!el) return;
    if (!reviews.length) {
      el.innerHTML = `<p class="empty-history">No customer reviews yet.</p>`;
      return;
    }
    el.innerHTML = reviews
      .map(
        (r) => `
        <div class="admin-quote-row">
          <div>
            <strong>${escapeHtml(r.author)}</strong> (${escapeHtml(r.locality)}) — <span class="text-amber">${"★".repeat(Number(r.rating || 5))}</span>
            <div style="color:var(--text-muted)">${escapeHtml(r.comment)}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm admin-del-rev-btn" data-id="${escapeHtml(r.id)}">Delete</button>
        </div>`
      )
      .join("");

    el.querySelectorAll(".admin-del-rev-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/reviews?id=${encodeURIComponent(btn.dataset.id)}`, {
            method: "DELETE",
          });
          showToast("Review deleted");
          await loadDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  async function loadDashboard() {
    const status = qs("#admin-status-filter")?.value || "all";
    const q = qs("#admin-search")?.value || "";
    const [data, revData] = await Promise.all([
      apiFetch(`/api/admin/bookings?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`),
      fetch("/api/reviews").then((r) => r.json()).catch(() => ({ reviews: [] })),
    ]);

    cachedBookings = data.bookings || [];
    qs("#adm-total").textContent = String(data.counts?.total ?? 0);
    qs("#adm-pending").textContent = String(data.counts?.pending ?? 0);
    qs("#adm-active").textContent = String(
      (data.counts?.confirmed ?? 0) + (data.counts?.in_progress ?? 0) + (data.counts?.ready ?? 0)
    );
    qs("#adm-completed").textContent = `${data.counts?.completed ?? 0} / ${data.counts?.quotes ?? 0}`;

    renderBookings(cachedBookings);
    renderQuotes(data.quotes || []);
    renderReviews(revData.reviews || []);
  }

  function exportCsv() {
    if (!cachedBookings.length) {
      showToast("No bookings to export.");
      return;
    }
    const headers = [
      "ticketId",
      "customerName",
      "phone",
      "area",
      "device",
      "service",
      "mode",
      "preferredDate",
      "timeSlot",
      "status",
      "estimatedQuote",
      "notes",
      "createdAt",
    ];
    const csvRows = [
      headers.join(","),
      ...cachedBookings.map((b) =>
        headers.map((h) => `"${String(b[h] ?? "").replaceAll('"', '""')}"`).join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tech-any-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function tryUnlock(pin) {
    currentPin = pin;
    const errEl = qs("#admin-login-error");
    if (errEl) errEl.textContent = "";
    try {
      await loadDashboard();
      sessionStorage.setItem(SESSION_PIN_KEY, pin);
      qs("#admin-login-section").hidden = true;
      qs("#admin-dashboard").hidden = false;
      qs("#admin-logout-btn").hidden = false;
    } catch (err) {
      currentPin = "";
      sessionStorage.removeItem(SESSION_PIN_KEY);
      if (errEl) errEl.textContent = err.message;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    qs("#admin-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const pin = qs("#admin-pin-input")?.value.trim() || "";
      if (pin) tryUnlock(pin);
    });

    qs("#admin-refresh-btn")?.addEventListener("click", () => loadDashboard().catch((e) => showToast(e.message)));
    qs("#admin-status-filter")?.addEventListener("change", () => loadDashboard().catch((e) => showToast(e.message)));
    qs("#admin-search")?.addEventListener("input", () => loadDashboard().catch((e) => showToast(e.message)));
    qs("#admin-export-btn")?.addEventListener("click", exportCsv);

    qs("#admin-logout-btn")?.addEventListener("click", () => {
      currentPin = "";
      sessionStorage.removeItem(SESSION_PIN_KEY);
      qs("#admin-dashboard").hidden = true;
      qs("#admin-login-section").hidden = false;
      qs("#admin-logout-btn").hidden = true;
    });

    if (currentPin) {
      tryUnlock(currentPin);
    }
  });
})();
