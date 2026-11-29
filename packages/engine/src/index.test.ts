import { it, expect } from "vitest";
import { network } from "@infratwin/fixtures";
import { simulate } from "./index.js";
it.each([
  [[], 0],
  [["F-01"], 150],
  [["F-02"], 350],
  [["F-01", "F-02"], 500],
  [["SS-01", "F-01"], 500],
] as [string[], number][])("outage %j", (ids, total) =>
  expect(simulate(network, ids).affectedCustomers).toBe(total),
);
it("critical impact and immutable deterministic results", () => {
  const before = JSON.stringify(network);
  const a = simulate(network, ["F-02"]);
  expect(a.affectedCriticalFacilities).toBe(1);
  expect(a).toEqual(simulate(network, ["F-02"]));
  expect(JSON.stringify(network)).toBe(before);
});
it("rejects invalid targets and cycles", () => {
  expect(() => simulate(network, ["bad"])).toThrow();
  expect(() => simulate(network, ["F-01", "F-01"])).toThrow();
  expect(() =>
    simulate(
      {
        ...network,
        edges: [...network.edges, { id: "cycle", from: "B-01", to: "SS-01" }],
      },
      [],
    ),
  ).toThrow();
});
