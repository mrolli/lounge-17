import { z } from "zod";

export const LANGS = ["de", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const DRINK_TYPES = ["cocktail", "longdrink", "mocktail", "shooter", "shot", "punch", "hot"] as const;
export const TECHNIQUES = [
  "shaken",
  "stirred",
  "built",
  "layered",
  "blended",
  "muddled",
  "thrown",
  "swizzled",
] as const;
export const ICE = ["none", "cubes", "crushed", "block"] as const;
export const UNITS = [
  "dash",
  "barspoon",
  "teaspoon",
  "tablespoon",
  "piece",
  "wedge",
  "slice",
  "wheel",
  "twist",
  "leaf",
  "sprig",
  "pinch",
  "scoop",
] as const;
export const ROLES = ["top", "float", "rinse", "rim"] as const;
export const SOURCE_KINDS = ["youtube", "book", "website", "app", "person", "own"] as const;
export const GLASS_ICONS = [
  "cocktail",
  "rocks",
  "highball",
  "hurricane",
  "tulip",
  "pint",
  "mason-jar",
  "shot",
  "coupe",
  "wine",
] as const;

export type DrinkType = (typeof DRINK_TYPES)[number];
export type Technique = (typeof TECHNIQUES)[number];
export type Ice = (typeof ICE)[number];
export type Unit = (typeof UNITS)[number];
export type Role = (typeof ROLES)[number];

/** Kebab-case identifier, also the file name without extension. */
export const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be kebab-case (a-z, 0-9, -)");

/** Text in every supported language. */
/** calendar date YYYY-MM-DD (unquoted in YAML, which stays a string) */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date YYYY-MM-DD")
  .refine((d) => {
    const date = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(d);
  }, "not a valid date");

export const text = z.object({ de: z.string().min(1), en: z.string().min(1) }).strict();
export type Text = z.infer<typeof text>;

export const categorySchema = z
  .object({
    id,
    parent: id.optional(),
    name: text,
    order: z.number().int().optional(),
  })
  .strict();

export const tagSchema = z
  .object({
    id,
    name: text,
    aliases: z.array(z.string().min(1)).default([]),
  })
  .strict();

export const glassSchema = z
  .object({
    id,
    name: text,
    icon: z.enum(GLASS_ICONS),
  })
  .strict();

export const sourceSchema = z
  .object({
    id,
    name: z.string().min(1),
    kind: z.enum(SOURCE_KINDS),
    url: z.url().optional(),
    note: text.optional(),
  })
  .strict();

export const ingredientSchema = z
  .object({
    id,
    name: text,
    category: id,
    tags: z.array(id).default([]),
    aliases: z.array(z.string().min(1)).default([]),
    brands: z.array(z.string().min(1)).default([]),
    abv: z.number().min(0).max(100).optional(),
  })
  .strict();

const lineBase = z
  .object({
    ingredient: id,
    ml: z.number().positive().optional(),
    parts: z.number().positive().optional(),
    amount: z.number().positive().optional(),
    unit: z.enum(UNITS).optional(),
    role: z.enum(ROLES).optional(),
    alternatives: z.array(id).default([]),
    optional: z.boolean().default(false),
    note: text.optional(),
  })
  .strict();

type LineInput = z.infer<typeof lineBase>;

function checkQuantity(line: LineInput, ctx: z.RefinementCtx, required: boolean) {
  const given = [line.ml, line.parts, line.amount].filter((v) => v !== undefined).length;
  if (given > 1) {
    ctx.addIssue({ code: "custom", message: "use only one of ml, parts or amount" });
  }
  if (line.amount !== undefined && line.unit === undefined) {
    ctx.addIssue({ code: "custom", message: "amount requires a unit", path: ["unit"] });
  }
  if (line.unit !== undefined && line.amount === undefined) {
    ctx.addIssue({ code: "custom", message: "unit requires an amount", path: ["amount"] });
  }
  // "top up with soda" or "salt rim" need no quantity
  const quantityOptional = line.role === "top" || line.role === "rim" || line.role === "rinse";
  if (required && given === 0 && !quantityOptional) {
    ctx.addIssue({ code: "custom", message: "needs ml, parts or amount + unit" });
  }
}

export const ingredientLineSchema = lineBase.superRefine((l, ctx) => checkQuantity(l, ctx, true));
export const garnishLineSchema = lineBase.superRefine((l, ctx) => checkQuantity(l, ctx, false));

export const variantSchema = z
  .object({
    id,
    name: text,
    /** marked as a favorite: heart on the website, part of the favorites book */
    favorite: z.boolean().default(false),
    /** ingredient id in the base recipe → replacement ingredient id */
    replace: z.record(id, id).default({}),
    notes: text.optional(),
    image: z.string().optional(),
  })
  .strict();

export const recipeSchema = z
  .object({
    id,
    name: text,
    /** marked as a favorite: heart on the website, part of the favorites book */
    favorite: z.boolean().default(false),
    /** when the recipe joined the collection */
    date_added: isoDate,
    type: z.enum(DRINK_TYPES),
    technique: z.enum(TECHNIQUES),
    glass: id,
    ice: z.enum(ICE).default("cubes"),
    ingredients: z.array(ingredientLineSchema).min(1),
    garnish: z.array(garnishLineSchema).default([]),
    steps: z.array(text).min(1),
    notes: text.optional(),
    image: z.string().optional(),
    image_credit: z.string().optional(),
    variants: z.array(variantSchema).default([]),
    source: z
      .object({
        ref: id,
        url: z.url().optional(),
        note: text.optional(),
      })
      .strict()
      .optional(),
    status: z.enum(["draft", "ok"]).default("ok"),
  })
  .strict();

export type Category = z.infer<typeof categorySchema>;
export type Tag = z.infer<typeof tagSchema>;
export type Glass = z.infer<typeof glassSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Ingredient = z.infer<typeof ingredientSchema>;
export type IngredientLine = z.infer<typeof ingredientLineSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type Recipe = z.infer<typeof recipeSchema>;

/** Collections: directory under data/ → schema. */
export const COLLECTIONS = {
  categories: categorySchema,
  tags: tagSchema,
  glasses: glassSchema,
  sources: sourceSchema,
  ingredients: ingredientSchema,
  recipes: recipeSchema,
} as const;
export type CollectionName = keyof typeof COLLECTIONS;
