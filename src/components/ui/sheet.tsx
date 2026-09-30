"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ReactElement, ReactNode } from "react";

interface SheetProps {
  /** The element that opens the sheet, e.g. a <Button>. Omit when controlling `open`. */
  trigger?: ReactElement;
  /** Controlled open state. Leave undefined for the uncontrolled trigger mode. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Portalled content leaves the theme wrapper; pass the theme to carry it along. */
  theme?: "light" | "dark";
}

// Bottom sheet on phone and tablet (column width), centred dialog on desktop.
export function Sheet({
  trigger,
  open,
  onOpenChange,
  title,
  description,
  children,
  theme,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger render={trigger} /> : null}
      <Dialog.Portal>
        <Dialog.Backdrop
          data-theme={theme}
          className="fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <Dialog.Popup
          data-theme={theme}
          className="bg-paper text-ink fixed inset-x-0 bottom-0 mx-auto flex max-h-[calc(100dvh-24px)] w-full flex-col gap-3 overflow-y-auto rounded-t-lg px-6 pt-6 pb-[34px] transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:translate-y-[40%] data-ending-style:opacity-40 data-starting-style:translate-y-[40%] data-starting-style:opacity-40 md:max-w-(--w-tablet) md:pb-8 lg:inset-auto lg:top-1/2 lg:left-1/2 lg:w-[min(480px,calc(100%-48px))] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-lg lg:p-8 lg:data-ending-style:-translate-y-[46%] lg:data-ending-style:opacity-0 lg:data-starting-style:-translate-y-[46%] lg:data-starting-style:opacity-0"
        >
          <div
            aria-hidden
            className="bg-rule mx-auto -mt-2.5 mb-1 h-[5px] w-10 rounded-full lg:hidden"
          />
          <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">{title}</Dialog.Title>
          {description ? (
            <Dialog.Description className="text-ink-2">{description}</Dialog.Description>
          ) : null}
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
