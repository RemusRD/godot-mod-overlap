# Godot Mod Overlap

[**Comparar mods en el navegador**](https://remusrd.github.io/godot-mod-overlap/) · [Descargar HTML sin conexión](https://github.com/RemusRD/godot-mod-overlap/releases/latest) · [English](README.md)

Si dos mods funcionan por separado pero fallan juntos, averigua qué métodos de GDScript modifican ambos y en qué líneas. Puedes empezar con el ejemplo ficticio incluido.

1. Selecciona un ZIP para revisar dependencias o varios a la vez para comparar métodos. Cada mod necesita una carpeta con `manifest.json` y scripts `.gd` legibles. Si el manifiesto está en la raíz del ZIP, se utiliza el nombre del archivo como identificador.
2. Despliega un script para ver sus métodos compartidos. Las líneas se numeran desde 1.
3. Revisa las llamadas al método padre y prueba los mods solos y juntos. Una coincidencia por sí sola no demuestra un conflicto.
4. Guarda el informe JSON si quieres compartirlo. Revisa antes los nombres, rutas relativas y métodos.

El análisis funciona en el navegador sin enviar los ZIP ni ejecutar sus scripts. Para usarlo sin conexión, abre el HTML descargado en Chrome reciente. La web está alojada en GitHub Pages.

El detector reconoce rutas literales `extends "res://…gd"` y funciones de nivel superior. No resuelve referencias dinámicas, rutas relativas, nombres de clase, scripts compilados, registro de mods, orden de carga ni ZIP anidados. La ausencia de coincidencias no garantiza compatibilidad.

Utiliza ZIP de confianza sin cifrar. Se admiten hasta 64 ZIP, 256 MiB en total, 20 000 entradas y 32 MiB de scripts y manifiestos UTF-8 (4 MiB por archivo).

## Agentes y terminal

[Descargar la skill](https://github.com/RemusRD/godot-mod-overlap/releases/latest/download/godot-mod-overlap-skill.zip) · [Descargar el comando](https://github.com/RemusRD/godot-mod-overlap/releases/latest/download/mod-overlap.mjs)

Usa Node.js 24. La descarga incluye las dependencias. Para utilizar la skill, extrae el ZIP en el directorio de skills del agente y conserva la carpeta godot-mod-overlap con su SKILL.md y scripts. Puedes pedirle a Codex lo siguiente.

> Usa $godot-mod-overlap para comparar los paquetes anterior y nuevo. Indica solo los avisos nuevos y cita los archivos y líneas de ambos mods.

Con el archivo mod-overlap.mjs descargado también puedes ejecutar la comparación directamente.

```sh
node mod-overlap.mjs anterior.zip > anterior.json
node mod-overlap.mjs --check --baseline anterior.json nuevo.zip > revision.json
```

El campo `review` contiene las novedades frente al informe anterior. Los cambios de línea por sí solos no generan avisos. El comando admite carpetas y ZIP explícitos. Con `--check` devuelve 1 si hay avisos, 0 si no los hay y 2 ante un error de entrada o de lectura.

Se comprueban dependencias obligatorias, incompatibilidades declaradas e identificadores repetidos. Una dependencia ausente de la selección podría estar instalada en el juego. No se comprueba la instalación ni el orden de carga. Las dependencias opcionales no generan avisos por ausencia y las referencias con versión requieren revisión manual.

[Comunicar un problema](https://github.com/RemusRD/godot-mod-overlap/issues/new). Incluye un ejemplo mínimo propio, el navegador y el resultado esperado. Evita adjuntar archivos del juego o rutas privadas.

[Desarrollo y pruebas](README.md#development) · [Licencia MPL-2.0](LICENSE)
