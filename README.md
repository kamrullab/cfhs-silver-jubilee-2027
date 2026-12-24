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

অ্যাপ্লিকেশনের সোর্স কোড যোগ হওয়ার পরে:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Windows PowerShell-এ পরিবেশ ফাইল তৈরি করতে:

```powershell
Copy-Item .env.example .env.local
```

`.env.local`-এ প্রয়োজনীয় Supabase ও অন্যান্য মান বসাতে হবে। কোনো গোপন কী Git-এ commit করা যাবে না।

## নিরাপত্তা

- ফি সবসময় server-side পুনরায় হিসাব করতে হবে।
- মোবাইল নম্বর unique করা যাবে না; একই নম্বর দিয়ে একাধিক নিবন্ধন বৈধ।
- Registration ID ও QR verification reference server-side তৈরি করতে হবে।
- Manual payment জমা হলেই verified দেখানো যাবে না।
- Service Role Key, Resend API Key ও admin credentials শুধু Cloudflare secrets-এ থাকবে।

## অবস্থা

প্রকল্পের repository foundation তৈরি হয়েছে। পূর্ণ বাস্তবায়ন brief-এর ধাপভিত্তিক পরিকল্পনা অনুযায়ী করা হবে।

