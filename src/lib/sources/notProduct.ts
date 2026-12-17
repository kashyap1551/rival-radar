// Pages of a site that are about something other than its product (RR-65). In the first real run of the restaurant-scheduling idea, 7shifts' "product page" was its partner
// programme (/become-a-7shifts-partner/), and the competitor was shown under that page's title, "7shifts Partner Program". A partner, careers, blog or legal page is never the product
// page or the pricing page of a competitor, whoever named it: the AI, the App Store's seller address, or a link of the home page. Pure.

/** Whole path segments that are such a page, as before RR-65 ("/blog/", "/help.html"). */
const SEGMENT = /^(blog|careers?|jobs|login|log-in|signin|sign-in|signup|sign-up|register|privacy|terms|legal|press|news|support|help|community|status|contact)(\.\w+)?$/i;

/** Words that, anywhere in a segment's own words, make it such a page: "become-a-7shifts-partner", "partner-program", "company-careers", "privacy-policy". */
const WORD = /^(partners?|partnerships?|affiliates?|resellers?|referrals?|careers?|jobs|blog|privacy|terms|legal|cookies?|investors?)$/i;

/** Is this path (of a link, or of an address the AI gave) a partner, careers, blog or legal page, or another page that is not about the product? */
export function isNotProductPath(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // An address that is not valid UTF-8 is read as it is.
  }
  return path.split("/").some((segment) => SEGMENT.test(segment) || segment.split(/[-_.]/).some((word) => WORD.test(word)));
}

/** Words of a page's title that say what kind of page it is: "7shifts Partner Program", "Careers at Acme", "Acme Pricing". A title with one is the page's name, not the product's. */
const PAGE_TYPE_WORD = /\b(partners?|partnerships?|programs?|programmes?|affiliates?|resellers?|careers?|jobs|blog|pricing|plans and pricing|login|log in|sign in|sign up|terms|privacy|legal|contact us|support|help cent(?:er|re))\b/i;

/** Does the title name a kind of page ("Partner Program"), so that it cannot be the name of a product? */
export const titleNamesAPage = (title: string): boolean => PAGE_TYPE_WORD.test(title);
