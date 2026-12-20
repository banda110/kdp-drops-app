# فيد المنصات (social/feed.json)

التطبيق بيقرا `social/feed.json` زي ما بيقرا النزلات. اللي بيكتبه: الوكيل المسؤول عن الحسابات والبوستات.

```json
{
  "updated": "2026-12-21T10:00:00+02:00",
  "accounts": {
    "tiktok":    { "handle": "@kids.coloring.daily", "profile": "https://www.tiktok.com/@kids.coloring.daily" },
    "instagram": { "handle": "@kids.coloring.daily", "profile": "https://www.instagram.com/kids.coloring.daily/" },
    "pinterest": { "handle": "@kids.coloring",      "profile": "https://www.pinterest.com/kids.coloring/" }
  },
  "posts": [
    {
      "id": "tiktok-2026-12-21-1",
      "platform": "tiktok",
      "date": "2026-12-21",
      "time": "19:00",
      "caption": "نص الكابشن زي ما اتنشر",
      "status": "published",
      "link": "https://www.tiktok.com/@kids.coloring.daily/video/123",
      "asset": "social/assets/2026-12-21-tiktok-1.jpg",
      "note": "سطر اختياري"
    }
  ]
}
```

قواعد:

- `platform`: `tiktok` أو `instagram` أو `pinterest` بس.
- `status`: `published` أو `pending`. أي بوست `published` من غير `link` بيتعرض «مستني الموافقة» تلقائي، مش منشور.
- `link` لازم يكون لينك البوست الحقيقي. مفيش لينكات متوقعة أو مخترعة.
- `asset` اختياري: مسار صورة جوه الريبو (مثلاً `social/assets/...`)، مش لينك خارجي.
- مفيش عدادات مشاهدات ولا أرقام تفاعل في الفيد. التطبيق مش بيعرضها ومش بيجيبها.
- لو حساب لسه مش موجود، سيب `accounts` فاضي أو من غير البروفايل؛ التطبيق هيقول «الحساب لسه بيتعمل».

الأمر:

```
node scripts/update-feed.mjs /path/to/feed.json --push
```
