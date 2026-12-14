import sharp from 'sharp'
const svg =
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="back" x2="0" y2="1"><stop stop-color="#125aab"/><stop offset="1" stop-color="#03122b"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#back)"/>
<g transform="translate(162 128) skewX(-14) scale(2.1)">
<path fill="#ffdf25" d="M-8 114H112V124H-8Z"/>
<path fill="#fff" fill-rule="evenodd" d="M0 0H90L103 13V52L87 66L106 106H68L52 73H34V106H0ZM34 25V48H65L69 44V29L65 25Z"/>
</g></svg>`)
for (const n of [180, 192, 512])
  await sharp(svg)
    .resize(n)
    .png()
    .toFile('public/icon-' + n + '.png')
