// Search and social metadata, and the questions shown at the bottom of the page.
export const SITE = {
  slug: "pitstop",
  name: "NYC Pitstop",
  url: "https://nycnow.app/pitstop",
  title: "Public Bathrooms Near Me in NYC + Free Wi-Fi | NYC Now",
  description: "Find the closest public restroom in New York City, with its status and walking directions, plus LinkNYC kiosks for free Wi-Fi and phone charging.",
  tagline: "Finds the closest public restrooms and LinkNYC kiosks in New York City.",
};

export const FAQ: Array<{ q: string; a: string }> = [
  {
    "q": "Where can I find a public bathroom in NYC?",
    "a": "Share your location or type an address. Pitstop lists the closest restrooms on the city's public restroom list, in parks, libraries and other public buildings, with the distance and walking directions."
  },
  {
    "q": "Are public restrooms in NYC free?",
    "a": "The ones listed here are public and free to use. Many follow the hours of the park or library they are in, and some close in winter, so check the status before you walk over."
  },
  {
    "q": "Where can I charge my phone for free in NYC?",
    "a": "LinkNYC kiosks have USB charging, free Wi-Fi and free calls within the US. Pitstop shows the closest ones that the city lists as live."
  },
  {
    "q": "How is the safety score worked out?",
    "a": "It is our own estimate and not a city rating. It uses the restroom's status, whether it is in a staffed building, and recent 311 complaints within 250 meters."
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
