// The look of the controls, in one place, so that every page uses the same ones. The shapes (ui-*) and the colours (the tokens) are in globals.css.
// One primary button to a view (RR-16): `button`. Every other action is a `quietButton`.

const off = "disabled:cursor-not-allowed disabled:border-subtle disabled:bg-sunken disabled:text-faint disabled:shadow-none";

export const button = `ui-btn bg-accent text-accent-ink hover:brightness-95 ${off} disabled:hover:brightness-100`;

export const quietButton = `ui-btn border-edge bg-raised font-medium text-ink hover:bg-sunken ${off}`;

export const input = "ui-input text-ink placeholder:text-muted";

export const card = "ui-card";

export const pill = "ui-pill";

export const title = "ui-title";

// A link in a sentence is underlined, in the text's own colour (RR-33: orange is not used for links).
export const link = "rr-link underline underline-offset-2 hover:text-muted";
