'use strict';
// Starter catalogue. Prices and descriptions are placeholders — edit them in /admin.
// Products have no downloadable file yet, so they show "Available soon" until you upload the PDF.
const crypto = require('crypto');

const C = {
  mind: 'Self-Help & Mindset',
  tech: 'Career & Tech',
  guides: 'Cheat Sheets & Guides',
  lang: 'Language & Communication',
  fiction: 'Fiction & Stories',
  kids: 'Kids Printables',
  planners: 'Planners & Journals',
};

const items = [
  // Self-help & mindset
  { title: 'The Final Motivation', subtitle: 'The last push you will ever need to start — and finish', category: C.mind, price: 249, comparePrice: 399, color: '#b4441b', featured: true,
    description: 'A no-fluff guide to building motivation that lasts longer than a weekend. Instead of hype, it gives you a simple system for getting started, staying consistent and finishing what matters.',
    highlights: ['Why motivation fades — and what to rely on instead', 'Daily systems that keep you moving on bad days', 'Exercises you can start in five minutes'] },
  { title: 'The Last Book on Manifestation', subtitle: 'Turn intention into action that actually changes your life', category: C.mind, price: 249, comparePrice: 399, color: '#6b3fa0', featured: true,
    description: 'Manifestation without the magical thinking. This book connects clear intention with focused action, so your goals stop living only on vision boards.',
    highlights: ['A practical framework for setting intentions', 'Turning big goals into weekly actions', 'Journaling prompts and reflection pages'] },
  { title: 'Stop Being Nice', subtitle: 'Be kind, not a doormat', category: C.mind, price: 199, comparePrice: 299, color: '#1f2933',
    description: 'For people who say yes when they mean no. Learn the difference between kindness and people-pleasing, and how to set boundaries without guilt.',
    highlights: ['Spot the people-pleasing patterns', 'Scripts for saying no politely', 'Rebuild self-respect one boundary at a time'] },
  { title: 'Disappoint Everyone', subtitle: 'The freedom of living by your own rules', category: C.mind, price: 199, comparePrice: 299, color: '#9a1b2f',
    description: 'You cannot please everyone — so stop trying. A bold, honest book about choosing your own path even when others disapprove.',
    highlights: ['Let go of the need for approval', 'Make decisions that fit your values', 'Handle criticism calmly'] },
  { title: 'Positive Thinking Is Ruining Your Life', subtitle: 'Why forced positivity backfires — and what works instead', category: C.mind, price: 199, comparePrice: 299, color: '#d08a10',
    description: 'Toxic positivity tells you to ignore problems. This book shows you how to face reality honestly and still move forward with hope.',
    highlights: ['The hidden cost of "good vibes only"', 'Realistic optimism you can actually practise', 'Tools for processing hard emotions'] },
  { title: 'Stop Explaining Yourself', subtitle: 'Quiet confidence for overthinkers', category: C.mind, price: 199, comparePrice: 299, color: '#2d5a4a',
    description: 'You do not owe everyone an explanation. Learn to speak with clarity, stop over-justifying your choices and own your decisions.',
    highlights: ['Why we over-explain', 'Short, confident ways to respond', 'Building self-trust'] },

  // Career & tech
  { title: 'The Ultimate MERN Stack Interview Book', subtitle: 'MongoDB, Express, React & Node — questions, answers and patterns', category: C.tech, price: 499, comparePrice: 799, color: '#0f5132', featured: true,
    description: 'Everything you need to walk into a MERN stack interview prepared: core concepts, common questions with clear answers, coding patterns and real-world scenarios.',
    highlights: ['Hundreds of interview questions with answers', 'MongoDB, Express, React and Node.js in depth', 'System design and project-discussion tips'] },
  { title: 'Careers Survival Bible', subtitle: 'Stay valuable in a changing job market', category: C.tech, price: 349, comparePrice: 499, color: '#283c63',
    description: 'A practical playbook for job seekers and professionals: resumes, interviews, negotiation, upskilling and staying relevant as AI changes work.',
    highlights: ['Resume and interview strategies', 'Salary negotiation scripts', 'Future-proof skills for the AI era'] },
  { title: 'Cloud Tech Bible', subtitle: 'Cloud computing explained from fundamentals to architecture', category: C.tech, price: 399, comparePrice: 599, color: '#0b6e99',
    description: 'A clear, structured guide to cloud computing — core services, networking, storage, security and architecture patterns across the major providers.',
    highlights: ['Core cloud concepts made simple', 'Architecture patterns and best practices', 'Interview and certification prep notes'] },
  { title: 'DevOps Graphic Book', subtitle: 'DevOps concepts, explained visually', category: C.tech, price: 399, comparePrice: 599, color: '#3d2c8d',
    description: 'Learn DevOps through diagrams. CI/CD, containers, Kubernetes, infrastructure as code and monitoring — each explained with a clear visual.',
    highlights: ['Visual explanations of every key concept', 'CI/CD, Docker, Kubernetes, IaC', 'Great for quick revision'] },

  // Cheat sheets & guides
  { title: 'Claude Cheat-Sheet', subtitle: 'Prompts, workflows and tips for getting more out of Claude', category: C.guides, price: 149, comparePrice: 249, color: '#c15f3c', featured: true,
    description: 'A compact reference for using Claude effectively: prompt patterns, workflows for writing and coding, and tips that save hours.',
    highlights: ['Copy-paste prompt templates', 'Workflows for writing, research and code', 'Quick-reference format'] },
  { title: 'The Ultimate Style Guide', subtitle: 'Look sharp, dress with confidence', category: C.guides, price: 299, comparePrice: 449, color: '#7a5c3e',
    description: 'A practical personal-style handbook: build a versatile wardrobe, choose colours and fits that suit you, and dress well for every occasion.',
    highlights: ['Wardrobe essentials checklist', 'Colour and fit guidance', 'Outfit formulas for every occasion'] },

  // Language
  { title: 'Talk the Talk', subtitle: 'An interactive vocabulary book for confident English', category: C.lang, price: 249, comparePrice: 399, color: '#1d6f72',
    description: 'Build a powerful vocabulary and use it naturally. Words are grouped by real-life situations with examples, so you can start using them in conversations right away.',
    highlights: ['Vocabulary grouped by real situations', 'Example sentences for every word', 'Practice sections to lock it in'] },

  // Fiction
  { title: "The Night Isn't Over (Raat Baaki Hai)", subtitle: 'A story that begins after midnight', category: C.fiction, price: 199, comparePrice: 299, color: '#14213d',
    description: 'A moving story about the hours when the world is asleep and the heart is wide awake.',
    highlights: ['Original fiction', 'A short, immersive read'] },

  // Kids printables
  { title: 'Preschool Learning Mega Bundle', subtitle: 'Letters, numbers, shapes, colours and more', category: C.kids, price: 299, comparePrice: 499, color: '#e76f51', format: 'Printable PDF', featured: true,
    description: 'A big printable bundle for preschoolers: tracing, counting, matching and early-learning activities. Print at home as many times as you need.',
    highlights: ['Alphabet and number tracing', 'Shapes, colours and matching games', 'Print unlimited copies for home use'] },
  { title: "Children's Activity Book (Ages 3–6)", subtitle: 'Fun, screen-free learning activities', category: C.kids, price: 199, comparePrice: 299, color: '#f4a261', format: 'Printable PDF',
    description: 'Colouring, mazes, dot-to-dot, spot-the-difference and more — designed for little hands aged 3 to 6.',
    highlights: ['Age-appropriate activities', 'Builds fine motor skills', 'Print and reuse'] },
  { title: 'PlayPad Kids Activity Magazines', subtitle: '6 magazines × 12 pages of play', category: C.kids, price: 249, comparePrice: 399, color: '#2a9d8f', format: 'Printable PDF',
    description: 'Six themed activity magazines packed with puzzles, colouring and learning games to keep kids happily busy.',
    highlights: ['6 themed issues, 12 pages each', 'Puzzles, colouring and games', 'Great for travel and weekends'] },
  { title: 'Mini Activity Ebooks for Under-5s', subtitle: '10 mini books × 15 pages', category: C.kids, price: 249, comparePrice: 399, color: '#e9c46a', format: 'Printable PDF',
    description: 'Ten bite-sized activity books for toddlers and preschoolers — short, simple and perfect for little attention spans.',
    highlights: ['10 mini books, 15 pages each', 'Simple activities for under-5s', 'Print one at a time'] },

  // Planners & journals
  { title: 'Budget Planner Mega Bundle', subtitle: 'Take control of your money, one page at a time', category: C.planners, price: 249, comparePrice: 449, color: '#386641', format: 'Printable PDF',
    description: 'Monthly budgets, expense trackers, savings goals, debt payoff sheets and bill calendars — everything you need to organise your finances.',
    highlights: ['Monthly and weekly budget sheets', 'Savings and debt trackers', 'Print as often as you like'] },
  { title: 'Quiet Mind Journal', subtitle: 'Two 50-page guided journals for calm and clarity', category: C.planners, price: 199, comparePrice: 349, color: '#6d597a', format: 'Printable PDF',
    description: 'Guided prompts for reflection, gratitude and calm. Two 50-page journals to help you slow down and clear your head.',
    highlights: ['2 journals × 50 pages', 'Daily reflection and gratitude prompts', 'Print or use on a tablet'] },

  // Coming soon
  { title: 'The Productivity Playbook', subtitle: 'Time management that fits real life', category: C.mind, price: 249, color: '#5c677d', status: 'coming_soon',
    description: 'A practical guide to managing your time and energy. Coming soon.', highlights: [] },
];

module.exports = function seed() {
  const ts = new Date().toISOString();
  return items.map((it, i) => ({
    id: crypto.randomUUID(),
    slug: it.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    title: it.title,
    subtitle: it.subtitle || '',
    category: it.category,
    description: it.description || '',
    highlights: it.highlights || [],
    price: it.price,
    comparePrice: it.comparePrice || null,
    format: it.format || 'PDF eBook',
    pages: null,
    language: 'English',
    status: it.status || 'published',
    featured: Boolean(it.featured),
    coverColor: it.color,
    cover: null,
    images: [],
    preview: null,
    file: null,
    sales: 0,
    createdAt: new Date(Date.now() - i * 1000).toISOString(),
    updatedAt: ts,
  }));
};
