export const KCAL_PER_KG = 7700;
export const KG_TO_LB = 2.2046226218;
export const KM_TO_MI = 0.621371;
export const CM_PER_INCH = 2.54;
export const BASELINE_MULTIPLIER = 1.15;
export const WALK_KCAL_PER_KG_KM = 0.65;
export const MAX_PROJECTION_DAYS = 730;

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
];

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function parseISODate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

export function formatISODate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso, days) {
  const d = parseISODate(iso);
  if (!d) return getTodayISO();
  d.setUTCDate(d.getUTCDate() + days);
  return formatISODate(d);
}

export function diffDaysISO(startIso, endIso) {
  const a = parseISODate(startIso);
  const b = parseISODate(endIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

// Returns 0 for Monday through 6 for Sunday
export function getWeekdayIndex(iso) {
  const d = parseISODate(iso);
  if (!d) return 0;
  return (d.getUTCDay() + 6) % 7;
}

export function formatDateShort(iso) {
  const d = parseISODate(iso);
  if (!d) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

export function formatDateLong(iso) {
  const d = parseISODate(iso);
  if (!d) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

export function cmToFeetInches(cm) {
  const totalInches = Math.round(cm / CM_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetInchesToCm(feet, inches) {
  return (feet * 12 + inches) * CM_PER_INCH;
}

export function kgToLb(kg) {
  return kg * KG_TO_LB;
}

export function lbToKg(lb) {
  return lb / KG_TO_LB;
}

export function formatWeight(kg, unit, includeUnit = true) {
  const val = unit === 'imperial' ? kgToLb(kg) : kg;
  const formatted = val.toFixed(1);
  return includeUnit ? `${formatted} ${unit === 'imperial' ? 'lb' : 'kg'}` : formatted;
}

export function formatWeightDelta(deltaKg, unit) {
  const val = unit === 'imperial' ? kgToLb(deltaKg) : deltaKg;
  const abs = Math.abs(val).toFixed(1);
  const suffix = unit === 'imperial' ? 'lb' : 'kg';
  if (Math.abs(val) < 0.05) return `0.0 ${suffix}`;
  const sign = val > 0 ? '+' : '-';
  return `${sign}${abs} ${suffix}`;
}

export function formatDistance(km, unit) {
  if (unit === 'imperial') {
    return `${(km * KM_TO_MI).toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function calculateBmr({ weightKg, heightCm, age, sex, useCustomBmr, customBmr }) {
  if (useCustomBmr && Number.isFinite(customBmr) && customBmr > 0) {
    return customBmr;
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'female' ? base - 161 : base + 5;
}

export function calculateStepMetrics({ steps, weightKg, heightCm, sex }) {
  const strideFactor = sex === 'female' ? 0.413 : 0.415;
  const strideMeters = (heightCm / 100) * strideFactor;
  const distanceKm = (steps * strideMeters) / 1000;
  const stepBurnKcal = distanceKm * weightKg * WALK_KCAL_PER_KG_KM;
  return {
    strideMeters,
    distanceKm,
    stepBurnKcal
  };
}

export function calculateBmi(weightKg, heightCm) {
  const heightM = heightCm / 100;
  if (heightM <= 0) {
    return { value: 0, category: 'Unknown', tone: 'neutral' };
  }
  const value = weightKg / (heightM * heightM);
  if (value < 18.5) {
    return { value, category: 'Underweight', tone: 'caution' };
  }
  if (value < 25) {
    return { value, category: 'Healthy weight', tone: 'positive' };
  }
  if (value < 30) {
    return { value, category: 'Overweight', tone: 'caution' };
  }
  return { value, category: 'Obese', tone: 'alert' };
}

export function getHealthyWeightRange(heightCm) {
  const heightM = heightCm / 100;
  const sq = heightM * heightM;
  return {
    minKg: 18.5 * sq,
    maxKg: 24.9 * sq
  };
}

export function getIntakeForDay(state, dayIndex, isoDate) {
  const fallback = clamp(Number(state.dailyCalories) || 1850, 500, 8000);
  if (state.calorieMode === 'week') {
    const weekIndex = Math.floor(dayIndex / 7);
    const val = state.weeklyCalories?.[weekIndex];
    return Number.isFinite(val) ? clamp(val, 500, 8000) : fallback;
  }
  if (state.calorieMode === 'day') {
    const weekday = getWeekdayIndex(isoDate);
    const val = state.weekdayCalories?.[weekday];
    return Number.isFinite(val) ? clamp(val, 500, 8000) : fallback;
  }
  return fallback;
}

export function runProjection(state) {
  const heightCm = clamp(Number(state.heightCm) || 175, 100, 250);
  const startWeightKg = clamp(Number(state.weightKg) || 85, 30, 300);
  const age = clamp(Number(state.age) || 32, 14, 100);
  const sex = state.sex === 'female' ? 'female' : 'male';
  const dailySteps = clamp(Number(state.dailySteps) || 0, 0, 50000);
  const useCustomBmr = Boolean(state.useCustomBmr);
  const customBmr = clamp(Number(state.customBmr) || 1800, 600, 5000);

  const startDate = parseISODate(state.startDate) ? state.startDate : getTodayISO();
  let spanDays = diffDaysISO(startDate, state.targetDate);
  const clampedTarget = spanDays < 1 || spanDays > MAX_PROJECTION_DAYS;
  if (spanDays < 1) spanDays = 1;
  if (spanDays > MAX_PROJECTION_DAYS) spanDays = MAX_PROJECTION_DAYS;

  const days = [];
  let currentWeightKg = startWeightKg;
  let totalIntake = 0;
  let totalTdee = 0;
  let totalBalance = 0;

  for (let i = 0; i <= spanDays; i++) {
    const isoDate = addDaysISO(startDate, i);
    const bmr = calculateBmr({
      weightKg: currentWeightKg,
      heightCm,
      age,
      sex,
      useCustomBmr,
      customBmr
    });
    const stepMetrics = calculateStepMetrics({
      steps: dailySteps,
      weightKg: currentWeightKg,
      heightCm,
      sex
    });
    const baselineKcal = bmr * BASELINE_MULTIPLIER;
    const tdee = baselineKcal + stepMetrics.stepBurnKcal;
    const intakeKcal = getIntakeForDay(state, i, isoDate);
    const balance = tdee - intakeKcal; // positive = deficit, negative = surplus
    const bmi = calculateBmi(currentWeightKg, heightCm);

    days.push({
      dayIndex: i,
      date: isoDate,
      weightKg: currentWeightKg,
      deltaFromStartKg: currentWeightKg - startWeightKg,
      bmr,
      baselineKcal,
      stepBurnKcal: stepMetrics.stepBurnKcal,
      distanceKm: stepMetrics.distanceKm,
      tdee,
      intakeKcal,
      balance,
      bmi
    });

    if (i < spanDays) {
      totalIntake += intakeKcal;
      totalTdee += tdee;
      totalBalance += balance;
      currentWeightKg = Math.max(30, currentWeightKg - balance / KCAL_PER_KG);
    }
  }

  const first = days[0];
  const last = days[days.length - 1];
  const weeksCount = Math.ceil(spanDays / 7);
  const equivalentMultiplier = first.bmr > 0 ? first.tdee / first.bmr : BASELINE_MULTIPLIER;

  return {
    days,
    spanDays,
    weeksCount,
    clampedTarget,
    healthyRange: getHealthyWeightRange(heightCm),
    summary: {
      startDate: first.date,
      endDate: last.date,
      startWeightKg: first.weightKg,
      endWeightKg: last.weightKg,
      totalChangeKg: last.weightKg - first.weightKg,
      startBmr: first.bmr,
      startStepBurn: first.stepBurnKcal,
      startDistanceKm: first.distanceKm,
      startTdee: first.tdee,
      equivalentMultiplier,
      startBmi: first.bmi,
      endBmi: last.bmi,
      averageIntake: totalIntake / spanDays,
      averageTdee: totalTdee / spanDays,
      averageBalance: totalBalance / spanDays
    }
  };
}

export function runStepSensitivity(state, stepLevels = [4000, 7500, 10000, 12500, 15000]) {
  return stepLevels.map((steps) => {
    const result = runProjection({ ...state, dailySteps: steps });
    return {
      steps,
      distanceKm: result.summary.startDistanceKm,
      stepBurnKcal: result.summary.startStepBurn,
      tdee: result.summary.startTdee,
      endWeightKg: result.summary.endWeightKg,
      totalChangeKg: result.summary.totalChangeKg
    };
  });
}
