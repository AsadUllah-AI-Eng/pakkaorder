/** Number formatting. en-US grouping (181,059) on purpose: en-PK would print lakh groups. */
export const fmtInt = (n: number) => n.toLocaleString('en-US')
/** A percentage value that is already 0-100, e.g. 31.68 -> "31.7%". */
export const fmtPct = (n: number, digits = 1) => `${n.toFixed(digits)}%`
/** A score or probability on 0-1, e.g. 0.5407 -> "0.541". */
export const fmtScore = (n: number) => n.toFixed(3)
