import { useEffect, useRef, useState } from "react";
import {
  Map as CampusMap,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
} from "maplibre-gl";
import type { Network, Result } from "@infratwin/contracts";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// Let Vite serve/bundle the module worker rather than resolving it relative
// to the optimized MapLibre dependency in node_modules/.vite/deps.
setWorkerUrl(workerUrl);

/** Display-space projection only: these fictional positions identify no real place. */
const point = (position: { x: number; y: number }): [number, number] => [
  position.x * 0.02,
  -position.y * 0.02,
];

export function NetworkMap({
  network,
  result,
}: {
  network: Network;
  result: Result | undefined;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!container.current) return;
    setError("");
    let map: CampusMap | undefined;
    try {
      map = new CampusMap({
        container: container.current,
        style: {
          version: 8,
          sources: {},
          layers: [
            {
              id: "background",
              type: "background",
              paint: { "background-color": "#10232d" },
            },
          ],
        },
        center: [0.01, -0.01],
        zoom: 13,
        attributionControl: false,
      });
      map.addControl(
        new NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.on("error", () =>
        setError(
          "Map unavailable. Use the topology assets and connections below.",
        ),
      );
      map.on("load", () => {
        if (!map) return;
        const nodes = new globalThis.Map(network.nodes.map((n) => [n.id, n]));
        const statuses = new globalThis.Map(
          result?.nodes.map((n) => [n.id, n.status]),
        );
        const edgeStatuses = new globalThis.Map(
          result?.edges.map((n) => [n.id, n.status]),
        );
        map.addSource("network", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: [
              ...network.edges.map((e) => ({
                type: "Feature" as const,
                properties: { status: edgeStatuses.get(e.id) ?? "UNKNOWN" },
                geometry: {
                  type: "LineString" as const,
                  coordinates: [
                    point(nodes.get(e.from)!.position),
                    point(nodes.get(e.to)!.position),
                  ],
                },
              })),
              ...network.nodes.map((n) => ({
                type: "Feature" as const,
                properties: {
                  id: n.id,
                  status: statuses.get(n.id) ?? "UNKNOWN",
                  source: n.source,
                },
                geometry: {
                  type: "Point" as const,
                  coordinates: point(n.position),
                },
              })),
            ],
          },
        });
        const color: ExpressionSpecification = [
          "match",
          ["get", "status"],
          "FAILED",
          "#ffad7b",
          "DISCONNECTED",
          "#71828e",
          "ENERGIZED",
          "#4bd2bd",
          "#b5bbc4",
        ];
        map.addLayer({
          id: "connections",
          type: "line",
          source: "network",
          filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": [...color], "line-width": 3 },
        });
        map.addLayer({
          id: "assets",
          type: "circle",
          source: "network",
          filter: ["==", ["geometry-type"], "Point"],
          paint: {
            "circle-radius": ["case", ["get", "source"], 10, 7],
            "circle-color": [...color],
            "circle-stroke-color": "#e1f2ed",
            "circle-stroke-width": 1,
          },
        });
        map.fitBounds(
          [
            [0, -0.021],
            [0.021, 0],
          ],
          { padding: 35, duration: 0 },
        );
      });
    } catch {
      setError(
        "WebGL map unavailable. Use the topology assets and connections below.",
      );
    }
    return () => map?.remove();
  }, [network, result]);
  return (
    <section aria-label="Fictional campus map">
      <h3>Fictional campus map</h3>
      <p>
        Local synthetic layout · no geographic location · teal: energized,
        orange: failed, gray: disconnected. Asset IDs and statuses are listed
        below.
      </p>
      <div
        ref={container}
        style={{ height: 340, borderRadius: 8 }}
        aria-label="Synthetic network visualization"
      />
      {error && <p role="status">{error}</p>}
    </section>
  );
}
