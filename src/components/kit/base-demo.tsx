"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Sheet } from "@/components/ui/sheet";

// Interactive demos for /dev/kit. Copy is the round 5 mockup's.
export function BaseDemo({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Button variant="primary">Primary</Button>
        <Button variant="accent">Accent</Button>
        <Button variant="quiet">Quiet</Button>
        <Button variant="primary" disabled>
          Primary
        </Button>
        <Button variant="accent" disabled>
          Accent
        </Button>
        <Button variant="quiet" disabled>
          Quiet
        </Button>
      </div>
      <Button variant="accent" full>
        Full width
      </Button>
      <div className="flex flex-wrap gap-3">
        <Sheet
          theme={theme}
          trigger={<Button variant="primary">Open sheet</Button>}
          title="End the session?"
          description="You're 6 minutes in. Everything you answered is saved, and today still counts for your streak."
        >
          <div className="mt-3 flex flex-col gap-3">
            <BaseDialog.Close render={<Button variant="accent" full />}>
              Keep going
            </BaseDialog.Close>
            <BaseDialog.Close render={<Button variant="quiet" full />}>
              End session
            </BaseDialog.Close>
          </div>
        </Sheet>
        <Dialog
          theme={theme}
          trigger={<Button variant="primary">Open dialog</Button>}
          title="Report a mistake"
        >
          <div className="bg-paper-2 flex flex-col rounded-md p-4">
            <b>Kas sa räägid inglise keelt?</b>
            <span className="text-ink-2">Do you speak English?</span>
          </div>
          <BaseDialog.Close render={<Button variant="accent" full />}>Send report</BaseDialog.Close>
        </Dialog>
      </div>
    </div>
  );
}
