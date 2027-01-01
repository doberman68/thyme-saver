import type { IngredientLine } from "@/lib/units";
import { Amount } from "./Amount";

/** One ingredient: amounts line up in their own column so you can scan them. */
export function IngredientText({ line, name, inline = false, struck = false }: { line: IngredientLine; name?: string; inline?: boolean; struck?: boolean }) {
  const amount = line.amount && (
    <>
      <Amount text={line.amount} />
      {line.unit && ` ${line.unit}`}
    </>
  );
  if (inline) {
    return (
      <>
        {amount && <b className="num font-bold text-brand-700">{amount}</b>} {name ?? line.rest}
      </>
    );
  }
  return (
    <span className={`grid grid-cols-[6.25rem_minmax(0,1fr)] gap-x-3 leading-snug ${struck ? "text-muted line-through" : ""}`}>
      <b className={`num text-[1.08em] font-bold ${struck ? "" : "text-brand-700"}`}>{amount}</b>
      <span className="min-w-0 break-words"> {line.rest}</span>
    </span>
  );
}
