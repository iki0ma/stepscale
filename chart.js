import {
  formatDateLong,
  formatDateShort,
  formatNumber,
  formatWeight,
  formatWeightDelta,
  kgToLb
} from './calculator.js';

function niceTicks(minVal, maxVal, targetCount = 5) {
  const range = Math.max(0.5, maxVal - minVal);
  const rawStep = range / (targetCount - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let niceStep;
  if (norm <= 1) niceStep = 1 * mag;
  else if (norm <= 2) niceStep = 2 * mag;
  else if (norm <= 2.5) niceStep = 2.5 * mag;
  else if (norm <= 5) niceStep = 5 * mag;
  else niceStep = 10 * mag;

  const start = Math.floor(minVal / niceStep) * niceStep;
  const end = Math.ceil(maxVal / niceStep) * niceStep;
  const ticks = [];
  for (let v = start; v <= end + niceStep * 0.001; v += niceStep) {
    ticks.push(Number(v.toFixed(4)));
  }
  return { min: start, max: end, ticks };
}

export class ProjectionChart {
  constructor(container, tooltipEl) {
    this.container = container;
    this.tooltipEl = tooltipEl;
    this.lastData = null;
    this.lastUnit = 'metric';

    this.resizeObserver = new ResizeObserver(() => {
      if (this.lastData) {
        this.render(this.lastData, this.lastUnit);
      }
    });
    this.resizeObserver.observe(this.container);
  }

  refreshTheme() {
    if (this.lastData) {
      this.render(this.lastData, this.lastUnit);
    }
  }

  render(projection, unit) {
    this.lastData = projection;
    this.lastUnit = unit;

    const { days, healthyRange } = projection;
    if (!days || days.length < 2) return;

    const rect = this.container.getBoundingClientRect();
    const width = Math.max(300, Math.round(rect.width || 680));
    const isCompact = width < 480;
    const height = isCompact ? 290 : 350;

    const pad = {
      top: 26,
      right: isCompact ? 16 : 24,
      bottom: 42,
      left: isCompact ? 48 : 58
    };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const toDisplayWeight = (kg) => (unit === 'imperial' ? kgToLb(kg) : kg);
    const unitLabel = unit === 'imperial' ? 'lb' : 'kg';

    const weights = days.map((d) => toDisplayWeight(d.weightKg));
    const rawMin = Math.min(...weights);
    const rawMax = Math.max(...weights);
    const span = Math.max(1.2, rawMax - rawMin);
    const yScale = niceTicks(rawMin - span * 0.14, rawMax + span * 0.14, isCompact ? 4 : 5);

    const xFor = (idx) => pad.left + (idx / (days.length - 1)) * plotW;
    const yFor = (w) =>
      pad.top + plotH - ((w - yScale.min) / Math.max(0.0001, yScale.max - yScale.min)) * plotH;

    const points = days.map((d, i) => [xFor(i), yFor(toDisplayWeight(d.weightKg))]);
    const linePath = points
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
      .join(' ');
    const areaPath =
      `${linePath} L${points[points.length - 1][0].toFixed(2)},${(pad.top + plotH).toFixed(2)} ` +
      `L${points[0][0].toFixed(2)},${(pad.top + plotH).toFixed(2)} Z`;

    const rootStyles = getComputedStyle(document.documentElement);
    const areaColor = rootStyles.getPropertyValue('--chart-area').trim() || '#14B0EB';
    const isDark = document.documentElement.dataset.theme === 'dark';
    const areaTopOpacity = isDark ? '0.24' : '0.18';

    const healthyMin = toDisplayWeight(healthyRange.minKg);
    const healthyMax = toDisplayWeight(healthyRange.maxKg);
    let healthyBandMarkup = '';
    if (healthyMax >= yScale.min && healthyMin <= yScale.max) {
      const bandTop = yFor(Math.min(healthyMax, yScale.max));
      const bandBottom = yFor(Math.max(healthyMin, yScale.min));
      const bandH = Math.max(0, bandBottom - bandTop);
      if (bandH > 6) {
        const showLabel = bandH >= 24 && !isCompact;
        healthyBandMarkup = `
          <rect x="${pad.left}" y="${bandTop.toFixed(1)}" width="${plotW}" height="${bandH.toFixed(1)}"
            class="chart-healthy-band" />
          ${
            showLabel
              ? `<text x="${(pad.left + plotW - 8).toFixed(1)}" y="${(bandTop + 18).toFixed(1)}"
                  text-anchor="end" class="chart-band-label">Healthy BMI range</text>`
              : ''
          }
        `;
      }
    }

    const yGridMarkup = yScale.ticks
      .map((tick) => {
        const y = yFor(tick);
        const label = Number.isInteger(tick) ? String(tick) : tick.toFixed(1);
        return `
          <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${pad.left + plotW}" y2="${y.toFixed(1)}" class="chart-grid-line" />
          <text x="${pad.left - 10}" y="${(y + 4.5).toFixed(1)}" text-anchor="end" class="chart-axis-text">${label}</text>
        `;
      })
      .join('');

    const xTickCount = isCompact ? 4 : 6;
    const xIndices = [];
    for (let t = 0; t < xTickCount; t++) {
      const idx = Math.round((t / (xTickCount - 1)) * (days.length - 1));
      if (!xIndices.includes(idx)) xIndices.push(idx);
    }

    const xTicksMarkup = xIndices
      .map((idx, pos) => {
        const x = xFor(idx);
        const anchor = pos === 0 ? 'start' : pos === xIndices.length - 1 ? 'end' : 'middle';
        return `
          <text x="${x.toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="${anchor}" class="chart-axis-text">
            ${formatDateShort(days[idx].date)}
          </text>
        `;
      })
      .join('');

    const startY = yFor(weights[0]);
    const endX = points[points.length - 1][0];
    const endY = points[points.length - 1][1];
    const isDescending = weights[weights.length - 1] <= weights[0];

    const startLabelY = isDescending
      ? Math.max(pad.top + 14, startY - 12)
      : Math.min(pad.top + plotH - 6, startY + 20);
    const endLabelY = isDescending
      ? Math.min(pad.top + plotH - 6, endY + 22)
      : Math.max(pad.top + 14, endY - 12);

    this.container.innerHTML = `
      <svg class="projection-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"
        aria-label="Weight projection chart from ${formatDateLong(days[0].date)} to ${formatDateLong(days[days.length - 1].date)}">
        <defs>
          <linearGradient id="stepScaleAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${areaColor}" stop-opacity="${areaTopOpacity}" />
            <stop offset="100%" stop-color="${areaColor}" stop-opacity="0.01" />
          </linearGradient>
        </defs>

        ${healthyBandMarkup}
        ${yGridMarkup}

        <line x1="${pad.left}" y1="${startY.toFixed(1)}" x2="${pad.left + plotW}" y2="${startY.toFixed(1)}"
          class="chart-baseline" />

        <path d="${areaPath}" fill="url(#stepScaleAreaGrad)" />
        <path d="${linePath}" class="chart-line-path" />

        <circle cx="${points[0][0].toFixed(1)}" cy="${startY.toFixed(1)}" r="4.5" class="chart-anchor-start" />
        <circle cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="10.5" class="chart-anchor-halo" />
        <circle cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="5" class="chart-anchor-end" />

        <text x="${(points[0][0] + 8).toFixed(1)}" y="${startLabelY.toFixed(1)}" text-anchor="start" class="chart-endpoint-label">
          ${weights[0].toFixed(1)} ${unitLabel}
        </text>
        <text x="${(endX - 8).toFixed(1)}" y="${endLabelY.toFixed(1)}" text-anchor="end" class="chart-endpoint-label chart-endpoint-target">
          ${weights[weights.length - 1].toFixed(1)} ${unitLabel}
        </text>

        ${xTicksMarkup}

        <g class="chart-hover-layer" style="display:none">
          <line class="chart-crosshair" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + plotH}" />
          <circle class="chart-hover-dot" cx="0" cy="0" r="5.5" />
        </g>

        <rect class="chart-hit-area" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"
          fill="transparent" />
      </svg>
    `;

    const svg = this.container.querySelector('svg');
    const hitArea = svg.querySelector('.chart-hit-area');
    const hoverLayer = svg.querySelector('.chart-hover-layer');
    const crosshair = svg.querySelector('.chart-crosshair');
    const hoverDot = svg.querySelector('.chart-hover-dot');

    const showPoint = (clientX) => {
      const svgRect = svg.getBoundingClientRect();
      const relX = clientX - svgRect.left;
      const ratio = Math.min(1, Math.max(0, (relX - pad.left) / plotW));
      const idx = Math.round(ratio * (days.length - 1));
      const day = days[idx];
      const [px, py] = points[idx];

      hoverLayer.style.display = 'block';
      crosshair.setAttribute('x1', px.toFixed(1));
      crosshair.setAttribute('x2', px.toFixed(1));
      hoverDot.setAttribute('cx', px.toFixed(1));
      hoverDot.setAttribute('cy', py.toFixed(1));

      const balanceAbs = formatNumber(Math.abs(day.balance));
      const balanceLabel =
        Math.abs(day.balance) < 1
          ? 'Maintenance'
          : day.balance > 0
            ? `${balanceAbs} kcal deficit`
            : `${balanceAbs} kcal surplus`;

      this.tooltipEl.innerHTML = `
        <div class="tooltip-date">${formatDateLong(day.date)}</div>
        <div class="tooltip-weight">
          <strong>${formatWeight(day.weightKg, unit)}</strong>
          <span class="tooltip-delta ${day.deltaFromStartKg <= 0 ? 'is-loss' : 'is-gain'}">
            ${formatWeightDelta(day.deltaFromStartKg, unit)}
          </span>
        </div>
        <div class="tooltip-grid">
          <span>Intake</span><span>${formatNumber(day.intakeKcal)} kcal</span>
          <span>TDEE</span><span>${formatNumber(day.tdee)} kcal</span>
          <span>Balance</span><span>${balanceLabel}</span>
          <span>BMI</span><span>${day.bmi.value.toFixed(1)} (${day.bmi.category})</span>
        </div>
      `;
      this.tooltipEl.hidden = false;

      const tipW = this.tooltipEl.offsetWidth || 218;
      const tipH = this.tooltipEl.offsetHeight || 124;
      const preferLeft = px + 18 + tipW > width - 8;
      let left = preferLeft ? px - tipW - 14 : px + 14;
      left = Math.max(8, Math.min(width - tipW - 8, left));
      let top = py - tipH / 2;
      top = Math.max(8, Math.min(height - tipH - 8, top));

      this.tooltipEl.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    };

    const hidePoint = () => {
      hoverLayer.style.display = 'none';
      this.tooltipEl.hidden = true;
    };

    hitArea.addEventListener('pointermove', (e) => showPoint(e.clientX));
    hitArea.addEventListener('pointerdown', (e) => showPoint(e.clientX));
    hitArea.addEventListener('pointerleave', hidePoint);
  }
}
