// How a count reads (RR-50): one rule for the whole product, so that "1 comment was tagged" and "2 comments were tagged" and "0 comments were tagged" are all written right. Pure.

/** "1 comment", "2 comments", "0 comments". `many` is given when the plural is not the singular and an s. */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** The noun alone, for a number written elsewhere ("1 of 5 competitors"): `noun(5, "competitor")` is "competitors". */
export const noun = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);

/** The word that agrees with a count: `agree(1, "was", "were")` is "was", and 0 and 2 are "were". */
export const agree = (n: number, one: string, many: string): string => (n === 1 ? one : many);
