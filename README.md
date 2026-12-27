# Dhaka Deadline (ঢাকা ডেডলাইন)

**খেলুন:** [dhaka-deadline.vercel.app](https://dhaka-deadline.vercel.app) (না খুললে [dhakadeadline.kbzaman.com](https://dhakadeadline.kbzaman.com))

![গেমের কয়েকটা দৃশ্য: ফাইট, দোয়েল চত্বর, সিএনজি, রমনা, মেট্রোরেল, প্যারাশুট](docs/game.jpg)

আসল ঢাকার রাস্তায় চলমান লড়াই, হাতের ঘড়িতে পাঁচ মিনিট। ওই সময়টাই জীবন, আলাদা কোনো লাইফ নেই: গুলি লাগলে সময় কমে, যে মেরেছে তার ঘড়িতে যোগ হয়। অস্ত্র আর আর্মারও কিনতে হয় সময় দিয়ে।

3D ব্যাটেল গেম, ব্রাউজারে চলে, মোবাইলের ল্যান্ডস্কেপ স্ক্রিনের জন্য বানানো। যে ঢুকবে, সে সোজা চলমান ম্যাচে নামবে। মানুষ না থাকলে বটরা খেলে।

> **In English:** a free 3D multiplayer shooter that runs in the browser, set in the real centre of Dhaka. The clock on your arm is your life and your money. TypeScript, three.js and WebSockets, no game engine. Run it with `npm install && npm run dev` (Node 24). Issues and pull requests are welcome in Bangla or English: see [CONTRIBUTING.md](CONTRIBUTING.md).

- **ম্যাপ:** শাহবাগ, রমনা, ঢাকা বিশ্ববিদ্যালয়, টিএসসি, পল্টন, বায়তুল মোকাররম, ফকিরাপুল, মতিঝিল। রাস্তা, দালান আর মেট্রো আসল জায়গায়।
- **টাইম বুথ:** সময় ১ মিনিটের কম হলে রাস্তার বুথে হাত রেখে ১:৩০ মিনিট নেওয়া যায়, এক জীবনে একটা বুথ থেকে একবার।
- **রুম:** মেনু থেকে রুম খুললে আলাদা একটা লিংক পাওয়া যায়। ওই লিংকে শুধু বন্ধুরা ঢোকে, কোনো বট থাকে না, সর্বোচ্চ ৪০ জন। সবাই বেরিয়ে যাওয়ার ১০ মিনিট পর রুম বন্ধ হয়, একই লিংকে আবার খোলা যায়।
- **সিএনজি আর ব্যাটারি রিকশা:** রাস্তায় দাঁড়ানো গাড়ি চালানো যায়, বন্ধুকে পেছনে বসানো যায়, বসে গুলিও করা যায়।
- **মসজিদ, মন্দির, গির্জা, মাজার, শহীদ মিনার, জাতীয় ঈদগাহ:** এসব জায়গায় ঢুকে বা সেদিকে তাক করে গুলি ও বোমা চলে না, প্যারাশুটে নামা যায় না, ভেতরে বা ছাদে যাওয়া যায় না। জায়গাগুলোর তালিকা `shared/map/dhaka/holy.ts`-এ।

## কন্ট্রিবিউট করুন

বাগ জানানো, নতুন আইডিয়া, কোড, ম্যাপের ভুল ধরিয়ে দেওয়া, সবই কাজে লাগে। শুরু করার নিয়ম: **[CONTRIBUTING.md](CONTRIBUTING.md)**। বাগ বা আইডিয়া জানাতে [Issue খুলুন](https://github.com/kbzaman76/dhaka-deadline/issues/new)।

## নিজের কম্পিউটারে চালানো

[Node.js 24](https://nodejs.org) আর Git লাগবে।

```
git clone https://github.com/kbzaman76/dhaka-deadline.git
cd dhaka-deadline
npm install
npm run dev
```

তারপর ব্রাউজারে `http://127.0.0.1:5173` খুলুন। দুইটা ট্যাবে খুললে দুইজন প্লেয়ার একই ম্যাচে থাকবে। কোনো অ্যাকাউন্ট, চাবি বা ডেটাবেজ লাগে না।

নিজের কপি লাইভ করতে চাইলে: [docs/HOSTING.md](docs/HOSTING.md)।

## কোন ফাইলে কী

| জায়গা | কাজ |
|---|---|
| `shared/constants.ts` | শুরুর সময়, রিস্পন, ঘড়ির গতি, টাইম জোন, এয়ারড্রপ |
| `shared/items.ts` | অস্ত্রের শক্তি আর শপের দাম |
| `shared/map/dhaka/` | ঢাকার নকশা, এলাকা, দালান, স্থাপনা |
| `server/world.ts` | খেলার সব নিয়ম (সার্ভার ঠিক করে, ক্লায়েন্ট না) |
| `server/ai/` | বটদের বুদ্ধি |
| `src/` | ক্যামেরা, গ্রাফিক্স, HUD, সাউন্ড |

`server/` বা `shared/`-এ কিছু বদলালে push করার আগে একবার `npm run build:server` চালান, যাতে `api/ws.js` নতুন হয়। নিয়ম ঠিক আছে কি না দেখতে `npm test`।

আরও গভীরে: [docs/DHAKA.md](docs/DHAKA.md) (ম্যাপ কীভাবে বানানো), [docs/CONTRACT.md](docs/CONTRACT.md) (গ্রাফিক্সের সীমা আর কোডের নিয়ম)।

## কৃতজ্ঞতা

ঢাকার নকশার ডেটা © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL লাইসেন্সে। গেমের ম্যাপ স্ক্রিনে এই লেখাটা রাখতেই হবে।

চরিত্র, অস্ত্র, গাছপালা আর কিছু জিনিসের 3D মডেল [Quaternius](https://quaternius.com)-এর, CC0 লাইসেন্সে। বাকি মডেল, টেক্সচার আর সব সাউন্ড এই প্রজেক্টের কোড থেকে তৈরি।
