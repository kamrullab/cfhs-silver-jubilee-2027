begin;

alter table public.portal_content drop constraint portal_content_section_check;
alter table public.portal_content add constraint portal_content_section_check
  check (section in ('announcements','schedule','gallery','memories','sponsors','guestbook','contact','home','inclusions'));

alter table public.portal_content
  add column content_key text check (content_key in ('hero','story','venue','dates','deadline','welcome')),
  add column phone text check (phone ~ '^01[3-9][0-9]{8}$'),
  add column whatsapp boolean not null default false;

create unique index portal_content_home_key on public.portal_content (content_key) where section = 'home';

insert into public.portal_content (section, content_key, title, description, published)
values
  ('home','hero','শুভ রজতজয়ন্তী ২০২৭','২৫ বছরের স্মৃতি, ভালোবাসা, বন্ধুত্ব ও গৌরবময় পথচলার এক অনন্য উদযাপন।',true),
  ('home','story','২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।','প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক এবং শুভানুধ্যায়ীদের নিয়ে আমাদের রজতজয়ন্তীর আয়োজন। পুরোনো সহপাঠীদের সঙ্গে আবার দেখা হবে, ভাগ করে নেওয়া হবে বিদ্যালয়ের স্মৃতি।',true),
  ('home','venue','চর ফকিরা উচ্চ বিদ্যালয় মাঠ','',true),
  ('home','dates','৩০ ও ৩১ জানুয়ারি ২০২৭ · দুই দিন','',true),
  ('home','deadline','১৫ জানুয়ারি ২০২৭','',true),
  ('home','welcome','রজতজয়ন্তীতে স্বাগতম!','',true);

update public.portal_content set starts_at = '2027-01-31T00:00:00+06:00' where section = 'home' and content_key = 'dates';

insert into public.portal_content (section, title, sort_order, published)
values ('inclusions','সকালের নাস্তা',1,true),('inclusions','টি-শার্ট ও ক্যাপ',2,true),
       ('inclusions','ম্যাগাজিন',3,true),('inclusions','দুপুরের খাবার',4,true);

insert into public.portal_content (section, title, phone, whatsapp, sort_order, published)
values ('contact','আয়োজন কমিটি','01816236936',false,1,true),
       ('contact','আয়োজন কমিটি','01830869064',true,2,true);

commit;
