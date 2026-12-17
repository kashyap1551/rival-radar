import { link } from "./styles";
import { ACCESS_CODE_WHERE } from "./wording";

// RR-63: the sentence that says where the access code is. Every field that asks for the code, and every line that speaks of it, shows this one sentence word for word; the address in it is a link that opens the visitor's mail.
const ADDRESS = /\S+@\S+?(?=\.$)/;

export function AccessCodeWhere({ className }: { className?: string }) {
  const address = ACCESS_CODE_WHERE.match(ADDRESS)?.[0];
  if (!address) return <span className={className}>{ACCESS_CODE_WHERE}</span>;
  const [before, after] = ACCESS_CODE_WHERE.split(address);
  return (
    <span className={className}>
      {before}
      <a href={`mailto:${address}`} className={link}>
        {address}
      </a>
      {after}
    </span>
  );
}
