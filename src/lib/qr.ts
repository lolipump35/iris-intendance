import { encode, type QrCodeGenerateResult } from "uqr";

/** QR à correction élevée (H) pour laisser la place à un motif central. */
export function createQrMatrix(value: string): QrCodeGenerateResult {
  return encode(value, { ecc: "H", border: 2, boostEcc: true });
}

export function qrDarkPath(matrix: boolean[][], moduleSize: number): string {
  let path = "";
  for (let y = 0; y < matrix.length; y += 1) {
    const row = matrix[y] ?? [];
    for (let x = 0; x < row.length; x += 1) {
      if (!row[x]) continue;
      const px = x * moduleSize;
      const py = y * moduleSize;
      path += `M${px} ${py}h${moduleSize}v${moduleSize}h-${moduleSize}z`;
    }
  }
  return path;
}
