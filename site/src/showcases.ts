export const SHOWCASE = {
  path: "/showcase", name: "Showcase",
  line: "Explore eight Japanese websites and apps built with sumi, from evening tea to calligraphy practice.",
} as const;

export const TSUKIMI = {
  path: "/showcase/tsukimi-an", name: "Tsukimi-an", type: "Website",
  line: "Choose an evening and reserve a place at a lakeside tea house.",
  effects: ["InkWipe", "Sansui", "InkDrop", "Hanasaka", "Enso", "Hanko"],
} as const;

export const SUMIGANE = {
  path: "/showcase/sumigane", name: "Sumigane Forge", type: "Website",
  line: "Visit a mountain workshop and explore its collection and finishes.",
  effects: ["TachigamiText", "Hinoko", "Kaen", "TornBand", "Suminagashi", "Hanko"],
} as const;

export const AIZOME = {
  path: "/showcase/aizome", name: "Aizome", type: "App",
  line: "Design a shibori fabric and keep a collection of indigo swatches.",
  effects: ["Shibori"],
} as const;

export const SHODO = {
  path: "/showcase/shodo", name: "Shodō", type: "App",
  line: "Watch the stroke order, then trace a kanji with a pressure-sensitive brush.",
  effects: ["BrushPaint", "Fude", "Hanko"],
} as const;

export const TSUGI = {
  path: "/showcase/tsugi", name: "Tsugi", type: "Website",
  line: "Watch a chawan take on a gold seam and choose a studio workshop.",
  effects: ["Kintsugi", "Kasumi"],
} as const;

export const MORI = {
  path: "/showcase/mori", name: "Mori Garden", type: "Website",
  line: "Follow the light through a maple garden and plan a walk.",
  effects: ["Komorebi", "HakeCut"],
} as const;

export const KASANE = {
  path: "/showcase/kasane", name: "Kasane", type: "Website",
  line: "Try three pigments on a koi print and choose a paper size.",
  effects: ["InkDrop", "Hanko"],
} as const;

export const YOIN = {
  path: "/showcase/yoin", name: "Yoin", type: "Website",
  line: "Light a sparkler and plan a summer night by the river.",
  effects: ["SenkoHanabi", "BrushMark"],
} as const;

export const PROJECTS = [KASANE, YOIN, MORI, TSUGI, TSUKIMI, AIZOME, SHODO, SUMIGANE] as const;
