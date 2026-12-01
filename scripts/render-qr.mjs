import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { encode } from "uqr";

const url = "https://iris-intendance.fr/bienvenue";
const logoOut = resolve("public/marque/iris-logo.png");
const qrOut = resolve("public/qr-iris-intendance.png");
const sourceLogo = logoOut;

function sample(png, x, y) {
  const x0 = Math.max(0, Math.min(png.width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(png.height - 1, Math.floor(y)));
  const x1 = Math.min(png.width - 1, x0 + 1);
  const y1 = Math.min(png.height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const at = (px, py) => {
    const i = (py * png.width + px) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
  };
  const a = at(x0, y0);
  const b = at(x1, y0);
  const c = at(x0, y1);
  const d = at(x1, y1);
  return [0, 1, 2, 3].map(
    (channel) =>
      a[channel] * (1 - tx) * (1 - ty) +
      b[channel] * tx * (1 - ty) +
      c[channel] * (1 - tx) * ty +
      d[channel] * tx * ty,
  );
}

function blend(data, index, color) {
  const sa = color[3] / 255;
  if (sa <= 0.001) return;
  const da = data[index + 3] / 255;
  const outA = sa + da * (1 - sa);
  for (let channel = 0; channel < 3; channel += 1) {
    data[index + channel] = Math.round(
      (color[channel] * sa + data[index + channel] * da * (1 - sa)) / outA,
    );
  }
  data[index + 3] = Math.round(outA * 255);
}

function drawLogo(target, logo, box) {
  for (let y = Math.floor(box.y); y < Math.ceil(box.y + box.h); y += 1) {
    for (let x = Math.floor(box.x); x < Math.ceil(box.x + box.w); x += 1) {
      if (x < 0 || y < 0 || x >= target.width || y >= target.height) continue;
      const sx = ((x + 0.5 - box.x) / box.w) * logo.width - 0.5;
      const sy = ((y + 0.5 - box.y) / box.h) * logo.height - 0.5;
      if (sx < -1 || sy < -1 || sx > logo.width || sy > logo.height) continue;
      blend(target.data, (y * target.width + x) * 4, sample(logo, sx, sy));
    }
  }
}

const logo = PNG.sync.read(readFileSync(sourceLogo));

const matrix = encode(url, { ecc: "H", border: 4, boostEcc: true });
const moduleSize = 18;
const size = matrix.size * moduleSize;
const light = [0xf4, 0xef, 0xe6];
const qr = new PNG({ width: size, height: size });
for (let i = 0; i < qr.data.length; i += 4) {
  qr.data[i] = light[0];
  qr.data[i + 1] = light[1];
  qr.data[i + 2] = light[2];
  qr.data[i + 3] = 255;
}

for (let y = 0; y < matrix.size; y += 1) {
  for (let x = 0; x < matrix.size; x += 1) {
    if (!matrix.data[y][x]) continue;
    for (let py = 0; py < moduleSize; py += 1) {
      for (let px = 0; px < moduleSize; px += 1) {
        const i = ((y * moduleSize + py) * size + (x * moduleSize + px)) * 4;
        qr.data[i] = 0x1c;
        qr.data[i + 1] = 0x17;
        qr.data[i + 2] = 0x30;
        qr.data[i + 3] = 255;
      }
    }
  }
}

const logoWidth = Math.round(size * 0.2);
const logoHeight = Math.round(logoWidth * (logo.height / logo.width));
const plate = Math.round(Math.max(logoWidth, logoHeight) * 1.18);
const cx = size / 2;
const cy = size / 2;
const radius = plate / 2;
for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
  for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue;
    const i = (y * size + x) * 4;
    qr.data[i] = light[0];
    qr.data[i + 1] = light[1];
    qr.data[i + 2] = light[2];
    qr.data[i + 3] = 255;
  }
}
drawLogo(qr, logo, {
  x: cx - logoWidth / 2,
  y: cy - logoHeight / 2,
  w: logoWidth,
  h: logoHeight,
});

writeFileSync(qrOut, PNG.sync.write(qr));

const decoded = jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height);
if (!decoded || decoded.data !== url) {
  console.error("Le QR code n'a pas pu être relu :", decoded?.data ?? "aucun résultat");
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      url: decoded.data,
      qr: `${qr.width}x${qr.height}`,
      logo: `${logo.width}x${logo.height}`,
      plate,
    },
    null,
    2,
  ),
);
