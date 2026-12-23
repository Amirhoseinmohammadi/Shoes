export const DEFAULT_CASH_TERMS_LABEL = "نقدی";
export const DEFAULT_CASH_TERMS_DESCRIPTION =
  "تسویه نقدی خارج از سایت پس از هماهنگی با فروشگاه انجام می‌شود.";
export const DEFAULT_CHECK_TERMS_LABEL = "چکی";
export const DEFAULT_CHECK_TERMS_DESCRIPTION =
  "شرایط و هماهنگی دریافت چک خارج از سایت و پس از تأیید فروشگاه انجام می‌شود.";

export interface PublicCheckoutTerm {
  method: "CASH" | "CHECK";
  enabled: boolean;
  label: string;
  description: string;
}

export interface PublicCheckoutTerms {
  cash: PublicCheckoutTerm;
  check: PublicCheckoutTerm;
}

export interface StoreTermsRow {
  cashTermsEnabled?: boolean | null;
  cashTermsLabel?: string | null;
  cashTermsDescription?: string | null;
  checkTermsEnabled?: boolean | null;
  checkTermsLabel?: string | null;
  checkTermsDescription?: string | null;
}

export function normalizeCheckoutTerms(
  setting?: StoreTermsRow | null,
): PublicCheckoutTerms {
  return {
    cash: {
      method: "CASH",
      enabled: setting?.cashTermsEnabled ?? true,
      label: setting?.cashTermsLabel?.trim() || DEFAULT_CASH_TERMS_LABEL,
      description:
        setting?.cashTermsDescription?.trim() || DEFAULT_CASH_TERMS_DESCRIPTION,
    },
    check: {
      method: "CHECK",
      enabled: setting?.checkTermsEnabled ?? true,
      label: setting?.checkTermsLabel?.trim() || DEFAULT_CHECK_TERMS_LABEL,
      description:
        setting?.checkTermsDescription?.trim() ||
        DEFAULT_CHECK_TERMS_DESCRIPTION,
    },
  };
}

export type ResolvedCheckoutTerm =
  | { allowed: true; term: PublicCheckoutTerm; error?: undefined }
  | { allowed: false; term?: undefined; error: string };

export function resolveSelectedCheckoutTerm(
  setting: StoreTermsRow | null | undefined,
  method: "CASH" | "CHECK",
): ResolvedCheckoutTerm {
  const terms = normalizeCheckoutTerms(setting);
  const selected = method === "CHECK" ? terms.check : terms.cash;
  if (!selected.enabled) {
    return {
      allowed: false,
      error:
        method === "CHECK"
          ? "ثبت سفارش با شرایط چکی در حال حاضر غیرفعال است"
          : "ثبت سفارش با شرایط نقدی در حال حاضر غیرفعال است",
    };
  }
  return { allowed: true, term: selected };
}
