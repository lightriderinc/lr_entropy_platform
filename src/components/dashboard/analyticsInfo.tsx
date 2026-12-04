// Explanations behind the "ⓘ" on each Dashboard analytics section: what the
// figure is, how it's computed, where the data comes from, and how to read it.
// Server-rendered and passed into InfoPopover. Facts here mirror the code in
// lib/dashboard/data.ts, DashboardAnalytics.tsx and EMS (source-collectors
// health.py / admin.py, ems-egress policy.rs): keep them in step.

function Part({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h4>{heading}</h4>
      {children}
    </section>
  );
}

/** Which sources the dashboard covers. Shared by every source-based panel. */
const SOURCE_SET = (
  <p>
    The dashboard lists every source registered in EMS, minus simulated sources and any source not seen in the last 7
    days. It is <strong>not</strong> limited to the sources offered on Get Entropy. It also includes sources that only
    feed the shared pools (host hardware RNG, RDSEED, CPU jitter, public beacons), and sources an operator has disabled.
  </p>
);

const FRESHNESS = <p>Live EMS values are cached for up to 60 seconds.</p>;

const QUALITY_FORMULA = (
  <>
    <p>
      Each EMS collector scores every batch of bytes it reads (<code>health.py</code>), on a 0–100 scale:
    </p>
    <ul>
      <li>
        <strong>Fidelity</strong> = 100 × (Shannon entropy ÷ 8) × (1 − 2 × |share of 1-bits − 0.5|). Byte-value spread
        and 0/1 bit balance.
      </li>
      <li>
        <strong>Min-entropy</strong> = −log₂(frequency of the most common byte value), the NIST SP 800-90B
        &ldquo;most common value&rdquo; estimate, as a share of the ideal 8 bits/byte.
      </li>
      <li>
        <strong>Quality</strong> = average of the two.
      </li>
    </ul>
    <p>
      The heartbeat sends the score of the <strong>latest batch only</strong>. There is no averaging, so it moves ±3–4
      points from batch to batch.
    </p>
  </>
);

const QUALITY_CAVEATS = (
  <>
    <p>
      <strong>Batch size limits the score.</strong> A small batch always looks a little uneven by chance, so the score
      has a ceiling that depends on batch size, even for perfect randomness. Perfectly random data scores about 80 at 256
      B, 89 at 1 KiB (ANU), 93 at 2.5 KiB (IQM) and 94 at 4 KiB (host hardware RNG, RDSEED, QiSpace). Differences of a few
      points between sources are mostly this effect, not source quality.
    </p>
    <p>
      <strong>It doesn&rsquo;t measure provenance.</strong> Statistical tests can&rsquo;t tell quantum randomness from
      the output of a good cryptographic generator. A host RNG whose output is already whitened scores near the top by
      construction.
    </p>
    <p>
      <strong>How to read it:</strong> it&rsquo;s a health check, not a ranking. In the high 80s to 90s, the source is
      behaving like an ideal random source. A sudden drop flags a fault (stuck detector, drifting QPU calibration).
      Batches that fail the hard gates (RCT, APT, bit balance outside 40–60%, Shannon entropy below 7 bits/byte) are
      discarded before they reach any pool. Delivered bytes always go through the extractor and DRBG, so a lower raw
      score means less usable entropy per input bit, not weaker output.
    </p>
  </>
);

export const INFO_REGISTERED = (
  <>
    <Part heading="What it shows">
      <p>How many entropy sources the dashboard currently covers, whatever their state.</p>
    </Part>
    <Part heading="How it's calculated">
      {SOURCE_SET}
      <p>Disabled and offline sources still count, as long as they were seen in the last 7 days.</p>
    </Part>
    <Part heading="Why it differs from Get Entropy">
      <p>
        Get Entropy only offers sources on the site&rsquo;s own list (<code>SITE_SOURCES</code> in{" "}
        <code>modes.ts</code>) that EMS can serve individually. Pool-only, hidden and &ldquo;coming soon&rdquo; sources
        are excluded there, so this number is larger. IQM Resonance and Light Rider QEC are two sources here, but share one
        card on Get Entropy (the QEC toggle).
      </p>
    </Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);

export const INFO_ACTIVE = (
  <>
    <Part heading="What it shows">
      <p>How many of the registered sources are currently producing entropy.</p>
    </Part>
    <Part heading="How it's calculated">
      <p>
        Active = EMS status is <code>online</code> <strong>and</strong> the operator has not disabled the source in EMS
        admin. A disabled collector pauses and contributes nothing.
      </p>
    </Part>
    <Part heading="Caveats">
      <p>
        Each collector heartbeat sets the status to <code>online</code>. EMS doesn&rsquo;t reliably set it back to
        offline when a collector stops, so a source that just stopped can still count as active. The &ldquo;Last
        seen&rdquo; column in the monitoring table is the better sign that a source is really running. Sources silent for
        more than 7 days are already removed from the dashboard.
      </p>
    </Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);

export const INFO_AVG_QUALITY = (
  <>
    <Part heading="What it shows">
      <p>The plain average of the current quality score over active sources that have a score.</p>
    </Part>
    <Part heading="How the score is calculated">{QUALITY_FORMULA}</Part>
    <Part heading="Which sources are included">
      <p>
        Only active sources with a score above 0. This includes pool-only and non-quantum sources (host hardware RNG,
        RDSEED, CPU jitter, public beacons). It is not an average over the quantum sources users pick on Get Entropy.
      </p>
    </Part>
    <Part heading="How to read it">{QUALITY_CAVEATS}</Part>
  </>
);

export const INFO_SIGNING = (
  <>
    <Part heading="What it shows">
      <p>The digital signature algorithm EMS uses to sign every entropy receipt.</p>
    </Part>
    <Part heading="Why it matters">
      <p>
        Each draw returns a receipt: which pool and sources served it, the health-test results, the extractor and DRBG
        used, and a commitment to the output bytes. The signature proves EMS issued that receipt and nobody changed it
        afterwards. Anyone can check it against EMS&rsquo;s public key.
      </p>
    </Part>
    <Part heading="Where it comes from">
      <p>
        The site reads EMS egress&rsquo;s <code>/v1/pubkey</code>, or a pinned public key when one is configured, and only
        accepts <strong>Ed25519</strong>. If EMS reports another algorithm, the read fails and this card shows
        &ldquo;-&rdquo;.
      </p>
    </Part>
  </>
);

const POOL_BYTES = (
  <p>
    <strong>Inventory</strong> is how many bytes are buffered in the pool right now, ready to serve. Draws take from it,
    and the collectors feeding the pool refill it. It is a level, not a running total: a falling line means demand is
    outpacing refill, a flat line at the top means the pool is full.
  </p>
);

export const INFO_QV_POOL = (
  <>
    <Part heading="What it shows">
      <p>Bytes currently available in the Quantum-verified tier pool (the &ldquo;Quantum-verified pool&rdquo; on Get Entropy).</p>
    </Part>
    <Part heading="Meaning">{POOL_BYTES}</Part>
    <Part heading="What feeds it">
      <p>
        Per EMS (<code>policy.rs</code>): CURBY quantum (JILA), Quantum Light lab, IQM Resonance, IBM Kingston and a host
        hardware RNG backstop (<code>hwrng_qv_001</code>). Only feeders that are active add bytes; check the monitoring
        table to see which ones are live.
      </p>
    </Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);

export const INFO_HQ_POOL = (
  <>
    <Part heading="What it shows">
      <p>Bytes currently available in the Highest-quality tier pool (the &ldquo;Highest-quality pool&rdquo; on Get Entropy).</p>
    </Part>
    <Part heading="Meaning">{POOL_BYTES}</Part>
    <Part heading="What feeds it">
      <p>
        Per EMS (<code>policy.rs</code>): ANU QRNG, QiSpace TQRND and the host hardware RNG (<code>hwrng_hq_001</code>) as
        a backstop. Only feeders that are active add bytes.
      </p>
    </Part>
    <Part heading="Why there is no Fastest pool card">
      <p>
        The Fastest pool is backed by a DRBG with no fixed size. EMS reports a placeholder near 2⁶⁴ bytes for it, so the
        dashboard hides it instead of showing a meaningless number.
      </p>
    </Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);

export const INFO_QUALITY_HISTORY = (
  <>
    <Part heading="What it shows">
      <p>Each active source&rsquo;s quality score over the last 24 hours, one line per source.</p>
    </Part>
    <Part heading="Where the data comes from">
      <p>
        EMS keeps no history, so this site records its own. A cron job (<code>/api/cron/snapshot</code>) runs every 10
        minutes and saves each source&rsquo;s status and score. Snapshots are kept for 30 days. Each point is the
        latest-batch score at that moment.
      </p>
    </Part>
    <Part heading="Which sources get a line">
      <p>
        Sources that are active <em>now</em> (or, if EMS is unreachable, in the latest snapshot) and have scored above 0 in
        the window. A source&rsquo;s colour stays the same when others are hidden. Gaps are snapshots with no score.
      </p>
    </Part>
    <Part heading="How the score is calculated">{QUALITY_FORMULA}</Part>
    <Part heading="How to read it">
      <p>
        Look for trends and sudden drops, not small gaps between lines. Small wiggles are batch-to-batch noise. A drop of
        10+ points that persists is worth investigating.
      </p>
      {QUALITY_CAVEATS}
    </Part>
  </>
);

export const INFO_QUALITY_BARS = (
  <>
    <Part heading="What it shows">
      <p>The current quality score of each active source, highest first.</p>
    </Part>
    <Part heading="How the score is calculated">{QUALITY_FORMULA}</Part>
    <Part heading="Which sources are included">
      <p>Active sources (online and enabled) with a score above 0. This includes pool-only and non-quantum sources.</p>
    </Part>
    <Part heading="How to read it">{QUALITY_CAVEATS}</Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);

export const INFO_POOL_HISTORY = (
  <>
    <Part heading="What it shows">
      <p>Bytes available in each tier pool over the last 24 hours.</p>
    </Part>
    <Part heading="Meaning">{POOL_BYTES}</Part>
    <Part heading="Where the data comes from">
      <p>
        The same 10-minute snapshot cron records each pool&rsquo;s inventory from EMS egress. The Fastest pool is left out
        because EMS reports it as unbounded (DRBG-backed, placeholder near 2⁶⁴).
      </p>
    </Part>
    <Part heading="How to read it">
      <ul>
        <li>Dips line up with draws; recovery shows the feeding sources refilling the pool.</li>
        <li>A line stuck near zero means its feeding sources are disabled, offline or rate-limited.</li>
      </ul>
    </Part>
  </>
);

export const INFO_SOURCE_MIX = (
  <>
    <Part heading="What it shows">
      <p>How the sources covered by the dashboard split by kind of hardware.</p>
    </Part>
    <Part heading="How it's calculated">
      {SOURCE_SET}
      <p>
        This counts <strong>all</strong> of them, including disabled and offline sources, so it adds up to
        &ldquo;Registered sources&rdquo;, not &ldquo;Active sources&rdquo;.
      </p>
    </Part>
    <Part heading="How kinds are assigned">
      <p>Matched on the EMS source type and id, in this order:</p>
      <ul>
        <li>
          <strong>QPU</strong>: quantum processors (IQM, IBM, Rigetti, IonQ, cloud quantum, QEC).
        </li>
        <li>
          <strong>Hardware</strong>: classical hardware entropy (RDSEED, CPU jitter, <code>hwrng</code>/TRNG).
        </li>
        <li>
          <strong>Public beacon</strong>: published randomness (NIST, INMETRO).
        </li>
        <li>
          <strong>QRNG</strong>: everything else. Dedicated quantum RNG services (ANU, Cisco, QiSpace) and CURBY land here.
        </li>
      </ul>
      <p>Simulated sources are never counted.</p>
    </Part>
  </>
);

export const INFO_PRODUCED = (
  <>
    <Part heading="What it shows">
      <p>Total bytes each quantum source (QPU or QRNG) has produced, all-time.</p>
    </Part>
    <Part heading="How it's calculated">
      <p>
        Each collector counts the bytes in every batch that <strong>passed</strong> its health checks; rejected batches
        aren&rsquo;t counted. It sends the running total with every heartbeat. The total is saved in EMS and restored
        when a collector restarts, so it doesn&rsquo;t reset.
      </p>
    </Part>
    <Part heading="Which sources are included">
      <p>
        QPU and QRNG sources with more than 0 bytes, <strong>in any state</strong>, including disabled ones. Hardware
        sources and beacons are left out because their volume would dwarf the quantum bars.
      </p>
    </Part>
    <Part heading="How to read it">
      <p>
        This is raw, verified source output, not entropy delivered to users. Bytes go into pools or source buffers, then
        through the extractor and DRBG before anyone draws them. High-throughput QRNGs naturally out-produce QPUs, whose
        output is limited by shots per job.
      </p>
    </Part>
  </>
);

export const INFO_JOBS = (
  <>
    <Part heading="What it shows">
      <p>How many jobs each quantum processor collector has submitted to its cloud provider, all-time.</p>
    </Part>
    <Part heading="How it's calculated">
      <p>
        Each submitted QPU job is one billable cloud API request. The collector counts them, sends the total with every
        heartbeat, and restores it from EMS on restart. Only QPU sources with at least one job appear.
      </p>
    </Part>
    <Part heading="Why it matters">
      <p>
        QPU time is the platform&rsquo;s main running cost, and this is the count EMS admin bills against. Each job
        returns (qubits × shots) bits; with IQM&rsquo;s defaults (5 qubits × 4,096 shots), that&rsquo;s 2,560 bytes per
        job. Collectors for paid QPUs only submit jobs when their buffer drops below a target level, so this should
        follow demand, not run continuously.
      </p>
    </Part>
  </>
);

export const INFO_MONITORING = (
  <>
    <Part heading="What it shows">
      <p>One row per source covered by the dashboard, with its current state. Active sources first, then by name.</p>
    </Part>
    <Part heading="Which sources">{SOURCE_SET}</Part>
    <Part heading="Columns">
      <ul>
        <li>
          <strong>Type</strong>: kind of hardware (see Source mix for how it&rsquo;s assigned).
        </li>
        <li>
          <strong>Quality</strong>: latest-batch health score, 0–100 (&ldquo;N/A&rdquo; = not scored yet). See Quality by
          source for the formula and why small differences don&rsquo;t matter.
        </li>
        <li>
          <strong>Status</strong>: Disabled (operator turned it off in EMS admin), Online (heartbeating and enabled), or
          Offline.
        </li>
        <li>
          <strong>Produced</strong>: all-time bytes that passed health checks.
        </li>
        <li>
          <strong>Quantum jobs</strong>: all-time cloud QPU jobs (QPUs only).
        </li>
        <li>
          <strong>Last seen</strong>: time since the collector&rsquo;s last heartbeat. The most reliable sign that it is
          really running: &ldquo;Online&rdquo; with an old &ldquo;Last seen&rdquo; usually means the collector stopped.
        </li>
      </ul>
    </Part>
    <Part heading="Data">{FRESHNESS}</Part>
  </>
);
