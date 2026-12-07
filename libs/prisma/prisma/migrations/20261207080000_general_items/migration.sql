-- General (non-smart) items: tools, yard equipment, household goods.
-- Existing rows keep today's behaviour: linked to HA and on the network map.
ALTER TABLE "Device" ADD COLUMN "manualUrl" TEXT;
ALTER TABLE "Device" ADD COLUMN "location" TEXT;
ALTER TABLE "Device" ADD COLUMN "warrantyExpires" DATETIME;
ALTER TABLE "Device" ADD COLUMN "warrantyUrl" TEXT;
ALTER TABLE "Device" ADD COLUMN "haLinked" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Device" ADD COLUMN "onNetworkMap" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "Device_onNetworkMap_idx" ON "Device"("onNetworkMap");
