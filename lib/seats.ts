export type BusClass = "standard" | "executive";

export const busClasses: Record<BusClass, { label: string; detail: string; rows: (string | null)[][] }> = {
  standard: { label: "Standard", detail: "49 seats, two each side", rows: layout(11, ["A", "B", null, "C", "D"], ["A", "B", "C", "D", "E"]) },
  executive: { label: "Executive", detail: "34 wider seats, two and one", rows: layout(10, ["A", "B", null, "C"], ["A", "B", "C", "D"]) },
};

function layout(rows: number, row: (string | null)[], back: string[]) {
  const label = (n: number) => (letter: string | null) => (letter ? `${n}${letter}` : null);
  return [...Array.from({ length: rows }, (_, i) => row.map(label(i + 1))), back.map(label(rows + 1))];
}

export const seatsIn = (c: BusClass) => busClasses[c].rows.flat().filter((s): s is string => s !== null);
export const MAX_SEATS = 6;
