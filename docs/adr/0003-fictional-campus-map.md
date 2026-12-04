# ADR 0003 — Local fictional 2D map

Status: Accepted for local development following the owner's map request.

Use MapLibre GL JS with a local blank style and GeoJSON made from synthetic schematic coordinates. Coordinates are display space only and identify no geographic location. No real buildings, utility lines or location services are imported. The map consumes the same server result as the accessible asset list. Unknown status stays neutral; WebGL failure retains the list workflow.

This authorizes a bounded 2D visualization, not 3D, real utility integration, or electrical modeling. No tile API key is needed. The renderer is isolated from the engine. Sites/browser hosting compatibility remains a Task 000 check. The current implementation recreates the map after each result and adds bundle weight; incremental source updates and lazy loading remain improvements.

MapLibre documentation: https://maplibre.org/maplibre-gl-js/docs/API/classes/GeoJSONSource/

Optional later basemap: https://openfreemap.org/quick_start/ documents the Liberty style at https://tiles.openfreemap.org/styles/liberty. OpenFreeMap requires no registration/API key (https://openfreemap.org/). A real basemap must be an explicitly separate context layer, retain attribution, and must never turn the fictional schematic positions into claimed real supply relationships. No external tile endpoint was exercised by the current map tests because the map intentionally has no external tile source.
