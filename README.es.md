# Godot Mod Overlap

[**Comparar mods en el navegador**](https://remusrd.github.io/godot-mod-overlap/) · [Descargar HTML sin conexión](https://github.com/RemusRD/godot-mod-overlap/releases/latest) · [English](README.md)

Si dos mods funcionan por separado pero fallan juntos, averigua qué métodos de GDScript modifican ambos y en qué líneas. Puedes empezar con el ejemplo ficticio incluido.

1. Selecciona los ZIP a la vez. Cada mod necesita una carpeta con `manifest.json` y scripts `.gd` legibles. Si el manifiesto está en la raíz del ZIP, se utiliza el nombre del archivo como identificador.
2. Despliega un script para ver sus métodos compartidos. Las líneas se numeran desde 1.
3. Revisa las llamadas al método padre y prueba los mods solos y juntos. Una coincidencia por sí sola no demuestra un conflicto.
4. Guarda el informe JSON si quieres compartirlo. Revisa antes los nombres, rutas relativas y métodos.

El análisis funciona en el navegador sin enviar los ZIP ni ejecutar sus scripts. Para usarlo sin conexión, abre el HTML descargado en Chrome reciente. La web está alojada en GitHub Pages.

El detector reconoce rutas literales `extends "res://…gd"` y funciones de nivel superior. No resuelve referencias dinámicas, rutas relativas, nombres de clase, scripts compilados, registro de mods, orden de carga ni ZIP anidados. La ausencia de coincidencias no garantiza compatibilidad.

Utiliza ZIP de confianza sin cifrar. Se admiten hasta 64 ZIP, 256 MiB en total, 20 000 entradas y 32 MiB de scripts UTF-8 (4 MiB por archivo). No se valida el contenido de los manifiestos.

[Comunicar un problema](https://github.com/RemusRD/godot-mod-overlap/issues/new). Incluye un ejemplo mínimo propio, el navegador y el resultado esperado. Evita adjuntar archivos del juego o rutas privadas.

[Desarrollo y pruebas](README.md#development) · [Licencia MPL-2.0](LICENSE)
