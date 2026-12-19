import { useTranslation } from "react-i18next";

/** Formats numbers for the current UI language, e.g. 2.5 → "2,5" in Indonesian. */
export function useNumberFormat(maximumFractionDigits = 2) {
  const { i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.language, { maximumFractionDigits });
  return (n: number) => format.format(n);
}

/** Formats a `YYYY-MM-DD` date or an ISO timestamp for the current UI language. */
export function useDateFormat() {
  const { i18n } = useTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  return (value: string) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
    return Number.isNaN(date.getTime()) ? value : format.format(date);
  };
}
