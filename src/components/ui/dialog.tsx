"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactElement, ReactNode } from "react";

interface DialogProps {
  /** The element that opens the dialog, e.g. a <Button>. */
  trigger: ReactElement;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Portalled content leaves the theme wrapper; pass the theme to carry it along. */
  theme?: "light" | "dark";
}

// Centred dialog, 480 px at most.
export function Dialog({ trigger, title, description, children, theme }: DialogProps) {
  return (
    <BaseDialog.Root>
      <BaseDialog.Trigger render={trigger} />
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          data-theme={theme}
          className="fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <BaseDialog.Popup
          data-theme={theme}
          className="bg-paper text-ink fixed top-1/2 left-1/2 flex w-[min(480px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-lg p-6 transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:-translate-y-[46%] data-ending-style:opacity-0 data-starting-style:-translate-y-[46%] data-starting-style:opacity-0 md:p-8"
        >
          <BaseDialog.Title className="text-xl font-bold tracking-[-0.01em]">
            {title}
          </BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="text-ink-2">{description}</BaseDialog.Description>
          ) : null}
          {children}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
