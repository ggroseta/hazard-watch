// State-level emergency contacts for every state, DC and Puerto Rico.
// Agencies from USA.gov's state emergency management list; road-condition sites
// from each state transportation department. Links checked December 2026.
// States with their own fuller entry in resources.js (Arizona) keep it.

(function () {
  const S = {
    "AK": {
      "name": "Alaska",
      "items": [
        {
          "name": "Alaska Division of Homeland Security & Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://ready.alaska.gov/"
        },
        {
          "name": "Alaska 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511.alaska.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ],
      "countyWord": "Borough"
    },
    "AL": {
      "name": "Alabama",
      "items": [
        {
          "name": "Alabama Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://ema.alabama.gov/"
        },
        {
          "name": "ALGO Traffic (ALDOT)",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://algotraffic.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "AR": {
      "name": "Arkansas",
      "items": [
        {
          "name": "Arkansas Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.dps.arkansas.gov/emergency-management/adem/"
        },
        {
          "name": "IDriveArkansas",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.idrivearkansas.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "CA": {
      "name": "California",
      "items": [
        {
          "name": "California Governor's Office of Emergency Services (Cal OES)",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.caloes.ca.gov/"
        },
        {
          "name": "Caltrans QuickMap",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://quickmap.dot.ca.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "CO": {
      "name": "Colorado",
      "items": [
        {
          "name": "Colorado Division of Homeland Security & Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://dhsem.colorado.gov/"
        },
        {
          "name": "COtrip",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.cotrip.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "CT": {
      "name": "Connecticut",
      "items": [
        {
          "name": "Connecticut Division of Emergency Management & Homeland Security",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://portal.ct.gov/demhs"
        },
        {
          "name": "CTroads",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://ctroads.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "DC": {
      "name": "District of Columbia",
      "items": [
        {
          "name": "DC Homeland Security & Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://hsema.dc.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "DE": {
      "name": "Delaware",
      "items": [
        {
          "name": "Delaware Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://dema.delaware.gov/"
        },
        {
          "name": "DelDOT traffic map",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://deldot.gov/map/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "FL": {
      "name": "Florida",
      "items": [
        {
          "name": "Florida Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.floridadisaster.org/"
        },
        {
          "name": "FL511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://fl511.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "GA": {
      "name": "Georgia",
      "items": [
        {
          "name": "Georgia Emergency Management & Homeland Security Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://gema.georgia.gov/"
        },
        {
          "name": "511 Georgia",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511ga.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "HI": {
      "name": "Hawaii",
      "items": [
        {
          "name": "Hawaii Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://dod.hawaii.gov/hiema/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "IA": {
      "name": "Iowa",
      "items": [
        {
          "name": "Iowa Dept. of Homeland Security & Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://homelandsecurity.iowa.gov/"
        },
        {
          "name": "Iowa 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511ia.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "ID": {
      "name": "Idaho",
      "items": [
        {
          "name": "Idaho Office of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://ioem.idaho.gov/"
        },
        {
          "name": "Idaho 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511.idaho.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "IL": {
      "name": "Illinois",
      "items": [
        {
          "name": "Illinois Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://iemaohs.illinois.gov/"
        },
        {
          "name": "Getting Around Illinois",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.gettingaroundillinois.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "IN": {
      "name": "Indiana",
      "items": [
        {
          "name": "Indiana Dept. of Homeland Security",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.in.gov/dhs/emergency-management-and-preparedness/"
        },
        {
          "name": "Indiana 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511in.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "KS": {
      "name": "Kansas",
      "items": [
        {
          "name": "Kansas Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.kansastag.gov/101/KDEM"
        },
        {
          "name": "KanDrive",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.kandrive.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "KY": {
      "name": "Kentucky",
      "items": [
        {
          "name": "Kentucky Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.kyem.ky.gov/"
        },
        {
          "name": "GoKY",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://goky.ky.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "LA": {
      "name": "Louisiana",
      "items": [
        {
          "name": "Governor's Office of Homeland Security & Emergency Preparedness (GOHSEP)",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://gohsep.la.gov/"
        },
        {
          "name": "511 Louisiana",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511la.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ],
      "countyWord": "Parish"
    },
    "MA": {
      "name": "Massachusetts",
      "items": [
        {
          "name": "Massachusetts Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.mass.gov/orgs/massachusetts-emergency-management-agency"
        },
        {
          "name": "Mass511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://mass511.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MD": {
      "name": "Maryland",
      "items": [
        {
          "name": "Maryland Dept. of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://mdem.maryland.gov/Pages/default.aspx"
        },
        {
          "name": "MDOT CHART",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://chart.maryland.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "ME": {
      "name": "Maine",
      "items": [
        {
          "name": "Maine Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.maine.gov/mema/"
        },
        {
          "name": "New England 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://newengland511.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MI": {
      "name": "Michigan",
      "items": [
        {
          "name": "Michigan State Police Emergency Management & Homeland Security",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.michigan.gov/msp/divisions/emhsd"
        },
        {
          "name": "Mi Drive",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://mdotjboss.state.mi.us/MiDrive/map"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MN": {
      "name": "Minnesota",
      "items": [
        {
          "name": "Minnesota Homeland Security & Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.dps.mn.gov/divisions/hsem/Pages/default.aspx"
        },
        {
          "name": "511 Minnesota",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511mn.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MO": {
      "name": "Missouri",
      "items": [
        {
          "name": "Missouri State Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://sema.dps.mo.gov/"
        },
        {
          "name": "MoDOT Traveler Map",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://traveler.modot.org/map/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MS": {
      "name": "Mississippi",
      "items": [
        {
          "name": "Mississippi Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.msema.org/"
        },
        {
          "name": "MDOT Traffic",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.mdottraffic.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "MT": {
      "name": "Montana",
      "items": [
        {
          "name": "Montana Disaster & Emergency Services",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://des.mt.gov/"
        },
        {
          "name": "Montana 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.511mt.net/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NC": {
      "name": "North Carolina",
      "items": [
        {
          "name": "North Carolina Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.ncdps.gov/our-organization/emergency-management"
        },
        {
          "name": "DriveNC",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://drivenc.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "ND": {
      "name": "North Dakota",
      "items": [
        {
          "name": "North Dakota Dept. of Emergency Services",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.des.nd.gov/"
        },
        {
          "name": "NDDOT road conditions",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.dot.nd.gov/travel-and-safety/road-conditions-weather-resources"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NE": {
      "name": "Nebraska",
      "items": [
        {
          "name": "Nebraska Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://nema.nebraska.gov/"
        },
        {
          "name": "Nebraska 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511.nebraska.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NH": {
      "name": "New Hampshire",
      "items": [
        {
          "name": "New Hampshire Homeland Security & Emergency Management (ReadyNH)",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.readynh.gov/"
        },
        {
          "name": "New England 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://newengland511.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NJ": {
      "name": "New Jersey",
      "items": [
        {
          "name": "New Jersey Office of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.nj.gov/njoem/"
        },
        {
          "name": "511NJ",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511nj.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NM": {
      "name": "New Mexico",
      "items": [
        {
          "name": "New Mexico Dept. of Homeland Security & Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.dhsem.nm.gov/"
        },
        {
          "name": "NMRoads",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://nmroads.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NV": {
      "name": "Nevada",
      "items": [
        {
          "name": "Nevada Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://dem.nv.gov/"
        },
        {
          "name": "NVroads",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.nvroads.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "NY": {
      "name": "New York",
      "items": [
        {
          "name": "New York State Office of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.dhses.ny.gov/office-emergency-management"
        },
        {
          "name": "511NY",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511ny.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "OH": {
      "name": "Ohio",
      "items": [
        {
          "name": "Ohio Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://ema.ohio.gov/"
        },
        {
          "name": "OHGO",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://ohgo.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "OK": {
      "name": "Oklahoma",
      "items": [
        {
          "name": "Oklahoma Office of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://oklahoma.gov/oem.html"
        },
        {
          "name": "OKTraffic",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://oktraffic.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "OR": {
      "name": "Oregon",
      "items": [
        {
          "name": "Oregon Dept. of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.oregon.gov/OEM/Pages/default.aspx"
        },
        {
          "name": "TripCheck",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://tripcheck.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "PA": {
      "name": "Pennsylvania",
      "items": [
        {
          "name": "Pennsylvania Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.pema.pa.gov/Pages/default.aspx"
        },
        {
          "name": "511PA",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.511pa.com/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "PR": {
      "name": "Puerto Rico",
      "items": [
        {
          "name": "Puerto Rico Emergency Management Bureau",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://manejodeemergencias.pr.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "RI": {
      "name": "Rhode Island",
      "items": [
        {
          "name": "Rhode Island Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://riema.ri.gov/"
        },
        {
          "name": "RIDOT traffic",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.dot.ri.gov/travel/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "SC": {
      "name": "South Carolina",
      "items": [
        {
          "name": "South Carolina Emergency Management Division",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.scemd.org/"
        },
        {
          "name": "511 South Carolina",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.511sc.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "SD": {
      "name": "South Dakota",
      "items": [
        {
          "name": "South Dakota Office of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://oem.sd.gov/",
          "check": true
        },
        {
          "name": "SD511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.sd511.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "TN": {
      "name": "Tennessee",
      "items": [
        {
          "name": "Tennessee Emergency Management Agency",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.tn.gov/tema.html"
        },
        {
          "name": "SmartWay (TDOT)",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://smartway.tn.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "TX": {
      "name": "Texas",
      "items": [
        {
          "name": "Texas Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.tdem.texas.gov/"
        },
        {
          "name": "DriveTexas",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://drivetexas.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "UT": {
      "name": "Utah",
      "items": [
        {
          "name": "Utah Division of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://dem.utah.gov/"
        },
        {
          "name": "UDOT Traffic",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://udottraffic.utah.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "VA": {
      "name": "Virginia",
      "items": [
        {
          "name": "Virginia Dept. of Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://www.vaemergency.gov/"
        },
        {
          "name": "Virginia 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511.vdot.virginia.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "VT": {
      "name": "Vermont",
      "items": [
        {
          "name": "Vermont Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://vem.vermont.gov/"
        },
        {
          "name": "New England 511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://newengland511.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "WA": {
      "name": "Washington",
      "items": [
        {
          "name": "Washington Emergency Management Division",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://mil.wa.gov/emergency-management-division"
        },
        {
          "name": "WSDOT travel map",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://wsdot.com/travel/real-time/map/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "WI": {
      "name": "Wisconsin",
      "items": [
        {
          "name": "Wisconsin Emergency Management",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://wem.wi.gov/"
        },
        {
          "name": "511 Wisconsin",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://511wi.gov/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "WV": {
      "name": "West Virginia",
      "items": [
        {
          "name": "West Virginia Emergency Management Division",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://emd.wv.gov/"
        },
        {
          "name": "WV511",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://wv511.org/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    },
    "WY": {
      "name": "Wyoming",
      "items": [
        {
          "name": "Wyoming Office of Homeland Security",
          "detail": "State emergency management: current disasters, evacuations, recovery help",
          "url": "https://hls.wyo.gov/"
        },
        {
          "name": "WYDOT road conditions",
          "detail": "Road closures and conditions, including flooding and winter weather",
          "url": "https://www.wyoroad.info/"
        },
        {
          "name": "2-1-1",
          "detail": "Shelters, food, utility and disaster help near you, 24/7",
          "phone": "2-1-1",
          "url": "https://www.211.org/"
        }
      ]
    }
  };
  for (const [k, v] of Object.entries(S)) if (!window.RESOURCES.states[k]) window.RESOURCES.states[k] = v;
})();
