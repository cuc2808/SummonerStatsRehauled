export function formatStatistic(value, suffix = "", decimals = 2) {
  return Number.isFinite(value) ? `${value.toFixed(decimals)}${suffix}` : "—";
}
