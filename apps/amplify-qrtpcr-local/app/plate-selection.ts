import { positions } from "./lab.ts";

export function rectangularWells(start: string, end: string): string[] {
  const startRow = start.charCodeAt(0);
  const endRow = end.charCodeAt(0);
  const startColumn = Number(start.slice(1));
  const endColumn = Number(end.slice(1));
  return positions.filter((position) => {
    const row = position.charCodeAt(0);
    const column = Number(position.slice(1));
    return (
      row >= Math.min(startRow, endRow) &&
      row <= Math.max(startRow, endRow) &&
      column >= Math.min(startColumn, endColumn) &&
      column <= Math.max(startColumn, endColumn)
    );
  });
}
