// Reviews and comments are written by people. Before they are even saved, anything that could point at one is taken out:
// the repository is public (CLAUDE.md). Writers' names are never read at all (src/lib/sources).

export function redact(text: string): string {
  return (
    text
      // A link in a person's words may carry their name, or open something of theirs.
      .replace(/(?:\bhttps?:\/\/|\bwww\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\/)(?:[^\s<>"]*[^\s<>"'.,;:!?)\]])?/gi, "[link removed]")
      .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu, "[email removed]")
      // Nine digits or more, perhaps spaced or bracketed: a phone, account or identity number. Amounts with commas are left.
      .replace(/(?<![\p{L}\p{N}$€£₹.,])\+?\(?\d(?:[ ().-]{0,2}\d){8,}(?![\p{L}\p{N}])/gu, "[number removed]")
      // An Indian GST number names a business.
      .replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b/g, "[number removed]")
      .replace(/(?<![\p{L}\p{N}/])@[A-Za-z0-9_]{3,}/gu, "[name removed]")
  );
}
