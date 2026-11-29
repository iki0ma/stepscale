# StepScale

StepScale is an installable Progressive Web App (PWA) for forecasting day-by-day weight trajectories using your body metrics, daily step count, and calorie intake plan.

## Features

- **Step-based energy model**: Replaces generic activity-level presets with exact daily steps, estimating stride distance from height and sex and scaling step calorie burn dynamically with projected body weight each day.
- **Dynamic BMR and TDEE**: Recalculates Mifflin-St Jeor BMR and walking expenditure every day as projected weight changes (or lets you enter your own measured BMR).
- **Flexible calorie schedules**: Plan with the same daily calories, custom calories by week, or custom calories by weekday (Monday through Sunday).
- **Interactive graph and daily table**: Inspect exact daily projections via pointer hover/touch scrubbing or switch to the daily table and export to CSV.
- **Step sensitivity comparison**: Compare how 4,000 to 15,000 daily steps shift your projected target weight with one click.
- **Installable offline PWA**: Includes web app manifest, maskable icons, service worker caching, and automatic local storage persistence.

## Energy Formula

- **BMR (Mifflin-St Jeor)**: `10 * weight_kg + 6.25 * height_cm - 5 * age + 5` (male) or `- 161` (female)
- **Baseline non-step TDEE**: `BMR * 1.15` (thermic effect of food plus basic seated daily living)
- **Step burn**: `steps * stride_km * weight_kg * 0.65`, where `stride_m = height_m * 0.415` (male) or `0.413` (female)
- **Daily weight change**: `(TDEE - intake) / 7,700` kg per day

## Local Development

Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
