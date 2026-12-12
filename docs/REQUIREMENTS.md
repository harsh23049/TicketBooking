# Assessment traceability

| Requirement | Implementation and evidence | Status |
| --- | --- | --- |
| REST API and persistent storage | Express and Docker PostgreSQL. Prisma migrations verified against real dev and isolated test databases. | Verified |
| Register, login, token authentication and authorization | Auth routes, Prisma unique email, bcrypt hash, JWT and current database role. Registration and login HTTP tests. | Verified |
| Admin CRUD and add seats | Event routes, uniqueness and inventory constraints, event management tests, Chrome admin journey. | Verified |
| Upcoming list and name, venue, category, date and price search | Protected event routes and discovery tests. Customer Chrome journey covers combined search. | Verified |
| Eligible ticket booking, atomic deduction, persisted exact total | Booking service and PostgreSQL quantity, time, price, concurrency and rollback tests. | Verified |
| Own booking history and owner cancellation before start | Booking routes and PostgreSQL history, owner, time, concurrency and rollback tests. Chrome customer journey. | Verified |
| React, HTML5, CSS3 and Tailwind SPA, customer and admin journeys | React pages and filters, dialog controls, Playwright flows, real desktop and mobile screenshots. | Verified |
| Version control, fresh repo and true test-first history | Initial README commit plus separate RED/GREEN commits for registration, auth, event operations, discovery, booking, and cancellation. | Verified locally |
| AI co-author attribution and My AI Usage | Codex trailers on assisted commits and README's factual usage draft. | User's personal reflection pending |
| Original AI conversation records | Native Codex session located and private working snapshot preserved. | Complete shareable Codex export and any external sessions pending |
| README, screenshots and test report | Setup, architecture, API, four Chrome captures, and executed results. | Present |
| Public Git repository or Git bundle | Existing GitHub remote is the delivery target. See final audit for access status. | Confirm public access or use a bundle |
| Deployment | Optional in assessment. | Deferred |
