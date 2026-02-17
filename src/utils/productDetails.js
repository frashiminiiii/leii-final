const SPLIT_PATTERN = /[,\n]/;

const toArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return value.split(SPLIT_PATTERN);
  return [];
};

export const normalizeDetailList = (value) =>
  toArray(value)
    .map((item) => String(item || "").trim())
    .filter(Boolean);

export const formatDetailList = (list = []) => normalizeDetailList(list).join(", ");

export const parseProductDetails = (description = "") => {
  const lines = String(description || "").split(/\r?\n/);
  const baseLines = [];
  let sizes = [];
  let variations = [];

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      baseLines.push("");
      return;
    }

    const sizeMatch = trimmed.match(/^sizes?\s*:\s*(.+)$/i);
    if (sizeMatch) {
      sizes = normalizeDetailList(sizeMatch[1]);
      return;
    }

    const variationMatch = trimmed.match(/^variations?\s*:\s*(.+)$/i);
    if (variationMatch) {
      variations = normalizeDetailList(variationMatch[1]);
      return;
    }

    baseLines.push(trimmed);
  });

  const cleanDescription = baseLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();

  return {
    description: cleanDescription,
    sizes,
    variations,
  };
};

export const composeProductDescription = ({
  description = "",
  sizes = [],
  variations = [],
}) => {
  const parsed = parseProductDetails(description);
  const normalizedSizes = normalizeDetailList(sizes);
  const normalizedVariations = normalizeDetailList(variations);
  const lines = [parsed.description || String(description || "").trim()];

  if (normalizedSizes.length > 0) {
    lines.push(`Sizes: ${normalizedSizes.join(", ")}`);
  }

  if (normalizedVariations.length > 0) {
    lines.push(`Variations: ${normalizedVariations.join(", ")}`);
  }

  return lines.filter(Boolean).join("\n");
};
