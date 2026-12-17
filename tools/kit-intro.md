# Tilth · Build a card library with kit v2

**For a model with web access**, attach this kit, give it [the brief](library/AUTHORING_PROMPT.md), and specify subjects. Here is one assignment you can paste as written.

> Follow library/AUTHORING_PROMPT.md. Research a leaf lettuce cultivar, one common weed, one pest and one visible plant disorder or disease relevant to that crop. Cover Columbus, Ohio and Orlando, Florida where supported. Check how to sow another row, thin it, recognize heat stress and revisit signs of trouble. Pick IDs that do not conflict with library/cards. Use those existing cards as examples. Deliver four v2 draft JSON files and a review note. Flag missing evidence. If you cannot open and verify sources, report the gap.

**For a reviewer**, read the [guide](library/README.md). Check each cited source, including the exact location within it. Put candidate JSON files in a separate folder named `drafts`. Run these commands from the extracted kit folder with Node.js 24 or later. The included validator works offline.

```sh
node tools/check-cards.mjs
node tools/check-cards.mjs drafts
```

The first command checks the supplied examples. The second checks the proposed cards alongside those examples. You can also run the same check inside the original game project, using its latest reference library. Treat passing cards as drafts until you finish the source review.

The archive contains only the field guide, authoring files, an offline checker and its license notices. The game and personal garden saves are separate.
