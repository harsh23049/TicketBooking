import { app } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const server = app.listen(port, "0.0.0.0", (error) => {
  if (error) {
    console.error("Could not bind the HTTP server.");
    process.exitCode = 1;
    return;
  }

  const address = server.address();
  if (address && typeof address !== "string") {
    console.log(`TicketBooking API listening on ${address.address}:${address.port}`);
  }
});
