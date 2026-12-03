-- Dashboard analytics history: EMS keeps no time series, so /api/cron/snapshot
-- records each source's registry state and each pool's ring fill every 10
-- minutes (rows from one run share taken_at; pruned after 30 days).

-- CreateTable
CREATE TABLE "source_snapshots" (
    "id" BIGSERIAL NOT NULL,
    "taken_at" TIMESTAMP(3) NOT NULL,
    "source_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "quality_score" DOUBLE PRECISION NOT NULL,
    "bytes_produced" BIGINT NOT NULL,
    "cloud_jobs" INTEGER NOT NULL,
    "auto_disabled_reason" TEXT,

    CONSTRAINT "source_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pool_snapshots" (
    "id" BIGSERIAL NOT NULL,
    "taken_at" TIMESTAMP(3) NOT NULL,
    "pool_id" TEXT NOT NULL,
    "bytes_available" BIGINT NOT NULL,

    CONSTRAINT "pool_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "source_snapshots_taken_at_idx" ON "source_snapshots"("taken_at");

-- CreateIndex
CREATE INDEX "pool_snapshots_taken_at_idx" ON "pool_snapshots"("taken_at");

