const terms = [
  [
    "Substation",
    "The starting supply point in this exercise. In a real network, a substation receives and distributes electricity.",
  ],
  [
    "Feeder",
    "A main supply branch carrying electricity from a substation towards a local area. Think of it as a main road leading to a neighbourhood.",
  ],
  [
    "Transformer",
    "Equipment that changes voltage, usually reducing it for local customers in a distribution network. Here it is a point on the supply path; voltage is not calculated.",
  ],
  [
    "Customer group",
    "A building or cluster of customer accounts. A group with 100 service connections represents 100 accounts, not necessarily 100 people.",
  ],
  [
    "Critical facility",
    "A customer site given special importance in the exercise, such as a hospital. It is already part of the network, not an extra customer group.",
  ],
  [
    "Asset and connection",
    "An asset is an item such as a substation, feeder or customer group. A connection is a link between two items.",
  ],
  [
    "Fault",
    "A simulated failure that makes an asset or connection unavailable. Selecting a fault changes the exercise, not real equipment.",
  ],
  [
    "Supply connected / failure applied / no supply path",
    "Supply connected (energized): a supply path exists. Failure applied (failed): the item itself has a selected fault. No supply path (disconnected): the item is healthy, but no available path reaches it.",
  ],
  [
    "Incident preset",
    "An example set of failures you can load instead of choosing faults yourself. Selecting one replaces your current faults.",
  ],
  [
    "Automatic screening",
    "Tests individual failures or selected pairs and ranks their consequences. It does not predict how likely a failure is.",
  ],
  [
    "Repair crew and minute zero",
    "A crew is a virtual repair team. Minute zero is the start of the exercise: available at 0 means ready immediately; 15 means ready 15 minutes later.",
  ],
  [
    "Layout reference (seed)",
    "A number used to repeat a generated layout. Keep it unchanged when starting out. The same reference and settings recreate the same fictional network.",
  ],
] as const;

function jump(id: string) {
  const section = document.getElementById(id);
  section?.scrollIntoView({ behavior: "auto", block: "start" });
  section?.focus({ preventScroll: true });
}

export function LearningGuide() {
  return (
    <section className="learning-guide" aria-label="Beginner guide">
      <details>
        <summary>New to electricity networks? Start here</summary>
        <p>
          No electrical engineering background is needed. Use the Starter
          Network and leave the layout settings unchanged for your first
          exercise.
        </p>
        <p className="supply-path" aria-label="Typical simplified supply path">
          <span>
            Supply source
            <br />
            <b>Substation</b>
          </span>
          <span aria-hidden="true">→</span>
          <span>
            Main branch
            <br />
            <b>Feeder</b>
          </span>
          <span aria-hidden="true">→</span>
          <span>
            Local voltage change
            <br />
            <b>Transformer</b>
          </span>
          <span aria-hidden="true">→</span>
          <span>
            Homes and services
            <br />
            <b>Customer groups</b>
          </span>
        </p>
        <p>
          The Starter Network skips the transformer layer to keep the first
          example small. Generated exercise networks include it.
        </p>
        <h2>Your first exercise</h2>
        <ol>
          <li>
            In Incident controls, keep <b>Starter Network</b> and choose{" "}
            <b>Single feeder fault</b>. One main branch is now unavailable.
          </li>
          <li>
            Read <b>Customers without supply</b>, then inspect the schematic.
            Orange means the item failed; gray means it lost its supply path.
          </li>
          <li>
            Choose <b>Independent feeder faults</b> to model both main branches
            failing. The starter example now has 500 customer accounts without
            supply.
          </li>
          <li>
            In Compare recovery plans, keep <b>one crew</b> available at{" "}
            <b>minute 0</b> and click <b>Compare recovery plans</b>. A crew
            repairs one fault at a time.
          </li>
          <li>
            Try two crews and compare again. Download the report if you want to
            keep the result. Returning Home keeps the study in this tab;
            refreshing clears it.
          </li>
        </ol>
        <h2>Terms in plain language</h2>
        <dl className="guide-terms">
          {terms.map(([term, meaning]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
        <h2>Reading the results</h2>
        <p>
          <b>Customer availability</b> is the percentage of customer accounts
          with a supply path. <b>Customer interruption</b> combines the number
          of accounts without supply and the time they wait: 100 accounts
          interrupted for 30 minutes = 3,000 connection-minutes. A lower total
          means less customer disruption for that scenario.
        </p>
        <p>
          <b>Critical interruption</b> uses facilities × minutes instead.{" "}
          <b>Customer supply restored</b> is when all accounts reconnect;{" "}
          <b>last repair</b> is when every repair finishes. These times can
          differ.
        </p>
        <p>
          All networks are fictional. The app checks supply paths and assumed
          repair times; it does not calculate voltage, current or whether
          equipment can safely carry a load.
        </p>
      </details>
      <nav className="workspace-shortcuts" aria-label="Workspace sections">
        <button type="button" onClick={() => jump("scenario-settings")}>
          Choose a scenario
        </button>
        <button type="button" onClick={() => jump("manual-incidents")}>
          View network and faults
        </button>
        <button type="button" onClick={() => jump("screening-study")}>
          Check possible failures
        </button>
        <button type="button" onClick={() => jump("recovery-study")}>
          Plan repairs
        </button>
      </nav>
    </section>
  );
}
