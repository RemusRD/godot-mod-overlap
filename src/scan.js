// SPDX-License-Identifier: MPL-2.0
import {
  BlobReader,
  Uint8ArrayWriter,
  ZipReader,
} from "@zip.js/zip.js/index-native.js";

import { manifest, inspect } from "./manifests.js";
const MiB = 1024 ** 2;
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
function requireInput(condition, key) {
  if (!condition) throw new Error(key);
}

export function parse(source) {
  let base = null,
    quote = null;
  const methods = new Map();
  const token = /#|"""|'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
  source.split(/\r\n?|\n/).forEach((line, i) => {
    if (!quote) {
      const target = line.match(
        /^extends\s+(['"])(res:\/\/[^'"]+\.gd)\1\s*(?:#.*)?$/,
      );
      if (target) base = target[2];
      const method = line.match(
        /^(?:static\s+)?func\s+([\p{L}_][\p{L}\p{N}_]*)\s*\(/u,
      );
      if (method) methods.set(method[1], i + 1);
    }
    token.lastIndex = 0;
    while (token.lastIndex < line.length) {
      if (quote) {
        const end = line.indexOf(quote, token.lastIndex);
        if (end < 0) break;
        token.lastIndex = end + 3;
        quote = null;
      } else {
        const match = token.exec(line);
        if (!match || match[0] === "#") break;
        if (match[0] === '"""' || match[0] === "'''") quote = match[0];
      }
    }
  });
  return { base, methods };
}

export function compare(mods, scripts) {
  const targets = new Map();
  for (const { mod, file, source } of scripts) {
    const { base, methods } = parse(source);
    if (!base) continue;
    if (!targets.has(base)) targets.set(base, []);
    targets.get(base).push({ mod, file, methods });
  }
  let extensions = 0;
  const overlaps = [];
  for (const [base, rows] of [...targets].sort(([a], [b]) => order(a, b))) {
    extensions += rows.length;
    if (new Set(rows.map((r) => r.mod)).size < 2) continue;
    const owners = new Map();
    for (const row of rows)
      for (const method of row.methods.keys()) {
        if (!owners.has(method)) owners.set(method, new Set());
        owners.get(method).add(row.mod);
      }
    const shared = [...owners.keys()]
      .filter((m) => owners.get(m).size > 1)
      .sort();
    const locations = rows
      .sort((a, b) => order(a.mod, b.mod) || order(a.file, b.file))
      .map(({ mod, file, methods }) => ({
        mod,
        file,
        methods: Object.fromEntries(
          shared.filter((m) => methods.has(m)).map((m) => [m, methods.get(m)]),
        ),
      }));
    overlaps.push({ base, shared, scripts: locations });
  }
  return { mods: [...mods].sort(), extensions, overlaps };
}

async function* zipEntries(reader) {
  for await (const entry of reader.getEntriesGenerator()) {
    if (entry.directory) continue;
    yield {
      name: entry.filename.replaceAll("\\", "/"),
      size: entry.uncompressedSize,
      read: () => {
        requireInput(!entry.encrypted, "archive");
        return entry.getData(new Uint8ArrayWriter(), {
          checkSignature: true,
          useWebWorkers: false,
        });
      },
    };
  }
}

export async function scan(files) {
  requireInput(
    files.length > 0 &&
      files.length <= 64 &&
      files.reduce((n, f) => n + f.size, 0) <= 256 * MiB,
    "size",
  );
  const mods = new Set(),
    scripts = [],
    manifests = [];
  let total = 0,
    count = 0;
  async function text(entry) {
    total += entry.size;
    requireInput(entry.size <= 4 * MiB && total <= 32 * MiB, "size");
    const bytes = await entry.read();
    requireInput(bytes.byteLength === entry.size, "archive");
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  for (const file of files) {
    const roots = new Map(),
      entries = new Map(),
      seen = new Set();
    const reader = file.localEntries
      ? null
      : new ZipReader(new BlobReader(file), { useWebWorkers: false });
    try {
      const source = file.localEntries ?? zipEntries(reader);
      for await (const entry of source) {
        requireInput(++count <= 20000, "size");
        const path = entry.name;
        if (path.startsWith("__MACOSX/")) continue;
        requireInput(
          !path.split("/").some((s) => !s || s === ".." || s === ".") &&
            !seen.has(path),
          "path",
        );
        seen.add(path);
        if (path === "manifest.json" || path.endsWith("/manifest.json")) {
          const root = path.slice(0, -"manifest.json".length);
          const mod = root
            ? root.split("/").at(-2)
            : file.name.replace(/\.zip$/i, "");
          requireInput(mod && !mods.has(mod), "duplicate");
          mods.add(mod);
          roots.set(root, mod);
          manifests.push(manifest(mod, await text(entry)));
        }
        if (path.endsWith(".gd")) {
          // Keep readers open until all manifest roots in this package are known.
          entries.set(path, entry);
        }
      }
      requireInput(roots.size, "manifest");
      for (const [path, entry] of entries) {
        let root = path.slice(0, path.lastIndexOf("/") + 1);
        while (root && !roots.has(root))
          root = root.slice(0, root.lastIndexOf("/", root.length - 2) + 1);
        if (!roots.has(root)) continue;
        scripts.push({
          mod: roots.get(root),
          file: path.slice(root.length),
          source: await text(entry),
        });
      }
    } finally {
      await reader?.close();
    }
  }
  return { ...compare(mods, scripts), manifestIssues: inspect(manifests) };
}
