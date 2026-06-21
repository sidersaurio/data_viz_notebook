export function formatNumber(value: number | null | undefined, decimals = 1): string {
  if (value == null) return "--";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value == null) return "--";
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value / 100);
}

export function normalizeShift(shift: string | null | undefined): string {
  if (!shift) return "--";
  const s = shift.toLowerCase().trim();
  if (s === "m" || s === "manha" || s === "manhã") return "Manhã";
  if (s === "t" || s === "tarde") return "Tarde";
  if (s === "n" || s === "noite") return "Noite";
  return shift;
}

export const CHART_COLORS = {
  orange: "hsl(var(--chart-1))",
  blue: "hsl(var(--chart-2))",
  yellow: "hsl(var(--chart-3))",
  magenta: "hsl(var(--chart-4))",
  teal: "hsl(var(--chart-5))",
};

export const CHART_COLOR_LIST = Object.values(CHART_COLORS);
