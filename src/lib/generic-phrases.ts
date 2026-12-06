// Advice that fits any company and so says nothing. A lesson holding one of these phrases fails, unless it also names a
// competitor or cites a number (docs/PRD.md section 8).

export const GENERIC_PHRASES: readonly string[] = [
  "focus on user experience",
  "improve user experience",
  "leverage social media",
  "build a strong brand",
  "build brand awareness",
  "build trust",
  "build a community",
  "focus on customer satisfaction",
  "provide excellent customer service",
  "offer great customer support",
  "offer competitive pricing",
  "competitive pricing",
  "stand out from the competition",
  "differentiate yourself",
  "unique value proposition",
  "understand your target audience",
  "identify your target audience",
  "listen to your customers",
  "gather user feedback",
  "iterate based on feedback",
  "continuously improve",
  "focus on quality",
  "invest in marketing",
  "targeted marketing campaigns",
  "create valuable content",
  "content marketing strategy",
  "engage with your audience",
  "user-friendly interface",
  "intuitive interface",
  "seamless experience",
  "seamless integration",
  "cutting-edge technology",
  "innovative solution",
  "innovative features",
  "robust features",
  "value-added features",
  "scalable solution",
  "one-stop solution",
  "customer-centric approach",
  "data-driven decisions",
  "stay ahead of the curve",
  "stay ahead of the competition",
  "think outside the box",
  "follow best practices",
  "leverage AI",
  "form strategic partnerships",
  "prioritize data security",
  "streamline workflows",
];

// "Focus on the user experience" is the same advice as "focus on user experience".
const plain = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word && !["a", "an", "the", "your", "our"].includes(word))
    .join(" ")} `;

export const genericPhrasesIn = (text: string) => GENERIC_PHRASES.filter((phrase) => plain(text).includes(plain(phrase)));

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function namesCompetitor(text: string, competitors: readonly string[]): boolean {
  return competitors.some((name) => {
    const forms = [name.trim(), name.trim().replace(/\.(ai|io|com|in|app|co)$/i, "")].filter((form) => form.length >= 3);
    return forms.some((form) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(form)}(?![\\p{L}\\p{N}])`, "iu").test(text));
  });
}

/** A number of its own: "$19" and "14-day" are, "B2B" and a claim id such as "us-c12" are not. */
export function citesNumber(text: string): boolean {
  return /(?<![\p{L}\p{N}])\p{N}/u.test(text.replace(/\b(?:[a-z]{2}-)?c\d+\b/gi, " "));
}

export type LessonCheck = { passes: boolean; phrases: string[] };

export function checkLesson(text: string, competitors: readonly string[]): LessonCheck {
  const phrases = genericPhrasesIn(text);
  return { passes: phrases.length === 0 || namesCompetitor(text, competitors) || citesNumber(text), phrases };
}
