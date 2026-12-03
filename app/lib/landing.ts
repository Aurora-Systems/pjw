/**
 * Landing pages (service + city, and finding work) and guides for pocketjobs.co.
 * Rules: no em dashes, no invented prices or statistics, real facts only:
 *  - posting a job is free; clients pay the provider directly in cash when the work is done, no platform fee
 *  - providers pay a 10% commission per job taken, from a prepaid wallet (lib/wallet.ts)
 *  - providers can verify their identity; clients see reviews and ratings
 */

export type Section = { h2: string; body: string[]; list?: string[] };

export type Landing = {
  slug: string;
  kind: "hire" | "work";
  title: string; // < 60 chars
  description: string; // < 155 chars
  h1: string;
  lead: string;
  sections: Section[];
  faqs: { q: string; a: string }[];
  service?: { name: string; type: string; city: string };
  related: { href: string; label: string }[];
};

export type Guide = Omit<Landing, "kind" | "service"> & { date: string; readMinutes: number };

const HOW_HIRE: Section = {
  h2: "How hiring works on PocketJobs",
  body: [
    "Post your job in a minute. It is free. Say what you need, where, and when. Providers near you send offers, you compare their profiles, ratings and reviews, and you chat before you choose.",
    "When the work is done and you are happy, you pay the provider directly in cash. PocketJobs charges you nothing on the job.",
  ],
};

const HOW_WORK: Section = {
  h2: "How earning works on PocketJobs",
  body: [
    "Sign up, choose the services you offer and verify your ID. New sign-ups are checked before they can send offers, and verifying your ID earns the Verified badge that clients look for. You browse jobs posted near you and send offers on the ones you want.",
    "Clients pay you directly in cash when the job is done. When you take a job, PocketJobs deducts a 10% commission from your prepaid wallet. You top up the wallet before you bid, so there are no surprise deductions from your cash.",
  ],
};

const harareAreas = "Avondale, Borrowdale, Mount Pleasant, Greendale, Highlands, Mabelreign, Waterfalls, Hatfield, Budiriro, Glen View and Kuwadzana";
const maronderaAreas = "Rusike, Dombotombo, Cherutombo, Yellow City, Nyameni, Paradise Park and Morningside";

export const landings: Landing[] = [
  {
    slug: "hire-a-cleaner-harare",
    kind: "hire",
    title: "Hire a Cleaner in Harare | PocketJobs",
    description: "Find verified house and office cleaners in Harare. Post your job free, compare offers and reviews, and pay in cash when the work is done.",
    h1: "Hire a trusted cleaner in Harare",
    lead: "Whether it is a weekly house clean in Avondale, a deep clean before you move out of a flat in Mount Pleasant, or an office in town that needs tidying before Monday, PocketJobs connects you with cleaners who live near you.",
    service: { name: "House and office cleaning in Harare", type: "Cleaning", city: "Harare" },
    sections: [
      {
        h2: "What Harare cleaners on PocketJobs do",
        body: ["Most cleaning jobs in Harare fall into a few types. Say which one you need when you post, so the right people send offers:"],
        list: [
          "Regular house cleaning: floors, bathrooms, kitchen and dusting, once or twice a week.",
          "Deep cleans: before or after a tenant moves, after building work, or before a family event.",
          "Office and shop cleaning: early mornings or after closing time.",
          "Laundry and ironing, which you can add to the same job or post as its own.",
        ],
      },
      {
        h2: "How to choose the right cleaner",
        body: [
          "Read the reviews other Harare clients left, check whether the cleaner has verified their identity, and chat before you hire. Agree on what is included, how long it should take and whether you or the cleaner brings the products.",
          "For a first job, book a single clean. If it goes well, you can hire the same person again straight from their profile.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Areas we cover in Harare",
        body: [`Cleaners on PocketJobs work all over the city, including ${harareAreas}, plus the CBD. Because offers come from people near you, travel is shorter and they arrive on time more often.`],
      },
    ],
    faqs: [
      { q: "How do I hire a cleaner in Harare?", a: "Post a free cleaning job on PocketJobs with your area and the day you need. Cleaners near you send offers. Compare reviews, chat, and choose one. You pay them in cash when the work is done." },
      { q: "Are PocketJobs cleaners vetted?", a: "Providers can verify their ID to earn the Verified badge, and every job leaves a rating and review, so you can see how a cleaner has worked for other people before you hire." },
      { q: "Do I pay PocketJobs a fee?", a: "No. Posting a job is free and you pay the cleaner directly. PocketJobs charges clients nothing on the job." },
    ],
    related: [
      { href: "/blog/hiring-a-house-cleaner-checklist", label: "Checklist: hiring a house cleaner in Zimbabwe" },
      { href: "/hire-a-cleaner-marondera", label: "Hire a cleaner in Marondera" },
      { href: "/hire-a-handyman-harare", label: "Hire a handyman in Harare" },
    ],
  },
  {
    slug: "hire-a-plumber-harare",
    kind: "hire",
    title: "Hire a Plumber in Harare | PocketJobs",
    description: "Burst pipe, blocked drain or a new tank? Find verified plumbers near you in Harare on PocketJobs. Post free, compare offers, pay in cash.",
    h1: "Hire a reliable plumber in Harare",
    lead: "In Harare a plumbing job is rarely just a dripping tap. Water cuts mean tanks, booster pumps and borehole connections, and old pipes in older suburbs give way when you least expect it. PocketJobs helps you find a plumber nearby, fast.",
    service: { name: "Plumbing in Harare", type: "Plumbing", city: "Harare" },
    sections: [
      {
        h2: "Plumbing jobs Harare homes need most",
        body: ["Post the exact problem and add a photo. It helps plumbers send accurate offers:"],
        list: [
          "Burst or leaking pipes, and leaking geysers.",
          "Blocked drains, toilets and sinks.",
          "Water tank installation and stands, so you have water during cuts.",
          "Booster pumps and connections to a borehole.",
          "New bathrooms and kitchen fittings during renovations.",
        ],
      },
      {
        h2: "Questions to ask before you hire",
        body: [
          "Ask whether the price includes parts or only labour, how long the job will take, and whether they will test for leaks before they leave. For bigger jobs, ask to see photos of similar work in their profile.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Plumbers across Harare",
        body: [`You can find plumbers in ${harareAreas}. For a burst pipe, post the job as soon as you shut off the main valve. Offers from nearby plumbers usually arrive first.`],
      },
    ],
    faqs: [
      { q: "How do I find a plumber near me in Harare?", a: "Post a plumbing job on PocketJobs with your suburb and a photo of the problem. Plumbers close to you send offers, and you choose based on reviews and price." },
      { q: "Can a PocketJobs plumber install a water tank or booster pump?", a: "Yes. Many plumbers on PocketJobs install tanks, stands and booster pumps. Say so in your job post so the right people respond." },
      { q: "How do I pay the plumber?", a: "You pay the plumber directly in cash when the work is done. PocketJobs charges you nothing." },
    ],
    related: [
      { href: "/blog/how-to-find-a-reliable-plumber-in-harare", label: "How to find a reliable plumber in Harare" },
      { href: "/hire-a-plumber-marondera", label: "Hire a plumber in Marondera" },
      { href: "/hire-an-electrician-harare", label: "Hire an electrician in Harare" },
    ],
  },
  {
    slug: "hire-a-gardener-harare",
    kind: "hire",
    title: "Hire a Gardener in Harare | PocketJobs",
    description: "Find gardeners in Harare for lawns, hedges, yard clean-ups and planting. Post your job free on PocketJobs and pay in cash when it is done.",
    h1: "Hire a gardener in Harare",
    lead: "Harare gardens grow fast once the rains arrive. Lawns need cutting every week, hedges get away from you, and storm debris piles up. A good gardener nearby keeps it all under control without you giving up your weekend.",
    service: { name: "Gardening in Harare", type: "Gardening", city: "Harare" },
    sections: [
      {
        h2: "Garden work you can post",
        body: ["Gardeners on PocketJobs take on one-off jobs and regular work:"],
        list: [
          "Weekly or fortnightly lawn cutting and edging.",
          "Hedge trimming and pruning.",
          "Yard clean-ups and waste removal after storms or building work.",
          "Planting, vegetable gardens and preparing beds before the rains.",
          "Landscaping and paving for bigger projects.",
        ],
      },
      {
        h2: "Plan around the seasons",
        body: [
          "Book clean-ups and bed preparation before the rainy season starts, and regular lawn cutting once it does. In the dry months, ask about watering schedules that work with water cuts.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Gardeners in your part of Harare",
        body: [`PocketJobs gardeners work in ${harareAreas}. If you like someone's work, hire them again from their profile and keep a regular day.`],
      },
    ],
    faqs: [
      { q: "Can I hire a gardener for one day only?", a: "Yes. Post a one-off job, such as a yard clean-up, and choose from the offers. You can also hire the same gardener regularly later." },
      { q: "Do gardeners bring their own tools?", a: "Some do and some use yours. Agree on it in the chat before you hire, especially for lawnmowers and hedge trimmers." },
      { q: "How much does PocketJobs charge me?", a: "Nothing. Posting is free and you pay the gardener directly in cash when the work is done." },
    ],
    related: [
      { href: "/hire-a-handyman-harare", label: "Hire a handyman in Harare" },
      { href: "/odd-jobs-zimbabwe", label: "Odd jobs in Zimbabwe" },
    ],
  },
  {
    slug: "hire-a-handyman-harare",
    kind: "hire",
    title: "Hire a Handyman in Harare | PocketJobs",
    description: "Small repairs, fitting, painting and assembly in Harare. Find a verified handyman near you on PocketJobs. Post free and pay in cash.",
    h1: "Hire a handyman in Harare",
    lead: "The list of small jobs around the house never ends: a door that sticks, a shelf that needs hanging, a gate hinge, a wall that needs paint. One good handyman can clear the whole list in an afternoon.",
    service: { name: "Handyman services in Harare", type: "General Handyman", city: "Harare" },
    sections: [
      {
        h2: "Jobs a handyman can take care of",
        body: ["Put several small jobs into one post. It is often cheaper than hiring a specialist for each one:"],
        list: [
          "Hanging shelves, curtain rails, mirrors and TVs.",
          "Fixing doors, locks, cupboards and gate hinges.",
          "Painting a room or touching up walls.",
          "Assembling furniture.",
          "Small tiling, ceiling and fence repairs.",
        ],
      },
      {
        h2: "When you need a specialist instead",
        body: [
          "For new wiring, a geyser, or anything on the roof, hire a specialist. PocketJobs also has electricians, plumbers, roofers, welders and solar installers.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Handymen near you",
        body: [`Handymen on PocketJobs work in ${harareAreas}. Add photos to your post so they can see the job before they quote.`],
      },
    ],
    faqs: [
      { q: "Can I post several small repairs in one job?", a: "Yes. List everything in one post with photos. Handymen will quote for the whole list." },
      { q: "Is a PocketJobs handyman insured?", a: "PocketJobs does not insure providers. Check reviews, verification and agree on the work in the chat before you hire." },
      { q: "How do I pay?", a: "Pay the handyman directly in cash when the work is done. PocketJobs charges clients nothing." },
    ],
    related: [
      { href: "/hire-an-electrician-harare", label: "Hire an electrician in Harare" },
      { href: "/hire-a-plumber-harare", label: "Hire a plumber in Harare" },
      { href: "/taskrabbit-alternative-zimbabwe", label: "A TaskRabbit alternative for Zimbabwe" },
    ],
  },
  {
    slug: "hire-an-electrician-harare",
    kind: "hire",
    title: "Hire an Electrician in Harare | PocketJobs",
    description: "Find electricians in Harare for faults, wiring, inverters and solar backup. Post your job free on PocketJobs, compare offers, pay in cash.",
    h1: "Hire an electrician in Harare",
    lead: "Between load-shedding, inverters, solar panels and old wiring, Harare homes keep electricians busy. Find one near you who has done the job before, and read what other clients say first.",
    service: { name: "Electrical work in Harare", type: "Electrical", city: "Harare" },
    sections: [
      {
        h2: "Electrical jobs people post",
        body: ["Be specific so the right electrician responds:"],
        list: [
          "Faults: tripping breakers, sockets with no power, burnt switches.",
          "Inverter and battery backup installation for load-shedding.",
          "Solar panel installation and maintenance (also listed as its own service).",
          "New wiring, plugs and lights during renovations.",
          "Generator repair and changeover switches.",
        ],
      },
      {
        h2: "Safety first",
        body: [
          "Electrical work can kill. Never let anyone work on your wiring with the power on, and for new installations ask about their experience with the same kind of job. Look for verified providers with reviews for similar work.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Electricians around Harare",
        body: [`Electricians on PocketJobs cover ${harareAreas}. For solar and inverter jobs, include your average power use if you know it.`],
      },
    ],
    faqs: [
      { q: "Can I find someone to install an inverter or solar system?", a: "Yes. Post an inverter or solar job on PocketJobs. Electricians and solar installers near you will send offers." },
      { q: "What if the fault comes back?", a: "Agree in the chat what happens if the same fault returns. Leave an honest review afterwards so other clients know." },
      { q: "Is posting the job free?", a: "Yes. Posting is free and you pay the electrician directly when the work is done." },
    ],
    related: [
      { href: "/hire-a-handyman-harare", label: "Hire a handyman in Harare" },
      { href: "/blog/stay-safe-hiring-someone-online", label: "How to stay safe hiring someone online" },
    ],
  },
  {
    slug: "hire-a-cleaner-marondera",
    kind: "hire",
    title: "Hire a Cleaner in Marondera | PocketJobs",
    description: "Find house cleaners in Marondera, from Rusike to Paradise Park. Post your job free on PocketJobs, compare offers and pay in cash.",
    h1: "Hire a house cleaner in Marondera",
    lead: "PocketJobs was started in Marondera, so this is home turf. Whether you need help in a family house in Paradise Park or a quick clean of a rented room in Dombotombo, local cleaners are a few minutes away.",
    service: { name: "House cleaning in Marondera", type: "Cleaning", city: "Marondera" },
    sections: [
      {
        h2: "Cleaning help in Marondera",
        body: ["Common cleaning jobs posted in Marondera:"],
        list: [
          "Weekly house cleaning and laundry.",
          "Move-in and move-out cleans for rentals.",
          "Cleaning before a funeral gathering, wedding or family visit.",
          "Small shops and offices along the main road.",
        ],
      },
      {
        h2: "Local, so they turn up",
        body: [
          `Cleaners come from areas like ${maronderaAreas}, so they do not need to cross town for your job. That makes early starts and same-week bookings realistic.`,
        ],
      },
      HOW_HIRE,
    ],
    faqs: [
      { q: "Is PocketJobs available in Marondera?", a: "Yes. PocketJobs was founded in Marondera and has providers across the town, including Rusike, Dombotombo, Cherutombo and Paradise Park." },
      { q: "Can I hire someone for a single day before a family event?", a: "Yes. Post a one-off cleaning job with the date and choose from the offers you receive." },
      { q: "What does it cost to use PocketJobs?", a: "Posting a job is free and you pay the cleaner directly in cash when the work is done." },
    ],
    related: [
      { href: "/hire-a-plumber-marondera", label: "Hire a plumber in Marondera" },
      { href: "/jobs-in-marondera", label: "Find work in Marondera" },
    ],
  },
  {
    slug: "hire-a-plumber-marondera",
    kind: "hire",
    title: "Hire a Plumber in Marondera | PocketJobs",
    description: "Leaks, blocked drains, tanks and borehole pumps in Marondera. Find local plumbers on PocketJobs. Post free, pay in cash when it is done.",
    h1: "Hire a plumber in Marondera",
    lead: "Many Marondera homes rely on tanks and boreholes, so a broken pump or a leaking pipe is urgent. PocketJobs puts you in touch with plumbers who live in town and can come quickly.",
    service: { name: "Plumbing in Marondera", type: "Plumbing", city: "Marondera" },
    sections: [
      {
        h2: "Plumbing work posted in Marondera",
        body: ["Add your area and a photo. These are the most common jobs:"],
        list: [
          "Leaking pipes, taps and geysers.",
          "Blocked toilets and drains.",
          "Borehole pump faults and water pump repairs (also listed as Borehole & Water Pumps).",
          "Installing tanks and stands.",
        ],
      },
      {
        h2: "Before the plumber arrives",
        body: [
          "Shut off the main valve or the pump if water is running. Clear access to the pipe or the tank, and note when the problem started. It helps the plumber find the cause faster.",
        ],
      },
      HOW_HIRE,
      {
        h2: "Plumbers across Marondera",
        body: [`Plumbers on PocketJobs work in ${maronderaAreas} and nearby farms.`],
      },
    ],
    faqs: [
      { q: "Can a plumber fix my borehole pump in Marondera?", a: "Post the job under plumbing or borehole and water pumps. Providers who repair pumps near you will send offers." },
      { q: "How fast can a plumber come?", a: "It depends on who is free, but offers from nearby plumbers usually come in first. Say in your post if it is urgent." },
      { q: "Do I pay through the app?", a: "No. You pay the plumber directly in cash when the work is done, with no fee to PocketJobs." },
    ],
    related: [
      { href: "/hire-a-cleaner-marondera", label: "Hire a cleaner in Marondera" },
      { href: "/hire-a-plumber-harare", label: "Hire a plumber in Harare" },
    ],
  },
  {
    slug: "jobs-in-harare",
    kind: "work",
    title: "Jobs in Harare: Find Paid Work Near You | PocketJobs",
    description: "Find paid jobs in Harare: cleaning, gardening, plumbing, deliveries and more. Browse work near you on PocketJobs. Free to sign up.",
    h1: "Find jobs in Harare near you",
    lead: "Real paid work, posted by real people in Harare who need something done this week. If you have a skill, PocketJobs puts the jobs on your phone, close to where you live.",
    sections: [
      {
        h2: "The kind of work posted in Harare",
        body: ["Clients post jobs across more than 60 services. Popular ones in Harare include:"],
        list: [
          "Cleaning, laundry and ironing.",
          "Gardening, yard clean-ups and landscaping.",
          "Plumbing, electrical work, painting and tiling.",
          "Moving, loading and furniture delivery.",
          "Tutoring, CV writing, graphic design and photography.",
          "Hair, makeup and nails, catering and event setup.",
        ],
      },
      HOW_WORK,
      {
        h2: "Tips to win more jobs",
        body: [
          "Complete your profile with a clear photo and real photos of your work. Verify your identity. Reply quickly, because clients often hire one of the first good offers. After each job, ask the client to leave a review.",
        ],
      },
    ],
    faqs: [
      { q: "How do I find work in Harare on PocketJobs?", a: "Download the PocketJobs app, sign up as a provider, choose your services and verify your identity. Then browse jobs near you and send offers." },
      { q: "Is it free to join PocketJobs as a worker?", a: "Signing up is free. When you take a job, PocketJobs deducts a 10% commission from your prepaid wallet." },
      { q: "How do I get paid?", a: "The client pays you directly in cash when the job is done." },
    ],
    related: [
      { href: "/part-time-jobs-harare", label: "Part-time jobs in Harare" },
      { href: "/gig-work-zimbabwe", label: "Gig work in Zimbabwe" },
      { href: "/blog/side-hustles-in-zimbabwe", label: "Side hustles in Zimbabwe you can start this week" },
    ],
  },
  {
    slug: "jobs-in-zimbabwe",
    kind: "work",
    title: "Jobs in Zimbabwe: Local Paid Work Near You | PocketJobs",
    description: "Find paid jobs in Zimbabwe near you: cleaning, gardening, building, deliveries, beauty and more in Harare, Bulawayo and every town. Free to sign up.",
    h1: "Jobs in Zimbabwe, near you",
    lead: "PocketJobs is where people across Zimbabwe post the work they need done, from a garden clean-up in Borrowdale to a plumbing job in Bulawayo. If you have a skill, you can find paid jobs close to home and get paid in cash when the work is done.",
    sections: [
      {
        h2: "What kind of jobs are posted",
        body: ["Clients post jobs across 70 kinds of work. Some of the most common:"],
        list: [
          "Cleaning, laundry and ironing.",
          "Gardening, landscaping and general labour.",
          "Plumbing, electrical, painting, tiling, building and welding.",
          "Moving, loading, deliveries and errands.",
          "Hair, makeup, nails, catering, photography and events.",
          "Tutoring, CV writing, design and other skilled work.",
        ],
      },
      {
        h2: "Where the work is",
        body: [
          "Jobs are posted in Harare, Bulawayo, Chitungwiza, Mutare, Gweru, Marondera, Masvingo, Kwekwe, Kadoma, Ruwa, Norton, Bindura, Chinhoyi and Victoria Falls. The app shows you jobs nearest to you first, with how far away each one is.",
        ],
      },
      HOW_WORK,
    ],
    faqs: [
      { q: "How do I find a job in Zimbabwe on PocketJobs?", a: "Download the PocketJobs app, sign up as a worker, choose the services you offer and verify your ID. You then see jobs posted near you and send offers with your price." },
      { q: "Do I need experience or qualifications?", a: "Not for most jobs. Clients choose workers by their reviews, photos of past work and price. Some skilled jobs, like electrical work, call for experience." },
      { q: "Is PocketJobs free for workers?", a: "Signing up is free. When you win a job, PocketJobs takes a 10% commission from your prepaid wallet." },
      { q: "How do I get paid?", a: "The client pays you directly in cash when the job is done." },
    ],
    related: [
      { href: "/jobs-in-harare", label: "Jobs in Harare" },
      { href: "/jobs-in-marondera", label: "Jobs in Marondera" },
      { href: "/gig-work-zimbabwe", label: "Gig work in Zimbabwe" },
      { href: "/odd-jobs-zimbabwe", label: "Odd jobs in Zimbabwe" },
    ],
  },
  {
    slug: "jobs-in-marondera",
    kind: "work",
    title: "Jobs in Marondera: Local Paid Work | PocketJobs",
    description: "Find paid work in Marondera close to home: cleaning, gardening, farm work, repairs and more. Join PocketJobs free and browse local jobs.",
    h1: "Find jobs in Marondera",
    lead: "PocketJobs began in Marondera because good people here were struggling to find work, while households struggled to find help. Now both sides find each other on one app.",
    sections: [
      {
        h2: "Work posted in and around Marondera",
        body: ["Marondera jobs mix town and farm work:"],
        list: [
          "House cleaning, laundry and childcare.",
          "Gardening and seasonal farm work.",
          "Borehole, pump and plumbing repairs.",
          "Building, bricklaying and general labour.",
          "Deliveries, errands and grocery shopping.",
        ],
      },
      HOW_WORK,
      {
        h2: "Stand out in a smaller town",
        body: [
          "In Marondera, word travels. Good reviews on PocketJobs work like a reference that every new client can read. Show up on time, agree the price before you start, and ask happy clients to rate you.",
        ],
      },
    ],
    faqs: [
      { q: "Are there jobs for people in Marondera on PocketJobs?", a: "Yes. PocketJobs was founded in Marondera and clients there post cleaning, gardening, repair, farm and delivery work." },
      { q: "What does it cost me to work through PocketJobs?", a: "Joining is free. PocketJobs takes a 10% commission per job you take, from your prepaid wallet." },
      { q: "Do I need a smartphone?", a: "Yes. You use the PocketJobs app on Android or iPhone to browse jobs and send offers." },
    ],
    related: [
      { href: "/jobs-in-harare", label: "Jobs in Harare" },
      { href: "/odd-jobs-zimbabwe", label: "Odd jobs in Zimbabwe" },
    ],
  },
  {
    slug: "odd-jobs-zimbabwe",
    kind: "work",
    title: "Odd Jobs in Zimbabwe: Earn Cash Near You | PocketJobs",
    description: "Find odd jobs in Zimbabwe: moving, loading, yard work, errands and repairs. Browse jobs near you on PocketJobs. Free to join.",
    h1: "Odd jobs in Zimbabwe, close to home",
    lead: "Not every job needs a qualification. Somebody needs a truck offloaded, a yard cleared, groceries collected or furniture carried up three floors. On PocketJobs those small jobs turn into real cash.",
    sections: [
      {
        h2: "Odd jobs people post",
        body: ["These need willing hands more than a certificate:"],
        list: [
          "Loading and offloading trucks.",
          "Moving house and carrying furniture.",
          "Yard clean-ups and waste removal.",
          "Errands and grocery shopping.",
          "Car washing at the client's home.",
          "General labour on building sites.",
        ],
      },
      HOW_WORK,
      {
        h2: "Build up from odd jobs",
        body: [
          "Many providers start with odd jobs, build reviews, and then add skilled services like painting, tiling or welding as they learn. Your profile and ratings stay with you.",
        ],
      },
    ],
    faqs: [
      { q: "Can I find odd jobs in Zimbabwe without experience?", a: "Yes. Jobs like loading, moving, errands and yard work need willing hands. Reviews from your first jobs help you win more." },
      { q: "How much does PocketJobs take?", a: "A 10% commission per job, deducted from your prepaid wallet. Clients pay you the full agreed price in cash." },
      { q: "Where are the jobs?", a: "Across Zimbabwe, with the most activity in Harare and Marondera. You see jobs posted near you." },
    ],
    related: [
      { href: "/gig-work-zimbabwe", label: "Gig work in Zimbabwe" },
      { href: "/blog/side-hustles-in-zimbabwe", label: "Side hustles in Zimbabwe" },
    ],
  },
  {
    slug: "part-time-jobs-harare",
    kind: "work",
    title: "Part-Time Jobs in Harare That Fit Your Week | PocketJobs",
    description: "Looking for part-time jobs in Harare? Pick the jobs and hours that suit you on PocketJobs: cleaning, tutoring, deliveries and more.",
    h1: "Part-time jobs in Harare that fit around your life",
    lead: "Students between lectures, parents during school hours, workers after five. On PocketJobs you choose which jobs to offer on, so you work the hours that suit you.",
    sections: [
      {
        h2: "Part-time work that suits short hours",
        body: ["Jobs that fit into a few hours:"],
        list: [
          "Tutoring after school.",
          "Weekend cleaning, laundry and ironing.",
          "Deliveries, errands and grocery runs.",
          "Babysitting in the evenings.",
          "Event setup, catering and MC work on weekends.",
          "Graphic design, CV writing and video editing from home.",
        ],
      },
      HOW_WORK,
      {
        h2: "Set yourself up for repeat work",
        body: [
          "Clients who like your work can hire you again straight from your profile. A few regular clients can turn part-time jobs into steady income.",
        ],
      },
    ],
    faqs: [
      { q: "Can students find part-time work on PocketJobs?", a: "Yes. Tutoring, deliveries, design and weekend jobs are popular with students in Harare. You choose which jobs to offer on." },
      { q: "Do I have to work fixed hours?", a: "No. You decide which jobs to send offers on, so you control your hours." },
      { q: "What does PocketJobs charge workers?", a: "Joining is free. A 10% commission is deducted from your prepaid wallet for each job you take." },
    ],
    related: [
      { href: "/jobs-in-harare", label: "All jobs in Harare" },
      { href: "/blog/side-hustles-in-zimbabwe", label: "Side hustles in Zimbabwe" },
    ],
  },
  {
    slug: "gig-work-zimbabwe",
    kind: "work",
    title: "Gig Work in Zimbabwe: Get Paid for Your Skills | PocketJobs",
    description: "PocketJobs is Zimbabwe's local gig marketplace. Find jobs near you, send offers and get paid in cash. Over 60 services. Free to join.",
    h1: "Gig work in Zimbabwe, built for how we really work",
    lead: "Gig apps from overseas assume card payments and big cities. PocketJobs was built in Zimbabwe for Zimbabwe: cash on completion, local jobs near you, and services people here actually need, from borehole repairs to solar installs.",
    sections: [
      {
        h2: "More than 60 services",
        body: ["Home repairs, cleaning, beauty, events, tutoring, deliveries, design, farm work and more. A few that are special to Zimbabwe:"],
        list: [
          "Borehole and water pump repairs.",
          "Solar installation and maintenance.",
          "Generator repair.",
          "Seasonal farm work.",
          "Tent and sound system hire for events.",
        ],
      },
      HOW_WORK,
    ],
    faqs: [
      { q: "What is PocketJobs?", a: "PocketJobs is a hyper-local gig and service marketplace in Zimbabwe, founded on 15 November 2025 by Amen Ndoro. Clients post jobs for free and local providers send offers." },
      { q: "How do I get paid for gig work in Zimbabwe on PocketJobs?", a: "Clients pay you directly in cash when the work is done. PocketJobs takes a 10% commission per job from your prepaid wallet." },
      { q: "Is PocketJobs on Android and iPhone?", a: "Yes. Download PocketJobs from Google Play or the App Store." },
    ],
    related: [
      { href: "/odd-jobs-zimbabwe", label: "Odd jobs in Zimbabwe" },
      { href: "/taskrabbit-alternative-zimbabwe", label: "A TaskRabbit alternative for Zimbabwe" },
    ],
  },
  {
    slug: "taskrabbit-alternative-zimbabwe",
    kind: "hire",
    title: "TaskRabbit and Airtasker Alternative in Zimbabwe",
    description: "TaskRabbit and Airtasker do not operate in Zimbabwe. PocketJobs does: post a job free, get local offers and pay in cash. Built in Zimbabwe.",
    h1: "The TaskRabbit and Airtasker alternative for Zimbabwe",
    lead: "If you have used TaskRabbit or Airtasker abroad, you know how easy it is to get a job done by someone local. Those apps do not serve Zimbabwe. PocketJobs does, and it was designed around how things work here.",
    service: { name: "Local task marketplace in Zimbabwe", type: "Task marketplace", city: "Harare" },
    sections: [
      {
        h2: "What is the same",
        body: ["The idea is familiar: post a task, get offers from local people, read reviews, chat and choose. Then the job gets done."],
      },
      {
        h2: "What is different",
        body: ["PocketJobs is built for Zimbabwe:"],
        list: [
          "Pay the provider in cash when the work is done. No card needed.",
          "Posting is free, and clients pay no platform fee.",
          "Local services like borehole repairs, solar installs and generator fixes.",
          "Built and run by a Zimbabwean team, founded in Marondera by Amen Ndoro.",
        ],
      },
      HOW_HIRE,
    ],
    faqs: [
      { q: "Is TaskRabbit available in Zimbabwe?", a: "No. TaskRabbit and Airtasker do not operate in Zimbabwe. PocketJobs is a local alternative that works the same way, with cash payment." },
      { q: "Who owns PocketJobs?", a: "PocketJobs was founded on 15 November 2025 by Amen Ndoro, a software developer and entrepreneur from Marondera, Zimbabwe." },
      { q: "Which cities does PocketJobs cover?", a: "PocketJobs works across Zimbabwe, with the most providers in Harare and Marondera." },
    ],
    related: [
      { href: "/hire-a-handyman-harare", label: "Hire a handyman in Harare" },
      { href: "/founder", label: "About our founder, Amen Ndoro" },
    ],
  },
];

export const guides: Guide[] = [
  {
    slug: "how-to-find-a-reliable-plumber-in-harare",
    date: "2026-11-30",
    readMinutes: 5,
    title: "How to Find a Reliable Plumber in Harare",
    description: "A practical guide to finding a plumber in Harare you can trust: what to ask, red flags, and how to avoid paying twice for the same leak.",
    h1: "How to find a reliable plumber in Harare",
    lead: "Most bad plumbing experiences in Harare come down to three things: no clear price, cheap parts, and nobody to call when the leak comes back. Here is how to avoid all three.",
    sections: [
      { h2: "1. Describe the problem properly", body: ["Take a photo or a short video, note when it started, and say whether the water is from the council, a tank or a borehole. A clear post gets clearer quotes."] },
      { h2: "2. Ask for the price split into parts and labour", body: ["A reliable plumber will tell you what parts they need and what the labour costs. If you buy the parts yourself, ask them for the exact item, because a cheap fitting is the most common reason a leak comes back."] },
      { h2: "3. Check their track record", body: ["Look at reviews from other Harare clients, especially for the same kind of job. A plumber who does great geyser work may not be the right choice for a borehole pump."] },
      { h2: "4. Agree what happens if it leaks again", body: ["Before work starts, agree on whether they will come back if the same problem returns within a few weeks. Write it in the chat so you both have a record."] },
      { h2: "5. Watch out for these red flags", body: ["Be careful if someone:"], list: ["Wants full payment before they start.", "Will not tell you what parts they are using.", "Has no reviews and will not show you past work.", "Pushes you to replace everything when you asked about one leak."] },
      { h2: "Find a plumber on PocketJobs", body: ["Post your job free on PocketJobs, compare offers from plumbers near you, read their reviews and pay in cash when the work is done."] },
    ],
    faqs: [],
    related: [{ href: "/hire-a-plumber-harare", label: "Hire a plumber in Harare" }],
  },
  {
    slug: "side-hustles-in-zimbabwe",
    date: "2026-11-30",
    readMinutes: 6,
    title: "Side Hustles in Zimbabwe You Can Start This Week",
    description: "Side hustles in Zimbabwe that need little or no money to start: cleaning, tutoring, deliveries and repairs, plus how to get your first client.",
    h1: "Side hustles in Zimbabwe you can start this week",
    lead: "You do not need capital to start earning extra money. You need a skill, a phone and a way for people nearby to find you. These side hustles are in demand in Zimbabwe right now.",
    sections: [
      { h2: "Hustles that need almost nothing to start", body: ["You can begin with what you already have:"], list: ["Cleaning, laundry and ironing.", "Errands, grocery runs and deliveries.", "Yard clean-ups and gardening.", "Loading, offloading and helping people move."] },
      { h2: "Hustles that use a skill you already have", body: ["If you studied or trained in something, it is worth money:"], list: ["Tutoring school subjects or a language.", "CV writing and career coaching.", "Graphic design, photography and video editing.", "Hair, makeup and nails.", "Painting, tiling and small repairs."] },
      { h2: "Hustles that pay because of load-shedding and water cuts", body: ["Zimbabwe's power and water problems create steady work for people who can fix them: inverter and solar installation, generator repairs, borehole pumps and water tanks."] },
      { h2: "How to get your first client", body: ["Tell people what you do, show photos of your work, and make it easy to book you. A profile on PocketJobs puts you in front of clients near you, where they post the jobs you can do. Joining is free; PocketJobs takes a 10% commission from your prepaid wallet only when you take a job."] },
    ],
    faqs: [],
    related: [{ href: "/odd-jobs-zimbabwe", label: "Odd jobs in Zimbabwe" }, { href: "/jobs-in-harare", label: "Jobs in Harare" }],
  },
  {
    slug: "hiring-a-house-cleaner-checklist",
    date: "2026-11-30",
    readMinutes: 4,
    title: "Hiring a House Cleaner in Zimbabwe: A Checklist",
    description: "A simple checklist for hiring a house cleaner in Zimbabwe: what to agree on, what to check, and how to build a good working relationship.",
    h1: "Hiring a house cleaner in Zimbabwe: a simple checklist",
    lead: "A good cleaner is worth keeping for years. Most problems come from things nobody agreed on at the start. Use this checklist before the first visit.",
    sections: [
      { h2: "Before you hire", body: ["Check these first:"], list: ["Read reviews from other clients and check whether their identity is verified.", "Chat or call before you agree, so you get a feel for the person.", "Book one trial clean before you commit to regular days."] },
      { h2: "Agree on these on day one", body: ["Write them in the chat so you both have them:"], list: ["Which rooms and tasks are included, and which are not.", "How many hours, and what time they arrive.", "Who brings the cleaning products.", "The price and when you pay."] },
      { h2: "Keep it fair and safe", body: ["Lock away valuables and cash, as you would with any visitor. Pay on time, give feedback kindly, and leave an honest review. Good cleaners remember good clients."] },
      { h2: "Find a cleaner near you", body: ["Post a free cleaning job on PocketJobs and choose from cleaners in your area."] },
    ],
    faqs: [],
    related: [{ href: "/hire-a-cleaner-harare", label: "Hire a cleaner in Harare" }, { href: "/hire-a-cleaner-marondera", label: "Hire a cleaner in Marondera" }],
  },
  {
    slug: "stay-safe-hiring-someone-online",
    date: "2026-11-30",
    readMinutes: 4,
    title: "How to Stay Safe Hiring Someone Online in Zimbabwe",
    description: "Hiring a stranger online? Simple safety steps for Zimbabwe: check reviews, keep chats in the app, pay after the work and protect your home.",
    h1: "How to stay safe hiring someone online in Zimbabwe",
    lead: "Most people you hire online are honest and want good reviews. A few simple habits protect you from the rare one who is not.",
    sections: [
      { h2: "Check before they arrive", body: ["Read their reviews, look for identity verification, and check that the profile photo matches the person who turns up."] },
      { h2: "Keep the conversation in the app", body: ["Agree on the job, price and time in the PocketJobs chat. If something goes wrong, there is a record of what was agreed."] },
      { h2: "Pay when the work is done", body: ["On PocketJobs you pay the provider in cash when the work is finished and you are happy. Be very careful of anyone who asks for full payment before they start or for money to be sent by mobile money to secure a booking."] },
      { h2: "Protect your home", body: ["Have someone else at home for a first visit if you can, keep valuables out of sight, and trust your instincts. If something feels wrong, you do not have to continue."] },
      { h2: "Report problems", body: ["If a provider behaves badly, report them to PocketJobs support and leave an honest review to protect the next client."] },
    ],
    faqs: [],
    related: [{ href: "/hire-a-handyman-harare", label: "Hire a handyman in Harare" }, { href: "/hire-an-electrician-harare", label: "Hire an electrician in Harare" }],
  },
  {
    slug: "get-more-jobs-as-a-provider",
    date: "2026-11-30",
    readMinutes: 5,
    title: "How to Get More Jobs as a Provider on PocketJobs",
    description: "Practical tips for cleaners, plumbers, gardeners and handymen in Zimbabwe to win more jobs on PocketJobs: profile, photos, speed and reviews.",
    h1: "How to get more jobs as a provider on PocketJobs",
    lead: "Two providers with the same skills can have very different months. The difference is usually the profile, the speed of the reply and the reviews. Here is how to get ahead.",
    sections: [
      { h2: "Make your profile do the selling", body: ["Use a clear, friendly photo of your face. List exactly what you do, and add photos of real jobs you finished. Clients trust what they can see."] },
      { h2: "Verify your identity", body: ["Verified providers stand out. Clients who are letting someone into their home look for that badge first."] },
      { h2: "Reply fast and be specific", body: ["Clients often choose one of the first good offers. Check new jobs often, reply quickly, and say how you would do the job and how long it will take."] },
      { h2: "Earn reviews on every job", body: ["Arrive on time, stick to the agreed price, clean up after yourself, and ask the client to leave a review. Each good review makes the next job easier to win."] },
      { h2: "Keep your wallet topped up", body: ["PocketJobs takes a 10% commission from your prepaid wallet when you take a job. Keep a balance so you never miss a good job while you top up."] },
    ],
    faqs: [],
    related: [{ href: "/jobs-in-harare", label: "Jobs in Harare" }, { href: "/gig-work-zimbabwe", label: "Gig work in Zimbabwe" }],
  },
];
