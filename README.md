# Justin Munn’s personal site

## Development

Use Node 22.12 or newer. Run `npm install`, then `npm run dev`. Commit the generated package-lock.json after the first successful install. The development-only /design-system/ page uses the shared styles and role component. Run `npm run build` to generate dist/ and `npm run preview` to inspect the site.

## Azure Static Web Apps

1. Push main to a private personal GitHub repository.
2. Create a Free Static Web App in your personal Azure subscription. Choose GitHub, the repository and main. Choose Custom, set app location to /, leave API location empty, and set output location to dist.
3. Let Azure create its GitHub Actions workflow and deployment credential. Verify Home, /about/ and /resume/ at the assigned azurestaticapps.net hostname after the action succeeds.
4. Under Custom domains add justinmunn.com with TXT validation. In Hover DNS add the Azure verification token as a TXT record at @. Leave existing email TXT and MX records intact.
5. In Azure Overview open JSON View and copy properties.stableInboundIP. Set Hover’s apex A record (@) to this value, replacing any parking A record. This routes the apex through one Azure region.
6. For www, add a CNAME at www pointing to the generated Azure hostname, then add www.justinmunn.com under Azure Custom domains. After validation and certificate provisioning, set justinmunn.com as the default domain and verify HTTPS on both names and the /resume/ deep link.

[Microsoft apex domain instructions](https://learn.microsoft.com/azure/static-web-apps/apex-domain-external) · [Hover DNS settings](https://support.hover.com/support/solutions/articles/201000064728-managing-dns-records)

## Content

Edit src/data/experience.ts to update the timeline. Skills and education are in src/pages/resume.astro. Tokens and layout are in src/styles/site.css. The contour illustration is decorative and the page respects reduced-motion preferences.
