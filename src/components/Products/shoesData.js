// Wholesale carton catalog data:
// - Each variant is a single color.
// - Product.price is the price per PAIR in Toman.
// - Each carton contains 10 pairs (2x5 consecutive sizes) or 12 pairs (2x6 consecutive sizes).
// - Stock counts whole single-color cartons.

function twoPairsEach(startSize, endSize) {
  const pairSizes = [];
  for (let size = startSize; size <= endSize; size++) {
    pairSizes.push(size, size);
  }
  return pairSizes;
}

const MIX_NOGHLI_21_25 = twoPairsEach(21, 25); // 10 pairs: 21×2..25×2
const MIX_KIDS_31_35 = twoPairsEach(31, 35); // 10 pairs: 31×2..35×2
const MIX_KIDS_31_36 = twoPairsEach(31, 36); // 12 pairs: 31×2..36×2
const MIX_MID_32_36 = twoPairsEach(32, 36); // 10 pairs: 32×2..36×2

const shoesData = [
  {
    name: "کفش ورزشی بچه‌گانه",
    brand: "لاگوست",
    category: "پسر",
    subCategory: "اسپرت",
    price: 370000, // هر جفت (کارتن ۱۰ جفتی = ۳٬۷۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۰ جفتی (هر کارتن یک رنگ، سایز ۳۱ تا ۳۵، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "سفید",
        images: ["/images/products/lacoste/lacoste-sefid-meshki.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_35, stock: 8 }],
      },
      {
        color: "کرم",
        images: ["/images/products/lacoste/lacoste-kerem.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_35, stock: 6 }],
      },
      {
        color: "مشکی",
        images: ["/images/products/lacoste/lacoste-meshki.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_35, stock: 5 }],
      },
      {
        color: "آبی",
        images: ["/images/products/lacoste/lacoste-sefid-abi.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_35, stock: 7 }],
      },
    ],
  },
  {
    name: "دو خط",
    brand: "پاندا",
    category: "میانه",
    subCategory: "کتونی",
    price: 370000, // هر جفت (کارتن ۱۰ جفتی = ۳٬۷۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۰ جفتی (هر کارتن یک رنگ، سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "سفید",
        images: ["/images/products/doKhat/doKhat-sefid-meshki.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 7 }],
      },
      {
        color: "کرم",
        images: ["/images/products/doKhat/doKhat-sefid-kerem.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 5 }],
      },
      {
        color: "مشکی-کرم",
        images: ["/images/products/doKhat/doKhat-meski-kerem.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 6 }],
      },
      {
        color: "مشکی",
        images: ["/images/products/doKhat/doKhat-meshki-sefid.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 8 }],
      },
    ],
  },
  {
    name: "جردن",
    brand: "پاموک",
    category: "پسر",
    subCategory: "کتونی",
    price: 400000, // هر جفت (کارتن ۱۲ جفتی = ۴٬۸۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۲ جفتی (هر کارتن یک رنگ، سایز ۳۱ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "کرم",
        images: ["/images/products/jordan/jordan-kerem.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_36, stock: 6 }],
      },
      {
        color: "مشکی",
        images: ["/images/products/jordan/jordan-sefid-meshki.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_36, stock: 5 }],
      },
      {
        color: "طوسی",
        images: ["/images/products/jordan/jordan-tosi.webp"],
        cartons: [{ pairSizes: MIX_KIDS_31_36, stock: 4 }],
      },
    ],
  },
  {
    name: "باب داگ",
    brand: "Timberland",
    category: "نقلی",
    subCategory: "روزمره",
    price: 390000, // هر جفت (کارتن ۱۰ جفتی = ۳٬۹۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۰ جفتی نقلی (هر کارتن یک رنگ، سایز ۲۱ تا ۲۵، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "مشکی",
        images: ["/images/products/bobDog/bobDog-black.webp"],
        cartons: [{ pairSizes: MIX_NOGHLI_21_25, stock: 8 }],
      },
      {
        color: "آبی",
        images: ["/images/products/bobDog/bobDog-blue.webp"],
        cartons: [{ pairSizes: MIX_NOGHLI_21_25, stock: 10 }],
      },
      {
        color: "صورتی",
        images: ["/images/products/bobDog/bobDog-pink.webp"],
        cartons: [{ pairSizes: MIX_NOGHLI_21_25, stock: 7 }],
      },
      {
        color: "طوسی",
        images: ["/images/products/bobDog/bobDog-tosi.webp"],
        cartons: [{ pairSizes: MIX_NOGHLI_21_25, stock: 6 }],
      },
    ],
  },
  {
    name: "کرومی",
    brand: "Nike",
    category: "دختر",
    subCategory: "کتونی",
    price: 440000, // هر جفت (کارتن ۱۰ جفتی = ۴٬۴۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۰ جفتی (هر کارتن یک رنگ، سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "صورتی",
        images: ["/images/products/koromy/koromy-pink.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 6 }],
      },
    ],
  },
  {
    name: "سه قلب",
    brand: "Timberland",
    category: "دختر",
    subCategory: "اسپرت",
    price: 440000, // هر جفت (کارتن ۱۰ جفتی = ۴٬۴۰۰٬۰۰۰ تومان)
    description:
      "فروش به‌صورت کارتن ۱۰ جفتی (هر کارتن یک رنگ، سایز ۳۲ تا ۳۶، از هر سایز ۲ جفت).",
    variants: [
      {
        color: "بنفش",
        images: ["/images/products/3ghalb/3ghalb-banafsh.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 6 }],
      },
      {
        color: "صورتی",
        images: ["/images/products/3ghalb/3ghalb-pink.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 8 }],
      },
      {
        color: "کرم",
        images: ["/images/products/3ghalb/3ghalb-keremi.webp"],
        cartons: [{ pairSizes: MIX_MID_32_36, stock: 7 }],
      },
    ],
  },
];

module.exports = shoesData;
