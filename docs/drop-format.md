# شكل النزلة اليومية

## اللي مصنع الكتب بيسلّمه (المصدر)

فولدر لكل يوم فيه:

```
interior.pdf        الملف الداخلي للورقي
cover.pdf           غلاف الورقي الكامل
ebook.epub          نسخة الكيندل
ebook-cover.jpg     غلاف الكيندل (الوجه الأمامي)
copy.json           البيانات (الشكل تحت)
metadata.md         نفس البيانات مكتوبة للقراءة
```

`copy.json`:

```json
{
  "book": { "title": "...", "subtitle": "...", "author": "Ali Rabee",
            "trim": "8.5 x 11 in", "page_count": 28,
            "price_paperback": "9.99", "price_ebook": "2.99" },
  "files": [ { "key": "interior", "label": "Print interior PDF",
               "filename": "interior.pdf", "bytes": 6246072 } ],
  "copy_fields": [ { "key": "paperback.title", "label": "Paperback - Title", "value": "..." },
                   { "key": "paperback.cat1",  "label": "...", "value": "..." },
                   { "key": "ebook.kw7",       "label": "...", "value": "..." } ],
  "downloaded": {}
}
```

- `copy_fields` بمفاتيح ثابتة: `paperback.title`, `paperback.subtitle`, `paperback.description`,
  `paperback.cat1..3`, `paperback.kw1..7`، وبعدهم نفس الحاجات بـ `ebook.` بدل `paperback.`.
  أي حقول زيادة (author، price، royalty، ai، isbn، lowcontent، drm، kdp_select) بتظهر تحت «بيانات إضافية».
- `downloaded` التطبيق بيحط علامات التحميل على الموبايل نفسه، فمش لازم المصنع يكتب فيه.

## إضافة نزلة

```
node scripts/add-drop.mjs /path/to/drop-folder --date 2026-12-21 --push
```

السكريبت بيقرا `copy.json`، بينسخ الملفات بأسماء مفهومة (`<slug>-interior.pdf`)، بيحسب الأحجام،
بيعمل صورة مصغّرة من غلاف الكيندل، بيكتب `drops/<date>/drop.json`، وبيعيد بناء `drops/index.json`.
لو الفولدر فيه `drop.json` جاهز (الشكل القديم) بياخده زي ما هو.

الشكل اللي التطبيق بيقراه بعد كده:

```json
{ "date": "2026-12-21", "title": "...", "status": "ready", "note": "28 صفحة · 8.5 x 11 in · ...",
  "files": [ { "key": "interior", "name": "...pdf", "label": "...", "url": "drops/2026-12-21/...pdf", "bytes": 0 } ],
  "editions": [ { "id": "paperback", "label": "...", "hint": "...",
                  "fields": [ { "key": "title", "label": "العنوان", "value": "..." } ],
                  "extra":  [ { "key": "author", "label": "المؤلف", "value": "..." } ] } ] }
```

`files[].key` هو مفتاح علامة التحميل على الجهاز، فلازم يبقى فريد جوه النزلة.

ملفات الكتب نفسها مش بتتنسخ في الريبو. كل ملف بياخد `drive_url` للينك Drive بتاعه، ولو مفيش لينك التطبيق بيعرض الصف «مش متاح دلوقتي» بدل ما يخدم نسخة عامة.
