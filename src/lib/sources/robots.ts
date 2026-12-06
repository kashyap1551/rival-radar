// robots.txt, as RFC 9309 describes it (https://www.rfc-editor.org/rfc/rfc9309.html): our own group if there is one, else "*";
// the longest matching rule wins; at equal length "allow" wins; "*" stands for any characters and "$" for the end of the path.

export type RobotsRule = { allow: boolean; pattern: string };

export const PRODUCT_TOKEN = "rivalradar";

export function rulesFor(robotsTxt: string, productToken: string = PRODUCT_TOKEN): RobotsRule[] {
  const groups: { agents: string[]; rules: RobotsRule[] }[] = [];
  let current: { agents: string[]; rules: RobotsRule[] } | null = null;
  let takingAgents = false;

  for (const raw of robotsTxt.split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (key === "user-agent") {
      if (!takingAgents || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
        takingAgents = true;
      }
      current.agents.push(value.toLowerCase());
    } else if (key === "allow" || key === "disallow") {
      takingAgents = false;
      // An empty "Disallow:" forbids nothing.
      if (current && value) current.rules.push({ allow: key === "allow", pattern: value });
    }
  }

  const own = groups.filter((g) => g.agents.includes(productToken.toLowerCase()));
  const chosen = own.length > 0 ? own : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

/** Does the pattern match the beginning of the path? Linear, so no pattern can make it slow. */
export function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    const last = i === parts.length - 1;
    if (anchored && last) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const found = path.indexOf(parts[i], at);
    if (found === -1) return false;
    at = found + parts[i].length;
  }
  return !anchored || at === path.length;
}

export function pathAllowed(rules: RobotsRule[], path: string): boolean {
  if (path === "/robots.txt") return true;
  let best: RobotsRule | null = null;
  for (const rule of rules) {
    if (!patternMatches(rule.pattern, path)) continue;
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule;
  }
  return best ? best.allow : true;
}
