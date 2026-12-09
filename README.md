# Hazard Watch

A web app that shows, for any U.S. zip code (or your current location):

- Active National Weather Service watches, warnings and advisories, sorted onto a board of hazard tiles (tornado and severe storm, flood, wildfire, heat, dust and wind, winter, hurricane and tropical)
- The 7-day forecast
- Live USGS river and creek gauges within about 35 miles (flow and height)
- Active wildfires within 100 miles (National Interagency Fire Center)
- Earthquakes M2.5+ within 250 km over the last 30 days (USGS)
- FEMA disaster declarations for the state, marking the ones that cover your county
- Who to call: county, state and federal resources. Every state, DC and Puerto Rico have state-level contacts (`data/states.js`); Arizona also has counties and cities.
- Push alerts: a notification when a new warning is issued for your location, even with the app closed. Needs the small Cloudflare worker in `worker/`; see `worker/SETUP.md`.

It is plain HTML, CSS and JavaScript with no build step and no server. Every data source is a free public API that allows browser access.

## iPhone app

The same code is packaged as an iPhone app with Capacitor (`ios/`), adding a home screen
widget and Hazard Watch Plus (up to 5 locations, river level alerts, wildfire alerts).
Status and next steps: `HANDOFF.md`. Store text: `store/listing.md`.

## Run it locally

    python3 -m http.server 8000

then open http://localhost:8000/#85004

## Host it

Any static host works. With GitHub Pages: push this folder to a repository, then Settings → Pages → Deploy from branch → main, root folder.
On a phone, open the site and use "Add to Home Screen".

## Add a state

Add an entry to `STATES` in `data/resources.js`, following the Arizona one: state-level links, county websites, and a hazard profile per county.

## Known limits

- Push alerts arrive about a minute after a warning is issued. Keep your phone's Wireless Emergency Alerts on too.
- National Hurricane Center storm data can't be read from a browser directly, so hurricanes and tropical storms appear through NWS warnings.
- Zip codes map to one point; large rural zip codes may be miles from where you are. "Use my location" is more exact.
- The Arizona county website links have not been checked yet.
