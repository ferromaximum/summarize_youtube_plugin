import sharp from "sharp";

const source = "assets/icons/icon-source.png";
const sizes = [16, 48, 128];

await Promise.all(sizes.map((size) =>
  sharp(source)
    .resize(size, size)
    .png()
    .toFile(`assets/icons/icon${size}.png`)
));
