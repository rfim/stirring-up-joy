-- First menu, taken from the Stirring Up Joy Instagram PO posters.
-- Photos in img/menu/ are cropped from the Instagram feed.
-- Run after schema.sql. Dates and pick-up times are examples: change them
-- on the site's Admin -> Menu & batch page.
insert into public.menu_config (id, data) values (1, $menu${
  "batchId": "b-2026-11-a",
  "title": "Street food, sambal & martabak manis",
  "open": true,
  "closesAt": "2026-11-03T20:00:00.000Z",
  "whatsapp": "",
  "pickups": [
    {
      "id": "imperial",
      "label": "Imperial College",
      "when": "Thu 5 Nov, 12–1 pm"
    },
    {
      "id": "ucl",
      "label": "UCL",
      "when": "Thu 5 Nov, 3–4 pm"
    },
    {
      "id": "n12",
      "label": "N12 (North Finchley)",
      "when": "By appointment"
    }
  ],
  "deal": {
    "minItems": 3,
    "off": 1
  },
  "reward": {
    "stamps": 6,
    "label": "a free street-food portion (up to £8)"
  },
  "wishlist": [
    "Rendang",
    "Bakso",
    "Soto Ayam",
    "Nasi Goreng",
    "Mie Ayam",
    "Sate Ayam",
    "Ayam Taliwang",
    "Ayam Goreng Kalasan",
    "Gado-gado",
    "Nasi Uduk",
    "Nasi Padang",
    "Rawon",
    "Gudeg",
    "Seblak",
    "Martabak Telur",
    "Tahu Bakso",
    "Pancake Durian",
    "Es Pisang Ijo",
    "Es Cendol",
    "Klepon",
    "Kue Lebaran (Nastar, Kastengel)",
    "Risoles",
    "Pisang Goreng"
  ],
  "menu": [
    {
      "id": "siomay",
      "name": "Siomay",
      "desc": "Steamed fish dumplings with tofu, potato, cabbage and egg, under peanut sauce. Siomay (3pcs), tahu (1pc), kentang (1pc), kol (1pc), telur (1pc).",
      "price": 8,
      "unit": "",
      "category": "Street food",
      "available": true,
      "photo": "img/menu/siomay.jpg"
    },
    {
      "id": "pempek",
      "name": "Pempek",
      "desc": "Palembang fish cakes with homemade spicy-sour cuko. Kapal selam (1pc), lenjer (2pcs), adaan (3pcs), kulit (3pcs).",
      "price": 10,
      "unit": "",
      "category": "Street food",
      "available": true,
      "photo": "img/menu/pempek.jpg"
    },
    {
      "id": "batagor",
      "name": "Batagor",
      "desc": "Bandung-style fried fish dumplings and tofu with peanut sauce. Siomay goreng (3pcs), tahu bakso goreng (2pcs).",
      "price": 8,
      "unit": "",
      "category": "Street food",
      "available": true,
      "photo": "img/menu/batagor.jpg"
    },
    {
      "id": "cilok",
      "name": "Cilok",
      "desc": "Chewy tapioca balls, some filled with quail egg or cheese, with peanut sauce. Cilok telur puyuh, tetelan, keju, tahu, gepuk and goreng.",
      "price": 7.5,
      "unit": "",
      "category": "Street food",
      "available": true,
      "photo": "img/menu/cilok.jpg"
    },
    {
      "id": "cireng-ayam",
      "name": "Cireng Ayam",
      "desc": "Crispy tapioca fritters filled with spicy shredded chicken (5pcs), with bumbu rujak.",
      "price": 8.5,
      "unit": "",
      "category": "Street food",
      "available": true,
      "photo": "img/menu/cireng-ayam.jpg"
    },
    {
      "id": "sambel-cumi",
      "name": "Sambel Cumi Kecombrang",
      "desc": "Squid chilli sambal with torch ginger flower. 150 g jar.",
      "price": 8,
      "unit": "/pack",
      "category": "Sambal series",
      "available": true,
      "photo": "img/menu/sambel-cumi.jpg"
    },
    {
      "id": "sambel-teri",
      "name": "Sambel Teri Kecombrang",
      "desc": "Anchovy chilli sambal with torch ginger flower. 150 g jar.",
      "price": 8,
      "unit": "/pack",
      "category": "Sambal series",
      "available": true,
      "photo": "img/menu/sambel-teri.jpg"
    },
    {
      "id": "oseng-teri",
      "name": "Oseng Teri Bawang",
      "desc": "Stir-fried anchovies with shallots and garlic. 150 g pack.",
      "price": 8,
      "unit": "/pack",
      "category": "Sambal series",
      "available": true,
      "photo": "img/menu/oseng-teri.jpg"
    },
    {
      "id": "petai",
      "name": "Add on: Petai",
      "desc": "Stink beans to add to your sambal.",
      "price": 1.5,
      "unit": "/pack",
      "category": "Sambal series",
      "available": true
    },
    {
      "id": "mm-meses-keju",
      "name": "Martabak Manis Meses Keju",
      "desc": "Thick Indonesian sweet pancake with chocolate sprinkles and cheese. Made with Wijsman butter and Blue Band.",
      "price": 16,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-slice.jpg"
    },
    {
      "id": "mm-meses-kacang",
      "name": "Martabak Manis Meses Kacang",
      "desc": "Chocolate sprinkles and crushed peanuts.",
      "price": 16,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-slice.jpg"
    },
    {
      "id": "mm-meses-keju-kacang",
      "name": "Martabak Manis Meses Keju Kacang",
      "desc": "Chocolate sprinkles, cheese and peanuts.",
      "price": 17,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-slice.jpg"
    },
    {
      "id": "mm-nutella",
      "name": "Martabak Manis Nutella",
      "desc": "Filled with Nutella.",
      "price": 15,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-slice.jpg"
    },
    {
      "id": "mm-nutella-keju",
      "name": "Martabak Manis Nutella Keju",
      "desc": "Nutella and cheese.",
      "price": 16,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-top.jpg"
    },
    {
      "id": "mm-nutella-keju-kacang",
      "name": "Martabak Manis Nutella Keju Kacang",
      "desc": "Nutella, cheese and peanuts.",
      "price": 16,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-top.jpg"
    },
    {
      "id": "mm-keju",
      "name": "Martabak Manis Keju",
      "desc": "Classic cheese.",
      "price": 15,
      "unit": "/whole",
      "category": "Martabak manis",
      "available": true,
      "photo": "img/menu/martabak-top.jpg"
    }
  ]
}$menu$::jsonb)
on conflict (id) do nothing;
