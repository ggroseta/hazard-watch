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
