export interface Experience {
  team: string;
  roles: { title: string; dates?: string }[];
  dates: string;
  highlight: string;
  contributions: string[];
}

export const experience: Experience[] = [
  {
    "team": "Microsoft · Azure Virtual Machine Scale Sets",
    "roles": [{ title: "Senior Software Engineer" }],
    "dates": "Aug 2026 – Present",
    "highlight": "Build service changes and automated API validation for Azure VM Scale Sets.",
    "contributions": [
      "Investigate service performance and improve telemetry and diagnostics.",
      "Cover changes with unit tests, regression tests, code review, and CI validation."
    ]
  },
  {
    "team": "Microsoft · Microsoft Learn",
    "roles": [
      { title: "Senior Software Engineer", dates: "Mar 2025 - Aug 2026" },
      { title: "Software Development Engineer II", dates: "Nov 2021 - Mar 2025" }
    ],
    "dates": "Nov 2021 – Aug 2026",
    "highlight": "Led front-end implementation and UX architecture for AI-generated learning plans, launched at Microsoft Ignite 2024.",
    "contributions": [
      "Built TypeScript and Web Component interfaces for training, live events, and video administration.",
      "Contributed data contracts and integrated partner services. Implemented screen-reader announcements during plan generation.",
      "Delivered a themeable Embedded Docs React component with automated tests and a sample integration. Contributed reusable components to the Atlas design system.",
      "Improved Try .NET reliability through staging, logging, caching, tests, and rollback and hotfix processes."
    ]
  },
  {
    "team": "Microsoft · Email Orchestrator",
    "roles": [
      { title: "Software Development Engineer II", dates: "Sep 2020 - Nov 2021" },
      { title: "Software Development Engineer I", dates: "Nov 2019 - Sep 2020" }
    ],
    "dates": "Nov 2019 – Nov 2021",
    "highlight": "Built administration tools with faceted search and right-to-left template previews.",
    "contributions": [
      "Coordinated accessibility audits and guided vendors developing reusable email templates.",
      "Optimized database deletion queries and the data-maintenance pipeline to improve throughput and reduce lock escalation.",
      "Ran Azure DevOps deployments across multiple clouds and supported on-call incident response."
    ]
  },
  {
    "team": "Rational Interaction · Microsoft contract",
    "roles": [{ title: "Software Development Engineer" }],
    "dates": "Apr 2018 – Oct 2019",
    "highlight": "Contributed UI and design-system updates to azure.microsoft.com.",
    "contributions": [
      "Built email templates and unit tests with ASP.NET MVC and Foundation for Emails, including right-to-left language support."
    ]
  },
  {
    "team": "DonaldDonates.com",
    "roles": [{ title: "Co-founder / Front-end Developer" }],
    "dates": "2017 – Jan 2021",
    "highlight": "Built a donation platform that served 400 active users and raised over $100,000 for nonprofits.",
    "contributions": [
      "Implemented recurring payments, a donation calculator, and profile management."
    ]
  },
  {
    "team": "The Firehose Project",
    "roles": [{ title: "Technical Support Mentor" }],
    "dates": "Oct 2017 – Apr 2018",
    "highlight": "Helped students debug Ruby on Rails applications.",
    "contributions": [
      "Answered technical questions and contributed to curriculum source code."
    ]
  },
  {
    "team": "Global Value Commerce",
    "roles": [{ title: "Email Developer / Graphic Designer" }],
    "dates": "Nov 2012 – Apr 2018",
    "highlight": "Led email development and design for GlobalGolf.com and FairwayStyles.com.",
    "contributions": [
      "Built and maintained ecommerce homepages and HTML email campaigns."
    ]
  }
];
