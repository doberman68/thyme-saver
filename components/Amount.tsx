import { Fragment } from "react";

const PARTS: Record<string, [string, string]> = { "½": ["1", "2"], "⅓": ["1", "3"], "⅔": ["2", "3"], "¼": ["1", "4"], "¾": ["3", "4"], "⅛": ["1", "8"] };

/** Text with its kitchen fractions set as stacked digits. Screen readers still hear "½". */
export function Amount({ text }: { text: string }) {
  return (
    <>
      {text.split(/([½⅓⅔¼¾⅛])/).map((part, i) => {
        const f = PARTS[part];
        if (!f) return <Fragment key={i}>{part}</Fragment>;
        return (
          <span key={i}>
            <span className="sr-only">{part}</span>
            <span aria-hidden className="frac">
              <sup>{f[0]}</sup>⁄<sub>{f[1]}</sub>
            </span>
          </span>
        );
      })}
    </>
  );
}
