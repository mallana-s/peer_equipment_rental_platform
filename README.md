# RentMate — Peer-to-Peer Equipment Rental Platform

A full-stack MCA FSAD project built with **Node.js, Express.js, HTML, CSS, JavaScript and JSON file persistence**. It runs locally without installing MongoDB or MySQL.

## Features

### Customer / renter
- Register and log in securely (passwords are hashed with bcrypt).
- Browse and search equipment by keyword, category and location.
- Send rental requests with start/end dates and automatic price calculation.
- View booking status.

### Equipment owner
- Publish equipment listings with category, brand, daily price, location and description.
- View incoming rental requests.
- Approve or decline requests and mark approved rentals completed.
- Remove own listings.

### Platform administrator
- Dedicated admin dashboard.
- View registered users, equipment listings and bookings.
- Monitor platform statistics and pending requests.
- Suspend or restore equipment listings.

### Workflow rules
- Users cannot rent their own equipment.
- Rental dates are validated.
- Overlapping pending/approved requests for the same equipment are blocked.
- Owners alone can process their booking requests.
- Admin endpoints are role-protected.

## Requirements
- Node.js 18 or newer
- VS Code
- Internet connection for Google Fonts (optional; app works without it)

## Run in VS Code (Windows)

1. Extract `peer_equipment_rental_platform.zip`.
2. Open the extracted `peer_equipment_rental_platform` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

```bash
npm install
npm start
```

5. Open this URL in your browser:

```text
http://localhost:5000
```

Keep the terminal running while using the app. Press `Ctrl + C` to stop the server.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Equipment owner | owner@rentmate.demo | Owner@123 |
| Renter | renter@rentmate.demo | Renter@123 |
| Admin | admin@rentmate.demo | Admin@123 |

Use a private/incognito window or log out when switching demo users.

## Project structure

```text
peer_equipment_rental_platform/
├── data/
│   └── db.json              # Local persistent data store (seeded on first run)
├── public/
│   ├── index.html           # Application pages and modals
│   ├── styles.css           # Responsive UI
│   └── app.js               # Frontend logic and API calls
├── .env.example
├── .gitignore
├── package.json
├── server.js                # Express API, auth, business logic and server
└── README.md
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET | `/api/equipment` | Search equipment |
| POST | `/api/equipment` | Create listing |
| GET | `/api/equipment/mine` | Owner listings |
| DELETE | `/api/equipment/:id` | Remove listing |
| POST | `/api/bookings` | Create rental request |
| GET | `/api/bookings` | User's rental activity |
| PATCH | `/api/bookings/:id` | Owner updates request |
| GET | `/api/admin/overview` | Admin dashboard data |
| PATCH | `/api/admin/equipment/:id` | Admin moderation |

## Important notes for academic submission

- This is a ready-to-run academic prototype. It does not process real payments, verify identities, provide insurance, or integrate live maps.
- Data is stored in `data/db.json` for easy local setup. For a production/expanded MCA version, migrate persistence to MongoDB or PostgreSQL, add image uploads, payment gateway sandbox, reviews, notifications, audit logs and automated tests.
- Before deployment, set a strong `JWT_SECRET` environment variable and use HTTPS.
- Do not use the demo passwords in a public deployment.
