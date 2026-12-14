// SPDX-License-Identifier: MPL-2.0

// Godot accepts trailing commas. Never change commas inside string values.
function stripTrailingCommas(text) {
  let quoted = false,
    start = 0,
    out = "";
  for (let i = 0; i < text.length; i++) {
    if (quoted && text[i] === "\\") {
      i++;
      continue;
    }
    if (text[i] === '"') quoted = !quoted;
    if (!quoted && text[i] === ",") {
      let next = i + 1;
      while (next < text.length && /\s/.test(text[next])) next++;
      if (text[next] === "}" || text[next] === "]") {
        out += text.slice(start, i);
        start = i + 1;
      }
    }
  }
  return out + text.slice(start);
}

function ids(value) {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    !value.every((id) => typeof id === "string" && id.trim())
  )
    throw new Error("list");
  return [...new Set(value)].sort();
}

export function manifest(folder, text) {
  try {
    const data = JSON.parse(stripTrailingCommas(text));
    if (!data || Array.isArray(data) || typeof data !== "object")
      throw new Error("object");
    const named = [data.namespace, data.name].every(
      (v) => typeof v === "string" && v.trim(),
    );
    const id = named ? data.namespace + "-" + data.name : folder;
    return {
      folder,
      id,
      required: ids(data.dependencies),
      incompatible: ids(data.extra?.godot?.incompatibilities),
      fallback: !named,
    };
  } catch {
    return {
      folder,
      id: folder,
      invalid: true,
      required: [],
      incompatible: [],
    };
  }
}

export function inspect(manifests) {
  const found = new Set(manifests.map((m) => m.id));
  const issues = [],
    seen = new Set();
  for (const m of [...manifests].sort((a, b) =>
    a.folder < b.folder ? -1 : a.folder > b.folder ? 1 : 0,
  )) {
    const add = (kind, target) => issues.push({ kind, mod: m.folder, target });
    if (m.invalid) add("invalid", "manifest.json");
    else if (m.fallback) add("fallback", m.folder);
    if (seen.has(m.id)) add("duplicateId", m.id);
    seen.add(m.id);
    for (const id of m.required) {
      if (found.has(id)) continue;
      if (/-\d+\.\d+\.\d+(?:[-+].*)?$/.test(id)) add("versioned", id);
      else add("missing", id);
    }
    for (const id of m.incompatible) if (found.has(id)) add("incompatible", id);
  }
  return issues;
}
