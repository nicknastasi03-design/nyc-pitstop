// Search and social metadata, and the questions shown at the bottom of the page.
export const SITE = {
  slug: "pitstop",
  name: "NYC Pitstop",
  url: "https://nycnow.app/pitstop",
  title: "Public Bathrooms Near Me in NYC + Free Wi-Fi | NYC Now",
  description: "Find the closest public restroom in NYC with its listed hours and walking directions, plus LinkNYC kiosks for free Wi-Fi, calls and phone charging.",
  tagline: "Finds the closest public restrooms and LinkNYC kiosks in New York City.",
};

export const FAQ: Array<{ q: string; a: string }> = [
  {
    "q": "Where can I find a public bathroom in NYC?",
    "a": "Share your location or type an address. Pitstop lists the closest restrooms on the city's public restroom list, mostly in parks and libraries, with listed hours, distance and walking directions."
  },
  {
    "q": "Which public restrooms in NYC are open right now?",
    "a": "The city's restroom list is not a live feed. Pitstop shows each restroom's listed hours and status, so compare the hours with the clock. The In service only button hides sites the city marks as not operational or closed."
  },
  {
    "q": "Are there any 24-hour public bathrooms in NYC?",
    "a": "A few. As of the city list updated November 4, 2026, 12 restrooms marked operational were listed as open 24 hours. Eight are at gas station and snack stops along highways and parkways. Four are in buildings at Brooklyn Army Terminal and Bush Terminal in Sunset Park. The city notes that one of those, the Army Terminal Annex, is for tenants, employees and restaurant visitors, so check before you go."
  },
  {
    "q": "What time do park and library bathrooms close?",
    "a": "NYC Parks says most park restrooms are open 8 a.m. to 4 p.m., and later seasonally. Library hours change by branch and day. Most library restrooms on the city list are at branches closed on Sunday."
  },
  {
    "q": "Are NYC public restrooms wheelchair accessible?",
    "a": "Not all. As of November 4, 2026, the city marked 654 of 998 operational restrooms fully accessible, 87 partly or limited and 198 not accessible. 59 had no answer. Pitstop shows the city's label on each one."
  },
  {
    "q": "Where are LinkNYC kiosks near me, and can I charge my phone there?",
    "a": "Tap the LinkNYC button to see the closest kiosks the city lists as live. Each Link has two USB outlets for charging, so bring your cable. Wi-Fi and calls within the US are free. To get online, pick LinkNYC Free Wi-Fi on your phone and sign up with an email address."
  },
  {
    "q": "How is the safety score worked out?",
    "a": "It is our own estimate and not a city rating. It uses the restroom's status, the kind of building it is in, whether it stocks period products and 311 complaints from the last 30 days within 250 meters."
  },
  {
    "q": "Is NYC Pitstop free, and who makes it?",
    "a": "Yes, it is free with no sign-up. NYC Pitstop is part of NYC Now and is made by Drevic, a web studio in Brooklyn. It is not affiliated with the City of New York or the MTA."
  }
];

export const RELATED: Array<{ slug: string; name: string; what: string }> = [
  {
    "slug": "courts",
    "name": "Open Courts",
    "what": "sports courts in city parks"
  },
  {
    "slug": "freeevents",
    "name": "Free Events",
    "what": "things to do in city parks"
  },
  {
    "slug": "subway",
    "name": "NYC Subway",
    "what": "delays and on-time rates by line"
  }
];
