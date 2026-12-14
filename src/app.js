// SPDX-License-Identifier: MPL-2.0
import {
  createElement,
  Layers,
  ArrowUpRight,
  FileArchive,
  Plus,
  Play,
  LockKeyhole,
  ArrowLeft,
  Download,
  ChevronRight,
} from "lucide";
import { scan, compare } from "./scan.js";

const icons = {
  layers: Layers,
  link: ArrowUpRight,
  archive: FileArchive,
  plus: Plus,
  play: Play,
  lock: LockKeyhole,
  back: ArrowLeft,
  download: Download,
};
const $ = (id) => document.getElementById(id);
const labels = {
  label: ["Godot Mod Loader · GDScript", "Godot Mod Loader · GDScript"],
  headline: [
    "Which mods change the same method?",
    "¿Qué mods cambian el mismo método?",
  ],
  subtitle: [
    "Check mod dependencies and find the exact lines where GDScript methods overlap.",
    "Comprueba dependencias y localiza las líneas donde varios mods modifican el mismo método.",
  ],
  drop: ["Drop mod ZIPs here", "Arrastra aquí los ZIP de tus mods"],
  hint: [
    "One mod for dependencies, two or more to compare methods.",
    "Un mod para comprobar dependencias, dos o más para comparar métodos.",
  ],
  open: ["Select ZIPs", "Elegir archivos ZIP"],
  demo: ["Try an example", "Probar un ejemplo"],
  private: [
    "Your files stay on this device. No uploads or tracking.",
    "Los archivos se procesan en tu dispositivo. Sin subidas ni rastreo.",
  ],
  reset: ["Compare again", "Otra comparación"],
  json: ["Save JSON", "Guardar JSON"],
  limits: ["What can this detect?", "¿Qué puede detectar?"],
  explain: [
    "The scanner compares top-level methods in GDScript files that extend the same literal res:// path. It cannot see load order, parent calls, dynamic hooks or compiled scripts. Use up to 64 trusted ZIPs (256 MiB total), 20,000 entries and 32 MiB of UTF-8 scripts and manifests (4 MiB each). ZIPs inside ZIPs are skipped.",
    "Compara métodos de nivel superior en archivos GDScript que extienden la misma ruta literal res://. No detecta el orden de carga, llamadas al padre, enlaces dinámicos ni scripts compilados. Usa hasta 64 ZIP de confianza (256 MiB en total), 20 000 entradas y 32 MiB de scripts y manifiestos UTF-8 (4 MiB por archivo). Se omiten los ZIP anidados.",
  ],
  issue: ["Report a problem ↗", "Informar de un problema ↗"],
  example: ["Example · Fictional mods", "Ejemplo · Mods ficticios"],
  report: ["Local report", "Informe local"],
  review: [
    "Check the listed lines for parent calls, then test each mod alone and together. A match does not prove a conflict.",
    "Revisa las llamadas al método padre en las líneas indicadas. Prueba los mods por separado y juntos. Una coincidencia no demuestra un conflicto.",
  ],
  none: [
    "No shared method names found. Other interactions may still affect compatibility.",
    "No se detectaron métodos en común. Puede haber otras interacciones que afecten a la compatibilidad.",
  ],
  zero: [
    "No literal res:// script extensions found. Check that the ZIPs contain readable GDScript extensions.",
    "No se encontraron extensiones con rutas res:// literales. Comprueba que los ZIP incluyan extensiones GDScript legibles.",
  ],
  distinct: ["Different methods", "Métodos distintos"],
  scanning: ["Reading ZIPs locally…", "Leyendo los ZIP en tu dispositivo…"],
  size: [
    "Input too large. See the limits below.",
    "Se superó el límite de tamaño. Consulta los límites más abajo.",
  ],
  archive: [
    "Could not read the selection. Use standard, unencrypted ZIPs with UTF-8 scripts.",
    "No se pudo leer la selección. Usa ZIP normales sin cifrar con scripts UTF-8.",
  ],
  path: [
    "An archive contains ambiguous paths. Check the ZIP structure.",
    "Hay rutas ambiguas en un ZIP. Revisa su estructura.",
  ],
  duplicate: [
    "Two mods have the same folder name. Include each mod only once.",
    "Dos mods tienen el mismo nombre de carpeta. Incluye cada uno una sola vez.",
  ],
  manifest: [
    "Every ZIP needs a manifest.json. Check the mod packages.",
    "Cada ZIP necesita un manifest.json. Comprueba los paquetes.",
  ],
  checks: ["Manifest review", "Revisión de manifiestos"],
  single: ["One package checked", "Un paquete analizado"],
  singleHint: [
    "Add another mod to compare methods. Only selected packages are considered.",
    "Añade otro mod para comparar métodos. Solo se tienen en cuenta los paquetes seleccionados.",
  ],
  ok: [
    "No dependency warnings in this selection.",
    "No hay avisos de dependencias en esta selección.",
  ],
  invalid: ["Could not read manifest", "No se pudo interpretar el manifiesto"],
  fallback: [
    "No declared ID, using folder or ZIP name",
    "Sin ID declarado, se usa el nombre de carpeta o ZIP",
  ],
  duplicateId: ["Repeated mod ID", "ID de mod duplicado"],
  versioned: ["Check version manually", "Comprueba la versión manualmente"],
  missing: [
    "Required but outside this selection",
    "Requerido pero ausente de la selección",
  ],
  incompatible: [
    "Declares incompatibility with",
    "Declara incompatibilidad con",
  ],
};
let es = navigator.language.startsWith("es"),
  report = null,
  example = false,
  status = "",
  busy = false;
const t = (key) => labels[key][Number(es)];
function icon(data) {
  const el = createElement(data);
  el.setAttribute("aria-hidden", "true");
  return el;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => i.replaceWith(icon(icons[i.dataset.icon])));
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function render() {
  document.documentElement.lang = es ? "es" : "en";
  $("lang").textContent = es ? "English" : "Español";
  document
    .querySelectorAll("[data-t]")
    .forEach((n) => (n.textContent = t(n.dataset.t)));
  $("status").textContent = status ? t(status) : "";
  for (const id of ["intro", "drop"]) $(id).hidden = !!report;
  $("privacy").style.display = report ? "none" : "";
  $("results").hidden = !report;
  $("items").replaceChildren();
  $("checks").replaceChildren();
  if (!report) return;
  $("type").textContent = t(example ? "example" : "report");
  const { mods, extensions, overlaps } = report;
  const count = overlaps.reduce((sum, o) => sum + o.shared.length, 0);
  $("summary").textContent =
    count +
    (es
      ? count === 1
        ? " método compartido"
        : " métodos compartidos"
      : count === 1
        ? " shared method"
        : " shared methods");
  $("mods").textContent =
    (es ? "Extensiones" : "Extensions") +
    " · " +
    extensions +
    " / Mods · " +
    mods.length +
    " — " +
    mods.join(", ");
  $("advice").textContent = t(!extensions ? "zero" : count ? "review" : "none");
  if (mods.length === 1) {
    $("summary").textContent = t("single");
    $("advice").textContent = t("singleHint");
  }
  $("checks").hidden = !report.manifestIssues;
  if (report.manifestIssues) {
    const checks = $("checks");
    checks.append(el("h2", t("checks")));
    if (!report.manifestIssues.length) checks.append(el("p", t("ok")));
    for (const { kind, mod, target } of report.manifestIssues) {
      const message = el("p");
      message.append(el("b", mod), " · " + t(kind) + " · ", el("code", target));
      checks.append(message);
    }
  }
  const sorted = [...overlaps].sort(
    (a, b) => b.shared.length - a.shared.length,
  );
  for (const target of sorted) {
    const article = el("article"),
      details = el("details"),
      summary = el("summary");
    details.open = target === sorted[0];
    summary.append(
      icon(ChevronRight),
      el("code", target.base),
      el("span", target.shared.join(", ") || t("distinct"), "count"),
    );
    details.append(summary);
    for (const script of target.scripts) {
      const row = el("div", undefined, "row"),
        paths = el("div");
      paths.append(el("p", script.file));
      const refs = Object.entries(script.methods).map(
        ([m, n]) => m + " · L" + n,
      );
      if (refs.length) paths.append(el("code", refs.join(" / ")));
      row.append(el("b", script.mod), paths);
      details.append(row);
    }
    article.append(details);
    $("items").append(article);
  }
}
function show(data, isExample = false) {
  report = data;
  example = isExample;
  status = "";
  render();
  $("summary").focus();
}
async function load(files) {
  if (!files.length || busy || report) return;
  busy = true;
  $("browse").disabled = $("demo").disabled = true;
  status = "scanning";
  render();
  try {
    show(await scan(files));
  } catch (e) {
    status = Object.hasOwn(labels, e.message) ? e.message : "archive";
    render();
  } finally {
    busy = false;
    $("browse").disabled = $("demo").disabled = false;
  }
}
$("lang").onclick = () => {
  es = !es;
  render();
};
$("browse").onclick = () => $("files").click();
$("files").onchange = () => {
  load([...$("files").files]);
  $("files").value = "";
};
document.addEventListener("dragover", (e) => {
  e.preventDefault();
  $("drop").classList.add("active");
});
document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) $("drop").classList.remove("active");
});
document.addEventListener("drop", (e) => {
  e.preventDefault();
  $("drop").classList.remove("active");
  load([...e.dataTransfer.files]);
});
$("reset").onclick = () => {
  report = null;
  render();
  $("browse").focus();
};
$("download").onclick = () => {
  const link = el("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  link.download = example ? "example-overlap.json" : "mod-overlap.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
$("demo").onclick = () => {
  const mods = ["Local-QuickBuy", "Local-ShopHints"];
  const scripts = mods.flatMap((mod, i) =>
    ["shop", "menu"].map((name) => ({
      mod,
      file: "extensions/" + name + ".gd",
      source:
        'extends "res://ui/' +
        name +
        '.gd"\n' +
        "\n".repeat(i * 3) +
        "func " +
        (name === "shop" ? "_ready" : i ? "add_hint" : "add_button") +
        "():\n    pass",
    })),
  );
  show(
    {
      ...compare(mods, scripts),
      manifestIssues: [
        { kind: "missing", mod: mods[1], target: "Local-MenuKit" },
      ],
    },
    true,
  );
};
render();
