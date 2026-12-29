/**
 * "I SIP on the 5th": the reader's own date, compared with the best one. It never changes the
 * answer. This is the keyboard's way to what tapping a cell in the calendar does.
 */
import { MAX_SIP_DATE } from "../lib/calendar";
import { ordinal } from "../lib/format";

export function SipDaySelect({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (day: number) => void;
}) {
  return (
    <span className="flex items-center gap-2 text-sm">
      <label htmlFor="sip-day">I SIP on the</label>
      <select
        id="sip-day"
        className="min-h-11 rounded-xl border border-line bg-raised px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-marigold 2xl:min-h-9"
        value={value ?? ""}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        <option value="" disabled>
          date
        </option>
        {Array.from({ length: MAX_SIP_DATE }, (_, index) => index + 1).map((day) => (
          <option key={day} value={day}>
            {ordinal(day)}
          </option>
        ))}
      </select>
    </span>
  );
}
