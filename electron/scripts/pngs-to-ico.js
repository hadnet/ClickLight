const fs = require("node:fs");
const path = require("node:path");

const [, , outputPath, ...pngPaths] = process.argv;

if (!outputPath || pngPaths.length === 0) {
  console.error("Usage: node pngs-to-ico.js <output.ico> <png> [png...]");
  process.exit(1);
}

const images = pngPaths.map((pngPath) => {
  const buffer = fs.readFileSync(pngPath);
  const size = pngSize(buffer);
  return { buffer, width: size.width, height: size.height };
});

const headerSize = 6;
const directorySize = images.length * 16;
let offset = headerSize + directorySize;

const header = Buffer.alloc(headerSize);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);

const directories = [];
for (const image of images) {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(image.width >= 256 ? 0 : image.width, 0);
  entry.writeUInt8(image.height >= 256 ? 0 : image.height, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.buffer.length, 8);
  entry.writeUInt32LE(offset, 12);
  directories.push(entry);
  offset += image.buffer.length;
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, Buffer.concat([header, ...directories, ...images.map((image) => image.buffer)]));

function pngSize(buffer) {
  if (buffer.toString("ascii", 1, 4) !== "PNG") {
    throw new Error("Input is not a PNG file");
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}
