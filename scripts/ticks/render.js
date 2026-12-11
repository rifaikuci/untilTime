// Web'deki tik-tak seslerini (assets/js/tick-sounds.js, değiştirilmeden) Chrome'da çevrimdışı kaydedip
// uygulamanın ses dosyalarına yazar: ios/untilTime/TickSounds/ ve android/app/src/main/res/raw/.
// Kullanım: node scripts/ticks/render.js [web deposu]   (Google Chrome kurulu olmalı)
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const WEB = process.argv[2] || "/Applications/XAMPP/xamppfiles/htdocs/untiltime";
const ROOT = path.join(__dirname, "../..");
const OUT = [path.join(ROOT, "ios/untilTime/TickSounds"), path.join(ROOT, "android/app/src/main/res/raw")];
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
OUT.forEach((d) => fs.mkdirSync(d, { recursive: true }));

let chrome;
const server = http.createServer((req, res) => {
  if (req.method === "GET") {
    const js = req.url.startsWith("/tick-sounds.js");
    res.setHeader("Content-Type", js ? "text/javascript" : "text/html; charset=utf-8");
    return res.end(fs.readFileSync(js ? path.join(WEB, "assets/js/tick-sounds.js") : path.join(__dirname, "render.html")));
  }
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks);
    res.end("ok");
    if (req.url.startsWith("/save?name=")) {
      const name = decodeURIComponent(req.url.split("=")[1]).replace(/[^a-z0-9_.]/gi, "");
      OUT.forEach((d) => fs.writeFileSync(path.join(d, name), body));
      return;
    }
    const msg = body.toString();
    if (msg.includes("render-bitti")) {
      const { report } = JSON.parse(msg);
      report.forEach((r) => console.log(`${r.name}\t${r.ms} ms\ttepe ${r.peak}`));
      console.log(`${report.length} dosya yazıldı.`);
    } else console.error(msg);
    chrome?.kill();
    server.close();
  });
});
server.listen(0, "127.0.0.1", () => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "ticks-chrome-"));
  chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", `--user-data-dir=${prof}`, `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" });
  setTimeout(() => { console.error("Zaman aşımı"); chrome.kill(); process.exit(1); }, 60000).unref();
});
