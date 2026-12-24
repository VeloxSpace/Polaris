(() => {
  "use strict";

  window.PolarisApp = window.PolarisApp || {};

  const sampleAcross = window.PolarisChartUtils.sampleAcross;

  async function loadHistoriesIfStale(force = false) {
    const due = window.PolarisApp.state.nodes.filter((node) => {
      const id = node.node_id;
      return id && !window.PolarisApp.state.historyLoading[id] && (force || !window.PolarisApp.state.historyFetchedAt[id] || Date.now() - window.PolarisApp.state.historyFetchedAt[id] > 60000);
    });
    await Promise.all(due.map(async (node) => {
      const id = node.node_id;
      window.PolarisApp.state.historyLoading[id] = true;
      try {
        const payload = await window.PolarisApp.request(`/api/nodes/${encodeURIComponent(id)}/history`);
        window.PolarisApp.state.historyByNode[id] = Array.isArray(payload.history) ? payload.history : [];
        window.PolarisApp.state.historyFetchedAt[id] = Date.now();
      } catch (error) {
        if (error.status === 401) throw error;
      } finally {
        delete window.PolarisApp.state.historyLoading[id];
      }
    }));
    renderNodes();
  }

  function renderNodes() {
    const nodesGrid = window.PolarisApp.$("#nodesGrid");
    if (!nodesGrid) return;
    const now = Date.now();
    const online = window.PolarisApp.state.nodes.filter((node) => isOnline(node, now));
    window.PolarisApp.$("#summaryTotal").textContent = String(window.PolarisApp.state.nodes.length);
    window.PolarisApp.$("#summaryOnline").textContent = String(online.length);
    const averageCPU = online.length ? online.reduce((sum, node) => sum + (Number(node.cpu_percent) || 0), 0) / online.length : 0;
    window.PolarisApp.$("#summaryCPU").innerHTML = `${averageCPU.toFixed(1)}<small>%</small>`;
    const traffic = online.reduce((sum, node) => sum + (Number(node.rx_rate) || 0) + (Number(node.tx_rate) || 0), 0);
    window.PolarisApp.$("#summaryTraffic").textContent = fmtRate(traffic);
    window.PolarisApp.$("#emptyState").hidden = window.PolarisApp.state.nodes.length > 0;
    nodesGrid.hidden = window.PolarisApp.state.nodes.length === 0;
    nodesGrid.innerHTML = window.PolarisApp.state.nodes.map((node) => renderNode({ ...node, history: window.PolarisApp.state.historyByNode[node.node_id] || [] }, now)).join("");
    nodesGrid.querySelectorAll("[data-remove-node]").forEach((button) => {
      button.addEventListener("click", () => removeNode(button.dataset.removeNode));
    });
    nodesGrid.querySelectorAll("[data-geo-node]").forEach((button) => {
      button.addEventListener("click", () => retryGeo(button.dataset.geoNode, button));
    });
    nodesGrid.querySelectorAll("[data-edit-node]").forEach((button) => {
      button.addEventListener("click", () => openMetadataModal(button.dataset.editNode));
    });
  }

  function isOnline(node, now = Date.now()) {
    const lastSeen = Date.parse(node.last_seen || "");
    return Number.isFinite(lastSeen) && now - lastSeen < 50000;
  }

  function renderNode(node, now) {
    const online = isOnline(node, now);
    const countryCode = String(node.country_code || "").toUpperCase();
    const flag = countryFlag(countryCode);
    const locationParts = [node.city, node.region, node.country].filter(Boolean);
    const location = locationParts.length ? locationParts.join(", ") : window.PolarisApp.translate("unknown");
    const cpu = safePercent(node.cpu_percent);
    const mem = safePercent(node.mem_percent);
    const disk = safePercent(node.disk_percent);
    const latencyRows = Array.isArray(node.latencies) && node.latencies.length ? node.latencies.map((probe) => {
      const loss = safePercent(probe.loss_percent);
      const broken = loss >= 100;
      const latency = broken ? window.PolarisApp.translate("timeout") : `${(Number(probe.latency_ms) || 0).toFixed(1)} ms`;
      return `<div class="latency-row"><span class="latency-name"><span class="latency-dot" style="background:${broken ? "var(--red)" : loss > 0 ? "var(--orange)" : "var(--green-bright)"}"></span>${esc(displayProbeName(probe.name || probe.target || "Probe"))}</span><span class="latency-ms ${broken ? "bad" : ""}">${latency}</span><span class="latency-loss ${loss > 0 ? "bad" : ""}">${loss.toFixed(0)}% ${esc(window.PolarisApp.translate("packetLoss"))}</span></div>`;
    }).join("") : `<div class="field-hint">${esc(window.PolarisApp.translate("noLatency"))}</div>`;
    const publicIPv4 = node.public_ipv4 || "";
    const publicIPv6 = node.public_ipv6 || "";
    const asnValue = node.asn ? node.asn.replace(/^AS/i, "") : ""; const networkParts = [node.isp, asnValue && asnValue !== "0" ? `AS${asnValue}` : ""].filter(Boolean);
    const network = networkParts.length ? networkParts.join(" · ") : window.PolarisApp.translate("unknown");
    const history = Array.isArray(node.history) ? node.history : [];
    const statusText = online ? window.PolarisApp.translate("online") : window.PolarisApp.translate("offline");
    const lastSeenText = node.last_seen ? new Date(node.last_seen).toLocaleString() : window.PolarisApp.translate("firstReportWaiting");
    const cpuCount = Number(node.cpu_count); const cpuCores = cpuCount > 0 ? `${cpuCount} ${cpuCount === 1 && window.PolarisApp.translate("cores") === "cores" ? "core" : window.PolarisApp.translate("cores")}` : "—";
    const operatingSystem = [node.os, node.arch].filter(Boolean).join(" · ") || window.PolarisApp.translate("unknown");
    const kernel = node.kernel || "—";
    const load = [node.load1, node.load5, node.load15].map((item) => Number(item || 0).toFixed(2)).join(" / ");
    const uptime = fmtDuration(node.uptime_seconds);
    const rxRate = Number(node.rx_rate) || 0;
    const txRate = Number(node.tx_rate) || 0;
    const swapUsed = Number(node.swap_used_bytes) || 0;
    const swapTotal = Number(node.swap_total_bytes) || 0;
    const rxBytes = Number(node.rx_bytes) || 0;
    const txBytes = Number(node.tx_bytes) || 0;

    return `<article class="node-card ${online ? "is-online" : "is-offline"}">
      <div class="node-card-head">
        <div class="node-title-row">
          <div class="node-title-left"><div class="country-flag" aria-label="${esc(countryCode || "Unknown country")}">${flag}</div><div class="node-name-wrap"><h3 class="node-name">${esc(node.name || node.node_id || "Unnamed node")}</h3><div class="node-subname"><span>${esc(node.hostname || node.node_id || "—")}</span></div></div></div>
          <span class="node-status-pill ${online ? "" : "offline"}">${esc(statusText)}</span>${node.demo_data ? `<span class="node-badge demo-badge">${esc(window.PolarisApp.translate("demoData"))}</span>` : ""}
        </div>
        <div class="node-actions">
          <span class="node-badge green-badge">${esc([countryCode || "GLOBAL", node.city].filter(Boolean).join(" · "))}</span>
          <span class="node-badge">${esc(String(node.arch || "Linux"))}</span>
          <span class="node-badge blue-badge">${systemLogo(node.os_id)}${esc(String(node.os || "Linux"))}</span>${fmtBandwidth(node.bandwidth_mbps) ? `<span class="node-badge">${esc(fmtBandwidth(node.bandwidth_mbps))}</span>` : ""}${coreBadges(node)}
          <span class="node-quick-actions"><button class="mini-action metadata-action" type="button" title="${esc(window.PolarisApp.translate("manageNode"))}" aria-label="${esc(window.PolarisApp.translate("manageNode"))}" data-edit-node="${esc(node.node_id)}">✎</button><button class="mini-action" type="button" title="${esc(window.PolarisApp.translate("geoRetry"))}" aria-label="${esc(window.PolarisApp.translate("geoRetry"))}" data-geo-node="${esc(node.node_id)}">↻</button><button class="mini-action" type="button" title="${esc(window.PolarisApp.translate("deleteNode"))}" aria-label="${esc(window.PolarisApp.translate("deleteNode"))}" data-remove-node="${esc(node.node_id)}">×</button></span>
        </div>
      </div>
      <div class="node-body">
        <div class="resource-grid">
          ${resourceItem("◉", "cpu", window.PolarisApp.translate("cpu"), `${cpu.toFixed(1)}%`, cpu)}
          ${resourceItem("▥", "memory", window.PolarisApp.translate("memory"), `${mem.toFixed(1)}%`, mem, `${fmtBytes(node.mem_used_bytes)} / ${fmtBytes(node.mem_total_bytes)}`)}
          ${resourceItem("▰", "disk", window.PolarisApp.translate("disk"), `${disk.toFixed(1)}%`, disk, `${fmtBytes(node.disk_used_bytes)} / ${fmtBytes(node.disk_total_bytes)}`)}
          ${resourceItem(window.PolarisApp.LOAD_ACTIVITY_SVG, "load", window.PolarisApp.translate("load"), load, Math.min(100, (Number(node.load1) || 0) / Math.max(1, Number(node.cpu_count) || 1) * 100), `${cpuCores}`)}
        </div>
        <div class="node-stat-strip">
          <div class="node-stat"><div class="node-stat-label"><span class="resource-icon">↓</span>${esc(window.PolarisApp.translate("received"))}</div><div class="node-stat-value down">${fmtRate(rxRate)}</div><div class="field-hint">${esc(fmtBytes(rxBytes))}</div></div>
          <div class="node-stat"><div class="node-stat-label"><span class="resource-icon">↑</span>${esc(window.PolarisApp.translate("sent"))}</div><div class="node-stat-value up">${fmtRate(txRate)}</div><div class="field-hint">${esc(fmtBytes(txBytes))}</div></div>
          <div class="node-stat"><div class="node-stat-label"><span class="resource-icon">◷</span>${esc(window.PolarisApp.translate("uptime"))}</div><div class="node-stat-value">${esc(uptime)}</div><div class="field-hint">${esc(window.PolarisApp.translate("trafficTotal"))}: ${fmtBytes(rxBytes + txBytes)}</div></div>
        </div>
        <div class="node-detail-grid">
          ${detailItem(window.PolarisApp.translate("publicIPv4"), publicIPv4 || window.PolarisApp.translate("noPublicIP"), true)}
          ${detailItem(window.PolarisApp.translate("publicIPv6"), publicIPv6 || window.PolarisApp.translate("noPublicIP"), true)}
          ${detailItem(window.PolarisApp.translate("operatingSystem"), operatingSystem)}
          ${detailItem(window.PolarisApp.translate("kernel"), kernel)}
          ${detailItem(window.PolarisApp.translate("location"), location)}
          ${detailItem(window.PolarisApp.translate("network"), network)}
          ${detailItem(window.PolarisApp.translate("processor"), `${cpuCores} · ${esc(String(node.arch || "—"))}`)}
          ${detailItem(window.PolarisApp.translate("lastSeen"), lastSeenText)}
          ${detailItem(window.PolarisApp.translate("swap"), `${fmtBytes(swapUsed)} / ${fmtBytes(swapTotal)}`)}
          ${detailItem(window.PolarisApp.translate("hostName"), node.hostname || "—")}
        </div>
        <div class="latency-section"><div class="latency-heading"><span>${esc(window.PolarisApp.translate("latency"))}</span><span>${esc(window.PolarisApp.translate("history24h"))}</span></div><div class="latency-list">${latencyRows}</div></div>
        ${renderManagedMetadata(node)}
        <div class="sparkline-wrap">
          <div class="sparkline"><div class="sparkline-head"><span>${esc(window.PolarisApp.translate("cpuTrend"))}</span><strong>${cpu.toFixed(1)}%</strong></div>${sparkline(history.map((point) => Number(point.cpu_percent) || 0), "var(--blue)")}</div>
          <div class="sparkline"><div class="sparkline-head"><span>${esc(window.PolarisApp.translate("memoryTrend"))}</span><strong>${mem.toFixed(1)}%</strong></div>${sparkline(history.map((point) => Number(point.mem_percent) || 0), "var(--purple)")}</div>
          <div class="sparkline"><div class="sparkline-head"><span>${esc(window.PolarisApp.translate("trafficInTrend"))}</span><strong>${fmtRate(rxRate)}</strong></div>${sparklineScaled(history.map((point) => Number(point.rx_rate) || 0), "var(--green-bright)")}</div>
          <div class="sparkline"><div class="sparkline-head"><span>${esc(window.PolarisApp.translate("trafficOutTrend"))}</span><strong>${fmtRate(txRate)}</strong></div>${sparklineScaled(history.map((point) => Number(point.tx_rate) || 0), "var(--orange)")}</div>
          ${(Array.isArray(node.latencies) ? node.latencies : []).map((probe) => {
            const values = history.map((point) => {
              const sample = Array.isArray(point.latencies) ? point.latencies.find((item) => item.name === probe.name && item.target === probe.target) : null;
              return sample && Number(sample.loss_percent) < 100 ? Number(sample.latency_ms) || 0 : null;
            }).filter((value) => value !== null);
            const latest = Number(probe.latency_ms) || 0;
            const label = `${window.PolarisApp.translate("latencyTrend")}: ${displayProbeName(probe.name || probe.target)}`;
            return `<div class="sparkline"><div class="sparkline-head"><span>${esc(label)}</span><strong>${Number(probe.loss_percent) >= 100 ? esc(window.PolarisApp.translate("timeout")) : `${latest.toFixed(1)} ms`}</strong></div>${sparklineScaled(values, "var(--cyan, var(--blue))")}</div>`;
          }).join("")}
        </div>
      </div>
    </article>`;
  }

  // Core status lights: shown only for cores previously seen running on
  // this node. Green while the process runs, red after it disappears.
  function coreBadges(node) {
    const cores = [
      { label: "sing-box", seen: node.sing_box_seen, running: node.sing_box_running },
      { label: "Xray", seen: node.xray_seen, running: node.xray_running },
    ];
    return cores
      .filter((core) => core.seen && core.running !== undefined && core.running !== null)
      .map((core) => {
        const state = core.running ? window.PolarisApp.translate("coreRunning") : window.PolarisApp.translate("coreStopped");
        return `<span class="node-badge core-badge ${core.running ? "" : "is-down"}" title="${esc(core.label)} · ${esc(state)}"><span class="core-dot"></span>${esc(core.label)}</span>`;
      })
      .join("");
  }

  function renderManagedMetadata(node) {
    const items = [];
    if (node.expiry_date) {
      const expiry = new Date(`${node.expiry_date}T23:59:59Z`);
      const daysLeft = Math.ceil((expiry.getTime() - Date.now()) / 86400000);
      const label = daysLeft < 0 ? window.PolarisApp.translate("expired") : `${window.PolarisApp.translate("expiryIn")} ${daysLeft} ${window.PolarisApp.translate("days")}`;
      const cycleKey = node.billing_cycle === "monthly" ? "billingCycleMonthly" : node.billing_cycle === "yearly" ? "billingCycleYearly" : "";
      const cycleNote = cycleKey ? ` · <span class="status-ok">${esc(window.PolarisApp.translate(cycleKey))}</span>` : "";
      items.push(`<div class="managed-chip ${daysLeft <= 7 ? "is-warning" : ""}"><span>${esc(window.PolarisApp.translate("expiryDate"))}${cycleNote}</span><strong>${esc(node.expiry_date)} · ${esc(label)}</strong></div>`);
    }
    if (node.price_usd !== undefined && node.price_usd !== null) items.push(`<div class="managed-chip"><span>${esc(window.PolarisApp.translate("priceUSD"))}</span><strong>$${Number(node.price_usd).toFixed(2)}</strong></div>`);
    const mode = node.quota_mode === "outbound_only" ? "outbound_only" : "total";
    const monthlyIn = Number(node.monthly_rx_usage_bytes) || 0;
    const monthlyOut = Number(node.monthly_tx_usage_bytes) || 0;
    const monthlyCounted = mode === "outbound_only" ? monthlyOut : monthlyIn + monthlyOut;
    const monthlyQuota = Number(node.monthly_quota_bytes) || 0;
    if (monthlyQuota > 0) items.push(monthlySplitChip(monthlyCounted, monthlyQuota, monthlyIn, monthlyOut, mode));
    items.push(geoStatusChip(node));
    items.push(notificationStatusChip());
    if (!items.length) return "";
    return `<div class="managed-section">${items.join("")}</div>`;
  }

  function isGeoTime(value) {
    if (!value) return false;
    const ms = Date.parse(value);
    // Reject Go zero time and other pre-epoch placeholders that browsers render as 1/1.
    return Number.isFinite(ms) && ms > Date.UTC(2000, 0, 1);
  }

  function fmtBandwidth(mbps) {
    const value = Number(mbps) || 0;
    if (!value) return "";
    if (value >= 1000) {
      const gbps = value / 1000;
      return `${Number.isInteger(gbps) ? gbps : gbps.toFixed(1)} Gbps`;
    }
    return `${value} Mbps`;
  }

  function notificationStatusChip() {
    const cfg = window.PolarisApp.state.config || {};
    const tgOn = !!cfg.telegram_enabled;
    const tg = tgOn ? window.PolarisApp.translate("enabled") : window.PolarisApp.translate("disabled");
    const tgDot = tgOn ? '<span class="pulse-dot"></span>' : '<span class="notify-dot"></span>';
    const tgWord = tgOn ? `<b class="status-ok">${esc(tg)}</b>` : `<b class="status-dim">${esc(tg)}</b>`;
    return `<div class="managed-chip managed-chip-bright"><span>${esc(window.PolarisApp.translate("notificationStatus"))}</span><small>${tgDot} Telegram: ${tgWord}</small><small>${esc(window.PolarisApp.translate("quotaAlertThresholds"))}</small></div>`;
  }

  function geoStatusChip(node) {
    const attempted = isGeoTime(node.geo_attempted_at);
    if (!attempted) {
      return `<div class="managed-chip managed-chip-bright"><span>${esc(window.PolarisApp.translate("geoStatus"))}: <b class="status-dim">${esc(window.PolarisApp.translate("geoNever"))}</b></span><small>${esc(window.PolarisApp.translate("geoLast"))}: —</small><small>${esc(window.PolarisApp.translate("geoNext"))}: —</small></div>`;
    }
    const status = node.geo_success ? window.PolarisApp.translate("geoSuccess") : window.PolarisApp.translate("geoFailed");
    const last = new Date(node.geo_attempted_at).toLocaleString();
    const next = isGeoTime(node.geo_next_retry_at) ? new Date(node.geo_next_retry_at).toLocaleString() : "—";
    const statusWord = node.geo_success ? `<b class="status-ok">${esc(status)}</b>` : `<b class="status-bad">${esc(status)}</b>`;
    return `<div class="managed-chip managed-chip-bright"><span>${esc(window.PolarisApp.translate("geoStatus"))}: ${statusWord}</span><small>${esc(window.PolarisApp.translate("geoLast"))}: ${esc(last)}</small><small>${esc(window.PolarisApp.translate("geoNext"))}: ${esc(next)}</small></div>`;
  }

  function monthlySplitChip(monthlyCounted, monthlyQuota, monthlyIn, monthlyOut, mode) {
    const ratio = monthlyQuota > 0 ? Math.min(100, monthlyCounted / monthlyQuota * 100) : 0;
    const now = new Date();
    const monthLabel = now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0");
    const modeKey = mode === "outbound_only" ? "quotaOutbound" : "quotaTotal";
    return `<div class="managed-chip managed-chip-wide ${ratio >= 90 ? "is-warning" : ""}"><span>${esc(window.PolarisApp.translate("monthlyUsage"))} · ${monthLabel} · <span class="status-ok">${esc(window.PolarisApp.translate(modeKey))}</span></span><strong>${fmtBytes(monthlyCounted)} / ${fmtBytes(monthlyQuota)}</strong><div class="quota-track"><span style="width:${ratio.toFixed(2)}%"></span></div><div class="managed-split-body"><div><span>${esc(window.PolarisApp.translate("inbound"))}</span><strong>${fmtBytes(monthlyIn)}</strong></div><div><span>${esc(window.PolarisApp.translate("outbound"))}</span><strong>${fmtBytes(monthlyOut)}</strong></div><div><span>${esc(window.PolarisApp.translate("countedQuota"))}</span><strong>${fmtBytes(monthlyCounted)}</strong></div></div>${ratio >= 90 ? `<small>${esc(window.PolarisApp.translate("quotaNear"))}</small>` : ""}</div>`;
  }

  function sparklineScaled(values, stroke) {
    const filtered = values.filter((value) => Number.isFinite(Number(value))).map(Number);
    const width = 280;
    const height = 34;
    if (!filtered.length) return `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><line x1="0" y1="${height - 2}" x2="${width}" y2="${height - 2}" stroke="var(--line-strong)" stroke-width="1"/></svg>`;
    const maxValue = Math.max(...filtered);
    const minValue = Math.min(...filtered);
    const span = maxValue - minValue;
    const points = sampleAcross(filtered, 240).map((value, index, series) => {
      const x = series.length === 1 ? width : index / (series.length - 1) * width;
      const y = span === 0 ? height / 2 : height - 3 - ((value - minValue) / span) * (height - 7);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="${height - 2}" x2="${width}" y2="${height - 2}" stroke="var(--line-strong)" stroke-width="1"/><polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function resourceItem(icon, type, label, value, percent, extra = "") {
    const valueHtml = esc(String(value));
    return `<div class="resource-item"><div class="resource-top"><span class="resource-label"><span class="resource-icon">${icon}</span>${esc(label)}</span><span class="resource-value">${valueHtml}</span></div><div class="resource-track"><span class="resource-fill ${type}" style="width:${safePercent(percent)}%"></span></div>${extra ? `<div class="field-hint">${esc(extra)}</div>` : ""}</div>`;
  }

  function detailItem(label, value, strong = false) {
    return `<div class="detail-line"><div class="detail-label">${esc(label)}</div><div class="detail-value ${strong ? "strong" : ""}" title="${esc(String(value))}">${esc(String(value))}</div></div>`;
  }

  function sparkline(values, stroke) {
    const width = 280;
    const height = 34;
    if (!values.length) return `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><line x1="0" y1="${height - 2}" x2="${width}" y2="${height - 2}" stroke="var(--line-strong)" stroke-width="1"/></svg>`;
    const trimmed = sampleAcross(values, 240);
    const points = trimmed.map((value, index) => {
      const x = trimmed.length === 1 ? width : (index / (trimmed.length - 1)) * width;
      const y = height - 3 - (safePercent(value) / 100) * (height - 7);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="${height - 2}" x2="${width}" y2="${height - 2}" stroke="var(--line-strong)" stroke-width="1"/><polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function displayProbeName(name) {
    const key = ({ CT: "telecom", CU: "unicom", CM: "mobile" })[String(name || "").toUpperCase()];
    return key ? window.PolarisApp.translate(key) : String(name || "Probe");
  }

  function countryFlag(code) {
    const upper = String(code || "").toUpperCase();
    if (!/^[A-Z]{2}$/.test(upper)) return `<span class="flag-fallback">🌐</span>`;
    const lower = upper.toLowerCase();
    const emoji = String.fromCodePoint(...Array.from(upper).map((letter) => 127397 + letter.charCodeAt(0)));
    // Prefer flagcdn image (Windows-safe); fall back to emoji if the image fails to load.
    return `<img class="country-flag-img" src="https://flagcdn.com/w40/${lower}.png" width="20" height="15" alt="${upper}" loading="lazy" decoding="async" data-flag-emoji="${emoji}">`;
  }

  function safePercent(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.min(100, number));
  }

  function fmtBytes(input) {
    let value = Number(input) || 0;
    if (value < 0) value = 0;
    if (value < 1024) return `${value.toFixed(0)} B`;
    const units = ["KB", "MB", "GB", "TB", "PB"];
    let index = -1;
    do { value /= 1024; index++; } while (value >= 1024 && index < units.length - 1);
    return `${value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[index]}`;
  }

  function fmtRate(value) {
    return `${fmtBytes(value)}/s`;
  }

  function fmtDuration(input) {
    let seconds = Math.max(0, Math.floor(Number(input) || 0));
    const days = Math.floor(seconds / 86400);
    seconds %= 86400;
    const hours = Math.floor(seconds / 3600);
    seconds %= 3600;
    const minutes = Math.floor(seconds / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return `${seconds}s`;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function openMetadataModal(nodeID) {
    const node = window.PolarisApp.state.nodes.find((item) => item.node_id === nodeID);
    if (!node) return;
    window.PolarisApp.state.editingNodeID = nodeID;
    window.PolarisApp.$("#metadataNodeTitle").textContent = `${window.PolarisApp.translate("nodeMetadataTitle")} · ${node.name || nodeID}`;
    window.PolarisApp.$("#metaName").value = node.name_override || "";
    window.PolarisApp.$("#metaExpiryDate").value = node.expiry_date || "";
    window.PolarisApp.$("#metaBillingCycle").value = node.billing_cycle || "";
    window.PolarisApp.$("#metaPriceUSD").value = node.price_usd == null ? "" : String(node.price_usd);
    window.PolarisApp.$("#metaMonthlyQuota").value = node.monthly_quota_bytes ? (Number(node.monthly_quota_bytes) / (1024 ** 3)).toFixed(3).replace(/0+$/, "").replace(/\.$/, "") : "";
    window.PolarisApp.$("#metaQuotaMode").value = node.quota_mode || "total";
    window.PolarisApp.$("#metaBandwidth").value = node.bandwidth_mbps ? String(node.bandwidth_mbps) : "";
    window.PolarisApp.$("#metaIPv4").value = node.public_ipv4_override || "";
    window.PolarisApp.$("#metaIPv6").value = node.public_ipv6_override || "";
    window.PolarisApp.$("#metaCountry").value = node.country_override || "";
    window.PolarisApp.$("#metaCountryCode").value = node.country_code_override || "";
    window.PolarisApp.$("#metaRegion").value = node.region_override || "";
    window.PolarisApp.$("#metaCity").value = node.city_override || "";
    window.PolarisApp.$("#metaISP").value = node.isp_override || "";
    window.PolarisApp.$("#metaASN").value = node.asn_override || "";
    window.PolarisApp.$("#metadataFormError").hidden = true;
    window.PolarisApp.$("#metadataModal").hidden = false;
    window.setTimeout(() => window.PolarisApp.$("#metaExpiryDate").focus(), 0);
  }

  function closeMetadataModal() {
    window.PolarisApp.$("#metadataModal").hidden = true;
    window.PolarisApp.state.editingNodeID = "";
  }

  async function updateNodeMetadata(event) {
    event.preventDefault();
    const errorBox = window.PolarisApp.$("#metadataFormError");
    errorBox.hidden = true;
    const toQuotaBytes = (value) => value === "" ? 0 : Math.round(Number(value) * (1024 ** 3));
    const priceText = window.PolarisApp.$("#metaPriceUSD").value.trim();
    const payload = {
      expiry_date: window.PolarisApp.$("#metaExpiryDate").value,
      billing_cycle: window.PolarisApp.$("#metaBillingCycle").value,
      price_usd: priceText === "" ? null : Number(priceText),
      monthly_quota_bytes: toQuotaBytes(window.PolarisApp.$("#metaMonthlyQuota").value.trim()),
      total_quota_bytes: Number((window.PolarisApp.state.nodes.find((node) => node.node_id === window.PolarisApp.state.editingNodeID) || {}).total_quota_bytes) || 0,
      quota_mode: window.PolarisApp.$("#metaQuotaMode").value,
      bandwidth_mbps: window.PolarisApp.$("#metaBandwidth").value.trim() === "" ? 0 : Math.round(Number(window.PolarisApp.$("#metaBandwidth").value)),
      name_override: window.PolarisApp.$("#metaName").value.trim(),
      public_ipv4_override: window.PolarisApp.$("#metaIPv4").value.trim(),
      public_ipv6_override: window.PolarisApp.$("#metaIPv6").value.trim(),
      country_override: window.PolarisApp.$("#metaCountry").value.trim(),
      country_code_override: window.PolarisApp.$("#metaCountryCode").value.trim().toUpperCase(),
      region_override: window.PolarisApp.$("#metaRegion").value.trim(),
      city_override: window.PolarisApp.$("#metaCity").value.trim(),
      isp_override: window.PolarisApp.$("#metaISP").value.trim(),
      asn_override: window.PolarisApp.$("#metaASN").value.trim(),
    };
    if ((priceText !== "" && (!Number.isFinite(payload.price_usd) || payload.price_usd < 0)) ||
        [payload.monthly_quota_bytes].some((value) => !Number.isSafeInteger(value) || value < 0)) {
      errorBox.textContent = window.PolarisApp.translate("requestFailed");
      errorBox.hidden = false;
      return;
    }
    const button = window.PolarisApp.$("#saveMetadataButton");
    window.PolarisApp.setButtonBusy(button, true, "loading");
    try {
      await window.PolarisApp.request(`/api/nodes/${encodeURIComponent(window.PolarisApp.state.editingNodeID)}/metadata`, { method: "PATCH", mutation: true, body: JSON.stringify(payload) });
      closeMetadataModal();
      await window.PolarisApp.loadNodes();
      window.PolarisApp.showToast(window.PolarisApp.translate("metadataSaved"));
    } catch (error) {
      errorBox.textContent = error.message || window.PolarisApp.translate("requestFailed");
      errorBox.hidden = false;
    } finally {
      window.PolarisApp.setButtonBusy(button, false, "saveMetadata");
    }
  }

  async function retryGeo(nodeID, button) {
    button.disabled = true;
    try {
      const result = await window.PolarisApp.request(`/api/nodes/${encodeURIComponent(nodeID)}/geo/retry`, { method: "POST", mutation: true, body: "{}" });
      await window.PolarisApp.loadNodes();
      window.PolarisApp.showToast(result.success ? window.PolarisApp.translate("geoSuccess") : window.PolarisApp.translate("geoFailed"));
    } catch (error) { window.PolarisApp.showToast(error.message || window.PolarisApp.translate("requestFailed")); }
    finally { button.disabled = false; }
  }

  function systemLogo(osID) {
    const id = String(osID || "").toLowerCase();
    if (id === "ubuntu") return '<img class="system-logo" src="/assets/os-ubuntu.png" alt="" aria-hidden="true">';
    if (id === "debian") return '<img class="system-logo" src="/assets/os-debian.png" alt="" aria-hidden="true">';
    // Simple generic Linux mark (hexagon), not a star and not the full Tux artwork.
    return '<svg class="system-logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7L12 2.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.8 7.2 12 12l8.2-4.8M12 12v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  }

  function openNodeModal() {
    window.PolarisApp.state.createdToken = "";
    window.PolarisApp.$("#nodeFormPane").hidden = false;
    window.PolarisApp.$("#tokenPane").hidden = true;
    window.PolarisApp.$("#nodeFormError").hidden = true;
    window.PolarisApp.$("#nodeForm").reset();
    window.PolarisApp.$("#nodeModal").hidden = false;
    window.setTimeout(() => window.PolarisApp.$("#nodeName").focus(), 0);
  }

  function closeNodeModal() {
    window.PolarisApp.$("#nodeModal").hidden = true;
    window.PolarisApp.$("#createdToken").value = "";
    window.PolarisApp.$("#agentConfigSnippet").value = "";
    window.PolarisApp.state.createdToken = "";
  }

  async function createNodeToken(event) {
    event.preventDefault();
    const nodeName = window.PolarisApp.$("#nodeName").value.trim();
    const nodeId = window.PolarisApp.$("#nodeId").value.trim();
    const errorBox = window.PolarisApp.$("#nodeFormError");
    errorBox.hidden = true;
    if (!nodeName || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(nodeId)) {
      errorBox.textContent = window.PolarisApp.translate("nodeNameRequired");
      errorBox.hidden = false;
      return;
    }
    const button = window.PolarisApp.$("#createTokenButton");
    window.PolarisApp.setButtonBusy(button, true);
    try {
      const payload = await window.PolarisApp.request("/api/nodes/token", {
        method: "POST", mutation: true,
        body: JSON.stringify({ node_id: nodeId, node_name: nodeName }),
      });
      window.PolarisApp.state.createdToken = payload.token;
      window.PolarisApp.$("#createdToken").value = payload.token;
      window.PolarisApp.$("#createdToken").type = "password";
      window.PolarisApp.$("#revealTokenButton").textContent = window.PolarisApp.translate("showPassword");
      const configLines = [
        `POLARIS_SERVER_URL="${envEscape(payload.server_url)}"`,
        `POLARIS_NODE_ID="${envEscape(payload.node_id)}"`,
        `POLARIS_NODE_NAME="${envEscape(payload.node_name)}"`,
        `POLARIS_AGENT_TOKEN="${envEscape(payload.token)}"`,
        `POLARIS_PROBE_TARGETS="CT=114.114.114.114:53;CU=123.125.81.6:53;CM=183.207.44.251:443"`,
      ];
      window.PolarisApp.$("#agentConfigSnippet").value = configLines.join("\n");
      window.PolarisApp.$("#nodeFormPane").hidden = true;
      window.PolarisApp.$("#tokenPane").hidden = false;
      await window.PolarisApp.loadNodes();
      window.PolarisApp.showToast(window.PolarisApp.translate("tokenCreatedToast"));
    } catch (error) {
      errorBox.textContent = error.message || window.PolarisApp.translate("createTokenFailed");
      errorBox.hidden = false;
    } finally {
      window.PolarisApp.setButtonBusy(button, false, "generateToken");
    }
  }

  function envEscape(value) {
    return String(value).replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\n/g, "");
  }

  async function removeNode(nodeID) {
    if (!window.confirm(window.PolarisApp.translate("deleteConfirm"))) return;
    try {
      await window.PolarisApp.request(`/api/nodes/${encodeURIComponent(nodeID)}`, { method: "DELETE", mutation: true, body: "{}" });
      await window.PolarisApp.loadNodes();
      window.PolarisApp.showToast(window.PolarisApp.translate("nodeRemoved"));
    } catch (error) {
      if (error.status === 401) {
        window.PolarisApp.showView("auth");
        window.PolarisApp.showLoginError(window.PolarisApp.translate("authExpired"));
      } else window.PolarisApp.showToast(error.message || window.PolarisApp.translate("requestFailed"));
    }
  }

  // Flag images fall back to the emoji when flagcdn is unreachable.
  // A capture-phase listener is used because image error events do not
  // bubble and inline handlers are blocked by the CSP.
  document.addEventListener("error", (event) => {
    const img = event.target;
    if (img && img.classList && img.classList.contains("country-flag-img")) {
      const span = document.createElement("span");
      span.className = "flag-fallback";
      span.textContent = img.dataset.flagEmoji || "🌐";
      img.replaceWith(span);
    }
  }, true);

  window.PolarisApp.renderNodes = renderNodes;
  window.PolarisApp.loadHistoriesIfStale = loadHistoriesIfStale;
  window.PolarisApp.openMetadataModal = openMetadataModal;
  window.PolarisApp.closeMetadataModal = closeMetadataModal;
  window.PolarisApp.updateNodeMetadata = updateNodeMetadata;
  window.PolarisApp.retryGeo = retryGeo;
  window.PolarisApp.openNodeModal = openNodeModal;
  window.PolarisApp.closeNodeModal = closeNodeModal;
  window.PolarisApp.createNodeToken = createNodeToken;
  window.PolarisApp.removeNode = removeNode;
})();
