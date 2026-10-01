// Round 5 `.save`: full width on phones, a centred 440 px column from tablet up.
export const SCREEN = "bg-paper text-ink flex min-h-dvh flex-col text-center";
export const BAR = "py-2 pr-3 pl-4 md:px-6 md:py-4";
export const BAR_INNER = "mx-auto flex w-full max-w-(--w-tablet) items-center lg:max-w-(--w-page)";
export const COLUMN =
  "mx-auto flex w-full min-h-0 flex-1 flex-col gap-3 px-6 pt-2 pb-4 md:max-w-110 md:justify-center";
// `.h1` and `.sub`: bigger on tablets only, as in the mockup.
export const TITLE =
  "m-0 text-2xl leading-[1.1] font-bold tracking-[-0.02em] md:text-3xl lg:text-2xl";
export const SUB = "text-ink-2 m-0 md:text-lg md:leading-[1.45] lg:text-base lg:leading-normal";
// `.grow`: pushes the buttons down on phones, a fixed gap on bigger screens.
export const GROW = "flex-1 md:h-4 md:flex-none";
export const ICON_BTN =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
// "Not now" navigates, so it is a link drawn like the kit's quiet button.
export const QUIET_LINK =
  "text-ink-2 hover:bg-paper-2 inline-flex min-h-11 w-full items-center justify-center rounded-btn " +
  "px-5 py-[15px] text-base leading-[1.2] font-medium no-underline " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
