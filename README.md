# চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী ২০২৭

**২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।**

চর ফকিরা উচ্চ বিদ্যালয়ের রজতজয়ন্তী উদযাপনের জন্য বাংলা ভাষাভিত্তিক নিবন্ধন ও অনুষ্ঠান ব্যবস্থাপনা পোর্টাল।

## পরিকল্পিত প্রযুক্তি

- React, Vite ও TypeScript
- Tailwind CSS
- Cloudflare Pages ও Pages Functions
- Supabase PostgreSQL, Auth ও Storage
- Resend ইমেইল

## স্থানীয়ভাবে চালানো

হোমপেজ স্থানীয়ভাবে চালাতে:

```bash
npm install
npm run dev
```

Windows PowerShell-এ পরিবেশ ফাইল তৈরি করতে:

```powershell
Copy-Item .env.example .env.local
```

`npm run dev`-এ Vite চালু হয় এবং নিবন্ধনের পরীক্ষামূলক ফর্ম দেখা যায়। প্রকৃত API দিয়ে স্থানীয়ভাবে পরীক্ষা করতে `.env.local`-এ `VITE_PAGES_API_ORIGIN` হিসেবে আপনার চলমান Pages Functions-এর ঠিকানা দিন, তারপর Vite পুনরায় চালু করুন।

`.env.local`-এ প্রয়োজনীয় Supabase ও অন্যান্য মান বসাতে হবে। কোনো গোপন কী Git-এ commit করা যাবে না।

## নিরাপত্তা

অ্যাডমিন চালুর জন্য সব Supabase migration প্রয়োগ করুন। Supabase Auth-এ আয়োজকের নিশ্চিত ইমেইল অ্যাকাউন্ট তৈরি করে তার user UUID দিয়ে `public.admin_users`-এ সক্রিয় রেকর্ড যোগ করুন। পেমেন্ট পর্যালোচনার জন্য `super_admin` বা `finance_admin` দিন। Pages Functions-এ `SUPABASE_URL`, `SUPABASE_ANON_KEY` ও গোপন `SUPABASE_SERVICE_ROLE_KEY` কনফিগার করুন। Supabase CAPTCHA চালু থাকলে একই Turnstile সেটিংয়ের `VITE_TURNSTILE_SITE_KEY` দিয়ে নতুন বিল্ড দিন। Auth-এ পাসওয়ার্ড লগইনের রেট লিমিট যাচাই করুন।

`super_admin` ও `registration_admin` নিবন্ধনের নাম, ঠিকানা, শ্রেণি ও পেশা সম্পাদনা করতে পারবেন। পরিবর্তন `registration_edit_log`-এ সংরক্ষিত হয়। তথ্য সম্পাদনার পর নিবন্ধনের বিস্তারিত থেকে JPEG পুনরায় তৈরি করুন। এরপর ইমেইল আবার পাঠালে সর্বশেষ সংরক্ষিত JPEG সংযুক্ত হবে। JPEG তৈরি ও ইমেইল পুনঃপ্রেরণের ফল `admin_card_actions`-এ রেকর্ড হয়। কার্ড পুনর্নির্মাণে Cloudflare Browser Run ও `SITE_ORIGIN` লাগবে। ইমেইল পাঠাতে Resend সেটিংস ও `CARD_DOWNLOAD_SECRET` লাগবে।

CSV ও Excel-এ প্রয়োগ করা ফিল্টারের সর্বোচ্চ ৫,০০০ নিবন্ধন যায়। ফাইলে নাম ও মোবাইল নম্বর থাকে, তাই অনুমোদিত আয়োজকদের মধ্যেই রাখুন।

সক্রিয় `super_admin` ও `registration_admin` অ্যাডমিনের **ব্যাচ** ট্যাব থেকে ব্যাচ তৈরি, সম্পাদনা, বন্ধ ও অব্যবহৃত ব্যাচ মুছতে পারবেন। পুরোনো নিবন্ধনের ব্যাচ মুছতে চাইলে তার বদলে ব্যাচটি বন্ধ করুন। পরিবর্তন `batch_admin_log`-এ সংরক্ষণ হয়।

অ্যাডমিনের **অনুষ্ঠান** ট্যাবে Super Admin সব সেটিংস, Event Manager তারিখ ও নিবন্ধনের অবস্থা, আর Finance Admin ফি, টি-শার্ট, পেমেন্ট মাধ্যম ও অবদানের খাত সেট করতে পারবেন। নতুন নিবন্ধন খোলার আগে অন্তত একটি নিবন্ধনের ধরন ও সঠিক প্রাপকের তথ্যসহ একটি পেমেন্ট মাধ্যম চালু করুন। প্রাক্তন শিক্ষার্থীর নিবন্ধন চালু থাকলে অন্তত একটি ব্যাচ চালু রাখুন। তারিখটি বাংলাদেশ সময়ে লিখুন; জানা না থাকলে খালি রাখুন। পেমেন্টের প্রাপকের তথ্য নিবন্ধন ফর্মে প্রকাশিত হয়।

অনুষ্ঠানের দিনের জন্য Super Admin বা Event Manager অ্যাকাউন্টে **উপস্থিতি** ট্যাব খুলুন। HTTPS সাইটে ক্যামেরার অনুমতি দিন, অথবা কার্ডের QR যাচাই লিংক বা রেফারেন্স দিন। স্ক্যান করলে রেকর্ড দেখা যায়; উপস্থিত ব্যক্তিদের আলাদাভাবে চেক-ইন করুন। বিভাগটি পেমেন্টের অবস্থা দেখায়। পেমেন্ট পর্যালোচনা আলাদা থাকে। অনুষ্ঠান শুরুর আগে দুইটি অনুমোদিত ডিভাইস দিয়ে একই ব্যক্তি ও অতিথির চেক-ইন পরীক্ষা করুন।

মোবাইল অনুসন্ধান চালু করার আগে Supabase Auth-এ Phone provider, SMS provider ও Turnstile CAPTCHA Protection চালু করুন। Auth-এর OTP rate limit ও মেয়াদ যাচাই করুন। Pages Functions-এর জন্য `SUPABASE_ANON_KEY` আলাদাভাবে সেট করুন।

স্বয়ংক্রিয় পুনঃচেষ্টার জন্য একটি নির্ধারিত কাজ থেকে `POST /api/internal/retry-confirmation` চালান। অনুরোধের `Authorization` হেডারে `Bearer` স্কিমে সার্ভারের `CONFIRMATION_RETRY_SECRET` পাঠাতে হবে। প্রতিটি অনুরোধ একটি প্রস্তুত কাজ নেয়। সর্বোচ্চ ১০ বার চেষ্টা করা হয়। নিয়মিত চালানোর সেবা আলাদাভাবে কনফিগার করতে হবে।

- ফি সবসময় server-side পুনরায় হিসাব করতে হবে।
- মোবাইল নম্বর unique করা যাবে না; একই নম্বর দিয়ে একাধিক নিবন্ধন বৈধ।
- Registration ID ও QR verification reference server-side তৈরি করতে হবে।
- Manual payment জমা হলেই verified দেখানো যাবে না।
- Service Role Key, Resend API Key ও admin credentials শুধু Cloudflare secrets-এ থাকবে।

## অবস্থা

পাবলিক পাতার তথ্য `portal_content` টেবিল থেকে আসে। `section` হিসেবে `announcements`, `schedule`, `gallery`, `memories`, `sponsors`, `guestbook` অথবা `contact` ব্যবহার করুন। পাঠানোর আগে তথ্য যাচাই করে `published` চালু করুন। অনুষ্ঠানের সময় `event_settings.event_at` থেকে আসে। ব্যাচের পরিসংখ্যান আলাদা করে লিখতে হয় না।

প্রথম ধাপে বাংলা হোমপেজ ও প্রতিক্রিয়াশীল নেভিগেশন যোগ করা হয়েছে। পরবর্তী ধাপগুলোর জন্য [বাস্তবায়ন পরিকল্পনা](docs/ARCHITECTURE.md) দেখুন।

