(() => {
  const WHATSAPP_NUMBER = "917781955847";
  const STORAGE_BOOKINGS_KEY = "techAnyBookings_v1";
  const STORAGE_THEME_KEY = "techAnyTheme_v1";

  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function showToast(message) {
    const toast = qs("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.hidden = true;
    }, 3400);
  }

  function buildWhatsAppUrl(message) {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  // 1. Live IST Business Hours Status
  function updateLiveStatus() {
    const dot = qs("#live-status-dot");
    const text = qs("#live-status-text");
    if (!dot || !text) return;

    const now = new Date();
    const istParts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(now);

    const partMap = Object.fromEntries(istParts.map((p) => [p.type, p.value]));
    const weekday = partMap.weekday;
    const hour = Number(partMap.hour);
    const minute = Number(partMap.minute);
    const totalMins = hour * 60 + minute;

    const isSunday = weekday === "Sun";
    const openMins = 18 * 60; // 6:00 PM
    const closeMins = 22 * 60; // 10:00 PM
    const isOpen = !isSunday && totalMins >= openMins && totalMins < closeMins;

    if (isOpen) {
      dot.classList.add("is-open");
      text.textContent = "Open Now (IST) • Until 10:00 PM — WhatsApp Active";
    } else {
      dot.classList.remove("is-open");
      const nextOpen = isSunday
        ? "Opens Mon 6:00 PM IST"
        : totalMins < openMins
          ? "Opens Today 6:00 PM IST"
          : weekday === "Sat"
            ? "Opens Mon 6:00 PM IST"
            : "Opens Tomorrow 6:00 PM IST";
      text.textContent = `Closed • ${nextOpen} (Online & WhatsApp Booking Open)`;
    }
  }

  // 2. Theme Toggle
  function initTheme() {
    const html = document.documentElement;
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === "light" || saved === "dark") {
      html.setAttribute("data-theme", saved);
    }

    const btn = qs("#theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const current = html.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      localStorage.setItem(STORAGE_THEME_KEY, next);
      showToast(`Switched to ${next === "dark" ? "Dark Tech" : "Clean Light"} mode`);
    });
  }

  // 3. Mobile Navigation Drawer
  function initMobileMenu() {
    const btn = qs("#mobile-menu-btn");
    const drawer = qs("#mobile-drawer");
    if (!btn || !drawer) return;

    const toggle = (forceOpen) => {
      const isOpen = typeof forceOpen === "boolean" ? forceOpen : drawer.hidden;
      drawer.hidden = !isOpen;
      btn.setAttribute("aria-expanded", String(isOpen));
    };

    btn.addEventListener("click", () => toggle());
    qsa(".mobile-nav-link, .mobile-cta-close", drawer).forEach((link) => {
      link.addEventListener("click", () => toggle(false));
    });
  }

  // 4. Animated KPI Counters
  function initKpiCounters() {
    const counters = qsa(".kpi-number[data-target]");
    if (!counters.length) return;

    const animate = (el) => {
      if (el.dataset.animated === "true") return;
      el.dataset.animated = "true";
      const target = parseFloat(el.dataset.target || "0");
      const decimals = Number(el.dataset.decimals || "0");
      const suffix = el.dataset.suffix || "";
      const duration = 900;
      const start = performance.now();

      const frame = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;
        const formatted = decimals > 0
          ? current.toFixed(decimals)
          : Math.round(current).toLocaleString("en-IN");
        el.textContent = `${formatted}${suffix}`;
        if (progress < 1) {
          requestAnimationFrame(frame);
        } else {
          const finalVal = decimals > 0
            ? target.toFixed(decimals)
            : Math.round(target).toLocaleString("en-IN");
          el.textContent = `${finalVal}${suffix}`;
        }
      };
      requestAnimationFrame(frame);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animate(entry.target);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.2 }
      );
      counters.forEach((c) => observer.observe(c));
    } else {
      counters.forEach(animate);
    }
  }

  // 5. Interactive Service & KPI Estimator
  function initEstimator() {
    const deviceBtns = qsa(".device-pills .pill-btn");
    const checkboxes = qsa('#estimator-checklist input[type="checkbox"]');
    const deviceLabel = qs("#est-device-label");
    const costEl = qs("#est-cost");
    const timeEl = qs("#est-time");
    const speedPctEl = qs("#est-speed-pct");
    const speedBar = qs("#est-speed-bar");
    const bootLabel = qs("#est-boot-label");
    const bootBar = qs("#est-boot-bar");
    const bootAfter = qs("#est-boot-after");
    const summaryEl = qs("#est-selected-summary");
    const waBtn = qs("#est-whatsapp-btn");
    const applyBtn = qs("#apply-estimate-btn");

    let selectedDevice = "Laptop";
    let deviceMultiplier = 1;

    let currentState = { selectedDevice: "Laptop", names: [], minTotal: 0, maxTotal: 0, hoursTotal: 0, cappedSpeed: 0 };

    function logEstimatorLead(state) {
      if (!state.names.length) return;
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          device: state.selectedDevice,
          services: state.names,
          estMinInr: state.minTotal,
          estMaxInr: state.maxTotal,
          estHours: state.hoursTotal,
          speedGainPct: state.cappedSpeed,
        }),
      }).catch(() => {});
    }

    function recalc() {
      const checked = checkboxes.filter((cb) => cb.checked);
      let minTotal = 0;
      let maxTotal = 0;
      let hoursTotal = 0;
      let speedGain = 0;
      let bootReduction = 0;
      const names = [];

      checked.forEach((cb) => {
        minTotal += Number(cb.dataset.min || 0);
        maxTotal += Number(cb.dataset.max || 0);
        hoursTotal += Number(cb.dataset.hours || 0);
        speedGain += Number(cb.dataset.speed || 0);
        bootReduction += Number(cb.dataset.boot || 0);
        names.push(cb.value);
      });

      minTotal = Math.round((minTotal * deviceMultiplier) / 10) * 10;
      maxTotal = Math.round((maxTotal * deviceMultiplier) / 10) * 10;
      const cappedSpeed = Math.min(98, speedGain);
      const oldBoot = 95;
      const newBoot = Math.max(11, Math.round(oldBoot * (1 - Math.min(88, bootReduction) / 100)));

      if (deviceLabel) deviceLabel.textContent = selectedDevice;
      if (costEl) {
        costEl.textContent = checked.length
          ? `₹${minTotal.toLocaleString("en-IN")} – ₹${maxTotal.toLocaleString("en-IN")}`
          : "₹0 (Select 1+)";
      }
      if (timeEl) timeEl.textContent = checked.length ? `~${hoursTotal} hrs` : "—";
      if (speedPctEl) speedPctEl.textContent = `+${cappedSpeed}%`;
      if (speedBar) speedBar.style.width = `${Math.max(6, cappedSpeed)}%`;

      if (bootLabel) bootLabel.textContent = `${oldBoot}s → ${newBoot}s`;
      if (bootAfter) bootAfter.textContent = `${newBoot}s`;
      if (bootBar) bootBar.style.width = `${Math.max(10, Math.round((newBoot / oldBoot) * 100))}%`;

      if (summaryEl) {
        summaryEl.textContent = names.length
          ? `Selected: ${names.join(", ")}`
          : "Select one or more services on the left to compute a live quote.";
      }

      if (waBtn) {
        const waMsg = names.length
          ? `Hi Tech Any Computer Solutions, I ran your website KPI estimator for my ${selectedDevice}:\n• Services: ${names.join(", ")}\n• Est. Budget: ₹${minTotal.toLocaleString("en-IN")} – ₹${maxTotal.toLocaleString("en-IN")}\n• Est. Turnaround: ~${hoursTotal} hrs\nPlease confirm availability.`
          : `Hi Tech Any Computer Solutions, I need a service quote for my ${selectedDevice}.`;
        waBtn.href = buildWhatsAppUrl(waMsg);
      }

      currentState = { selectedDevice, names, minTotal, maxTotal, hoursTotal, cappedSpeed };
      return currentState;
    }

    waBtn?.addEventListener("click", () => logEstimatorLead(currentState));

    deviceBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        deviceBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedDevice = btn.dataset.device || "Laptop";
        deviceMultiplier = Number(btn.dataset.multiplier || "1");
        recalc();
      });
    });

    checkboxes.forEach((cb) => cb.addEventListener("change", recalc));

    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        const state = recalc();
        const deviceSelect = qs("#cust-device");
        const serviceSelect = qs("#cust-service");
        const notesField = qs("#cust-notes");
        if (deviceSelect) deviceSelect.value = state.selectedDevice;
        if (serviceSelect && state.names.length) {
          const first = state.names[0];
          if (first.includes("SSD") || first.includes("RAM")) {
            serviceSelect.value = "SSD & RAM Upgrades";
          } else if (first.includes("Windows")) {
            serviceSelect.value = "OS Installation & Software Troubleshooting";
          } else if (first.includes("Virus")) {
            serviceSelect.value = "Virus & Malware Removal";
          } else if (first.includes("Data")) {
            serviceSelect.value = "Data Recovery & Backup Setup";
          } else if (first.includes("Remote")) {
            serviceSelect.value = "Remote IT Support";
          } else {
            serviceSelect.value = "Laptop & Desktop Repair";
          }
        }
        if (notesField && state.names.length) {
          const quoteSummary = `₹${state.minTotal.toLocaleString("en-IN")}–₹${state.maxTotal.toLocaleString("en-IN")} (~${state.hoursTotal} hrs)`;
          notesField.value = `KPI Estimate (${state.selectedDevice}): ${state.names.join(", ")} | Est: ${quoteSummary}`;
          const hiddenQuote = qs("#hidden-estimated-quote");
          if (hiddenQuote) hiddenQuote.value = quoteSummary;
        }
        logEstimatorLead(state);
        qs("#booking")?.scrollIntoView({ behavior: "smooth" });
        showToast("Estimator configuration copied into the Booking Form!");
      });
    }

    recalc();
  }

  // 6. Services Category Filter & Select-to-Book
  function initServices() {
    const filterBtns = qsa(".filter-btn");
    const cards = qsa("#services-grid .service-card");

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const filter = btn.dataset.filter;
        cards.forEach((card) => {
          const show = filter === "all" || card.dataset.category === filter;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });

    qsa(".btn-select-service").forEach((btn) => {
      btn.addEventListener("click", () => {
        const svc = btn.dataset.service;
        const serviceSelect = qs("#cust-service");
        if (serviceSelect && svc) {
          serviceSelect.value = svc;
        }
        qs("#booking")?.scrollIntoView({ behavior: "smooth" });
        showToast(`Selected "${svc}" in the Booking Form`);
      });
    });
  }

  // 7. Service Area Coverage Checker
  function initCoverageChecker() {
    const chips = qsa(".area-chip");
    const nameEl = qs("#area-name");
    const modeEl = qs("#area-mode");
    const etaEl = qs("#area-eta");

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        if (nameEl) nameEl.textContent = chip.dataset.area || "";
        if (modeEl) modeEl.textContent = chip.dataset.mode || "";
        if (etaEl) etaEl.textContent = chip.dataset.eta || "";
      });
    });
  }

  // 8. Booking Form (Netlify Forms + LocalStorage Ticket + WhatsApp Handoff)
  function initBookingForm() {
    const form = qs("#booking-form");
    if (!form) return;

    const dateInput = qs("#cust-date");
    const todayIso = new Date().toISOString().split("T")[0];
    if (dateInput) {
      dateInput.min = todayIso;
      if (!dateInput.value) dateInput.value = todayIso;
    }

    const confirmationCard = qs("#booking-confirmation-card");
    const confirmedTicketId = qs("#confirmed-ticket-id");
    const confirmedSummary = qs("#confirmed-summary");
    const confirmedWaLink = qs("#confirmed-whatsapp-link");
    const copyBtn = qs("#copy-ticket-btn");
    const statusNote = qs("#form-status-note");
    const savedList = qs("#saved-bookings-list");
    const clearBtn = qs("#clear-bookings-btn");
    const directWaBtn = qs("#direct-whatsapp-booking-btn");

    let latestTicketText = "";

    function loadBookings() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_BOOKINGS_KEY) || "[]");
      } catch {
        return [];
      }
    }

    function renderBookings() {
      if (!savedList) return;
      const items = loadBookings();
      if (!items.length) {
        savedList.innerHTML = `<p class="empty-history">No bookings yet. Submit the form to generate a ticket.</p>`;
        return;
      }
      savedList.innerHTML = items
        .slice(0, 4)
        .map(
          (b) => `
          <div class="saved-booking-item">
            <div class="saved-booking-top">
              <span class="mono text-amber">${b.ticketId}</span>
              <span>${b.date}</span>
            </div>
            <div>${b.service} • ${b.device}</div>
            <div style="color:var(--text-muted)">${b.area} (${b.slot})</div>
          </div>`
        )
        .join("");
    }

    function validateForm() {
      let valid = true;
      const nameEl = qs("#cust-name");
      const phoneEl = qs("#cust-phone");
      const errName = qs("#err-name");
      const errPhone = qs("#err-phone");
      const errDate = qs("#err-date");

      if (errName) errName.textContent = "";
      if (errPhone) errPhone.textContent = "";
      if (errDate) errDate.textContent = "";

      const nameVal = (nameEl?.value || "").trim();
      if (nameVal.length < 2) {
        if (errName) errName.textContent = "Please enter your full name (min 2 characters).";
        valid = false;
      }

      const rawPhone = (phoneEl?.value || "").replace(/\D/g, "");
      const clean10 = rawPhone.length > 10 && rawPhone.startsWith("91") ? rawPhone.slice(-10) : rawPhone;
      if (!/^[6-9]\d{9}$/.test(clean10)) {
        if (errPhone) errPhone.textContent = "Enter a valid 10-digit Indian mobile number.";
        valid = false;
      }

      if (dateInput && (!dateInput.value || dateInput.value < todayIso)) {
        if (errDate) errDate.textContent = "Select today or a future date.";
        valid = false;
      }

      return valid;
    }

    function collectData() {
      const rand = Math.floor(1000 + Math.random() * 9000);
      const ticketId = `TA-${todayIso.replace(/-/g, "").slice(2)}-${rand}`;
      return {
        ticketId,
        name: qs("#cust-name")?.value.trim() || "",
        phone: qs("#cust-phone")?.value.trim() || "",
        area: qs("#cust-area")?.value || "",
        device: qs("#cust-device")?.value || "",
        service: qs("#cust-service")?.value || "",
        mode: qs("#cust-mode")?.value || "",
        date: qs("#cust-date")?.value || todayIso,
        slot: qs("#cust-slot")?.value || "",
        notes: qs("#cust-notes")?.value.trim() || "None",
      };
    }

    function formatWhatsAppTicket(d) {
      return (
        `Hello Tech Any Computer Solutions! New Service Booking:\n` +
        `• Ticket: ${d.ticketId}\n` +
        `• Name: ${d.name}\n` +
        `• Phone: ${d.phone}\n` +
        `• Area: ${d.area}\n` +
        `• Device: ${d.device}\n` +
        `• Service: ${d.service}\n` +
        `• Mode: ${d.mode}\n` +
        `• Preferred Slot: ${d.date} (${d.slot})\n` +
        `• Notes: ${d.notes}`
      );
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateForm()) {
        showToast("Please check the highlighted booking fields.");
        return;
      }

      const data = collectData();
      const hiddenTicket = qs("#hidden-ticket-id");
      if (hiddenTicket) hiddenTicket.value = data.ticketId;

      const submitBtn = qs("#submit-booking-btn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving to Database…";
      }

      const estimatedQuote = qs("#hidden-estimated-quote")?.value || "";
      let dbSaved = false;
      let savedTicketId = data.ticketId;

      try {
        const apiRes = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ticketId: data.ticketId,
            name: data.name,
            phone: data.phone,
            area: data.area,
            device: data.device,
            service: data.service,
            mode: data.mode,
            preferredDate: data.date,
            timeSlot: data.slot,
            notes: data.notes,
            estimatedQuote,
            source: "website",
          }),
        });
        if (apiRes.ok) {
          const payload = await apiRes.json();
          if (payload?.booking?.ticketId) {
            savedTicketId = payload.booking.ticketId;
            data.ticketId = savedTicketId;
          }
          dbSaved = true;
        }
      } catch {
        dbSaved = false;
      }

      if (window.location.hostname.endsWith("netlify.app")) {
        const formBody = new URLSearchParams(new FormData(form)).toString();
        fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: formBody,
        }).catch(() => {});
      }

      const existing = loadBookings();
      existing.unshift(data);
      localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(existing.slice(0, 10)));
      renderBookings();

      latestTicketText = formatWhatsAppTicket(data);
      if (confirmedTicketId) confirmedTicketId.textContent = data.ticketId;
      if (confirmedSummary) {
        confirmedSummary.textContent = `${data.name} (${data.phone}) • ${data.service} for ${data.device} in ${data.area} on ${data.date} (${data.slot}).`;
      }
      if (confirmedWaLink) confirmedWaLink.href = buildWhatsAppUrl(latestTicketText);
      if (confirmationCard) confirmationCard.hidden = false;

      const trackerTicketInput = qs("#tracker-ticket");
      const trackerPhoneInput = qs("#tracker-phone");
      if (trackerTicketInput) trackerTicketInput.value = data.ticketId;
      if (trackerPhoneInput) trackerPhoneInput.value = data.phone;

      if (statusNote) {
        statusNote.textContent = dbSaved
          ? `Booking ${data.ticketId} saved to our database! You can track its status anytime or send it to WhatsApp.`
          : `Ticket ${data.ticketId} generated locally! Click "Send Ticket to WhatsApp" to send immediately.`;
      }

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirm Booking Slot";
      }

      showToast(`Booking ${data.ticketId} confirmed!`);
      confirmationCard?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    if (directWaBtn) {
      directWaBtn.addEventListener("click", () => {
        if (!validateForm()) {
          showToast("Enter your name & valid 10-digit mobile number first.");
          return;
        }
        const data = collectData();
        window.open(buildWhatsAppUrl(formatWhatsAppTicket(data)), "_blank", "noopener,noreferrer");
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        if (!latestTicketText) return;
        try {
          await navigator.clipboard.writeText(latestTicketText);
          showToast("Booking ticket copied to clipboard!");
        } catch {
          showToast("Ticket ready — use the WhatsApp button to send.");
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        localStorage.removeItem(STORAGE_BOOKINGS_KEY);
        renderBookings();
        showToast("Cleared local booking history.");
      });
    }

    renderBookings();
  }

  // 8b. Live Ticket Tracker (GET /api/bookings)
  function initTicketTracker() {
    const form = qs("#tracker-form");
    const ticketInput = qs("#tracker-ticket");
    const phoneInput = qs("#tracker-phone");
    const resultEl = qs("#tracker-result");
    if (!form || !resultEl) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ticket = (ticketInput?.value || "").trim().toUpperCase();
      const phone = (phoneInput?.value || "").trim();
      if (!ticket || !phone) return;

      resultEl.hidden = false;
      resultEl.textContent = "Checking database…";
      try {
        const res = await fetch(
          `/api/bookings?ticket=${encodeURIComponent(ticket)}&phone=${encodeURIComponent(phone)}`
        );
        const data = await res.json();
        if (!res.ok || !data.booking) {
          resultEl.innerHTML = `<span style="color:#f87171">${data.error || "Ticket not found."}</span>`;
          return;
        }
        const b = data.booking;
        const statusLabel = String(b.status || "pending").replace("_", " ").toUpperCase();
        resultEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem">
            <strong class="mono text-amber">${b.ticketId}</strong>
            <span class="status-tag status-${b.status} mono">${statusLabel}</span>
          </div>
          <div><strong>${b.service}</strong> (${b.device})</div>
          <div style="color:var(--text-muted)">${b.area} • ${b.preferredDate} (${b.timeSlot})</div>
        `;
      } catch {
        resultEl.innerHTML = `<span style="color:#f87171">Could not reach status server. Try again or WhatsApp +91 77819 55847.</span>`;
      }
    });
  }

  // 9. Gallery Lightbox
  function initGalleryLightbox() {
    const modal = qs("#gallery-lightbox");
    const img = qs("#lightbox-img");
    const cap = qs("#lightbox-caption");
    const closeBtn = qs("#lightbox-close");
    const backdrop = qs("#lightbox-backdrop");
    if (!modal || !img || !cap) return;

    const close = () => {
      modal.hidden = true;
    };

    qsa("#gallery-grid .gallery-card").forEach((card) => {
      card.addEventListener("click", () => {
        img.src = card.dataset.full || "";
        img.alt = card.dataset.caption || "Workshop Photo";
        cap.textContent = card.dataset.caption || "";
        modal.hidden = false;
      });
    });

    closeBtn?.addEventListener("click", close);
    backdrop?.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) close();
    });
  }

  // 10. Live Customer Reviews (/api/reviews)
  function initReviews() {
    const grid = qs("#reviews-grid");
    const avgEl = qs("#reviews-avg");
    const countEl = qs("#reviews-count");
    const form = qs("#review-form");
    const starBtns = qsa("#star-picker .star-btn");
    const ratingInput = qs("#rev-rating");
    const statusNote = qs("#review-status-note");

    if (!grid) return;

    const escapeHtml = (str) =>
      String(str || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

    function setStars(val) {
      if (ratingInput) ratingInput.value = String(val);
      starBtns.forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.rating) <= val);
      });
    }

    starBtns.forEach((btn) => {
      btn.addEventListener("click", () => setStars(Number(btn.dataset.rating || 5)));
    });

    async function loadReviews() {
      try {
        const res = await fetch("/api/reviews");
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        const reviews = data.reviews || [];
        if (avgEl) avgEl.textContent = Number(data.avgRating || 5).toFixed(1);
        if (countEl) countEl.textContent = `Based on ${data.count ?? reviews.length} customer reviews`;

        grid.innerHTML = reviews
          .map((r) => {
            const stars = "★".repeat(Math.max(1, Math.min(5, Number(r.rating || 5))));
            const dt = r.createdAt
              ? new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
              : "";
            return `
              <article class="review-card glass-card">
                <div class="review-card-head">
                  <div>
                    <div class="review-author">${escapeHtml(r.author)}</div>
                    <div class="review-meta">${escapeHtml(r.locality)} • ${escapeHtml(dt)}</div>
                  </div>
                  <div class="review-stars-badge" aria-label="${Number(r.rating)} out of 5 stars">${stars}</div>
                </div>
                <p class="review-comment">“${escapeHtml(r.comment)}”</p>
                <div class="review-tags">
                  <span class="review-service-pill">${escapeHtml(r.service)}</span>
                  ${r.verifiedBooking ? `<span class="badge badge-success">VERIFIED BOOKING</span>` : ""}
                </div>
              </article>`;
          })
          .join("");
      } catch {
        if (countEl) countEl.textContent = "Reviews temporarily unavailable";
      }
    }

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const author = qs("#rev-author")?.value.trim() || "";
      const locality = qs("#rev-locality")?.value.trim() || "Jamshedpur";
      const service = qs("#rev-service")?.value || "Laptop & Desktop Repair";
      const ticketId = qs("#rev-ticket")?.value.trim() || "";
      const comment = qs("#rev-comment")?.value.trim() || "";
      const rating = Number(ratingInput?.value || 5);

      if (author.length < 2 || comment.length < 10) {
        if (statusNote) statusNote.textContent = "Please enter your name and a review of at least 10 characters.";
        return;
      }

      const btn = qs("#submit-review-btn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Submitting…";
      }

      try {
        const res = await fetch("/api/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ author, locality, service, rating, comment, ticketId }),
        });
        const payload = await res.json();
        if (!res.ok) {
          if (statusNote) statusNote.textContent = payload.error || "Could not submit review.";
        } else {
          form.reset();
          const locInput = qs("#rev-locality");
          if (locInput) locInput.value = "Karandih, Jamshedpur";
          setStars(5);
          if (statusNote) statusNote.textContent = "Thank you! Your review is now live.";
          showToast("Customer review published!");
          await loadReviews();
        }
      } catch {
        if (statusNote) statusNote.textContent = "Network error while saving review.";
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Submit Review";
        }
      }
    });

    loadReviews();
  }

  // 11. FAQ Accordion
  function initFaq() {
    const items = qsa("#faq-list .faq-item");
    items.forEach((item) => {
      const btn = qs(".faq-question", item);
      const ans = qs(".faq-answer", item);
      const icon = qs(".faq-icon", item);
      if (!btn || !ans) return;

      btn.addEventListener("click", () => {
        const expanded = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!expanded));
        ans.hidden = expanded;
        if (icon) icon.textContent = expanded ? "+" : "−";
      });
    });
  }

  // 10. Floating WhatsApp Quick-Connect Widget
  function initWhatsAppWidget() {
    const fab = qs("#wa-fab");
    const popup = qs("#wa-popup");
    const closeBtn = qs("#wa-close-btn");
    const input = qs("#wa-custom-input");
    const sendBtn = qs("#wa-send-btn");

    if (!fab || !popup) return;

    const toggle = (forceOpen) => {
      const nextOpen = typeof forceOpen === "boolean" ? forceOpen : popup.hidden;
      popup.hidden = !nextOpen;
      fab.setAttribute("aria-expanded", String(nextOpen));
      if (nextOpen) input?.focus();
    };

    fab.addEventListener("click", () => toggle());
    closeBtn?.addEventListener("click", () => toggle(false));

    qsa(".wa-quick-pill", popup).forEach((pill) => {
      pill.addEventListener("click", () => {
        const msg = pill.dataset.msg || "Hi Tech Any Computer Solutions, I need support.";
        window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
      });
    });

    const sendCustom = () => {
      const msg = (input?.value || "").trim() || "Hi Tech Any Computer Solutions, I have a question about computer repair.";
      window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
    };

    sendBtn?.addEventListener("click", sendCustom);
    input?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendCustom();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const yearEl = qs("#footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    updateLiveStatus();
    setInterval(updateLiveStatus, 60000);
    initTheme();
    initMobileMenu();
    initKpiCounters();
    initEstimator();
    initServices();
    initCoverageChecker();
    initBookingForm();
    initTicketTracker();
    initGalleryLightbox();
    initReviews();
    initFaq();
    initWhatsAppWidget();
  });
})();
