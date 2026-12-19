export interface SampleRequest {
  id: string;
  label: string;
  summary: string;
  requestText: string;
  sampleReply: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'modern-website',
    label: 'Modern website',
    summary: '5 words — classic scope trap',
    requestText: 'Build a modern website quickly',
    sampleReply:
      'We need 5 pages: Home, Services, About, Pricing, and Contact. Oh and please include online payments with Stripe for consultation bookings. Budget is $3,500–$4,500 and we want to launch by May 15. I will send the copy and photos next Monday.',
  },
  {
    id: 'whatsapp-thread',
    label: 'WhatsApp thread',
    summary: 'Multi-speaker chat with sender attribution',
    requestText: `[14/05/26, 09:42 AM] Elena: Hey! We need a modern website redesign for our yoga studio quickly.
[14/05/26, 09:45 AM] Builder: How many pages do you need and what budget works?
[14/05/26, 09:50 AM] Elena: 4 pages (Home, Classes, Pricing, Contact) and budget is $2,800.
[14/05/26, 09:54 AM] Marcus: I will provide all photos and class descriptions by May 20.`,
    sampleReply: `[15/05/26, 10:10 AM] Elena: Target launch is June 10.
[15/05/26, 10:12 AM] Elena: Also let's add online payments with Stripe for class passes.`,
  },
  {
    id: 'booking-app',
    label: 'Dental booking',
    summary: 'Partial brief with vague terms',
    requestText:
      'Hi! Our dental clinic needs a simple, clean booking app ASAP so patients can book appointments online and stop calling the front desk. We want something user-friendly and mobile responsive with SMS reminders, affordable pricing, and all the usual features. Need it live before the end of next month!',
    sampleReply:
      'Patients only need to pick a dentist, choose a time slot, and pay a $25 deposit via Stripe. We have a brand logo and photos ready, and our practice manager Maya will approve designs within 48 hours. Budget is around $6,000. We consider it done when it is live on our domain and tested on iPhone and Android.',
  },
  {
    id: 'saas-landing',
    label: 'SaaS launch page',
    summary: 'Richer request with gaps',
    requestText:
      'We are launching a B2B invoicing tool for small agencies and need a polished, modern marketing site with a homepage, pricing page, and waitlist signup. Our budget is $5,000 and we are targeting a June 10 launch. Make it fast, scalable, and sleek like Stripe—etc. We will provide our existing logo.',
    sampleReply:
      'To clarify: only 3 pages (Home, Pricing, Security) plus a Waitlist modal hooked to HubSpot. We also want a simple blog using Sanity CMS so our team can publish posts after launch. Our copywriter Sam will deliver final text by May 22. Two rounds of design revisions work for us.',
  },
];
