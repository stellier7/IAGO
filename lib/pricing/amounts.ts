export type PlanKey = "basico" | "seo" | "ia";

export type PricePart = "month" | "year" | "developmentFee";

export type CurrencyCode = "USD" | "GBP" | "EUR" | "AUD";

export interface ListedPrice {
  amountMinor: number;
  currencyCode: CurrencyCode;
  formatted: string;
}

/**
 * List prices in minor units.
 * USD is the default. GB, IE, and AU keep the regional lists the pricing
 * page already showed for those countries.
 */
const CATALOG: Record<
  CurrencyCode,
  Record<PlanKey, Record<PricePart, number>>
> = {
  USD: {
    basico: { month: 3500, year: 35000, developmentFee: 40000 },
    seo: { month: 5500, year: 55000, developmentFee: 80000 },
    ia: { month: 12000, year: 120000, developmentFee: 120000 },
  },
  GBP: {
    basico: { month: 2800, year: 28000, developmentFee: 32000 },
    seo: { month: 4400, year: 44000, developmentFee: 64000 },
    ia: { month: 9500, year: 95000, developmentFee: 95000 },
  },
  EUR: {
    basico: { month: 3200, year: 32000, developmentFee: 37000 },
    seo: { month: 5000, year: 50000, developmentFee: 74000 },
    ia: { month: 11000, year: 110000, developmentFee: 110000 },
  },
  AUD: {
    basico: { month: 5200, year: 52000, developmentFee: 60000 },
    seo: { month: 8200, year: 82000, developmentFee: 120000 },
    ia: { month: 17500, year: 175000, developmentFee: 175000 },
  },
};

export function currencyForCountry(
  countryCode: string | undefined,
): CurrencyCode {
  switch (countryCode) {
    case "GB":
      return "GBP";
    case "IE":
      return "EUR";
    case "AU":
      return "AUD";
    default:
      return "USD";
  }
}

function formatWithCurrency(
  amountMinor: number,
  currencyCode: Exclude<CurrencyCode, "AUD">,
  locale: string,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
  }).format(amountMinor / 100);
}

export function formatMinorAmount(
  amountMinor: number,
  currencyCode: CurrencyCode,
): string {
  switch (currencyCode) {
    case "USD":
      return formatWithCurrency(amountMinor, currencyCode, "en-US");
    case "GBP":
      return formatWithCurrency(amountMinor, currencyCode, "en-GB");
    case "EUR":
      return formatWithCurrency(amountMinor, currencyCode, "en-IE");
    case "AUD": {
      const number = new Intl.NumberFormat("en-AU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(amountMinor / 100);
      return `A$${number}`;
    }
    default: {
      const exhaustive: never = currencyCode;
      return exhaustive;
    }
  }
}

export function getListedPrice(
  plan: PlanKey,
  part: PricePart,
  countryCode?: string,
): ListedPrice {
  const currencyCode = currencyForCountry(countryCode);
  const amountMinor = CATALOG[currencyCode][plan][part];
  return {
    amountMinor,
    currencyCode,
    formatted: formatMinorAmount(amountMinor, currencyCode),
  };
}
