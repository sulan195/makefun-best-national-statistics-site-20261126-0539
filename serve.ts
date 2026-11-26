// A tiny static server for app/ (Node 22, standard library only), so the site
// can be run locally without a build step: `node serve.ts` serves app/ on
// http://localhost:8080 (`--port <n>` for another port, or PORT=<n>). It sends
// the MIME types a browser needs, refuses any path outside app/, and otherwise
// does nothing clever: this is a development convenience, not a web server
// for the internet.
import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(rootDir, "app");

const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const requested = portIndex === -1
  ? Number(process.env.PORT) || 8080
  : Number(args[portIndex + 1]);
const port = Number.isInteger(requested) && requested > 0 && requested < 65536 ? requested : 8080;

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const server = http.createServer((req, res) => {
  let reqPath = "/";
  try {
    reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  if (reqPath === "/" || reqPath === "") {
    reqPath = "/index.html";
  }

  const target = path.resolve(appDir, "." + reqPath);
  const rel = path.relative(appDir, target);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(target).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": contentType });
  res.end(fs.readFileSync(target));
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`NusaData static server listening on port ${port}\n`);
});
