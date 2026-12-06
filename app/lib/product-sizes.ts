export const PRODUCT_SIZE_OPTIONS = [
  { value: "XS", label: "Extra Small (XS)" },
  { value: "S", label: "Small (S)" },
  { value: "M", label: "Medium (M)" },
  { value: "L", label: "Large (L)" },
  { value: "XL", label: "XL" },
  { value: "XXL", label: "XXL" },
] as const;

export type ProductSizeValue = (typeof PRODUCT_SIZE_OPTIONS)[number]["value"];
