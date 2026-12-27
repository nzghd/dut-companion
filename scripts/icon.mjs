import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const directory = 'apps/mobile/assets';
mkdirSync(directory, { recursive: true });
// Two pages open around a small rising sun. Original, independent app mark.
const mark =
  '<path fill="#ffffff" d="M204 338 Q335 310 477 401 V743 Q352 655 204 681Z"/><path fill="#B7D9FF" d="M820 338 Q689 310 547 401 V743 Q672 655 820 681Z"/><circle cx="512" cy="263" r="74" fill="#FFFFFF"/>';
for (const adaptive of [true, false]) {
  const background = adaptive ? '' : '<rect width="1024" height="1024" fill="#0759B8"/>';
  const content = adaptive ? '<g transform="translate(77,77) scale(0.85)">' + mark + '</g>' : mark;
  await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">' +
        background +
        content +
        '</svg>',
    ),
  )
    .png()
    .toFile(directory + (adaptive ? '/foreground.png' : '/icon.png'));
}
