// Emergency resources by level. Arizona is the first state filled in.
// Add a state by adding an entry to STATES keyed by its two-letter code.
// Every link here should point at an official or long-standing public source.

window.RESOURCES = {
  federal: [
    { name: "Emergency", detail: "Police, fire, medical", phone: "911" },
    { name: "FEMA Helpline", detail: "Disaster assistance applications and status", phone: "1-800-621-3362", url: "https://www.disasterassistance.gov/" },
    { name: "Ready.gov", detail: "Build a kit, make a plan, hazard-by-hazard guides", url: "https://www.ready.gov/" },
    { name: "American Red Cross", detail: "Shelters, disaster relief", phone: "1-800-733-2767", url: "https://www.redcross.org/get-help.html" },
    { name: "Poison Control", detail: "24/7, including smoke and chemical exposure", phone: "1-800-222-1222", url: "https://www.poison.org/" },
    { name: "National Hurricane Center", detail: "Tropical storms and hurricanes, including the eastern Pacific", url: "https://www.nhc.noaa.gov/" },
    { name: "USGS Earthquake Hazards", detail: "Latest quakes and 'Did You Feel It?' reports", url: "https://earthquake.usgs.gov/earthquakes/map/" },
    { name: "AirNow", detail: "Air quality and wildfire smoke", url: "https://www.airnow.gov/" }
  ],
  states: {
    AZ: {
      name: "Arizona",
      items: [
        { name: "Arizona Emergency Information Network", detail: "Statewide emergency updates from the state", url: "https://ein.az.gov/" },
        { name: "Arizona Dept. of Emergency & Military Affairs", detail: "State emergency management", url: "https://dema.az.gov/" },
        { name: "Arizona 2-1-1", detail: "Shelters, cooling centers, food, utility help", phone: "2-1-1", url: "https://211arizona.org/" },
        { name: "AZ 511", detail: "Road closures, flooding and dust on highways", phone: "5-1-1", url: "https://www.az511.gov/" },
        { name: "Dept. of Forestry and Fire Management", detail: "Wildfire news and fire restrictions", url: "https://dffm.az.gov/" },
        { name: "Arizona Dept. of Health Services: Extreme Heat", detail: "Heat safety and illness prevention", url: "https://www.azdhs.gov/preparedness/epidemiology-disease-control/extreme-weather/heat-safety/" },
        { name: "Arizona Geological Survey", detail: "Earthquakes and fissures in Arizona", url: "https://azgs.arizona.edu/" }
      ],
      // County websites. Each county's emergency management office is reached from there.
      counties: {
        "Apache": "https://www.apachecountyaz.gov/",
        "Cochise": "https://www.cochise.az.gov/",
        "Coconino": "https://www.coconino.az.gov/",
        "Gila": "https://www.gilacountyaz.gov/",
        "Graham": "https://www.graham.az.gov/",
        "Greenlee": "https://www.greenlee.az.gov/",
        "La Paz": "https://www.lapazcountyaz.org/",
        "Maricopa": "https://www.maricopa.gov/",
        "Mohave": "https://www.mohave.gov/",
        "Navajo": "https://www.navajocountyaz.gov/",
        "Pima": "https://www.pima.gov/",
        "Pinal": "https://www.pinal.gov/",
        "Santa Cruz": "https://www.santacruzcountyaz.gov/",
        "Yavapai": "https://www.yavapaiaz.gov/",
        "Yuma": "https://www.yumacountyaz.gov/"
      },
      // County-level contacts beyond the county website. Checked December 2026.
      countyItems: {
        "Yavapai": [
          { name: "Sign up for Yavapai County emergency alerts", detail: "Evacuations, wildfire, flooding and severe weather by text, email or call (Sheriff's Office)", url: "https://www.ycsoaz.gov/ENS" },
          { name: "Yavapai County Office of Emergency Management", detail: "Ready Yavapai: plans, current incidents, evacuation info", phone: "928-771-3321", url: "https://www.yavapaiready.gov/" },
          { name: "Yavapai County Flood Control District", detail: "Floodplain questions, flood maps, sandbag program. Cottonwood office, 10 S. 6th St.", phone: "928-649-6222", url: "https://www.yavapaiaz.gov/Resident-Services/Flood-Control/About-Flood-Control", check: true }
        ]
      },
      // City and town resources, matched by zip code or by the Weather Service's nearest city.
      cities: {
        "Cottonwood": {
          county: "Yavapai",
          zips: ["86326"],
          items: [
            { name: "Police and fire dispatch (non-emergency)", detail: "Cottonwood Public Safety Communications, 24/7. Delayed or non-urgent reports", phone: "928-649-1397", url: "https://www.cottonwoodaz.gov/351/Cottonwood-Public-Safety-Communications-" },
            { name: "Cottonwood Police Department", detail: "Office line. 199 S. 6th St.", phone: "928-634-4246", url: "https://www.cottonwoodaz.gov/340/Patrol" },
            { name: "Cottonwood Fire & Medical Department", detail: "Office line. 191 S. 6th St.", phone: "928-634-2741", url: "https://cottonwoodaz.gov/directory.aspx?did=10" },
            { name: "City of Cottonwood", detail: "City hall, 827 N. Main St.", phone: "928-634-5526", url: "https://cottonwoodaz.gov/" },
            { name: "Cottonwood water utility", detail: "Weekdays 8:00–4:30. After hours, use the non-emergency dispatch line; for a dangerous break, 911", phone: "928-634-0186", url: "https://www.cottonwoodaz.gov/476/Water-Division", check: true },
            { name: "APS power outages", detail: "Report or check an outage; have your account number ready", phone: "855-688-2437", url: "https://www.aps.com/outage" },
            { name: "UniSource gas leak line", detail: "24/7. Smell gas? Leave first, then call 911 and this number from outside", phone: "1-877-837-4968", url: "https://www.uesaz.com/gas-safety/" },
            { name: "Sandbags (monsoon season)", detail: "Free fill-your-own sites: Verde Valley Fire Station 31, 2700 Godard Rd.; Cottonwood Public Works Yard, 1480 W. Mingus Ave.; more across the Verde Valley in the county list", url: "https://www.yavapaiready.gov/files/assets/ycoem/v/1/2025-sandbag-locations.pdf", check: true },
            { name: "Cooling centers (summer)", detail: "Arizona's statewide cooling center list. Arizona 2-1-1 also knows what's open locally", url: "https://www.azdhs.gov/documents/preparedness/epidemiology-disease-control/extreme-weather/heat/statewide-cooling-centers.pdf", check: true }
          ]
        }
      },
      // Hazards each county should keep an eye on even when nothing is active.
      profile: {
        _all: ["Extreme heat", "Monsoon flash floods", "Dust storms", "Wildfire"],
        "Apache": ["Winter storms"], "Coconino": ["Winter storms", "Earthquakes"],
        "Navajo": ["Winter storms"], "Yavapai": ["Winter storms"], "Gila": ["Winter storms"],
        "Greenlee": ["Winter storms"], "Graham": ["Winter storms"],
        "Mohave": ["Earthquakes"], "Yuma": ["Earthquakes", "Tropical storm remnants"],
        "La Paz": ["Tropical storm remnants"], "Pima": ["Tropical storm remnants"],
        "Santa Cruz": ["Tropical storm remnants"], "Cochise": ["Tropical storm remnants"]
      }
    }
  }
};
