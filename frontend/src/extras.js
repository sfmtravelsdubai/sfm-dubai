// ============================================================================================
//  Content for: Concierge care, Partner hotels, Happy travellers (reviews), FAQ.
//  EDIT THIS FILE to change what the website shows. Arabic text lives in ar-extras.js
//  (it is looked up by the exact English text, so if you change a sentence here, change it there too).
// ============================================================================================

// icon names: chat, car, bed, pin, shield, clock
export const CARE = [
  ["chat", "24/7 WhatsApp support", "Message us any time during your trip. A real person replies, day or night."],
  ["car", "Airport meet and transfer", "A driver waits for you on arrival and takes you back for your flight home."],
  ["bed", "Smooth hotel check-in", "We share your booking details with the hotel so check-in is quick."],
  ["pin", "Local tips from our team", "Where to eat, when to visit attractions, and how to skip the queues."],
  ["shield", "Changes handled for you", "Plans change. We rebook tours and transfers so you don't have to."],
  ["clock", "One coordinator for your trip", "The same person plans your trip and looks after you while you are in Dubai."],
];

// Hotel categories. To show real partner hotels, add their names to "examples", e.g. examples: ["Hotel A", "Hotel B"].
// Only list hotels you really work with.
export const HOTEL_TIERS = [
  { stars: 5, name: "5-star resorts", areas: "Palm Jumeirah, Dubai Marina, Downtown", text: "Beach access, big pools, spas and fine dining.", examples: [] },
  { stars: 4, name: "4-star city hotels", areas: "Business Bay, Deira, Bur Dubai", text: "Comfortable rooms close to the Metro and the main sights.", examples: [] },
  { stars: 3, name: "3-star value stays", areas: "Al Barsha, Deira", text: "Clean, friendly and great value for money.", examples: [] },
  { stars: 0, name: "Family apartments", areas: "Dubai Marina, JLT", text: "More space and a kitchen, ideal for families and longer stays.", examples: [] },
];

// !!! SAMPLE REVIEWS: these names and comments are placeholders written for the design.
// !!! Replace them with REAL feedback from your own customers (with their permission) before you launch.
export const REVIEWS = [
  { name: "Aisha K.", from: "Mumbai", pkg: "Dubai + Desert Safari", rating: 5,
    text: "Everything was arranged before we landed: pickup, hotel and the desert safari. We just enjoyed the trip." },
  { name: "The Menon family", from: "Kochi", pkg: "Dubai Family Adventure", rating: 5,
    text: "Our kids loved the water park and the aquarium. The hotel was family friendly and the driver was always on time." },
  { name: "Sana & Faisal", from: "Hyderabad", pkg: "Dubai Honeymoon", rating: 5,
    text: "The yacht at sunset was the highlight of our honeymoon. Thank you for the little surprises." },
  { name: "Imran H.", from: "Bengaluru", pkg: "Dubai Classic", rating: 5,
    text: "I changed my plans twice and the team replied on WhatsApp within minutes each time. Very patient and helpful." },
  { name: "Deepak R.", from: "Pune", pkg: "Dubai + Abu Dhabi", rating: 5,
    text: "The Abu Dhabi mosque visit was perfectly timed and the Dubai hotel was in a great spot." },
  { name: "Neha & Arjun", from: "Delhi", pkg: "Palm & Skyline Luxury", rating: 5,
    text: "Chauffeur transfers and the private desert dinner made it feel really special. Worth every dirham." },
];

export const FAQS = [
  ["Do I need a visa for Dubai?", "It depends on your passport. Tell us your nationality and we will point you to the right process. Always check the latest rules with the official UAE authorities before you travel."],
  ["What is included in a package?", "Each package lists what is included, such as your hotel stay, tours and activities, and transfers. Flights and personal spending are not included. Ask us if you are unsure about anything."],
  ["Are the prices final?", "Prices on the website are estimates per adult. They change with the season, and children aged 2 to 11 pay less. Children under 2 travel free. We confirm the final price when we contact you."],
  ["How does booking work?", "Choose a package and send a booking request. Our team contacts you to confirm the details, the final price and how to pay. You do not pay anything on the website."],
  ["Can I change or cancel my request?", "You can cancel a pending request from My bookings. Change and cancellation terms for confirmed bookings depend on the hotels and tours, and we explain them before you pay."],
  ["Can you customise a package?", "Yes. Use the Plan my trip form to tell us your dates, budget and interests, and we will build a trip around them."],
  ["What is the best time to visit Dubai?", "November to March has the nicest weather. Summer, from May to September, is very hot but cheaper, and many attractions are indoors."],
  ["Can you arrange halal or vegetarian meals?", "Dubai has plenty of halal and vegetarian options. Tell us about your food needs and we will plan around them."],
  ["How do I reach you during my trip?", "Message or call us on WhatsApp at any time. The number is in the footer of this page."],
];
