// Takes the screenshots listed in shots.json, or any one scene to any file:
//   node tools/shoot.mjs
//   node tools/shoot.mjs out.jpg "?shot=play&level=3&at=18" [out2.jpg "?shot=..."]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const list = args.length > 0
  ? args.flatMap((value, index) => (index % 2 === 0 ? [{ file: value, query: args[index + 1] }] : []))
  : JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')).map(({ name, query }) => ({ file: join(root, 'screenshots', name), query }));

const browser = await openBrowser();
try {
  await Promise.all(list.map(async ({ file, query }) => {
    const page = await browser.openPage(query);
    await page.until('window.__shotReady', 60);
    await page.save(file);
    await page.close();
    console.log(`${file}  ${query}`);
  }));
} finally {
  await browser.close();
}
