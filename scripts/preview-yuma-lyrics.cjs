// Local renderer review using the same audio and TTML as a separate yuma-web checkout.
// Usage: node scripts/preview-yuma-lyrics.cjs E:/path/to/yuma-web
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const esbuild = require('esbuild');
const reference = process.argv[2];
if (!reference) throw new Error('Pass a local yuma-web checkout path.');
const root = path.resolve(__dirname, '..');
function load(file) {
  const module = { exports: {} };
  vm.runInNewContext(esbuild.buildSync({ entryPoints: [path.join(root, file)], bundle: true, platform: 'node', format: 'cjs', write: false,
    external: ['@react-native-async-storage/async-storage'] }).outputFiles[0].text,
    { module, exports: module.exports, console, fetch, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
      require: name => {
        if (name === '@react-native-async-storage/async-storage') return { getItem: async () => null, setItem: async () => {} };
        throw Error(`Unexpected preview dependency: ${name}`);
      } });
  return module.exports;
}
const { YUMA_LYRICS_HTML } = load('src/components/yumaLyrics/renderer.generated.ts');
const { parseTtml } = load('src/services/lyricsService.ts');
const { toYumaDocument } = load('src/components/yumaLyrics/lyricsDocument.ts');
const document = toYumaDocument({ synced: true, provider: 'apple',
  lines: parseTtml(fs.readFileSync(path.join(reference, 'public/assets/tracks/demons_shot.ttml'), 'utf8')) });
const script = `<script>
const audio = new Audio('/demo.m4a');
const lyrics = ${JSON.stringify(document).replace(/</g, '\\u003c')};
function update() { window.yumaLyricsUpdate?.({sessionKey:'review',document:lyrics,currentTimeSec:audio.currentTime,isPlaying:!audio.paused}); }
function play() { audio.play(); }
document.addEventListener('click', event => {if(event.target.id==='play')play(); if(event.target.id==='pause')audio.pause(); if(event.target.id==='seek'){audio.currentTime=12;update();}});
window.ReactNativeWebView = {postMessage(message) { const data=JSON.parse(message); if(data.type==='ready')update();if(data.type==='seek'){audio.currentTime=data.seconds;update();}}};
setInterval(update, 250);
audio.addEventListener('pause', update);audio.addEventListener('play', update);
</script>`;
const page = YUMA_LYRICS_HTML.replace('<body>', '<body style="background:linear-gradient(#10090c,#81162e)">')
  .replace('<div id="root">', '<nav style="height:40px"><button id="play">Play demo</button> · <button id="pause">Pause</button> · <button id="seek">Seek to 12s</button></nav><div id="root" style="height:calc(100% - 40px)">')
  .replace('<script>', script + '<script>');
http.createServer((req, res) => {
  if (req.url === '/demo.m4a') {
    const file = path.join(reference, 'public/assets/tracks/demons_shot.m4a');
    const size = fs.statSync(file).size;
    res.setHeader('Content-Type', 'audio/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (range) { res.statusCode = 206; res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`); }
    res.setHeader('Content-Length', end - start + 1);
    fs.createReadStream(file, { start, end }).pipe(res);
  } else { res.setHeader('Content-Type', 'text/html'); res.end(page); }
}).listen(4179, '127.0.0.1', () => console.log('Lyrics review: http://127.0.0.1:4179'));
