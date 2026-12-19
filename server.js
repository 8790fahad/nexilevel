const http = require("http");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const PORT = 8787;
const root = __dirname;
const db = new DatabaseSync(path.join(root, "nexilabel.db"));
const htmlPath = path.join(root, "nexilabel.html");

db.exec(`
CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  name TEXT,
  category TEXT,
  updated_at INTEGER,
  payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS designs (
  id TEXT PRIMARY KEY,
  name TEXT,
  category TEXT,
  updated_at INTEGER,
  payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  payload TEXT NOT NULL
);
`);

const insertRow = {
  templates: db.prepare("INSERT INTO templates (id, name, category, updated_at, payload) VALUES (?, ?, ?, ?, ?)"),
  designs: db.prepare("INSERT INTO designs (id, name, category, updated_at, payload) VALUES (?, ?, ?, ?, ?)")
};

function list(table) {
  return db.prepare(`SELECT payload FROM ${table} ORDER BY name`).all().map((row) => JSON.parse(row.payload));
}

function saveList(table, items) {
  db.exec("BEGIN");
  try {
    db.exec(`DELETE FROM ${table}`);
    const insert = insertRow[table];
    for (const item of items) {
      insert.run(String(item.id), item.name || "", item.category || "", Number(item.updatedAt) || 0, JSON.stringify(item));
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function readState() {
  const row = db.prepare("SELECT payload FROM app_state WHERE key = ?").get("dataset");
  return {
    templates: list("templates"),
    designs: list("designs"),
    dataset: row ? JSON.parse(row.payload) : null
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 32 * 1024 * 1024) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers);
    res.end();
    return;
  }
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/nexilabel.html")) {
      const html = fs.readFileSync(htmlPath);
      res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/state") {
      res.writeHead(200, { ...headers, "Content-Type": "application/json" });
      res.end(JSON.stringify(readState()));
      return;
    }
    if (req.method === "PUT" && url.pathname === "/api/state") {
      const body = JSON.parse(await readBody(req));
      if (Array.isArray(body.templates)) saveList("templates", body.templates);
      if (Array.isArray(body.designs)) saveList("designs", body.designs);
      if ("dataset" in body) {
        db.prepare("INSERT INTO app_state (key, payload) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload").run("dataset", JSON.stringify(body.dataset));
      }
      res.writeHead(200, { ...headers, "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, templates: list("templates").length, designs: list("designs").length }));
      return;
    }
    res.writeHead(404, headers);
    res.end("not found");
  } catch (error) {
    res.writeHead(500, headers);
    res.end(JSON.stringify({ error: error.message }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`NexiLabel database http://127.0.0.1:${PORT}`);
});
