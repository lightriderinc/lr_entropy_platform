// Text behind the "ⓘ" on Analytics panels. Kept short: what the figure is and
// the one thing needed to read it correctly.

import { LOW_QUALITY_GAP } from "@/lib/analytics/quality";

export const INFO_ONLINE = (
  <>
    <p>A source is online when it is enabled and has checked in within the last 5 minutes.</p>
    <p>Not reporting means it is switched on but has stopped checking in. Sources silent for 7 days are left out.</p>
    <p>
      The source mix splits every source counted here, whatever its status, by kind: QPU (quantum processors), QRNG
      (quantum RNG services), Hardware (classical hardware entropy such as RDSEED or CPU jitter) and Public beacon
      (published randomness such as NIST, Inmetro and CURBy). Simulated sources are never counted.
    </p>
  </>
);

export const INFO_QUALITY_CHECK = (
  <>
    <p>
      Sources score every batch they read from 0 to 100. Smaller batches score lower even when the data is perfectly
      random, so each source is held to what random data scores at its own batch size.
    </p>
    <p>A source is flagged when its 24-hour average falls more than {LOW_QUALITY_GAP} points short.</p>
  </>
);

export const INFO_SIGNING = (
  <p>
    Every entropy receipt is signed with this algorithm. Anyone can check the signature to confirm the receipt came from
    Light Rider and hasn&rsquo;t been altered.
  </p>
);

export const INFO_POOL = (
  <p>
    Bytes ready to serve right now. Draws take from the pool and its sources refill it, so this rises and falls with
    demand.
  </p>
);

export const INFO_COMPARE = (
  <>
    <p>
      Quality combines how evenly byte values and bits are spread into one score. Batch size alone moves it: perfectly
      random data scores about 80 at 256 B and 94 at 4 KiB.
    </p>
    <p>
      To compare fairly, each score is restated for the batch size you pick, keeping the source&rsquo;s distance from
      random data at its real batch size. Values are 24-hour averages.
    </p>
    <p>The dashed line is what perfectly random data scores at that size. Closer is better.</p>
  </>
);

export const INFO_TREND = (
  <p>
    The same adjusted scores, every 10 minutes over the last day. Small wobbles are normal. A drop that lasts usually
    points to a fault, like a drifting detector or a stuck reading.
  </p>
);

export const INFO_POOL_HISTORY = (
  <p>
    Bytes ready to serve in each shared pool. Dips are draws; climbs are sources refilling. A line stuck near zero means
    its sources aren&rsquo;t keeping up. The Fastest pool has no fixed size, so it isn&rsquo;t shown.
  </p>
);

export const INFO_PRODUCED = (
  <p>
    Bytes from quantum sources that passed health checks in the last 24 hours. Hardware sources are left out: they
    produce far more and would flatten the chart. Paid quantum processors only run when their buffer runs low, so
    their output follows demand.
  </p>
);
