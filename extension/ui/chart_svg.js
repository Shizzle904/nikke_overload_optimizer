/**
 * NIKKE Overload Gear Optimizer - Stateless SVG Cost Distribution Chart Builder
 * Renders probability density (PDF) and cumulative distribution (CDF) SVG charts.
 */

(function (global) {
  'use strict';

  /**
   * Build a quadratic-smoothed SVG path string from 2D points.
   * @param {Array<{x: number, y: number}>} points
   * @returns {string}
   */
  function smoothSvgPath(points) {
    if (!points || points.length === 0) return "";
    if (points.length === 1) {
      const p = points[0];
      return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 1).toFixed(1)} ${p.y.toFixed(1)}`;
    }
    if (points.length === 2) {
      return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
    }
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const xc = ((points[i].x + points[i + 1].x) / 2).toFixed(1);
      const yc = ((points[i].y + points[i + 1].y) / 2).toFixed(1);
      d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${xc} ${yc}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  /**
   * Build the inline SVG markup for a piece's module cost distribution.
   * @param {Object} dist - Distribution payload with bins, quantiles, and bounds.
   * @param {number|null|undefined} inventoryModules - Current module inventory marker.
   * @param {string} [gradId="gcd-grad-default"] - Unique linearGradient ID.
   * @returns {string}
   */
  function buildCostDistributionSvg(dist, inventoryModules, gradId = "gcd-grad-default") {
    if (!dist || !Array.isArray(dist.bins) || dist.bins.length === 0) {
      return "";
    }
    const W = 340;
    const H = 128;
    const padL = 12;
    const padR = 12;
    const padT = 24;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = H - padB;

    const xMin = Number(dist.x_min || 0);
    const xMax = Math.max(4, Number(dist.x_max || 4));
    const xSpan = Math.max(1, xMax - xMin);
    const maxDens = Math.max(1e-6, Number(dist.max_density || 0.01));

    const mapX = (v) => padL + (Math.max(0, Math.min(xSpan, Number(v) - xMin)) / xSpan) * plotW;
    const mapPdfY = (d) => baseY - (Math.max(0, Math.min(1, Number(d) / maxDens)) * plotH);
    const mapCdfY = (c) => baseY - (Math.max(0, Math.min(1, Number(c))) * plotH);

    const pdfPts = [];
    const cdfPts = [];
    const bins = dist.bins;
    if (bins[0].mid > xMin) {
      pdfPts.push({ x: padL, y: baseY });
      cdfPts.push({ x: padL, y: baseY });
    }
    for (const b of bins) {
      const bx = mapX(b.mid);
      pdfPts.push({ x: bx, y: mapPdfY(b.density) });
      cdfPts.push({ x: bx, y: mapCdfY(b.cdf) });
    }
    if (bins[bins.length - 1].mid < xMax) {
      const lastBin = bins[bins.length - 1];
      pdfPts.push({ x: padL + plotW, y: mapPdfY(lastBin.density * 0.65) });
      cdfPts.push({ x: padL + plotW, y: mapCdfY(lastBin.cdf) });
    }

    const linePath = smoothSvgPath(pdfPts);
    const firstX = pdfPts[0].x.toFixed(1);
    const lastX = pdfPts[pdfPts.length - 1].x.toFixed(1);
    const areaPath = `${linePath} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;
    const cdfPath = smoothSvgPath(cdfPts);

    const p50 = Number(dist.p50 || 0);
    const p90 = Number(dist.p90 || p50);
    const p95 = Number(dist.p95 || p90);
    const expM = Number(dist.expected_modules || p50);

    const pct50 = Math.max(0, Math.min(100, ((p50 - xMin) / xSpan) * 100));
    const pct90 = Math.max(pct50, Math.min(100, ((p90 - xMin) / xSpan) * 100));
    const pct95 = Math.max(pct90, Math.min(100, ((p95 - xMin) / xSpan) * 100));

    // Reference vertical lines & non-overlapping top labels
    const rawMarkers = [
      { key: "p50", val: p50, label: `P50:${p50}`, color: "#8ec0a4", row: 0 },
      { key: "ev", val: expM, label: `均:${expM}`, color: "#f59e0b", row: 1 },
      { key: "p90", val: p90, label: `P90:${p90}`, color: "#38bdf8", row: 0 },
      { key: "p95", val: p95, label: `P95:${p95}`, color: "#8a909e", row: 1 }
    ];
    if (
      inventoryModules !== null &&
      inventoryModules !== undefined &&
      Number(inventoryModules) >= xMin &&
      Number(inventoryModules) <= xMax
    ) {
      rawMarkers.push({
        key: "inv",
        val: Number(inventoryModules),
        label: `库存:${Number(inventoryModules)}`,
        color: "#a78bfa",
        row: 0
      });
    }

    // Group markers that land at the exact same x pixel
    const groupedMarkers = [];
    for (const m of rawMarkers) {
      const x = mapX(m.val);
      const existing = groupedMarkers.find((g) => Math.abs(g.x - x) < 2.5);
      if (existing) {
        existing.labels.push(m.label);
      } else {
        groupedMarkers.push({ x, color: m.color, row: m.row, labels: [m.label] });
      }
    }
    groupedMarkers.sort((a, b) => a.x - b.x);
    const lastRowX = [-999, -999];
    const markersSvg = groupedMarkers.map((g) => {
      const rowIdx = Math.abs(g.x - lastRowX[g.row]) < 52 ? (1 - g.row) : g.row;
      let tx = Math.max(24, Math.min(W - 24, g.x));
      if (Math.abs(tx - lastRowX[rowIdx]) < 44) {
        tx = Math.min(W - 24, lastRowX[rowIdx] + 44);
      }
      lastRowX[rowIdx] = tx;
      const ly = rowIdx === 0 ? 10 : 19;
      const textLabel = g.labels.join("/");
      return `
        <line x1="${g.x.toFixed(1)}" y1="${padT - 2}" x2="${g.x.toFixed(1)}" y2="${baseY}" stroke="${g.color}" stroke-width="1" stroke-dasharray="2.5,2.5" opacity="0.82" />
        <text x="${tx.toFixed(1)}" y="${ly}" fill="${g.color}" font-size="8.5" font-weight="700" text-anchor="middle">${textLabel}</text>
      `;
    }).join("");

    // X-axis 5 ticks
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
      const val = Math.round(xMin + r * xSpan);
      const tx = mapX(val);
      const anchor = idx === 0 ? "start" : (idx === 4 ? "end" : "middle");
      const suffix = idx === 4 ? "石" : "";
      return `<text x="${tx.toFixed(1)}" y="${H - 6}" fill="#8a909e" font-size="8.5" text-anchor="${anchor}">${val}${suffix}</text>`;
    }).join("");

    return `
      <svg class="cost-dist-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="单件模组消耗概率分布与累计曲线">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#8ec0a4" stop-opacity="0.32" />
            <stop offset="${pct50.toFixed(2)}%" stop-color="#38bdf8" stop-opacity="0.28" />
            <stop offset="${pct90.toFixed(2)}%" stop-color="#f59e0b" stop-opacity="0.24" />
            <stop offset="${pct95.toFixed(2)}%" stop-color="#f43f5e" stop-opacity="0.20" />
            <stop offset="100%" stop-color="#f43f5e" stop-opacity="0.14" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${W - padR}" y2="${padT + plotH * 0.5}" stroke="rgba(138,144,158,0.14)" stroke-width="0.8" stroke-dasharray="2,3" />
        <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="rgba(138,144,158,0.32)" stroke-width="1" />
        <path d="${areaPath}" fill="url(#${gradId})" />
        <path d="${linePath}" fill="none" stroke="#e5e7eb" stroke-width="1.5" stroke-linejoin="round" />
        <path d="${cdfPath}" fill="none" stroke="rgba(56, 189, 248, 0.72)" stroke-width="1.2" stroke-dasharray="3,2.5" />
        ${markersSvg}
        ${ticks}
      </svg>
    `;
  }

  const NIKKE_CHART_SVG = { smoothSvgPath, buildCostDistributionSvg };
  global.NIKKE_CHART_SVG = NIKKE_CHART_SVG;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_CHART_SVG;
  }
})(typeof window !== "undefined" ? window : globalThis);
