import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, resolve } from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ts": "text/plain; charset=utf-8",
};

const server = createServer((request, response) => {
  const url = new URL(request.url || "/", `http://localhost:${port}`);
  if (url.pathname === "/api/config") {
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify({ mode: "demo" }));
    return;
  }
  let requestedPath;
  try { requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname); }
  catch { response.writeHead(400); response.end("Invalid path"); return; }
  const filePath = resolve(root, `.${requestedPath}`);
  const pathWithinRoot = relative(root, filePath).replaceAll("\\", "/");
  const allowed = ["index.html", "main.js", "styles.css"].includes(pathWithinRoot) ||
    /^(components|lib|assets)\//.test(pathWithinRoot);

  if (!allowed || pathWithinRoot.split("/").some((part) => part.startsWith(".")) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`ASG Senate demonstration running at http://127.0.0.1:${port}`);
});
