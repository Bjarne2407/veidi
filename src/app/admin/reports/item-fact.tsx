import { CopyIdButton } from "./copy-id-button";
import { FactList } from "./fact-list";

// The item id in a code chip; the button sits beside the list, not in it.
export function ItemFact({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <FactList
        facts={[
          {
            label: "Item",
            value: (
              <code className="bg-paper-3 rounded-[6px] px-1.5 py-px font-mono text-xs">{id}</code>
            ),
          },
        ]}
      />
      <CopyIdButton id={id} />
    </div>
  );
}
