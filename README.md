# Justin Munn’s personal site

## Development

Use Node 22.12 or newer. Run `npm install`, then `npm run dev`. Commit the generated package-lock.json after the first successful install. The public /design-system/ page uses the shared styles and role component. Run `npm run build` to generate dist/ and `npm run preview` to inspect the site.

## Content

Edit src/data/experience.ts to update the timeline. Skills and education are in src/pages/resume.astro. Tokens and layout are in src/styles/site.css. The contour illustration is decorative and the page respects reduced-motion preferences.
