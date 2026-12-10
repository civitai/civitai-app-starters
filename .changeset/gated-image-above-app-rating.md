---
'@civitai/app-sdk': minor
'@civitai/blocks-react': minor
---

`BlockGatedImage`: a `visible` entry can carry `reason: 'above_app_rating'`. The host sends it only to the image's author, on their own published image rated above the app's content rating, which every other viewer gets as `hidden`. `@civitai/blocks-react` accepts it on a rated entry, rejects it alongside `ratingPending`, and drops an unknown `reason` instead of failing the batch.
