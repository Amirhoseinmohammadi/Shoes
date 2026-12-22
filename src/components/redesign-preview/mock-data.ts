export type CartonCapacity = 10 | 12;

export interface CartonOption {
  id: string;
  capacity: CartonCapacity;
  pairSizes: number[];
  stock: number;
}

export interface ProductVariant {
  id: string;
  color: string;
  swatch: string;
  images: (string | null)[];
  cartons: CartonOption[];
  availabilityStatus: "AVAILABLE" | "SOLD_OUT";
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subCategory: string;
  /** Sample wholesale price per PAIR in Toman */
  pairPrice: number;
  description: string;
  isSamplePrice?: boolean;
  isFeatured?: boolean;
  variants: ProductVariant[];
}

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  brand: string;
  variantId: string;
  color: string;
  image: string | null;
  cartonId: string;
  capacity: CartonCapacity;
  pairSizes: number[];
  pairPrice: number;
  cartonPrice: number;
  cartonCount: number;
  maxStock: number;
}

export type OrderStatus =
  | "PENDING_CHECK"
  | "PREPARING"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type SettlementMethod = "OFF_APP_CASH" | "CHECK" | "CREDIT";

export interface OrderLine {
  id: string;
  productName: string;
  brand: string;
  color: string;
  image: string | null;
  capacity: CartonCapacity;
  pairSizes: number[];
  cartonCount: number;
  pairPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  trackingCode: string;
  customerName: string;
  shopName: string;
  city: string;
  phone: string;
  address: string;
  settlementMethod: SettlementMethod;
  status: OrderStatus;
  createdAt: string;
  lines: OrderLine[];
  totalCartons: number;
  totalPairs: number;
  totalAmount: number;
  carrierName?: string;
  shipmentCode?: string;
  shippedAt?: string;
  note?: string;
}

export const SETTLEMENT_LABELS: Record<SettlementMethod, string> = {
  OFF_APP_CASH: "نقدی (تسویه خارج از اپ)",
  CHECK: "چکی (تأیید خارج از اپ)",
  CREDIT: "اعتباری (سقف حساب)",
};

export const CARRIER_OPTIONS = [
  "پست پیشتاز",
  "تیپاکس",
  "باربری وطن",
  "چاپار",
  "ماهکس",
] as const;

function twoPairsEach(startSize: number, endSize: number): number[] {
  const pairSizes: number[] = [];
  for (let size = startSize; size <= endSize; size++) {
    pairSizes.push(size, size);
  }
  return pairSizes;
}

export const MIX_NOGHLI_21_25 = twoPairsEach(21, 25); // 10 pairs
export const MIX_KIDS_31_35 = twoPairsEach(31, 35); // 10 pairs
export const MIX_KIDS_31_36 = twoPairsEach(31, 36); // 12 pairs
export const MIX_MID_32_36 = twoPairsEach(32, 36); // 10 pairs

/** Formats a number using Persian digits and Persian thousands separator */
export function formatFaNumber(value: number): string {
  return value.toLocaleString("fa-IR");
}

/** Formats Toman price with Persian digits, e.g. ۶٬۰۰۰٬۰۰۰ تومان */
export function formatToman(value: number): string {
  return `${formatFaNumber(value)} تومان`;
}

/** Formats million-toman shorthand when divisible cleanly, e.g. ۱۲ میلیون تومان */
export function formatMillionsLabel(value: number): string {
  if (value > 0 && value % 1_000_000 === 0) {
    return `${formatFaNumber(value / 1_000_000)} میلیون تومان`;
  }
  if (value > 0 && value % 100_000 === 0) {
    const millions = value / 1_000_000;
    return `${millions.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} میلیون تومان`;
  }
  return formatToman(value);
}

/** Groups a carton's pairSizes array into sorted [size, count] entries */
export function getSizeCounts(pairSizes: number[]): Array<{ size: number; count: number }> {
  const map = new Map<number, number>();
  for (const size of pairSizes) {
    map.set(size, (map.get(size) ?? 0) + 1);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([size, count]) => ({ size, count }));
}

export function getCartonRangeText(pairSizes: number[]): string {
  const counts = getSizeCounts(pairSizes);
  if (counts.length === 0) return "نامشخص";
  const first = formatFaNumber(counts[0].size);
  const last = formatFaNumber(counts[counts.length - 1].size);
  return `سایز ${first} تا ${last}`;
}

export function getCartonSummaryText(cartonCount: number, totalPairs: number): string {
  return `${formatFaNumber(cartonCount)} کارتن، ${formatFaNumber(totalPairs)} جفت`;
}

export function getCartonPrice(pairPrice: number, capacity: number): number {
  return pairPrice * capacity;
}

/**
 * Sample wholesale catalog using real product names, brands, categories,
 * and verified image paths from `public/images/products/`.
 *
 * NOTE: Jordan uses a 12-pair single-color carton at the preview sample price
 * of 500,000 Toman/pair (6,000,000 Toman/carton; 2 cartons = 24 pairs / 12,000,000 Toman).
 */
export const PREVIEW_PRODUCTS: Product[] = [
  {
    id: "jordan",
    slug: "jordan",
    name: "جردن",
    brand: "پاموک",
    category: "پسر",
    subCategory: "کتونی",
    pairPrice: 500_000,
    isSamplePrice: true,
    isFeatured: true,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۲ جفتی (سایز ۳۱ تا ۳۶، از هر سایز ۲ جفت). قیمت نمونه برای بررسی جریان خرید عمده است.",
    variants: [
      {
        id: "jordan-kerem",
        color: "کرم",
        swatch: "#D8CBB8",
        images: [
          "/images/products/jordan/jordan-kerem.webp",
          "/images/products/jordan/jordan-sefid-meshki.webp",
          "/images/products/jordan/jordan-tosi.webp",
        ],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "jordan-kerem-12",
            capacity: 12,
            pairSizes: MIX_KIDS_31_36,
            stock: 6,
          },
        ],
      },
      {
        id: "jordan-black",
        color: "مشکی",
        swatch: "#262926",
        images: [
          "/images/products/jordan/jordan-sefid-meshki.webp",
          "/images/products/jordan/jordan-kerem.webp",
        ],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "jordan-black-12",
            capacity: 12,
            pairSizes: MIX_KIDS_31_36,
            stock: 5,
          },
        ],
      },
      {
        id: "jordan-gray",
        color: "طوسی",
        swatch: "#8E928C",
        images: [
          "/images/products/jordan/jordan-tosi.webp",
          "/images/products/jordan/jordan-kerem.webp",
        ],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "jordan-gray-12",
            capacity: 12,
            pairSizes: MIX_KIDS_31_36,
            stock: 4,
          },
        ],
      },
    ],
  },
  {
    id: "lacoste-kids",
    slug: "lacoste-kids",
    name: "کفش ورزشی بچه گانه لاگوست مدل ساق‌کوتاه چسبی روزمره",
    brand: "لاگوست",
    category: "پسر",
    subCategory: "اسپرت",
    pairPrice: 370_000,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۰ جفتی (سایز ۳۱ تا ۳۵، از هر سایز ۲ جفت). نام طولانی برای آزمودن چیدمان موبایل استفاده شده است.",
    variants: [
      {
        id: "lacoste-white",
        color: "سفید",
        swatch: "#F5F2EB",
        images: [
          "/images/products/lacoste/lacoste-sefid-meshki.webp",
          "/images/products/lacoste/lacoste-kerem.webp",
        ],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "lacoste-white-10",
            capacity: 10,
            pairSizes: MIX_KIDS_31_35,
            stock: 8,
          },
        ],
      },
      {
        id: "lacoste-cream",
        color: "کرم",
        swatch: "#DDD0BA",
        images: ["/images/products/lacoste/lacoste-kerem.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "lacoste-cream-10",
            capacity: 10,
            pairSizes: MIX_KIDS_31_35,
            stock: 6,
          },
        ],
      },
      {
        id: "lacoste-black",
        color: "مشکی",
        swatch: "#252925",
        images: ["/images/products/lacoste/lacoste-meshki.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "lacoste-black-10",
            capacity: 10,
            pairSizes: MIX_KIDS_31_35,
            stock: 5,
          },
        ],
      },
      {
        id: "lacoste-blue",
        color: "آبی",
        swatch: "#4A6FA5",
        images: ["/images/products/lacoste/lacoste-sefid-abi.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "lacoste-blue-10",
            capacity: 10,
            pairSizes: MIX_KIDS_31_35,
            stock: 7,
          },
        ],
      },
    ],
  },
  {
    id: "do-khat",
    slug: "do-khat",
    name: "دو خط",
    brand: "پاندا",
    category: "میانه",
    subCategory: "کتونی",
    pairPrice: 370_000,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۰ جفتی (سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        id: "dokhat-white",
        color: "سفید",
        swatch: "#F6F3EC",
        images: ["/images/products/doKhat/doKhat-sefid-meshki.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "dokhat-white-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 7,
          },
        ],
      },
      {
        id: "dokhat-cream",
        color: "کرم",
        swatch: "#DCCFB9",
        images: ["/images/products/doKhat/doKhat-sefid-kerem.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "dokhat-cream-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 5,
          },
        ],
      },
      {
        id: "dokhat-black-cream",
        color: "مشکی-کرم",
        swatch: "#594F41",
        images: ["/images/products/doKhat/doKhat-meski-kerem.webp"],
        availabilityStatus: "SOLD_OUT",
        cartons: [
          {
            id: "dokhat-black-cream-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 0,
          },
        ],
      },
      {
        id: "dokhat-black",
        color: "مشکی",
        swatch: "#242824",
        images: ["/images/products/doKhat/doKhat-meshki-sefid.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "dokhat-black-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 8,
          },
        ],
      },
    ],
  },
  {
    id: "bob-dog",
    slug: "bob-dog",
    name: "باب داگ",
    brand: "Timberland",
    category: "نقلی",
    subCategory: "روزمره",
    pairPrice: 390_000,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۰ جفتی نقلی (سایز ۲۱ تا ۲۵، از هر سایز ۲ جفت).",
    variants: [
      {
        id: "bobdog-blue",
        color: "آبی",
        swatch: "#426791",
        images: ["/images/products/bobDog/bobDog-blue.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "bobdog-blue-10",
            capacity: 10,
            pairSizes: MIX_NOGHLI_21_25,
            stock: 10,
          },
        ],
      },
      {
        id: "bobdog-black",
        color: "مشکی",
        swatch: "#262A26",
        images: ["/images/products/bobDog/bobDog-black.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "bobdog-black-10",
            capacity: 10,
            pairSizes: MIX_NOGHLI_21_25,
            stock: 8,
          },
        ],
      },
      {
        id: "bobdog-pink",
        color: "صورتی",
        swatch: "#D99AA9",
        images: ["/images/products/bobDog/bobDog-pink.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "bobdog-pink-10",
            capacity: 10,
            pairSizes: MIX_NOGHLI_21_25,
            stock: 7,
          },
        ],
      },
      {
        id: "bobdog-gray",
        color: "طوسی",
        swatch: "#8B8F8B",
        images: ["/images/products/bobDog/bobDog-tosi.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "bobdog-gray-10",
            capacity: 10,
            pairSizes: MIX_NOGHLI_21_25,
            stock: 6,
          },
        ],
      },
    ],
  },
  {
    id: "koromy",
    slug: "koromy",
    name: "کرومی",
    brand: "Nike",
    category: "دختر",
    subCategory: "کتونی",
    pairPrice: 440_000,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۰ جفتی (سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        id: "koromy-pink",
        color: "صورتی",
        swatch: "#DE95AB",
        images: ["/images/products/koromy/koromy-pink.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "koromy-pink-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 6,
          },
        ],
      },
    ],
  },
  {
    id: "se-ghalb",
    slug: "se-ghalb",
    name: "سه قلب",
    brand: "Timberland",
    category: "دختر",
    subCategory: "اسپرت",
    pairPrice: 440_000,
    description:
      "فروش فقط به‌صورت کارتن تک‌رنگ ۱۰ جفتی (سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        id: "seghalb-purple",
        color: "بنفش",
        swatch: "#8C75A6",
        images: ["/images/products/3ghalb/3ghalb-banafsh.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "seghalb-purple-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 6,
          },
        ],
      },
      {
        id: "seghalb-pink",
        color: "صورتی",
        swatch: "#E09EB0",
        images: ["/images/products/3ghalb/3ghalb-pink.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "seghalb-pink-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 8,
          },
        ],
      },
      {
        id: "seghalb-cream",
        color: "کرم",
        swatch: "#D8C9B2",
        images: ["/images/products/3ghalb/3ghalb-keremi.webp"],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "seghalb-cream-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 7,
          },
        ],
      },
    ],
  },
  {
    id: "sample-no-image",
    slug: "sample-no-image",
    name: "سه قلب (بدون تصویر — نمونه نمایش)",
    brand: "Timberland",
    category: "دختر",
    subCategory: "اسپرت",
    pairPrice: 440_000,
    description:
      "نمونهٔ نمایشی برای بررسی حالت نبودِ تصویر در کارت فروشگاه و صفحهٔ محصول.",
    variants: [
      {
        id: "sample-no-image-sand",
        color: "شنی",
        swatch: "#D5CBB8",
        images: [null],
        availabilityStatus: "AVAILABLE",
        cartons: [
          {
            id: "sample-no-image-sand-10",
            capacity: 10,
            pairSizes: MIX_MID_32_36,
            stock: 3,
          },
        ],
      },
    ],
  },
];

export const PREVIEW_CATEGORIES = ["همه", "پسر", "دختر", "میانه", "نقلی"] as const;

export const PREVIEW_ORDERS: Order[] = [
  {
    id: "ORD-1405-1042",
    trackingCode: "ART-94218",
    customerName: "رضا مرادی",
    shopName: "کفش مرکزی مرادی",
    city: "مشهد",
    phone: "09151234567",
    address: "مشهد، خیابان ۱۷ شهریور، پاساژ عدالت، طبقه همکف، پلاک ۲۴",
    settlementMethod: "OFF_APP_CASH",
    status: "READY_TO_SHIP",
    createdAt: "۱۴۰۵/۱۰/۰۱ — ۱۰:۴۵",
    totalCartons: 2,
    totalPairs: 24,
    totalAmount: 12_000_000,
    note: "لطفاً هر دو کارتن با برچسب رنگ کرم بسته‌بندی شوند.",
    lines: [
      {
        id: "line-1042-1",
        productName: "جردن",
        brand: "پاموک",
        color: "کرم",
        image: "/images/products/jordan/jordan-kerem.webp",
        capacity: 12,
        pairSizes: MIX_KIDS_31_36,
        cartonCount: 2,
        pairPrice: 500_000,
        lineTotal: 12_000_000,
      },
    ],
  },
  {
    id: "ORD-1405-1041",
    trackingCode: "ART-94205",
    customerName: "مریم حسینی",
    shopName: "بوتیک کودک گام نو",
    city: "اصفهان",
    phone: "09139876543",
    address: "اصفهان، خیابان چهارباغ عباسی، کوچه سید علی‌خان، پلاک ۱۲",
    settlementMethod: "CREDIT",
    status: "READY_TO_SHIP",
    createdAt: "۱۴۰۵/۱۰/۰۱ — ۰۹:۱۸",
    totalCartons: 2,
    totalPairs: 20,
    totalAmount: 8_300_000,
    note: "تحویل به باربری تا ساعت ۱۷.",
    lines: [
      {
        id: "line-1041-1",
        productName: "باب داگ",
        brand: "Timberland",
        color: "آبی",
        image: "/images/products/bobDog/bobDog-blue.webp",
        capacity: 10,
        pairSizes: MIX_NOGHLI_21_25,
        cartonCount: 1,
        pairPrice: 390_000,
        lineTotal: 3_900_000,
      },
      {
        id: "line-1041-2",
        productName: "سه قلب",
        brand: "Timberland",
        color: "بنفش",
        image: "/images/products/3ghalb/3ghalb-banafsh.webp",
        capacity: 10,
        pairSizes: MIX_MID_32_36,
        cartonCount: 1,
        pairPrice: 440_000,
        lineTotal: 4_400_000,
      },
    ],
  },
  {
    id: "ORD-1405-1039",
    trackingCode: "ART-94192",
    customerName: "حسین کریمی",
    shopName: "پخش کفش پارس",
    city: "تهران",
    phone: "09123456789",
    address: "تهران، بازار بزرگ، سرای امید، پلاک ۸۷",
    settlementMethod: "CHECK",
    status: "PENDING_CHECK",
    createdAt: "۱۴۰۵/۰۹/۳۰ — ۱۷:۱۰",
    totalCartons: 3,
    totalPairs: 32,
    totalAmount: 13_400_000,
    note: "تصویر چک صیادی ۴۵ روزه برای تأیید ثبت شده است.",
    lines: [
      {
        id: "line-1039-1",
        productName: "کفش ورزشی بچه گانه لاگوست مدل ساق‌کوتاه چسبی روزمره",
        brand: "لاگوست",
        color: "سفید",
        image: "/images/products/lacoste/lacoste-sefid-meshki.webp",
        capacity: 10,
        pairSizes: MIX_KIDS_31_35,
        cartonCount: 2,
        pairPrice: 370_000,
        lineTotal: 7_400_000,
      },
      {
        id: "line-1039-2",
        productName: "جردن",
        brand: "پاموک",
        color: "مشکی",
        image: "/images/products/jordan/jordan-sefid-meshki.webp",
        capacity: 12,
        pairSizes: MIX_KIDS_31_36,
        cartonCount: 1,
        pairPrice: 500_000,
        lineTotal: 6_000_000,
      },
    ],
  },
  {
    id: "ORD-1405-1037",
    trackingCode: "ART-94180",
    customerName: "امیرمحمد رضایی",
    shopName: "فروشگاه قدم‌به‌قدم",
    city: "شیراز",
    phone: "09172223344",
    address: "شیراز، خیابان لطفعلی‌خان زند، مجتمع نگین، واحد ۹",
    settlementMethod: "OFF_APP_CASH",
    status: "PREPARING",
    createdAt: "۱۴۰۵/۰۹/۳۰ — ۱۴:۲۲",
    totalCartons: 2,
    totalPairs: 20,
    totalAmount: 8_800_000,
    lines: [
      {
        id: "line-1037-1",
        productName: "کرومی",
        brand: "Nike",
        color: "صورتی",
        image: "/images/products/koromy/koromy-pink.webp",
        capacity: 10,
        pairSizes: MIX_MID_32_36,
        cartonCount: 2,
        pairPrice: 440_000,
        lineTotal: 8_800_000,
      },
    ],
  },
  {
    id: "ORD-1405-1033",
    trackingCode: "ART-94154",
    customerName: "فاطمه نجفی",
    shopName: "گالری کفش آفتاب",
    city: "تبریز",
    phone: "09145556677",
    address: "تبریز، خیابان تربیت، پاساژ صدف، طبقه اول، پلاک ۵",
    settlementMethod: "CREDIT",
    status: "SHIPPED",
    createdAt: "۱۴۰۵/۰۹/۲۹ — ۱۱:۰۵",
    carrierName: "تیپاکس",
    shipmentCode: "TPX-8841209",
    shippedAt: "۱۴۰۵/۰۹/۲۹ — ۱۶:۳۰",
    totalCartons: 2,
    totalPairs: 20,
    totalAmount: 7_400_000,
    lines: [
      {
        id: "line-1033-1",
        productName: "دو خط",
        brand: "پاندا",
        color: "مشکی",
        image: "/images/products/doKhat/doKhat-meshki-sefid.webp",
        capacity: 10,
        pairSizes: MIX_MID_32_36,
        cartonCount: 2,
        pairPrice: 370_000,
        lineTotal: 7_400_000,
      },
    ],
  },
  {
    id: "ORD-1405-1028",
    trackingCode: "ART-94112",
    customerName: "مهدی قاسمی",
    shopName: "پخش عمدهٔ قاسمی",
    city: "رشت",
    phone: "09118889900",
    address: "رشت، میدان شهرداری، بازار بزرگ، راسته کفاش‌ها، پلاک ۳۱",
    settlementMethod: "OFF_APP_CASH",
    status: "DELIVERED",
    createdAt: "۱۴۰۵/۰۹/۲۵ — ۱۳:۴۰",
    carrierName: "باربری وطن",
    shipmentCode: "VTN-502918",
    shippedAt: "۱۴۰۵/۰۹/۲۶ — ۰۹:۱۰",
    totalCartons: 1,
    totalPairs: 12,
    totalAmount: 6_000_000,
    lines: [
      {
        id: "line-1028-1",
        productName: "جردن",
        brand: "پاموک",
        color: "طوسی",
        image: "/images/products/jordan/jordan-tosi.webp",
        capacity: 12,
        pairSizes: MIX_KIDS_31_36,
        cartonCount: 1,
        pairPrice: 500_000,
        lineTotal: 6_000_000,
      },
    ],
  },
];
