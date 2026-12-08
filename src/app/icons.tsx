// The site's own outline icons (RR-16): 1.7 px strokes in the colour of the words around them (.ico in globals.css). All are decoration: the words beside them say what they mean.

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);

/** The mark of Rival Radar, the same as the tab's icon (icon.svg): a ring, its centre and the sweep of a radar. */
export const Mark = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="1.5" />
    <path d="M12 12 18.5 6.5" />
  </svg>
);

export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const FileIcon = () => (
  <Icon>
    <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4" />
  </Icon>
);

export const TagIcon = () => (
  <Icon>
    <path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01" />
  </Icon>
);

export const CardsIcon = () => (
  <Icon>
    <path d="M5 6h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8 3h11a2 2 0 0 1 2 2v12" />
  </Icon>
);

export const LinkIcon = () => (
  <Icon>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </Icon>
);

export const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);

export const MovedIcon = () => (
  <Icon>
    <path d="m4 16 6-6 4 4 6-6M15 8h5v5" />
  </Icon>
);

export const RadarIcon = Mark;

export const SpeechIcon = () => (
  <Icon>
    <path d="M4 5h16v11H9l-5 4z" />
  </Icon>
);

export const WarningIcon = () => (
  <Icon>
    <path d="M12 4 2.8 20h18.4zM12 10v4M12 17h.01" />
  </Icon>
);

export const PrintIcon = () => (
  <Icon>
    <path d="M12 4v11M7 10l5 5 5-5M4 20h16" />
  </Icon>
);
