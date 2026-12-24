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

