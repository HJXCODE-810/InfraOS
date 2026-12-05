export function Home() {
  return (
    <main className="shell home-shell">
      <header className="topbar">
        <a className="brand" href="#home">
          InfraTwin <b>OS</b>
        </a>
        <nav aria-label="Main navigation">
          <a href="#simulation">Simulation</a>
        </nav>
      </header>
      <section className="home-hero">
        <div className="home-copy">
          <p className="eyebrow">INFRASTRUCTURE RESILIENCE LAB</p>
          <h1 tabIndex={-1}>
            Welcome to
            <br />
            <em>InfraTwin OS.</em>
          </h1>
          <p className="home-lede">
            Explore how outages affect customers and critical facilities.
          </p>
          <p>
            Create a fictional distribution network, compare fault scenarios,
            and trace where supply is interrupted.
          </p>
          <a className="simulation-entry" href="#simulation">
            Simulation
          </a>
          <span className="home-caption">
            Open the network and incident workspace
          </span>
        </div>
        <div className="home-scene" aria-hidden="true">
          <div className="scene-grid" />
          <svg viewBox="0 0 500 390">
            <defs>
              <filter id="glow">
                <feGaussianBlur stdDeviation="2" />
              </filter>
            </defs>
            <g fill="none" stroke="#4bd2bd" strokeWidth="2">
              <path
                className="scene-flow"
                d="M250 45V110M250 110H100V190M250 110H400V190M100 190H45V285M100 190H165V285M400 190H335V285M400 190H455V285"
              />
              {[
                [250, 45],
                [100, 190],
                [400, 190],
                [45, 285],
                [165, 285],
                [335, 285],
                [455, 285],
              ].map(([x, y], i) => (
                <g
                  key={i}
                  className="scene-node"
                  style={{ animationDelay: `${i * 0.25}s` }}
                >
                  <path d={`M${x - 18} ${y}l18 -14 18 14v32l-18 14 -18 -14z`} />
                  <path d={`M${x - 18} ${y}l18 14 18 -14M${x} ${y + 14}v32`} />
                </g>
              ))}
            </g>
          </svg>
          <span>FICTIONAL NETWORK · TOPOLOGY STUDY</span>
        </div>
      </section>
      <section
        className="home-steps home-steps-recovery"
        aria-label="Working features"
      >
        <article>
          <span>01 / SET UP</span>
          <h2>Set up a network</h2>
          <p>
            Start with a sample network or create a layout for your exercise.
          </p>
        </article>
        <article>
          <span>02 / SCREEN</span>
          <h2>Compare fault scenarios</h2>
          <p>
            Screen individual faults or selected pairs to identify the largest
            customer and critical-facility interruptions.
          </p>
        </article>
        <article>
          <span>03 / INVESTIGATE</span>
          <h2>Follow the supply path</h2>
          <p>
            Open a scenario to see which faults interrupt each customer's
            connection to a source.
          </p>
        </article>
        <article>
          <span>04 / RECOVER</span>
          <h2>Compare repair priorities</h2>
          <p>
            Assign virtual crews and compare restoration timelines and
            interruption totals.
          </p>
        </article>
      </section>
      <footer>
        <span>
          Fictional networks for planning exercises · No live utility connection
        </span>
        <span>
          Supply connectivity analysis · Electrical operating conditions are not
          assessed
        </span>
      </footer>
    </main>
  );
}
