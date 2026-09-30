import { cn } from "cn";

const PETALS = 7;

interface FlowerPetalsProps {
  cx: number;
  cy: number;
  r: number;
  /** How many petals are filled with the brand colour, 0 to 7. */
  filled: number;
  /** Class for the centre dot, e.g. `fill-ink` or `fill-pg-eye`. */
  centerClass: string;
  /** Index of one petal to bloom (round 5 `petal-new`), scaling from its base. */
  bloomIndex?: number | undefined;
}

/** Round 6's `flower()`: seven petals around a centre, drawn in SVG user units. */
export function FlowerPetals({ cx, cy, r, filled, centerClass, bloomIndex }: FlowerPetalsProps) {
  return (
    <>
      {Array.from({ length: PETALS }, (_, i) => {
        const on = i < filled;
        const blooms = i === bloomIndex;
        return (
          <g key={i} transform={`rotate(${(360 / PETALS) * i} ${cx} ${cy})`}>
            {blooms ? (
              <ellipse
                cx={cx}
                cy={cy - r}
                rx={r * 0.42}
                ry={r * 0.78}
                strokeWidth={r * 0.12}
                className="stroke-rule fill-none"
              />
            ) : null}
            <ellipse
              cx={cx}
              cy={cy - r}
              rx={r * 0.42}
              ry={r * 0.78}
              strokeWidth={r * 0.12}
              data-petal={on ? "filled" : "empty"}
              data-bloom={blooms ? "" : undefined}
              className={cn(
                on ? "fill-brand stroke-none" : "stroke-rule fill-none",
                blooms && "animate-bloom [transform-box:fill-box] origin-bottom",
              )}
            />
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.32} className={centerClass} />
    </>
  );
}
