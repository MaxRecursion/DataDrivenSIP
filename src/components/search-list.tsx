/**
 * The search field's results: a listbox the field owns. The caret never leaves the input, which
 * points at the highlighted option by id (`optionId`), so a screen reader hears each one.
 *
 * Search matches are ordered by text relevance only. The one ranked list is the trending list
 * shown for an empty field, ordered by NAV change over the past month and labelled as such
 * (CLAUDE.md).
 */
import { formatSignedPercent } from "../lib/format";
import { cn } from "../lib/utils";

export type SearchOption = {
  code: number;
  name: string;
  /** What else tells the fund apart: its category, or its fund house where that isn't known. */
  detail: string;
  /** NAV change over the past month, in percent. The trending list only. */
  change?: number;
};

export type SearchGroup = { heading: string | null; options: SearchOption[] };

export const LIST_ID = "fund-search-results";
export const optionId = (code: number) => `${LIST_ID}-${code}`;

export function SearchList({
  groups,
  message,
  highlighted,
  onHighlight,
  onChoose,
}: {
  groups: readonly SearchGroup[];
  /** Said in place of options: still loading, nothing matched, or the list didn't load. */
  message: string | null;
  highlighted: number | null;
  onHighlight: (code: number) => void;
  onChoose: (code: number) => void;
}) {
  return (
    <div
      // Pressing anywhere in the list keeps the caret in the field, whose blur closes the list.
      onMouseDown={(event) => event.preventDefault()}
      className="absolute inset-x-0 top-full z-20 mt-2 max-h-[min(30rem,70dvh)] overflow-y-auto rounded-xl border border-line bg-raised py-2 shadow-card"
    >
      {message === null ? null : (
        <p role="status" className="px-4 py-2 text-sm text-mute-text">
          {message}
        </p>
      )}
      <div role="listbox" id={LIST_ID} aria-label="Funds">
        {groups.map((group, index) => (
          <div key={group.heading} role="group" aria-label={group.heading ?? "Matching funds"}>
            {group.heading === null ? null : (
              <p data-list-heading="" className={cn("px-4 pb-1 text-sm text-mute-text", index === 0 ? "pt-1" : "pt-3")}>
                {group.heading}
              </p>
            )}
            {group.options.map((option) => (
              <div
                key={option.code}
                id={optionId(option.code)}
                role="option"
                aria-selected={option.code === highlighted}
                onPointerMove={() => onHighlight(option.code)}
                onClick={() => onChoose(option.code)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-4 px-4 py-2",
                  option.code === highlighted && "bg-surface",
                )}
              >
                <span className="min-w-0">
                  <span className="block">{option.name}</span>
                  <span className="block text-sm text-mute-text">{option.detail}</span>
                </span>
                {option.change === undefined ? null : (
                  <span
                    data-trend-change=""
                    className={cn("tabular shrink-0 text-sm", option.change < 0 ? "text-loss" : "text-teal")}
                  >
                    {formatSignedPercent(option.change)}
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
