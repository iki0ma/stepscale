import {
  WEEKDAY_NAMES,
  addDaysISO,
  clamp,
  cmToFeetInches,
  diffDaysISO,
  feetInchesToCm,
  formatDateLong,
  formatDateShort,
  formatDistance,
  formatNumber,
  formatWeight,
  formatWeightDelta,
  getTodayISO,
  kgToLb,
  lbToKg,
  runProjection,
  runStepSensitivity
} from './calculator.js';
import { ProjectionChart } from './chart.js';

const STORAGE_KEY = 'stepscale_state_v1';
const PALETTE_KEY = 'stepscale_palette';
const MODE_KEY = 'stepscale_mode';

const PALETTE_BG_COLORS = {
  horizon: { light: '#F6F9FC', dark: '#060E1A' },
  offgrid: { light: '#F4F4F4', dark: '#0B0B0C' },
  arc: { light: '#F3F4F7', dark: '#08091A' },
  typhoon: { light: '#F5F5F2', dark: '#0A0B08' }
};

const STEP_LEVELS = [4000, 7500, 10000, 12500, 15000];

function createDefaultState() {
  const today = getTodayISO();
  return {
    unit: 'metric',
    heightCm: 175,
    weightKg: 85,
    age: 32,
    sex: 'male',
    useCustomBmr: false,
    customBmr: 1789,
    dailySteps: 10000,
    startDate: today,
    targetDate: addDaysISO(today, 90),
    calorieMode: 'same',
    dailyCalories: 1850,
    weeklyCalories: [],
    weekdayCalories: [1850, 1850, 1850, 1850, 1850, 2000, 2000],
    viewMode: 'graph'
  };
}

function loadState() {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      weekdayCalories:
        Array.isArray(parsed.weekdayCalories) && parsed.weekdayCalories.length === 7
          ? parsed.weekdayCalories
          : defaults.weekdayCalories,
      weeklyCalories: Array.isArray(parsed.weeklyCalories) ? parsed.weeklyCalories : []
    };
  } catch {
    return defaults;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable in private mode
  }
}

function formatWalkDuration(steps) {
  const totalMin = Math.round(steps / 100);
  if (totalMin <= 0) return '0 min walk';
  if (totalMin < 60) return `${totalMin} min walk`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins === 0 ? `${hrs} hr walk` : `${hrs} hr ${mins} min walk`;
}

const state = loadState();
let currentPalette = 'horizon';
let currentAppearanceMode = 'system';

// DOM references
const els = {
  topbar: document.getElementById('topbar'),
  themeMetaLight: document.getElementById('theme-color-light'),
  themeMetaDark: document.getElementById('theme-color-dark'),
  openSettingsBtn: document.getElementById('open-settings-btn'),
  settingsDialog: document.getElementById('settings-dialog'),
  closeSettingsBtn: document.getElementById('close-settings-btn'),
  appearanceRadios: document.querySelectorAll('input[name="appearanceMode"]'),
  paletteRadios: document.querySelectorAll('input[name="colorPalette"]'),
  unitTopRadios: document.querySelectorAll('input[name="unitTop"]'),
  unitSettingsRadios: document.querySelectorAll('input[name="unitSettings"]'),
  installBtn: document.getElementById('install-btn'),
  installGuideNote: document.getElementById('install-guide-note'),
  settingsResetBtn: document.getElementById('settings-reset-btn'),

  sexRadios: document.querySelectorAll('input[name="sex"]'),
  calorieModeRadios: document.querySelectorAll('input[name="calorieMode"]'),
  viewModeRadios: document.querySelectorAll('input[name="viewMode"]'),

  heightMetricWrap: document.getElementById('height-metric-wrap'),
  heightImperialWrap: document.getElementById('height-imperial-wrap'),
  heightCm: document.getElementById('height-cm'),
  heightFt: document.getElementById('height-ft'),
  heightIn: document.getElementById('height-in'),

  weightLabel: document.getElementById('weight-label'),
  weightInput: document.getElementById('weight-input'),
  ageInput: document.getElementById('age-input'),
  customBmrToggle: document.getElementById('custom-bmr-toggle'),
  customBmrWrap: document.getElementById('custom-bmr-wrap'),
  customBmrInput: document.getElementById('custom-bmr-input'),

  stepsInput: document.getElementById('steps-input'),
  stepsSlider: document.getElementById('steps-slider'),
  stepsCadenceBars: document.getElementById('steps-cadence-bars'),
  stepsTicks: document.getElementById('steps-ticks'),
  stepsReadout: document.getElementById('steps-readout'),

  durationSelect: document.getElementById('duration-select'),
  startDate: document.getElementById('start-date'),
  targetDate: document.getElementById('target-date'),
  dateWarning: document.getElementById('date-warning'),

  caloriesSamePanel: document.getElementById('calories-same-panel'),
  caloriesWeekPanel: document.getElementById('calories-week-panel'),
  caloriesDayPanel: document.getElementById('calories-day-panel'),
  dailyCaloriesInput: document.getElementById('daily-calories-input'),
  dailyCaloriesSlider: document.getElementById('daily-calories-slider'),
  caloriesSameNote: document.getElementById('calories-same-note'),

  weeklyInputsList: document.getElementById('weekly-inputs-list'),
  weekSummaryNote: document.getElementById('week-summary-note'),
  fillWeeksBtn: document.getElementById('fill-weeks-btn'),

  weekdayInputsList: document.getElementById('weekday-inputs-list'),
  weekdaySummaryNote: document.getElementById('weekday-summary-note'),
  fillWeekdaysBtn: document.getElementById('fill-weekdays-btn'),

  projectedDateLabel: document.getElementById('projected-date-label'),
  projectedWeightVal: document.getElementById('projected-weight-val'),
  projectedDeltaVal: document.getElementById('projected-delta-val'),
  projectedSpanSub: document.getElementById('projected-span-sub'),

  bmiShiftText: document.getElementById('bmi-shift-text'),
  bmiMarkerStart: document.getElementById('bmi-marker-start'),
  bmiMarkerEnd: document.getElementById('bmi-marker-end'),
  bmiNowCaption: document.getElementById('bmi-now-caption'),
  bmiEndCaption: document.getElementById('bmi-end-caption'),

  kpiBmr: document.getElementById('kpi-bmr'),
  kpiStepBurn: document.getElementById('kpi-step-burn'),
  kpiStepSub: document.getElementById('kpi-step-sub'),
  kpiTdee: document.getElementById('kpi-tdee'),
  kpiBalance: document.getElementById('kpi-balance'),
  kpiBalanceSub: document.getElementById('kpi-balance-sub'),

  vizMetaLine: document.getElementById('viz-meta-line'),
  graphView: document.getElementById('graph-view'),
  tableView: document.getElementById('table-view'),
  chartContainer: document.getElementById('chart-container'),
  chartTooltip: document.getElementById('chart-tooltip'),
  tableCountLabel: document.getElementById('table-count-label'),
  projectionTableBody: document.getElementById('projection-table-body'),
  exportCsvBtn: document.getElementById('export-csv-btn'),

  sensitivityList: document.getElementById('sensitivity-list'),
  resetDefaultsBtn: document.getElementById('reset-defaults-btn')
};

const chart = new ProjectionChart(els.chartContainer, els.chartTooltip);
let lastProjection = null;

// Theme & Palette Management
function resolveAppearance(mode) {
  if (mode === 'dark' || mode === 'light') return mode;
  const prefersDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

function applyAppearanceAndPalette(palette, mode, persist = false) {
  currentPalette = PALETTE_BG_COLORS[palette] ? palette : 'horizon';
  currentAppearanceMode = mode === 'dark' || mode === 'light' ? mode : 'system';
  const resolvedTheme = resolveAppearance(currentAppearanceMode);

  document.documentElement.dataset.palette = currentPalette;
  document.documentElement.dataset.theme = resolvedTheme;

  const paletteColors = PALETTE_BG_COLORS[currentPalette];
  if (currentAppearanceMode === 'system') {
    if (els.themeMetaLight) els.themeMetaLight.setAttribute('content', paletteColors.light);
    if (els.themeMetaDark) els.themeMetaDark.setAttribute('content', paletteColors.dark);
  } else {
    const forcedHex = paletteColors[resolvedTheme];
    if (els.themeMetaLight) els.themeMetaLight.setAttribute('content', forcedHex);
    if (els.themeMetaDark) els.themeMetaDark.setAttribute('content', forcedHex);
  }
  const appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleStatus) {
    appleStatus.setAttribute('content', resolvedTheme === 'dark' ? 'black-translucent' : 'default');
  }

  els.paletteRadios.forEach((r) => {
    r.checked = r.value === currentPalette;
  });
  els.appearanceRadios.forEach((r) => {
    r.checked = r.value === currentAppearanceMode;
  });

  if (persist) {
    try {
      localStorage.setItem(PALETTE_KEY, currentPalette);
      localStorage.setItem(MODE_KEY, currentAppearanceMode);
    } catch {
      // Storage unavailable
    }
  }

  chart.refreshTheme();
}

function initAppearance() {
  let savedPalette = 'horizon';
  let savedMode = 'system';
  try {
    const p = localStorage.getItem(PALETTE_KEY);
    if (p && PALETTE_BG_COLORS[p]) savedPalette = p;
    const m = localStorage.getItem(MODE_KEY);
    if (m === 'light' || m === 'dark' || m === 'system') savedMode = m;
  } catch {
    // Storage unavailable
  }

  applyAppearanceAndPalette(savedPalette, savedMode, false);

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (currentAppearanceMode === 'system') {
        applyAppearanceAndPalette(currentPalette, 'system', false);
      }
    });
  }
}

// Settings modal open/close
els.openSettingsBtn.addEventListener('click', () => {
  els.settingsDialog.showModal();
});

els.closeSettingsBtn.addEventListener('click', () => {
  els.settingsDialog.close();
});

els.settingsDialog.addEventListener('click', (e) => {
  if (e.target === els.settingsDialog) {
    els.settingsDialog.close();
  }
});

els.appearanceRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    applyAppearanceAndPalette(currentPalette, radio.value, true);
  });
});

els.paletteRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    applyAppearanceAndPalette(radio.value, currentAppearanceMode, true);
  });
});

function setSliderFill(slider) {
  const min = Number(slider.min) || 0;
  const max = Number(slider.max) || 100;
  const val = clamp(Number(slider.value), min, max);
  const pct = ((val - min) / (max - min)) * 100;
  slider.style.setProperty('--pct', `${pct.toFixed(1)}%`);
}

function updateCadenceVisuals(steps) {
  const bars = els.stepsCadenceBars?.children;
  if (bars) {
    const litCount = Math.round((clamp(steps, 0, 25000) / 25000) * bars.length);
    for (let i = 0; i < bars.length; i++) {
      bars[i].classList.toggle('is-lit', i < litCount);
    }
  }
  if (els.stepsTicks) {
    els.stepsTicks.querySelectorAll('span[data-step-tick]').forEach((tick) => {
      tick.classList.toggle('is-current', Number(tick.dataset.stepTick) === steps);
    });
  }
}

function bmiToPercent(bmiVal) {
  return clamp(((bmiVal - 15) / 20) * 100, 1, 99);
}

function syncDurationSelect() {
  const diff = diffDaysISO(state.startDate, state.targetDate);
  const presets = ['30', '60', '90', '180', '365'];
  els.durationSelect.value = presets.includes(String(diff)) ? String(diff) : 'custom';
}

function ensureWeeklyArray(weeksCount) {
  const base = clamp(Number(state.dailyCalories) || 1850, 500, 8000);
  if (!Array.isArray(state.weeklyCalories)) state.weeklyCalories = [];
  while (state.weeklyCalories.length < weeksCount) {
    state.weeklyCalories.push(base);
  }
}

function renderWeeklyInputs(weeksCount) {
  ensureWeeklyArray(weeksCount);
  const frag = document.createDocumentFragment();
  for (let w = 0; w < weeksCount; w++) {
    const startIso = addDaysISO(state.startDate, w * 7);
    const endIso = addDaysISO(
      state.startDate,
      Math.min(diffDaysISO(state.startDate, state.targetDate), w * 7 + 6)
    );
    const row = document.createElement('div');
    row.className = 'schedule-item';
    row.innerHTML = `
      <label class="schedule-item-label" for="week-cal-${w}">
        Week ${w + 1}
        <span class="schedule-item-sub">${formatDateShort(startIso)} to ${formatDateShort(endIso)}</span>
      </label>
      <div class="unit-input">
        <input type="number" id="week-cal-${w}" data-week="${w}" min="500" max="8000" step="25"
          value="${Math.round(state.weeklyCalories[w])}" inputmode="numeric" />
        <span class="input-suffix">kcal</span>
      </div>
    `;
    frag.appendChild(row);
  }
  els.weeklyInputsList.innerHTML = '';
  els.weeklyInputsList.appendChild(frag);
}

function renderWeekdayInputs() {
  const frag = document.createDocumentFragment();
  WEEKDAY_NAMES.forEach((name, idx) => {
    const row = document.createElement('div');
    row.className = 'schedule-item';
    row.innerHTML = `
      <label class="schedule-item-label" for="weekday-cal-${idx}">${name}</label>
      <div class="unit-input">
        <input type="number" id="weekday-cal-${idx}" data-weekday="${idx}" min="500" max="8000" step="25"
          value="${Math.round(state.weekdayCalories[idx])}" inputmode="numeric" />
        <span class="input-suffix">kcal</span>
      </div>
    `;
    frag.appendChild(row);
  });
  els.weekdayInputsList.innerHTML = '';
  els.weekdayInputsList.appendChild(frag);
}

function syncControlsFromState() {
  els.unitTopRadios.forEach((r) => {
    r.checked = r.value === state.unit;
  });
  els.unitSettingsRadios.forEach((r) => {
    r.checked = r.value === state.unit;
  });
  els.sexRadios.forEach((r) => {
    r.checked = r.value === state.sex;
  });
  els.calorieModeRadios.forEach((r) => {
    r.checked = r.value === state.calorieMode;
  });
  els.viewModeRadios.forEach((r) => {
    r.checked = r.value === state.viewMode;
  });

  const isImperial = state.unit === 'imperial';
  els.heightMetricWrap.hidden = isImperial;
  els.heightImperialWrap.hidden = !isImperial;

  if (isImperial) {
    const { feet, inches } = cmToFeetInches(state.heightCm);
    els.heightFt.value = String(feet);
    els.heightIn.value = String(inches);
    els.weightLabel.textContent = 'Weight (lb)';
    els.weightInput.min = '66';
    els.weightInput.max = '660';
    els.weightInput.value = kgToLb(state.weightKg).toFixed(1);
  } else {
    els.heightCm.value = String(Math.round(state.heightCm));
    els.weightLabel.textContent = 'Weight (kg)';
    els.weightInput.min = '30';
    els.weightInput.max = '300';
    els.weightInput.value = Number(state.weightKg).toFixed(1);
  }

  els.ageInput.value = String(Math.round(state.age));
  els.customBmrToggle.checked = Boolean(state.useCustomBmr);
  els.customBmrWrap.hidden = !state.useCustomBmr;
  els.customBmrInput.value = String(Math.round(state.customBmr));

  els.stepsInput.value = String(Math.round(state.dailySteps));
  els.stepsSlider.value = String(clamp(state.dailySteps, 0, 25000));
  setSliderFill(els.stepsSlider);
  updateCadenceVisuals(state.dailySteps);

  els.startDate.value = state.startDate;
  els.targetDate.value = state.targetDate;
  syncDurationSelect();

  els.dailyCaloriesInput.value = String(Math.round(state.dailyCalories));
  els.dailyCaloriesSlider.value = String(clamp(state.dailyCalories, 1000, 4000));
  setSliderFill(els.dailyCaloriesSlider);

  els.caloriesSamePanel.hidden = state.calorieMode !== 'same';
  els.caloriesWeekPanel.hidden = state.calorieMode !== 'week';
  els.caloriesDayPanel.hidden = state.calorieMode !== 'day';

  els.graphView.hidden = state.viewMode !== 'graph';
  els.tableView.hidden = state.viewMode !== 'table';
}

function updateDisplay() {
  const projection = runProjection(state);
  lastProjection = projection;
  const { days, summary, spanDays, weeksCount, clampedTarget } = projection;

  updateCadenceVisuals(state.dailySteps);

  const rawDiff = diffDaysISO(state.startDate, state.targetDate);
  if (rawDiff < 1) {
    els.dateWarning.textContent =
      'Target date must be after start date. Showing a 1-day minimum forecast.';
    els.dateWarning.hidden = false;
  } else if (clampedTarget) {
    els.dateWarning.textContent = 'Forecast is capped at 730 days (2 years) for clarity.';
    els.dateWarning.hidden = false;
  } else {
    els.dateWarning.hidden = true;
  }

  const distStr = formatDistance(summary.startDistanceKm, state.unit);
  const walkTimeStr = formatWalkDuration(state.dailySteps);
  els.stepsReadout.innerHTML =
    `<strong>${distStr}</strong> (${walkTimeStr}) · ` +
    `<span class="accent-num">+${formatNumber(summary.startStepBurn)} kcal/day</span> · ` +
    `${summary.equivalentMultiplier.toFixed(2)}x BMR`;

  const sameBalance = summary.startTdee - state.dailyCalories;
  if (Math.abs(sameBalance) < 1) {
    els.caloriesSameNote.textContent = 'Matches your starting maintenance TDEE.';
  } else if (sameBalance > 0) {
    els.caloriesSameNote.textContent = `Starts at a ${formatNumber(sameBalance)} kcal/day deficit applied every day.`;
  } else {
    els.caloriesSameNote.textContent = `Starts at a ${formatNumber(Math.abs(sameBalance))} kcal/day surplus applied every day.`;
  }

  if (state.calorieMode === 'week') {
    const existingCount = els.weeklyInputsList.querySelectorAll('input').length;
    if (existingCount !== weeksCount) {
      renderWeeklyInputs(weeksCount);
    }
    els.weekSummaryNote.textContent = `Average across ${weeksCount} weeks: ${formatNumber(summary.averageIntake)} kcal/day`;
  }

  if (state.calorieMode === 'day') {
    if (!els.weekdayInputsList.children.length) {
      renderWeekdayInputs();
    }
    const wkAvg = state.weekdayCalories.reduce((a, b) => a + b, 0) / 7;
    els.weekdaySummaryNote.textContent = `Weekly average: ${formatNumber(wkAvg)} kcal/day`;
  }

  els.projectedDateLabel.textContent = `Projected weight on ${formatDateLong(summary.endDate)}`;
  els.projectedWeightVal.textContent = formatWeight(summary.endWeightKg, state.unit);
  els.projectedDeltaVal.textContent = formatWeightDelta(summary.totalChangeKg, state.unit);
  els.projectedDeltaVal.classList.remove('is-gain', 'is-flat');
  if (summary.totalChangeKg > 0.05) {
    els.projectedDeltaVal.classList.add('is-gain');
  } else if (Math.abs(summary.totalChangeKg) <= 0.05) {
    els.projectedDeltaVal.classList.add('is-flat');
  }

  const weeklyRateKg = (summary.totalChangeKg / spanDays) * 7;
  els.projectedSpanSub.textContent =
    `Over ${spanDays} ${spanDays === 1 ? 'day' : 'days'} (${formatWeightDelta(weeklyRateKg, state.unit)}/week avg)`;

  els.bmiShiftText.textContent = `${summary.startBmi.value.toFixed(1)} to ${summary.endBmi.value.toFixed(1)}`;
  els.bmiMarkerStart.style.left = `${bmiToPercent(summary.startBmi.value)}%`;
  els.bmiMarkerEnd.style.left = `${bmiToPercent(summary.endBmi.value)}%`;
  els.bmiNowCaption.textContent = `Now: ${summary.startBmi.value.toFixed(1)} (${summary.startBmi.category})`;
  els.bmiEndCaption.textContent = `Target: ${summary.endBmi.value.toFixed(1)} (${summary.endBmi.category})`;

  els.kpiBmr.textContent = formatNumber(summary.startBmr);
  els.kpiStepBurn.textContent = `+${formatNumber(summary.startStepBurn)}`;
  const stepsLabel =
    state.dailySteps >= 1000
      ? `${(state.dailySteps / 1000).toFixed(state.dailySteps % 1000 === 0 ? 0 : 1)}k`
      : String(state.dailySteps);
  els.kpiStepSub.textContent = `kcal from ${stepsLabel} steps`;
  els.kpiTdee.textContent = formatNumber(summary.startTdee);

  const avgBal = summary.averageBalance;
  els.kpiBalance.classList.remove('is-deficit', 'is-surplus');
  if (Math.abs(avgBal) < 1) {
    els.kpiBalance.textContent = '0';
    els.kpiBalanceSub.textContent = 'kcal/day maintenance';
  } else if (avgBal > 0) {
    els.kpiBalance.textContent = `-${formatNumber(avgBal)}`;
    els.kpiBalance.classList.add('is-deficit');
    els.kpiBalanceSub.textContent = 'kcal/day avg deficit';
  } else {
    els.kpiBalance.textContent = `+${formatNumber(Math.abs(avgBal))}`;
    els.kpiBalance.classList.add('is-surplus');
    els.kpiBalanceSub.textContent = 'kcal/day avg surplus';
  }

  els.vizMetaLine.textContent =
    `${formatDateShort(summary.startDate)} to ${formatDateShort(summary.endDate)} · ` +
    `${formatNumber(summary.averageIntake)} kcal/day avg intake`;

  if (state.viewMode === 'graph') {
    chart.render(projection, state.unit);
  } else {
    renderTable(days);
  }

  renderStepSensitivity();
  saveState(state);
}

function renderTable(days) {
  els.tableCountLabel.textContent = `Showing ${days.length} daily rows from ${formatDateShort(days[0].date)} to ${formatDateShort(days[days.length - 1].date)}`;
  const rowsHtml = days
    .map((d) => {
      const deltaClass =
        d.deltaFromStartKg < -0.05 ? 'cell-loss' : d.deltaFromStartKg > 0.05 ? 'cell-gain' : '';
      const balSign = d.balance > 0.5 ? '-' : d.balance < -0.5 ? '+' : '';
      const balClass = d.balance > 0.5 ? 'cell-loss' : d.balance < -0.5 ? 'cell-gain' : '';
      return `
        <tr>
          <td>${formatDateLong(d.date)}</td>
          <td class="num"><strong>${formatWeight(d.weightKg, state.unit)}</strong></td>
          <td class="num ${deltaClass}">${formatWeightDelta(d.deltaFromStartKg, state.unit)}</td>
          <td class="num">${formatNumber(d.intakeKcal)}</td>
          <td class="num">+${formatNumber(d.stepBurnKcal)}</td>
          <td class="num">${formatNumber(d.tdee)}</td>
          <td class="num ${balClass}">${balSign}${formatNumber(Math.abs(d.balance))}</td>
          <td class="num">${d.bmi.value.toFixed(1)}</td>
        </tr>
      `;
    })
    .join('');
  els.projectionTableBody.innerHTML = rowsHtml;
}

function renderStepSensitivity() {
  const levels = STEP_LEVELS.includes(state.dailySteps)
    ? STEP_LEVELS
    : [...STEP_LEVELS, state.dailySteps].sort((a, b) => a - b);

  const scenarios = runStepSensitivity(state, levels);
  const maxStepBurn = Math.max(1, ...scenarios.map((s) => s.stepBurnKcal));

  els.sensitivityList.innerHTML = scenarios
    .map((sc) => {
      const isActive = sc.steps === state.dailySteps;
      const pct = Math.max(6, Math.round((sc.stepBurnKcal / maxStepBurn) * 100));
      const isGain = sc.totalChangeKg > 0.05;
      return `
        <button
          type="button"
          class="sensitivity-row ${isActive ? 'is-active' : ''}"
          role="option"
          aria-selected="${isActive}"
          data-steps="${sc.steps}"
        >
          <div class="sensitivity-steps">
            ${formatNumber(sc.steps)} steps
            <span>${formatDistance(sc.distanceKm, state.unit)} · +${formatNumber(sc.stepBurnKcal)} kcal</span>
          </div>
          <div class="sensitivity-bar-track" aria-hidden="true">
            <div class="sensitivity-bar-fill" style="width: ${pct}%"></div>
          </div>
          <div class="sensitivity-result">
            <strong>${formatWeight(sc.endWeightKg, state.unit)}</strong>
            <span class="${isGain ? 'is-gain' : ''}">${formatWeightDelta(sc.totalChangeKg, state.unit)}</span>
          </div>
        </button>
      `;
    })
    .join('');
}

function downloadCsv() {
  if (!lastProjection) return;
  const unitLabel = state.unit === 'imperial' ? 'lb' : 'kg';
  const header = [
    'Date',
    `Weight (${unitLabel})`,
    `Change (${unitLabel})`,
    'Intake (kcal)',
    'BMR (kcal)',
    'Step Burn (kcal)',
    'TDEE (kcal)',
    'Daily Balance (kcal)',
    'BMI'
  ];
  const lines = [header.join(',')];
  lastProjection.days.forEach((d) => {
    const w = state.unit === 'imperial' ? kgToLb(d.weightKg) : d.weightKg;
    const ch = state.unit === 'imperial' ? kgToLb(d.deltaFromStartKg) : d.deltaFromStartKg;
    lines.push(
      [
        d.date,
        w.toFixed(2),
        ch.toFixed(2),
        Math.round(d.intakeKcal),
        Math.round(d.bmr),
        Math.round(d.stepBurnKcal),
        Math.round(d.tdee),
        Math.round(-d.balance),
        d.bmi.value.toFixed(2)
      ].join(',')
    );
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stepscale-projection-${state.startDate}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function setUnit(unitValue) {
  state.unit = unitValue;
  syncControlsFromState();
  updateDisplay();
}

els.unitTopRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (radio.checked) setUnit(radio.value);
  });
});

els.unitSettingsRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (radio.checked) setUnit(radio.value);
  });
});

els.sexRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    state.sex = radio.value;
    updateDisplay();
  });
});

els.heightCm.addEventListener('input', () => {
  const val = parseFloat(els.heightCm.value);
  if (Number.isFinite(val)) {
    state.heightCm = clamp(val, 100, 250);
    updateDisplay();
  }
});

function handleImperialHeightChange() {
  const ft = clamp(parseInt(els.heightFt.value, 10) || 0, 3, 8);
  const inches = clamp(parseInt(els.heightIn.value, 10) || 0, 0, 11);
  state.heightCm = clamp(feetInchesToCm(ft, inches), 100, 250);
  updateDisplay();
}
els.heightFt.addEventListener('input', handleImperialHeightChange);
els.heightIn.addEventListener('input', handleImperialHeightChange);

els.weightInput.addEventListener('input', () => {
  const val = parseFloat(els.weightInput.value);
  if (Number.isFinite(val)) {
    const kg = state.unit === 'imperial' ? lbToKg(val) : val;
    state.weightKg = clamp(kg, 30, 300);
    updateDisplay();
  }
});

els.ageInput.addEventListener('input', () => {
  const val = parseInt(els.ageInput.value, 10);
  if (Number.isFinite(val)) {
    state.age = clamp(val, 14, 100);
    updateDisplay();
  }
});

els.customBmrToggle.addEventListener('change', () => {
  state.useCustomBmr = els.customBmrToggle.checked;
  els.customBmrWrap.hidden = !state.useCustomBmr;
  if (state.useCustomBmr && lastProjection) {
    state.customBmr = Math.round(lastProjection.summary.startBmr);
    els.customBmrInput.value = String(state.customBmr);
  }
  updateDisplay();
});

els.customBmrInput.addEventListener('input', () => {
  const val = parseFloat(els.customBmrInput.value);
  if (Number.isFinite(val)) {
    state.customBmr = clamp(val, 600, 5000);
    updateDisplay();
  }
});

function setSteps(steps) {
  state.dailySteps = clamp(steps, 0, 50000);
  els.stepsInput.value = String(state.dailySteps);
  els.stepsSlider.value = String(clamp(state.dailySteps, 0, 25000));
  setSliderFill(els.stepsSlider);
  updateDisplay();
}

els.stepsSlider.addEventListener('input', () => {
  setSteps(parseInt(els.stepsSlider.value, 10) || 0);
});

els.stepsInput.addEventListener('input', () => {
  const val = parseInt(els.stepsInput.value, 10);
  if (Number.isFinite(val)) {
    state.dailySteps = clamp(val, 0, 50000);
    els.stepsSlider.value = String(clamp(state.dailySteps, 0, 25000));
    setSliderFill(els.stepsSlider);
    updateDisplay();
  }
});

els.stepsTicks.addEventListener('click', (e) => {
  const tick = e.target.closest('span[data-step-tick]');
  if (!tick) return;
  const steps = parseInt(tick.dataset.stepTick, 10);
  if (Number.isFinite(steps)) setSteps(steps);
});

els.durationSelect.addEventListener('change', () => {
  const val = els.durationSelect.value;
  if (val !== 'custom') {
    const days = parseInt(val, 10);
    state.targetDate = addDaysISO(state.startDate, days);
    els.targetDate.value = state.targetDate;
    updateDisplay();
  }
});

els.startDate.addEventListener('change', () => {
  if (els.startDate.value) {
    const prevSpan = Math.max(1, diffDaysISO(state.startDate, state.targetDate));
    state.startDate = els.startDate.value;
    if (diffDaysISO(state.startDate, state.targetDate) < 1) {
      state.targetDate = addDaysISO(state.startDate, prevSpan);
      els.targetDate.value = state.targetDate;
    }
    syncDurationSelect();
    if (state.calorieMode === 'week') {
      renderWeeklyInputs(
        Math.ceil(Math.max(1, diffDaysISO(state.startDate, state.targetDate)) / 7)
      );
    }
    updateDisplay();
  }
});

els.targetDate.addEventListener('change', () => {
  if (els.targetDate.value) {
    state.targetDate = els.targetDate.value;
    syncDurationSelect();
    if (state.calorieMode === 'week') {
      renderWeeklyInputs(
        Math.ceil(Math.max(1, diffDaysISO(state.startDate, state.targetDate)) / 7)
      );
    }
    updateDisplay();
  }
});

els.calorieModeRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    state.calorieMode = radio.value;
    els.caloriesSamePanel.hidden = state.calorieMode !== 'same';
    els.caloriesWeekPanel.hidden = state.calorieMode !== 'week';
    els.caloriesDayPanel.hidden = state.calorieMode !== 'day';
    if (state.calorieMode === 'week') {
      const weeksCount = Math.ceil(
        Math.max(1, diffDaysISO(state.startDate, state.targetDate)) / 7
      );
      renderWeeklyInputs(weeksCount);
    } else if (state.calorieMode === 'day') {
      renderWeekdayInputs();
    }
    updateDisplay();
  });
});

els.dailyCaloriesSlider.addEventListener('input', () => {
  state.dailyCalories = clamp(parseInt(els.dailyCaloriesSlider.value, 10) || 1850, 500, 8000);
  els.dailyCaloriesInput.value = String(state.dailyCalories);
  setSliderFill(els.dailyCaloriesSlider);
  updateDisplay();
});

els.dailyCaloriesInput.addEventListener('input', () => {
  const val = parseInt(els.dailyCaloriesInput.value, 10);
  if (Number.isFinite(val)) {
    state.dailyCalories = clamp(val, 500, 8000);
    els.dailyCaloriesSlider.value = String(clamp(state.dailyCalories, 1000, 4000));
    setSliderFill(els.dailyCaloriesSlider);
    updateDisplay();
  }
});

els.weeklyInputsList.addEventListener('input', (e) => {
  const input = e.target.closest('input[data-week]');
  if (!input) return;
  const idx = parseInt(input.dataset.week, 10);
  const val = parseInt(input.value, 10);
  if (Number.isFinite(val)) {
    state.weeklyCalories[idx] = clamp(val, 500, 8000);
    updateDisplay();
  }
});

els.fillWeeksBtn.addEventListener('click', () => {
  const weeksCount = Math.ceil(Math.max(1, diffDaysISO(state.startDate, state.targetDate)) / 7);
  state.weeklyCalories = Array.from({ length: weeksCount }, () => state.dailyCalories);
  renderWeeklyInputs(weeksCount);
  updateDisplay();
});

els.weekdayInputsList.addEventListener('input', (e) => {
  const input = e.target.closest('input[data-weekday]');
  if (!input) return;
  const idx = parseInt(input.dataset.weekday, 10);
  const val = parseInt(input.value, 10);
  if (Number.isFinite(val)) {
    state.weekdayCalories[idx] = clamp(val, 500, 8000);
    updateDisplay();
  }
});

els.fillWeekdaysBtn.addEventListener('click', () => {
  state.weekdayCalories = Array.from({ length: 7 }, () => state.dailyCalories);
  renderWeekdayInputs();
  updateDisplay();
});

els.viewModeRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    state.viewMode = radio.value;
    els.graphView.hidden = state.viewMode !== 'graph';
    els.tableView.hidden = state.viewMode !== 'table';
    updateDisplay();
  });
});

els.sensitivityList.addEventListener('click', (e) => {
  const row = e.target.closest('.sensitivity-row[data-steps]');
  if (!row) return;
  const steps = parseInt(row.dataset.steps, 10);
  if (Number.isFinite(steps)) setSteps(steps);
});

els.exportCsvBtn.addEventListener('click', downloadCsv);

function resetCalculator() {
  const fresh = createDefaultState();
  Object.assign(state, fresh);
  syncControlsFromState();
  if (state.calorieMode === 'week') renderWeeklyInputs(13);
  if (state.calorieMode === 'day') renderWeekdayInputs();
  updateDisplay();
}

els.resetDefaultsBtn.addEventListener('click', resetCalculator);
els.settingsResetBtn.addEventListener('click', () => {
  resetCalculator();
  els.settingsDialog.close();
});

// Sticky header scroll separation
function updateHeaderScroll() {
  els.topbar.classList.toggle('is-scrolled', window.scrollY > 8);
}
window.addEventListener('scroll', updateHeaderScroll, { passive: true });
updateHeaderScroll();

// PWA Install Handling & Service Worker Registration
let deferredInstallPrompt = null;
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

if (!isStandalone) {
  els.installBtn.hidden = false;
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (!isStandalone) {
    els.installBtn.hidden = false;
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  els.installBtn.hidden = true;
  els.installGuideNote.hidden = true;
});

els.installBtn.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      els.installBtn.hidden = true;
    }
    deferredInstallPrompt = null;
  } else {
    els.installGuideNote.hidden = false;
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker registration skipped in unsupported context
    });
  });
}

// Initial boot
initAppearance();
syncControlsFromState();
updateDisplay();
