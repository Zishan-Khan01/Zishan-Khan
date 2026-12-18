import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { clean } from "./usage.js";

const read = (file) => readFileSync(new URL(file, import.meta.url));
const data = clean(JSON.parse(read("data/service-usage.json")));
const assets = new Map([
  ["/", ["text/html", read("public/index.html")]],
  ["/style.css", ["text/css", read("public/style.css")]],
  ["/app.js", ["text/javascript", read("public/app.js")]],
  ["/metrics.js", ["text/javascript", read("public/metrics.js")]],
  ["/api/usage", ["application/json", JSON.stringify(data)]],
]);

const port = Number(process.env.PORT || 3000);
createServer((req, res) => {
  const asset = assets.get(req.url.split("?")[0]);
  if (!asset) return res.writeHead(404).end("Not found");
  if (!["GET", "HEAD"].includes(req.method))
    return res.writeHead(405, { Allow: "GET, HEAD" }).end();
  res.writeHead(200, {
    "Content-Type": asset[0] + "; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(asset[1]);
}).listen(port, "127.0.0.1", () =>
  console.log("Relay running at http://127.0.0.1:" + port),
);
