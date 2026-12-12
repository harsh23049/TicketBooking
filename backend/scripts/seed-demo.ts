import { database } from "../src/config/database.js";

const events = [
  { eventCode: "DEMO-JAZZ", name: "Blue Hour Jazz", venue: "The Piano Man, New Delhi", category: "Music", price: "950", seats: 80 },
  { eventCode: "DEMO-FILM", name: "Stories After Dark", venue: "NCPA, Mumbai", category: "Film", price: "550", seats: 120 },
  { eventCode: "DEMO-DESIGN", name: "Design in Motion", venue: "Bangalore International Centre", category: "Workshop", price: "1250", seats: 40 },
  { eventCode: "DEMO-COMEDY", name: "The Friday Laugh Club", venue: "The Habitat, Mumbai", category: "Comedy", price: "650", seats: 65 },
  { eventCode: "DEMO-THEATRE", name: "An Evening on Stage", venue: "Prithvi Theatre, Mumbai", category: "Theatre", price: "850", seats: 70 },
  { eventCode: "DEMO-SPORT", name: "City Five-a-Side", venue: "Kicks on Grass, Bengaluru", category: "Sports", price: "400", seats: 100 },
];

const client = database();
try {
  const result = await client.event.createMany({
    skipDuplicates: true,
    data: events.map(({ price, seats, ...event }, index) => ({
      ...event,
      dateTime: new Date(Date.now() + (index + 1) * 7 * 86_400_000),
      ticketPrice: price,
      totalSeats: seats,
      availableSeats: seats,
    })),
  });
  console.log(`Created ${result.count} demo events.`);
} finally {
  await client.$disconnect();
}
