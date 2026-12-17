import { link } from "./styles";
import { ACCESS_CODE_WHERE } from "./wording";

// RR-63: the sentence that says where the access code is. Every field that asks for the code, and every line that speaks of it, shows this one sentence word for word; the address in it is a link that opens the visitor's mail.
// RR-66: the same link is made for any text that ends with the address and a full stop, such as the note under the home page's buttons.
const ADDRESS = /\S+@\S+?(?=\.$)/;

export function MailText({ text, className }: { text: string; className?: string }) {
  const address = text.match(ADDRESS)?.[0];
  if (!address) return <span className={className}>{text}</span>;
  const [before, after] = text.split(address);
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

export const AccessCodeWhere = ({ className }: { className?: string }) => <MailText text={ACCESS_CODE_WHERE} className={className} />;
