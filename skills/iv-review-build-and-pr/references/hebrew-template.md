# Hebrew Chat Output Contract (חובת דיווח בעברית) — `iv-review-build-and-pr`

Local-only operator template. Never published — the sync strips the pointer block
in `SKILL.md` and never copies this file.

```markdown
# 🚢 נסקר ונוצר PR: [#<n> - <title>](<url-pr>)

## 🎯 מה נשלח:
[1-2 משפטים ברורים: איזו יכולת נבנתה ואומתה עבור משימה [#<id>](<url-issue>)]

## 🔍 ממצאי איכות וסריקה:
- `code-review-and-quality`: [ממצא] — [תוקן / לא נדרש תיקון]
- `security-reviewer`: [ממצא] — [תוקן]
*(סוקרים נקיים ללא ממצאים מושמטים)*

## ✅ כיסוי סקירה:
- **כיסוי:** [OCR + סוקרים לפי סטאק + ציר Spec — כל הממצאים תוקנו / פריטים לא מאומתים: ...]
- **קישור ישיר ל-PR:** [#<n> - <title>](<url-pr>)

---

## ➡️ השלב הבא:
- ה-PR פתוח. הריצו **`/v-babysit-pr-and-merge`** כדי לבדוק CI, לפתור הערות ולבצע מיזוג.
```
