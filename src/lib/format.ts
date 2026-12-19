import { useTranslation } from "react-i18next";

/** Formats numbers for the current UI language, e.g. 2.5 → "2,5" in Indonesian. */
export function useNumberFormat(maximumFractionDigits = 2) {
  const { i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.language, { maximumFractionDigits });
  return (n: number) => format.format(n);
}
