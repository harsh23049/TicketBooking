CREATE TABLE "Event" (
    "id" UUID PRIMARY KEY,
    "eventCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "dateTime" TIMESTAMPTZ(3) NOT NULL,
    "ticketPrice" DECIMAL(12,2) NOT NULL,
    "totalSeats" INTEGER NOT NULL,
    "availableSeats" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Event_inventory_check" CHECK (
        "totalSeats" BETWEEN 1 AND 1000000 AND "availableSeats" BETWEEN 0 AND "totalSeats"
    ),
    CONSTRAINT "Event_price_check" CHECK ("ticketPrice" >= 0)
);

CREATE UNIQUE INDEX "Event_eventCode_key" ON "Event"("eventCode");
CREATE INDEX "Event_dateTime_idx" ON "Event"("dateTime");
