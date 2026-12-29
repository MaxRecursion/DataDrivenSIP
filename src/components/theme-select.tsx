/**
 * The theme control: light, dark or follow the system, and which palette paints it. It sits in the
 * footer, one click away on every page, because it is a preference and not part of any task here.
 *
 * Both groups are `role="group"` with `aria-pressed` buttons rather than a radiogroup: a
 * radiogroup promises arrow-key navigation, and promising it without implementing it is worse
 * than not claiming it.
 *
 * Nothing here transitions. Pressing a button repaints the page in one frame because the colours
 * are static CSS keyed off two attributes (`src/styles/index.css`).
 *
 * The swatches show each palette's own accent, positive and negative colours, taken from the same
 * table the stylesheet is generated from. They are inline styles because a swatch is the one
 * place in the app that has to show a colour the rest of the page is not using.
 *
 * Nothing about a button changes size when it is pressed: the prerendered HTML is built for the
 * default choice, so a dark reader's page corrects itself just after hydration (D13: CLS 0).
 */
import { PALETTES, tokensFor, type Mode } from "../lib/theme";
import { useTheme } from "../lib/use-theme";
import { cn } from "../lib/utils";

const MODE_LABELS: ReadonlyArray<readonly [Mode, string]> = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "Auto"],
];

/** The pressed state is a ring, so choosing one resizes nothing. */
const BUTTON = "rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold";
const PRESSED = "ring-2 ring-ink ring-inset";

export function ThemeSelect() {
  const { mode, palette, resolved, setMode, setPalette } = useTheme();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div role="group" aria-label="Theme" className="flex items-center gap-1">
        {MODE_LABELS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-mode={value}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            // "Auto" is the only one whose meaning isn't on its face.
            title={value === "system" ? "Follow the system setting" : undefined}
            className={cn(BUTTON, "h-8 px-2.5 text-xs", mode === value && cn(PRESSED, "text-ink"))}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Colour palette" className="flex items-center gap-1">
        {PALETTES.map((option) => {
          const tokens = tokensFor(option.id, resolved);
          return (
            <button
              key={option.id}
              type="button"
              data-palette-option={option.id}
              aria-pressed={palette === option.id}
              aria-label={option.label}
              onClick={() => setPalette(option.id)}
              title={option.label}
              style={{ backgroundColor: tokens.surface }}
              className={cn(
                BUTTON,
                "flex size-8 items-center justify-center gap-px",
                palette === option.id ? PRESSED : "ring-1 ring-line ring-inset",
              )}
            >
              {[tokens.marigold, tokens.teal, tokens.loss].map((colour) => (
                <span key={colour} className="size-1.5 rounded-full" style={{ backgroundColor: colour }} />
              ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
