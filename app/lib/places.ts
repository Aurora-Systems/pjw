/**
 * Services × towns for the /services SEO pages. Real facts only: no invented prices, counts or
 * reviews. Every number on those pages comes from the database at render time (lib/localStats.ts).
 *
 * `slugs` are existing category slugs (scripts/seed-categories.mjs is the source of truth).
 * A service page combines them, e.g. "movers" covers moving + furniture delivery + loaders.
 */

export type Service = {
  key: string; // URL segment, e.g. "plumbers"
  plural: string; // "plumbers"
  singular: string; // "plumber"
  slugs: string[];
  tasks: string[]; // common jobs people post
  checks: string[]; // what to check before hiring
  priceFactors: string[];
};

export type Town = {
  key: string; // URL segment
  name: string;
  province: string;
  lat: number;
  lng: number;
  areas: string[];
  /** Always indexed (large demand). Other towns are indexed only once they have workers or jobs. */
  major?: boolean;
};

const STD_CHECKS = [
  "Look for the ID-verified shield on their profile.",
  "Read reviews from people who hired them through PocketJobs.",
  "Agree the price, the start time and what is included in the chat before they arrive.",
];

export const SERVICES: Service[] = [
  {
    key: "cleaners", plural: "cleaners", singular: "cleaner", slugs: ["cleaning"],
    tasks: ["Weekly house cleaning", "Deep clean before or after moving", "Office and shop cleaning", "Cleaning after a function or renovation"],
    checks: [...STD_CHECKS, "Say whether you supply cleaning products and equipment."],
    priceFactors: ["Number of rooms", "Deep clean or regular clean", "Whether products are supplied"],
  },
  {
    key: "plumbers", plural: "plumbers", singular: "plumber", slugs: ["plumbing"],
    tasks: ["Fixing leaking taps and pipes", "Unblocking drains and toilets", "Geyser repair and installation", "New bathroom and kitchen fittings"],
    checks: [...STD_CHECKS, "Ask whether the price includes parts, or only labour."],
    priceFactors: ["Parts needed", "Size of the job", "Urgency (same day or flexible)"],
  },
  {
    key: "electricians", plural: "electricians", singular: "electrician", slugs: ["electrical"],
    tasks: ["Fault finding and power problems", "Installing lights, plugs and switches", "Wiring a new room or building", "Stove, geyser and DB board connections"],
    checks: [...STD_CHECKS, "For new wiring, ask about their trade qualification and experience."],
    priceFactors: ["Fault finding vs installation", "Materials and cable", "Size of the property"],
  },
  {
    key: "gardeners", plural: "gardeners", singular: "gardener", slugs: ["gardening", "landscaping"],
    tasks: ["Cutting grass", "Trimming hedges and weeding", "Clearing overgrown yards", "Weekly garden care and landscaping"],
    checks: [...STD_CHECKS, "Say whether they need to bring a lawnmower or tools."],
    priceFactors: ["Size of the yard", "Once-off or regular", "Tools supplied"],
  },
  {
    key: "handymen", plural: "handymen", singular: "handyman", slugs: ["handyman", "repairs"],
    tasks: ["Fixing doors, locks and hinges", "Hanging shelves, curtains and TVs", "Assembling furniture", "Small repairs around the house"],
    checks: STD_CHECKS,
    priceFactors: ["Number of small jobs", "Materials", "Time on site"],
  },
  {
    key: "painters", plural: "painters", singular: "painter", slugs: ["painting"],
    tasks: ["Painting rooms and whole houses", "Exterior walls and durawalls", "Roof painting", "Renovation touch-ups"],
    checks: [...STD_CHECKS, "Agree who buys the paint, and how many coats."],
    priceFactors: ["Area to paint", "Paint supplied or not", "Inside or outside"],
  },
  {
    key: "carpenters", plural: "carpenters", singular: "carpenter", slugs: ["carpentry"],
    tasks: ["Built-in cupboards and kitchen units", "Door and window frame repairs", "Furniture repairs", "Roof trusses and ceilings"],
    checks: STD_CHECKS,
    priceFactors: ["Timber and materials", "Custom or repair work", "Size of the job"],
  },
  {
    key: "movers", plural: "movers", singular: "mover", slugs: ["moving", "furniture-delivery", "loading"],
    tasks: ["Moving house or flat", "Moving a few large items", "Loading and offloading trucks", "Office moves"],
    checks: [...STD_CHECKS, "Confirm whether the price includes a truck, or only people to carry."],
    priceFactors: ["Distance", "Number of items and floors", "Truck included or not"],
  },
  {
    key: "builders", plural: "builders", singular: "builder", slugs: ["construction", "masonry"],
    tasks: ["Bricklaying and extensions", "Durawalls and boundary walls", "Foundations and slabs", "Building assistants for a project"],
    checks: [...STD_CHECKS, "Ask for photos of past work and agree payment stages for bigger builds."],
    priceFactors: ["Size of the build", "Materials", "Number of days"],
  },
  {
    key: "welders", plural: "welders", singular: "welder", slugs: ["welding", "fencing"],
    tasks: ["Gates and burglar bars", "Fencing and security bars", "Repairs to metal frames", "Carports"],
    checks: STD_CHECKS,
    priceFactors: ["Steel and materials", "Size and design", "Installation on site"],
  },
  {
    key: "tilers", plural: "tilers", singular: "tiler", slugs: ["tiling"],
    tasks: ["Floor tiling", "Bathroom and kitchen wall tiles", "Re-grouting and repairs", "Paving"],
    checks: [...STD_CHECKS, "Agree who supplies tiles, adhesive and grout."],
    priceFactors: ["Square metres", "Tile type", "Materials supplied"],
  },
  {
    key: "roofers", plural: "roofers", singular: "roofer", slugs: ["roofing", "ceiling"],
    tasks: ["Fixing roof leaks", "Replacing roof sheets", "Gutters", "Ceiling repairs and installation"],
    checks: STD_CHECKS,
    priceFactors: ["Size of the roof", "Materials", "Access and height"],
  },
  {
    key: "mechanics", plural: "mechanics", singular: "mechanic", slugs: ["mechanic", "tyre-service", "roadside"],
    tasks: ["Car service at home", "Diagnosing faults", "Brakes, clutch and suspension", "Tyre changes and roadside help"],
    checks: [...STD_CHECKS, "Ask whether parts are included and which brand."],
    priceFactors: ["Parts needed", "Labour time", "Call-out to your location"],
  },
  {
    key: "car-wash", plural: "mobile car washers", singular: "mobile car washer", slugs: ["car-wash"],
    tasks: ["Car wash at home or work", "Interior valet", "Fleet washing for businesses"],
    checks: STD_CHECKS,
    priceFactors: ["Size of the vehicle", "Inside, outside or both", "Number of vehicles"],
  },
  {
    key: "hairdressers", plural: "hairdressers and barbers", singular: "hairdresser or barber", slugs: ["hair-styling"],
    tasks: ["Haircuts at home", "Braids and locs", "Wash and style", "Hair for weddings and events"],
    checks: STD_CHECKS,
    priceFactors: ["Style and length", "Products or extensions supplied", "Number of people"],
  },
  {
    key: "beauty", plural: "beauticians and makeup artists", singular: "beautician", slugs: ["beauty", "makeup"],
    tasks: ["Nails", "Makeup for events and weddings", "Lashes and brows"],
    checks: STD_CHECKS,
    priceFactors: ["Service type", "Products supplied", "Travel to you"],
  },
  {
    key: "babysitters", plural: "babysitters and nannies", singular: "babysitter", slugs: ["childcare"],
    tasks: ["Evening babysitting", "Day care at home", "After-school care"],
    checks: [...STD_CHECKS, "Meet them before the first job, and agree house rules in writing in the chat."],
    priceFactors: ["Hours", "Number of children", "Regular or once-off"],
  },
  {
    key: "tutors", plural: "tutors", singular: "tutor", slugs: ["tutoring", "language-lessons"],
    tasks: ["Maths and science lessons", "ZIMSEC and Cambridge exam prep", "Language lessons", "Homework help"],
    checks: STD_CHECKS,
    priceFactors: ["Subject and level", "Hours per week", "At home or online"],
  },
  {
    key: "solar-installers", plural: "solar installers", singular: "solar installer", slugs: ["solar"],
    tasks: ["Solar panel installation", "Inverter and battery set-up", "Solar geyser installation", "Fault finding on solar systems"],
    checks: [...STD_CHECKS, "Ask for the full equipment list and warranty details before work starts."],
    priceFactors: ["System size", "Equipment supplied", "Roof access"],
  },
  {
    key: "borehole-pump-repair", plural: "borehole and pump technicians", singular: "borehole technician", slugs: ["borehole"],
    tasks: ["Borehole pump repair", "Pump installation", "Tank and pressure system set-up"],
    checks: STD_CHECKS,
    priceFactors: ["Pump type", "Depth", "Parts needed"],
  },
  {
    key: "appliance-repair", plural: "appliance repairers", singular: "appliance repairer", slugs: ["appliance", "hvac", "generator"],
    tasks: ["Fridge and freezer repair", "Washing machine and stove repair", "Air-con service", "Generator repair"],
    checks: [...STD_CHECKS, "Agree a call-out price for diagnosis before repairs."],
    priceFactors: ["Fault and parts", "Appliance type", "Call-out"],
  },
  {
    key: "pest-control", plural: "pest control services", singular: "pest control service", slugs: ["pest-control"],
    tasks: ["Cockroach and ant treatment", "Rats and mice", "Termites", "Fumigation for homes and offices"],
    checks: STD_CHECKS,
    priceFactors: ["Size of the property", "Type of pest", "Follow-up visits"],
  },
  {
    key: "delivery-drivers", plural: "delivery drivers", singular: "delivery driver", slugs: ["driving", "grocery", "errands"],
    tasks: ["Parcel and document delivery", "Grocery shopping and delivery", "Errands", "Driver for the day"],
    checks: STD_CHECKS,
    priceFactors: ["Distance", "Vehicle type", "Waiting time"],
  },
  {
    key: "laundry", plural: "laundry and ironing helpers", singular: "laundry helper", slugs: ["laundry"],
    tasks: ["Washing and ironing at home", "Weekly laundry", "Bedding and curtains"],
    checks: STD_CHECKS,
    priceFactors: ["Load size", "Ironing included", "Regular or once-off"],
  },
  {
    key: "caterers", plural: "caterers and cooks", singular: "caterer", slugs: ["catering"],
    tasks: ["Catering for parties and funerals", "Cooking at home", "Office lunches"],
    checks: STD_CHECKS,
    priceFactors: ["Number of guests", "Menu", "Ingredients supplied"],
  },
  {
    key: "photographers", plural: "photographers and videographers", singular: "photographer", slugs: ["photography", "videography"],
    tasks: ["Weddings and events", "Graduation and family photos", "Product photos for businesses"],
    checks: [...STD_CHECKS, "Look at their portfolio photos on their profile."],
    priceFactors: ["Hours", "Edited photos or video", "Travel"],
  },
  {
    key: "security-guards", plural: "security guards", singular: "security guard", slugs: ["security", "cctv"],
    tasks: ["Guards for events", "Night guards", "CCTV and alarm installation"],
    checks: STD_CHECKS,
    priceFactors: ["Hours and shifts", "Number of guards", "Equipment"],
  },
  {
    key: "general-labourers", plural: "general labourers", singular: "general labourer", slugs: ["general-labour", "waste-removal", "farm-work"],
    tasks: ["Digging and clearing land", "Rubble and waste removal", "Farm and seasonal work", "Extra hands for a day"],
    checks: STD_CHECKS,
    priceFactors: ["Number of people", "Days of work", "Tools supplied"],
  },
];

export const TOWNS: Town[] = [
  { key: "harare", name: "Harare", province: "Harare", lat: -17.8292, lng: 31.0522, major: true,
    areas: ["Avondale", "Borrowdale", "Mount Pleasant", "Greendale", "Highlands", "Marlborough", "Mabelreign", "Waterfalls", "Hatfield", "Belvedere", "Budiriro", "Glen View", "Highfield", "Kuwadzana", "Mbare", "Warren Park", "Westgate", "Msasa"] },
  { key: "bulawayo", name: "Bulawayo", province: "Bulawayo", lat: -20.1325, lng: 28.6265, major: true,
    areas: ["Suburbs", "Hillside", "Burnside", "Bradfield", "Nkulumane", "Pumula", "Entumbane", "Cowdray Park", "Luveve", "Magwegwe"] },
  { key: "chitungwiza", name: "Chitungwiza", province: "Harare", lat: -18.0127, lng: 31.0756, major: true,
    areas: ["Seke", "Zengeza", "St Mary's", "Makoni", "Unit L", "Unit O"] },
  { key: "mutare", name: "Mutare", province: "Manicaland", lat: -18.9707, lng: 32.6709, major: true,
    areas: ["Dangamvura", "Sakubva", "Chikanga", "Murambi", "Fairbridge Park", "Yeovil"] },
  { key: "gweru", name: "Gweru", province: "Midlands", lat: -19.45, lng: 29.8167, major: true,
    areas: ["Mkoba", "Senga", "Ascot", "Mambo", "Southdowns", "Lundi Park"] },
  { key: "marondera", name: "Marondera", province: "Mashonaland East", lat: -18.1853, lng: 31.5519, major: true,
    areas: ["Rusike", "Dombotombo", "Cherutombo", "Yellow City", "Nyameni", "Paradise Park", "Morningside"] },
  { key: "masvingo", name: "Masvingo", province: "Masvingo", lat: -20.0744, lng: 30.8328, areas: ["Mucheke", "Rujeko", "Runyararo", "Eastvale"] },
  { key: "kwekwe", name: "Kwekwe", province: "Midlands", lat: -18.9281, lng: 29.8149, areas: ["Mbizo", "Amaveni", "Newtown"] },
  { key: "kadoma", name: "Kadoma", province: "Mashonaland West", lat: -18.3328, lng: 29.9153, areas: ["Rimuka", "Waverley", "Westview"] },
  { key: "ruwa", name: "Ruwa", province: "Mashonaland East", lat: -17.8897, lng: 31.2447, areas: ["Ruwa town", "Damofalls", "Zimre Park", "Fairview"] },
  { key: "norton", name: "Norton", province: "Mashonaland West", lat: -17.8833, lng: 30.7, areas: ["Katanga", "Johannesburg", "Galloway"] },
  { key: "bindura", name: "Bindura", province: "Mashonaland Central", lat: -17.3019, lng: 31.3306, areas: ["Chipadze", "Aerodrome", "Chiwaridzo"] },
  { key: "chinhoyi", name: "Chinhoyi", province: "Mashonaland West", lat: -17.3667, lng: 30.2, areas: ["Hunyani", "Gadzema", "Brundish"] },
  { key: "victoria-falls", name: "Victoria Falls", province: "Matabeleland North", lat: -17.9243, lng: 25.8572, areas: ["Chinotimba", "Mkhosana", "Aerodrome"] },
];

export const serviceByKey = (k: string) => SERVICES.find((s) => s.key === k);
export const townByKey = (k: string) => TOWNS.find((t) => t.key === k);

/**
 * Hand-written landing pages that already cover a service + town. The /services page for that pair
 * points to the landing page as canonical, so the two never compete in search results.
 */
export const LANDING_FOR: Record<string, string> = {
  "cleaners/harare": "/hire-a-cleaner-harare",
  "plumbers/harare": "/hire-a-plumber-harare",
  "gardeners/harare": "/hire-a-gardener-harare",
  "handymen/harare": "/hire-a-handyman-harare",
  "electricians/harare": "/hire-an-electrician-harare",
  "cleaners/marondera": "/hire-a-cleaner-marondera",
  "plumbers/marondera": "/hire-a-plumber-marondera",
};

export const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
