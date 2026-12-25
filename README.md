# Magnus

## Live website

[Open Magnus on GitHub Pages](https://likithsaireddy1.github.io/magnus-employee-workspace/)

Sign in with `training@jalaacademy.com` and `jobprogram`. The hosted demo stores data in each visitor’s browser.

The localhost address in the server setup below only works after starting the Python server on your own computer.


A local full-stack implementation of the Magnus employee workspace and More Menu demonstrations. Built with Python's HTTP server, SQLite, and browser JavaScript. No package installation is required.

## Open without a server

Double-click `magnus-offline.html` to open the portable edition in your browser. It requires no Python installation or localhost connection. Use the demo login below.

The portable edition stores records in the current browser on this device. Browser storage limits apply to images. Clearing browser data may remove records. The server edition uses SQLite and supports a shared database.

To rebuild the portable file, run `python build_portable.py`.

## Run

On Windows, extract the entire ZIP and double-click start-magnus.bat. This starts the server and opens your default browser. Keep the console window open while using the app. Close it to stop the server.

Requires Python 3.10 or newer.

```sh
python server.py
```

Open http://127.0.0.1:8000 and sign in with the local demo account.

- Email: training@jalaacademy.com
- Password: jobprogram

The database is created as `magnus.sqlite3` beside the server. Set `MAGNUS_DB` to use another location. Set `PORT` and `HOST` to change the listening address. Set `MAGNUS_EMAIL` and `MAGNUS_PASSWORD` to override the demo credentials.

This is a local demonstration. The shared account and in-memory sessions are suitable for evaluation. For deployment, add a production server, HTTPS, a proper identity provider, rate limiting, durable sessions, and operational monitoring. The default listener is restricted to the local machine.

## Features

- Employee create, read, search, edit and delete. Search supports name and mobile number, with pagination.
- Employee validation, unique email addresses, country and city selection, custom cities, and skills.
- Multiple tabs with saved notes, single and nested menus, single and multiple autocomplete, and single or multiple collapsible sections.
- Image upload, preview, download, rename and delete. PNG, JPEG and GIF files up to 2 MB are accepted.
- Slider, tooltips, browser dialogs, popup windows, duplicate tabs and in-window dialogs.
- Link and status-code demonstrations using local HTTP endpoints, an interactive CSS preview, and an iframe with input interaction.

Employee and image records persist in SQLite. Tab notes and slider preferences are stored in the browser. Demonstration links and popup content are local fixtures.

## API

All API routes except login require the session cookie issued by login. JSON requests use the `application/json` content type.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /api/login | Sign in with email and password |
| POST | /api/logout | End session |
| GET | /api/meta | Countries, cities and skills |
| GET | /api/suggestions?q= | Autocomplete suggestions |
| GET | /api/employees?name=&mobile=&page=1 | Search and paginate |
| POST | /api/employees | Create employee |
| GET | /api/employees/{id} | Read employee |
| PUT | /api/employees/{id} | Replace employee fields |
| DELETE | /api/employees/{id} | Delete employee |
| GET | /api/images | List image metadata |
| POST | /api/images | Upload name and base64 data |
| GET | /api/images/{id} | Read image bytes |
| PUT | /api/images/{id} | Rename image |
| DELETE | /api/images/{id} | Delete image |

Employee fields are `firstName`, `lastName`, `email`, `mobile`, `dob` (ISO date), `gender`, `address`, `country`, `city` and `skills` (array). The first four fields are required. Errors return a JSON object with an error message and an appropriate HTTP status.

## Verify

```sh
python -m unittest discover -s tests -v
```

The tests use a temporary database and cover authentication, employee lifecycle, duplicate email validation, image lifecycle, suggestions and cross-origin rejection.

## Source distribution

The accompanying Git bundle can be cloned with `git clone magnus.bundle magnus`. The ZIP contains the same tracked source files. No database or credentials are included beyond the documented demo defaults.

