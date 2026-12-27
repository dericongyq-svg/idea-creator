import type { CatalystTemplate } from '../core/types';

export const SEED_CATALYSTS: CatalystTemplate[] = [
  // Website lens (11)
  {
    id: 'cat-web-01',
    lens: 'website',
    label: 'One-Page Toy App',
    template:
      'Turn "{who} {doingWhat} {where} {forWhat}" into a zero-login single-page web toy someone can play with in under 15 seconds.',
  },
  {
    id: 'cat-web-02',
    lens: 'website',
    label: 'Interactive Directory',
    template:
      'What would a searchable, quirky community directory look like if it existed purely for {who} {doingWhat} {where}?',
  },
  {
    id: 'cat-web-03',
    lens: 'website',
    label: 'Landing Page Pitch',
    template:
      'Write the hero headline, 3 playful benefits, and an absurdly specific FAQ for a site built {forWhat}, starring {who}.',
  },
  {
    id: 'cat-web-04',
    lens: 'website',
    label: 'Live Map Experience',
    template:
      'Design a cozy interactive map centered {where} where visitors can pin moments of {who} {doingWhat}.',
  },
  {
    id: 'cat-web-05',
    lens: 'website',
    label: 'Daily Micro-Ritual',
    template:
      'Shrink "{who} {doingWhat}" into a calm 60-second daily browser ritual that rewards streaks {forWhat}.',
  },
  {
    id: 'cat-web-06',
    lens: 'website',
    label: 'Playable Simulator',
    template:
      'Build a tactile drag-and-drop web simulator set {where} where players balance resources {forWhat}.',
  },
  {
    id: 'cat-web-07',
    lens: 'website',
    label: 'Shareable Card Maker',
    template:
      'Make a web generator that lets {who} design and export printable postcards about {doingWhat} {where}.',
  },
  {
    id: 'cat-web-08',
    lens: 'website',
    label: 'Browser Extension Twist',
    template:
      'If this idea lived as a cheeky browser extension, what tiny overlay would appear while {who} is {doingWhat}?',
  },
  {
    id: 'cat-web-09',
    lens: 'website',
    label: 'Quiz / Diagnostic Funnel',
    template:
      'Reframe "{doingWhat} {where}" as a delightful 5-question interactive quiz that ends with a custom plan {forWhat}.',
  },
  {
    id: 'cat-web-10',
    lens: 'website',
    label: 'Digital Zine Issue',
    template:
      'Lay out an interactive web zine chronicling {who} {doingWhat} {where}, complete with fake ads and margin notes.',
  },
  {
    id: 'cat-web-11',
    lens: 'website',
    label: 'Tiny SaaS Utility',
    template:
      'Strip away the silliness for one minute: what genuinely useful paid micro-tool does {who} secretly need {forWhat}?',
  },

  // Twist lens (11)
  {
    id: 'cat-twist-01',
    lens: 'twist',
    label: 'Flip the Villain',
    template:
      'Keep {doingWhat} {where}, but now {who} is accidentally the obstacle standing in the way of {forWhat}.',
  },
  {
    id: 'cat-twist-02',
    lens: 'twist',
    label: 'Scale It 100×',
    template:
      'Blow this up to festival scale: what breaks first when ten thousand copies of {who} start {doingWhat} {where}?',
  },
  {
    id: 'cat-twist-03',
    lens: 'twist',
    label: 'Pocket-Sized Edition',
    template:
      'Shrink the whole premise so it fits in a coat pocket: how does {who} pull off {doingWhat} with zero spectacle?',
  },
  {
    id: 'cat-twist-04',
    lens: 'twist',
    label: 'Make It Cozy',
    template:
      'Remove all panic and rivalry. How does "{who} {doingWhat} {where}" become the gentlest comfort project {forWhat}?',
  },
  {
    id: 'cat-twist-05',
    lens: 'twist',
    label: 'Reverse the Goal',
    template:
      'What if {who} is actually trying to stop everyone else from {doingWhat} {where} — and why would that be hilarious?',
  },
  {
    id: 'cat-twist-06',
    lens: 'twist',
    label: 'Fifty Years Earlier',
    template:
      'Rewind five decades: how would {who} accomplish {doingWhat} {where} using only paper, landline phones, and chalk?',
  },
  {
    id: 'cat-twist-07',
    lens: 'twist',
    label: 'Secret Underground Club',
    template:
      'Turn "{doingWhat} {where}" into an invite-only midnight club. What is the ridiculous password {forWhat}?',
  },
  {
    id: 'cat-twist-08',
    lens: 'twist',
    label: 'Two-Player Co-Op',
    template:
      'Split {who} into two mismatched partners who can only succeed at {doingWhat} if each hides half the rules.',
  },
  {
    id: 'cat-twist-09',
    lens: 'twist',
    label: 'Wrong Tool, Right Result',
    template:
      'Imagine {who} insists on using completely wrong everyday gear for {doingWhat} — yet somehow pulls off {forWhat}.',
  },
  {
    id: 'cat-twist-10',
    lens: 'twist',
    label: 'Documentary Lens',
    template:
      'Treat "{who} {doingWhat} {where}" with deadpan nature-documentary seriousness. What narrates the climax?',
  },
  {
    id: 'cat-twist-11',
    lens: 'twist',
    label: 'Accidental Viral Hit',
    template:
      'Someone filmed 12 seconds of {who} {doingWhat} {where}. Why did the internet obsess over it overnight?',
  },

  // Constraint lens (11)
  {
    id: 'cat-con-01',
    lens: 'constraint',
    label: 'Weekend MVP',
    template:
      'You have 48 hours and zero budget to prove "{who} {doingWhat} {forWhat}". What is the smallest version you can ship Sunday night?',
  },
  {
    id: 'cat-con-02',
    lens: 'constraint',
    label: 'Zero Text Allowed',
    template:
      'Explain "{who} {doingWhat} {where}" using only icons, sound cues, and color shifts — no paragraphs allowed.',
  },
  {
    id: 'cat-con-03',
    lens: 'constraint',
    label: 'One Button Only',
    template:
      'Compress the entire experience for {who} {doingWhat} into one giant irresistible button. What happens on click 1 vs. click 10?',
  },
  {
    id: 'cat-con-04',
    lens: 'constraint',
    label: 'Printable Single Sheet',
    template:
      'Design an offline paper version of "{doingWhat} {where}" that fits on one double-sided A4 sheet {forWhat}.',
  },
  {
    id: 'cat-con-05',
    lens: 'constraint',
    label: 'Offline-Only Rule',
    template:
      'Zero Wi-Fi, zero cloud, zero accounts. How does {who} still deliver {forWhat} entirely inside a local device or room?',
  },
  {
    id: 'cat-con-06',
    lens: 'constraint',
    label: 'Three-Minute Session',
    template:
      'A user only has three spare minutes {where}. How do you deliver a full beginning, middle, and laugh {forWhat}?',
  },
  {
    id: 'cat-con-07',
    lens: 'constraint',
    label: 'Tiny Color Palette',
    template:
      'Build the brand mood for "{who} {doingWhat}" using just two ink colors and one paper texture. What vibe wins?',
  },
  {
    id: 'cat-con-08',
    lens: 'constraint',
    label: 'Audio-First Prototype',
    template:
      'Close your eyes: if someone could only hear "{who} {doingWhat} {where}", what three sounds tell the whole story?',
  },
  {
    id: 'cat-con-09',
    lens: 'constraint',
    label: 'No Screens Inside',
    template:
      'Ban phones for an hour {where}. What tactile physical kit lets {who} carry out {doingWhat} together?',
  },
  {
    id: 'cat-con-10',
    lens: 'constraint',
    label: 'Accessible by Default',
    template:
      'Make "{doingWhat} {forWhat}" effortless with keyboard-only controls, crisp contrast, and calm pacing for {who}.',
  },
  {
    id: 'cat-con-11',
    lens: 'constraint',
    label: 'Public Library Budget',
    template:
      'You get $25 and a stack of index cards {where}. How do you test whether people truly care {forWhat}?',
  },

  // Audience lens (11)
  {
    id: 'cat-aud-01',
    lens: 'audience',
    label: 'Curious 10-Year-Old',
    template:
      'Re-pitch "{who} {doingWhat} {where}" so a curious 10-year-old immediately shouts "Can I try it right now?"',
  },
  {
    id: 'cat-aud-02',
    lens: 'audience',
    label: 'Burnt-Out Maker',
    template:
      'How would a tired designer or developer use "{doingWhat} {where}" on a Friday afternoon {forWhat}?',
  },
  {
    id: 'cat-aud-03',
    lens: 'audience',
    label: 'Sleepy Commuter',
    template:
      'Tailor "{who} {doingWhat}" for one-handed thumb use on a bouncy bus ride, ending before the next stop.',
  },
  {
    id: 'cat-aud-04',
    lens: 'audience',
    label: 'Classroom Icebreaker',
    template:
      'Adapt "{who} {doingWhat} {where}" into a 5-minute group warm-up that makes even the shyest student grin.',
  },
  {
    id: 'cat-aud-05',
    lens: 'audience',
    label: 'Skeptical Investor',
    template:
      'Without laughing, give a crisp two-sentence pitch explaining why {who} {doingWhat} {forWhat} secretly has a cult market.',
  },
  {
    id: 'cat-aud-06',
    lens: 'audience',
    label: 'First-Time Host',
    template:
      'How could a nervous party host run "{doingWhat} {where}" as a low-effort activity that breaks awkward silence?',
  },
  {
    id: 'cat-aud-07',
    lens: 'audience',
    label: 'Grandparent & Grandkid',
    template:
      'Make "{who} {doingWhat} {where}" bridge two generations so both have an unfair advantage at different moments.',
  },
  {
    id: 'cat-aud-08',
    lens: 'audience',
    label: 'Solo Rainy-Day Dreamer',
    template:
      'Shape "{doingWhat} {forWhat}" for one person with a mug of tea who wants quiet wonder instead of competition.',
  },
  {
    id: 'cat-aud-09',
    lens: 'audience',
    label: 'Remote Design Team',
    template:
      'Turn "{who} {doingWhat} {where}" into an async team ritual that replaces one dull weekly status slide.',
  },
  {
    id: 'cat-aud-10',
    lens: 'audience',
    label: 'Local Shopkeeper',
    template:
      'How could a quirky corner shop turn "{who} {doingWhat}" into a window display or loyalty stamp {forWhat}?',
  },
  {
    id: 'cat-aud-11',
    lens: 'audience',
    label: 'Indie Game Fans',
    template:
      'Identify the single irresistible loop inside "{who} {doingWhat} {where}" that indie game fans would replay all week.',
  },
];
