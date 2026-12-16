// ============================================================================================
//  Content for: Trip support, Hotels, Happy travellers (reviews), FAQ.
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
  ["clock", "One coordinator for your trip", "The same person plans your trip and looks after you while you are in the UAE."],
];

// Hotel categories. To show real partner hotels, add their names to "examples", e.g. examples: ["Hotel A", "Hotel B"].
// Only list hotels you really work with.
export const HOTEL_TIERS = [
  { stars: 5, name: "5-star resorts", areas: "Palm Jumeirah, Saadiyat Island, Al Marjan Island", text: "Beach access, big pools, spas and fine dining.", examples: [] },
  { stars: 4, name: "4-star city hotels", areas: "Downtown Dubai, Abu Dhabi Corniche, Sharjah", text: "Comfortable rooms close to the main sights and good transport links.", examples: [] },
  { stars: 3, name: "3-star value stays", areas: "Deira, Al Barsha, Al Nahda", text: "Clean, friendly and great value for money.", examples: [] },
  { stars: 0, name: "Family apartments", areas: "Dubai Marina, Al Reem Island", text: "More space and a kitchen, ideal for families and longer stays.", examples: [] },
];

// Reviews from real customers (with their permission). The Reviews section stays hidden while this list is empty.
// Format: { name: "Aisha K.", from: "Mumbai", pkg: "Dubai Classic", rating: 5, text: "What they said." },
// Add an Arabic version of each "text" to ar-extras.js if you want it translated.
export const REVIEWS = [];

export const FAQS = [
  ["Do I need a visa for the UAE?", "It depends on your passport. Tell us your nationality and we will point you to the right process. Always check the latest rules with the official UAE authorities before you travel."],
  ["What is included in a package?", "Each package lists what is included, such as your hotel stay, tours and activities, and transfers. Flights and personal spending are not included. Ask us if you are unsure about anything."],
  ["Are the prices final?", "Prices on the website are estimates per adult. They change with the season, and children aged 2 to 11 pay less. Children under 2 travel free. We confirm the final price when we contact you."],
  ["How does booking work?", "Choose a package and send a booking request. Our team contacts you to confirm the details, the final price and how to pay. You do not pay anything on the website."],
  ["Can I change or cancel my request?", "You can cancel a pending request from My bookings. Change and cancellation terms for confirmed bookings depend on the hotels and tours, and we explain them before you pay."],
  ["Can you customise a package?", "Yes. Use the Plan my trip form to tell us your dates, budget and interests, and we will build a trip around them."],
  ["What is the best time to visit the UAE?", "November to March has the nicest weather. Summer, from May to September, is very hot but cheaper, and many attractions are indoors."],
  ["Can I visit more than one emirate?", "Yes. Several packages combine two or more emirates, and we can add day trips to any of them. Abu Dhabi, Ras Al Khaimah and Fujairah are each about 1.5 to 2 hours by road from Dubai."],
  ["Can you arrange halal or vegetarian meals?", "Halal food is standard across the UAE and vegetarian food is easy to find. Tell us about your food needs and we will plan around them."],
  ["How do I reach you during my trip?", "Message or call us on WhatsApp at any time. The number is in the footer of this page."],
];
