import { expect, it } from "vitest";
import {
  networkSchema,
  simulationResultSchema,
  type Fault,
} from "@infratwin/contracts";
import {
  starterNetwork as starter,
  navapurNetwork as navapur,
} from "@infratwin/fixtures";
import { simulate } from "./index.js";

const fault = (id: string, type: "ASSET" | "CONNECTION" = "ASSET"): Fault => ({
  id: `fault-${id}`,
  target: { type, id },
  repairMinutes: 60,
});
it("matches hand-calculated starter outage and availability", () => {
  const result = simulate(starter, [fault("F-02")]);
  expect(result.affectedCustomers).toBe(100 + 250);
  expect(result.energizedCustomers).toBe(120 + 30);
  expect(result.availabilityPercent).toBe(30);
  expect(result.affectedCriticalFacilities).toBe(1);
  expect(simulationResultSchema.parse(result)).toEqual(result);
});
it("isolates an edge without failing its healthy downstream asset", () => {
  const result = simulate(starter, [fault("F-01-B-01", "CONNECTION")]);
  expect(result.affectedCustomers).toBe(120);
  expect(result.nodes.find((n) => n.id === "B-01")?.status).toBe(
    "DISCONNECTED",
  );
  expect(result.edges.find((n) => n.id === "F-01-B-01")?.status).toBe("FAILED");
});
it("does not double-count nested faults", () => {
  expect(
    simulate(starter, [fault("SS-01"), fault("F-02"), fault("B-03")])
      .affectedCustomers,
  ).toBe(500);
});
it("checks fixed Navapur totals and contract roundtrip", () => {
  expect(navapur.nodes).toHaveLength(22);
  expect(navapur.edges).toHaveLength(21);
  expect(navapur.nodes.filter((n) => n.critical)).toHaveLength(2);
  const result = simulate(navapur, []);
  expect(result.totalCustomers).toBe(1580);
  expect(result.affectedCustomers).toBe(0);
  expect(result.feederCustomers.map((f) => f.customerCount)).toEqual([
    300, 800, 480,
  ]);
  expect(networkSchema.parse(JSON.parse(JSON.stringify(navapur)))).toEqual(
    navapur,
  );
});
it.each([
  ["NV-F-01", 300],
  ["NV-F-02", 800],
  ["NV-F-03", 480],
] as const)("checks %s branch accounts", (id, count) => {
  expect(simulate(navapur, [fault(id)]).affectedCustomers).toBe(count);
});
it("preserves inputs and ignores input ordering in results", () => {
  const before = JSON.stringify(starter);
  const expected = simulate(starter, [fault("F-02")]);
  expect(
    simulate(
      {
        ...starter,
        nodes: [...starter.nodes].reverse(),
        edges: [...starter.edges].reverse(),
      },
      [fault("F-02")],
    ),
  ).toEqual(expected);
  expect(JSON.stringify(starter)).toBe(before);
});
it("supports two healthy sources and an alternate supply path", () => {
  const second = { ...starter.nodes[0], id: "SS-02" };
  const network = {
    ...starter,
    nodes: [...starter.nodes, second],
    edges: [...starter.edges, { id: "alternate", from: "SS-02", to: "F-02" }],
  };
  expect(simulate(network, [fault("SS-01")]).affectedCustomers).toBe(150);
  expect(
    simulate(network, [fault("SS-01"), fault("SS-02")]).affectedCustomers,
  ).toBe(500);
});
it("reports no load explicitly", () => {
  const zero = {
    ...starter,
    nodes: starter.nodes.map((n) => ({ ...n, customerCount: 0 })),
  };
  expect(simulate(zero, []).noCustomerLoad).toBe(true);
  expect(simulate(zero, []).availabilityPercent).toBe(100);
});
it("rejects duplicate targets, unknown targets and duration bounds", () => {
  expect(() => simulate(starter, [fault("missing")])).toThrow();
  expect(() =>
    simulate(starter, [fault("F-02"), { ...fault("F-02"), id: "other" }]),
  ).toThrow();
  for (const repairMinutes of [0, -1, 0.5, 100001])
    expect(() =>
      simulate(starter, [{ ...fault("F-02"), repairMinutes }]),
    ).toThrow();
});
it("rejects invalid canonical data even if legacy fields exist", () => {
  const hybrid = {
    ...starter,
    synthetic: false,
    nodes: starter.nodes.map((n) => ({ ...n, customers: n.customerCount })),
  };
  expect(() => simulate(hybrid as unknown as typeof starter, [])).toThrow();
});
it("rejects unreachable assets, duplicate IDs and unknown endpoints", () => {
  expect(() =>
    simulate({ ...starter, edges: starter.edges.slice(1) }, []),
  ).toThrow();
  expect(() =>
    simulate({ ...starter, nodes: [...starter.nodes, starter.nodes[0]] }, []),
  ).toThrow();
  expect(() =>
    simulate(
      {
        ...starter,
        edges: [...starter.edges, { id: "bad", from: "missing", to: "F-01" }],
      },
      [],
    ),
  ).toThrow();
});
