import { z } from 'zod';
import { ThemeSchema, AnnouncementSchema, sectionDefaults, blockDefaults } from './store-document.js';

/**
 * Theme store catalogue — 22 complete storefront presets from the design
 * system. Each theme bundles:
 *   theme         full ThemeSchema token set (fonts, schemes, button, …)
 *   announcement  a ready-made announcement bar
 *   sections      a curated home-page composition (compact descriptors;
 *                 expand with themeHomeSections())
 * plus gallery metadata (category, tags, badge, brand, tagline).
 *
 * Scheme roles are consistent across every theme:
 *   s1 primary surface · s2 secondary tint · s3 feature/dark · s4 accent
 */
export const THEME_CATEGORIES = [
  'All',
  'Minimal',
  'Bold',
  'Editorial',
  'Luxe',
  'Playful',
  'Fashion',
  'Food & drink',
  'Beauty',
  'Wellness',
  'Home',
  'Outdoor',
  'Vintage',
  'Art',
  'Books',
  'Garden',
];

export const STORE_THEMES = [
  {
    id: 'aperture',
    name: 'Aperture',
    brand: 'Maison',
    tagline: 'Type-led editorial layout with generous whitespace.',
    cat: 'Editorial',
    tags: ['Minimal', 'Serif'],
    badge: 'Popular',
    announcement: {
      enabled: true,
      messages: ['Complimentary shipping on every order over $80'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Newsreader',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Paper',
          bg: '#FBF8F1',
          text: '#1A1714',
          muted: '#7A7268',
          btnBg: '#1A1714',
          btnText: '#FBF8F1',
        },
        {
          id: 's2',
          name: 'Linen',
          bg: '#F0EADC',
          text: '#1A1714',
          muted: '#6B6457',
          btnBg: '#1A1714',
          btnText: '#FBF8F1',
        },
        {
          id: 's3',
          name: 'Ink',
          bg: '#1A1714',
          text: '#F4EEE2',
          muted: '#A99F90',
          btnBg: '#F4EEE2',
          btnText: '#1A1714',
        },
        {
          id: 's4',
          name: 'Clay',
          bg: '#C2613D',
          text: '#FFF7F0',
          muted: '#F0D2C2',
          btnBg: '#1A1714',
          btnText: '#FFF7F0',
        },
      ],
      button: {
        radius: 0,
        style: 'outline',
      },
      radius: 2,
      space: 1.25,
      shadow: 'none',
      container: 1180,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 460,
        },
        texts: [
          'The art of the everyday object',
          'A considered collection, photographed in natural light and made to last.',
          'Explore the edit',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Designed in studio',
          'We work with a small group of makers, releasing in limited runs a few times each year.',
          'Our story',
        ],
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Material honesty',
          'Solid brass, full-grain leather, kiln-fired stoneware. Nothing hidden, nothing wasted.',
          'Shop the range',
        ],
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'New arrivals',
          count: 4,
        },
      },
      {
        type: 'gallery',
        scheme: 's2',
        settings: {
          heading: 'In the wild',
          columns: 3,
        },
      },
      {
        type: 'testimonials',
        scheme: 's1',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'The dispatch',
          text: 'Quiet updates on new releases. A few times a year, never more.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'vertex',
    name: 'Vertex',
    brand: 'VOLT',
    tagline: 'Dense, conversion-first grid with a bold accent.',
    cat: 'Bold',
    tags: ['Conversion', 'Dark'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Mid-season sale — up to 40% off. Ends Sunday.'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Space Grotesk',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Cloud',
          bg: '#F4F6F9',
          text: '#0B1220',
          muted: '#5B6677',
          btnBg: '#0B1220',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Mist',
          bg: '#E7ECF3',
          text: '#0B1220',
          muted: '#566173',
          btnBg: '#2F6BFF',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Midnight',
          bg: '#0B1220',
          text: '#EAF0FA',
          muted: '#8A97AC',
          btnBg: '#2F6BFF',
          btnText: '#FFFFFF',
        },
        {
          id: 's4',
          name: 'Electric',
          bg: '#2F6BFF',
          text: '#FFFFFF',
          muted: '#C9DAFF',
          btnBg: '#0B1220',
          btnText: '#FFFFFF',
        },
      ],
      button: {
        radius: 8,
        style: 'solid',
      },
      radius: 10,
      space: 0.95,
      shadow: 'md',
      container: 1280,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 420,
        },
        texts: [
          'Gear that keeps up',
          'Performance essentials engineered for the daily grind. Free returns, always.',
          'Shop bestsellers',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'Free 2-day shipping · 60-day returns · Price-match guarantee · Members save 10%',
          speed: 24,
        },
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Shop by category',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Trending now',
          count: 4,
        },
      },
      {
        type: 'multicolumn',
        scheme: 's2',
      },
      {
        type: 'featured_product',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Join the list, save 10%',
          text: 'First dibs on drops and members-only pricing.',
        },
      },
    ],
  },
  {
    id: 'mono',
    name: 'Mono',
    brand: 'OBJECT',
    tagline: 'Uncompromising monochrome with sharp corners.',
    cat: 'Minimal',
    tags: ['Mono', 'Studio'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['New in — the Winter Index is live'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Archivo',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'White',
          bg: '#FFFFFF',
          text: '#0A0A0A',
          muted: '#737373',
          btnBg: '#0A0A0A',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Smoke',
          bg: '#F4F4F4',
          text: '#0A0A0A',
          muted: '#6B6B6B',
          btnBg: '#0A0A0A',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Carbon',
          bg: '#0A0A0A',
          text: '#FAFAFA',
          muted: '#9A9A9A',
          btnBg: '#FAFAFA',
          btnText: '#0A0A0A',
        },
        {
          id: 's4',
          name: 'Steel',
          bg: '#262626',
          text: '#FAFAFA',
          muted: '#A3A3A3',
          btnBg: '#FAFAFA',
          btnText: '#0A0A0A',
        },
      ],
      button: {
        radius: 0,
        style: 'solid',
      },
      radius: 0,
      space: 1.1,
      shadow: 'none',
      container: 1200,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Form. Function. Nothing else.',
          'A monochrome wardrobe of essentials, cut from heavyweight cloth.',
          'Shop the index',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Made to be worn out',
          'Every piece is washed, stress-tested and built to outlast the season.',
          'Our standards',
        ],
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'The essentials',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'One palette, endless pairings',
          'Black, bone and grey. Designed so everything works with everything.',
          'Build a set',
        ],
      },
      {
        type: 'logo_list',
        scheme: 's1',
        settings: {
          heading: 'Stocked at',
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'faq',
        scheme: 's1',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Index updates',
          text: 'Restocks and new releases, monthly.',
        },
      },
    ],
  },
  {
    id: 'terra',
    name: 'Terra',
    brand: 'Harvest',
    tagline: 'Warm, hand-crafted feel for food & makers.',
    cat: 'Food & drink',
    tags: ['Warm', 'Serif'],
    badge: 'Popular',
    announcement: {
      enabled: true,
      messages: ['Roasted to order · Free local delivery over $50'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'DM Serif Display',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Oat',
          bg: '#F6EFE3',
          text: '#2A2016',
          muted: '#857359',
          btnBg: '#7A3B22',
          btnText: '#FBF4EA',
        },
        {
          id: 's2',
          name: 'Almond',
          bg: '#EADFCB',
          text: '#2A2016',
          muted: '#6F5E45',
          btnBg: '#7A3B22',
          btnText: '#FBF4EA',
        },
        {
          id: 's3',
          name: 'Cacao',
          bg: '#2A1C12',
          text: '#F2E3CF',
          muted: '#B8A284',
          btnBg: '#D98A4E',
          btnText: '#2A1C12',
        },
        {
          id: 's4',
          name: 'Honey',
          bg: '#D98A4E',
          text: '#3A2410',
          muted: '#7A5226',
          btnBg: '#2A1C12',
          btnText: '#FBF4EA',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 18,
      space: 1.1,
      shadow: 'sm',
      container: 1180,
    },
    sections: [
      {
        type: 'image_banner',
        scheme: 's3',
        settings: {
          minH: 460,
          overlay: 45,
        },
        texts: [
          'Small-batch, every batch',
          'Stone-ground, slow-roasted and packed by hand in our kitchen.',
          'Shop the pantry',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'From the source',
          'We buy direct from growers we know by name, and roast within walking distance of the café.',
          'Meet the makers',
        ],
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Ground for your brew',
          'Tell us how you make it and we grind to match — espresso, filter or press.',
          'Build a box',
        ],
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'This week’s roasts',
          count: 4,
        },
      },
      {
        type: 'gallery',
        scheme: 's1',
        settings: {
          heading: 'In the kitchen',
          columns: 3,
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Roast notes',
          text: 'Brew guides and new releases. No spam, ever.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'lumen',
    name: 'Lumen',
    brand: 'Lumière',
    tagline: 'Quiet luxury — serif, gold and deep shadow.',
    cat: 'Luxe',
    tags: ['Premium', 'Dark'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Complimentary engraving on all orders'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Pearl',
          bg: '#F7F5F0',
          text: '#1C1B18',
          muted: '#8C887E',
          btnBg: '#1C1B18',
          btnText: '#F7F5F0',
        },
        {
          id: 's2',
          name: 'Champagne',
          bg: '#ECE6D8',
          text: '#1C1B18',
          muted: '#7D7869',
          btnBg: '#B08D3E',
          btnText: '#1C1B18',
        },
        {
          id: 's3',
          name: 'Onyx',
          bg: '#14130F',
          text: '#EFE9DB',
          muted: '#A39C8A',
          btnBg: '#C8A24A',
          btnText: '#14130F',
        },
        {
          id: 's4',
          name: 'Gold',
          bg: '#B08D3E',
          text: '#1C1B18',
          muted: '#5A4A1E',
          btnBg: '#14130F',
          btnText: '#EFE9DB',
        },
      ],
      button: {
        radius: 2,
        style: 'outline',
      },
      radius: 4,
      space: 1.3,
      shadow: 'none',
      container: 1160,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 480,
        },
        texts: [
          'Heirlooms for the modern wrist',
          'Hand-finished timepieces, assembled in limited series and numbered by hand.',
          'View the collection',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'A century of craft',
          'Movements refined over four generations, cased in recycled gold and sapphire.',
          'The maison',
        ],
      },
      {
        type: 'featured_product',
        scheme: 's1',
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Made to be passed on',
          'Each piece arrives with a lifetime service promise and a hand-signed certificate.',
          'Our guarantee',
        ],
      },
      {
        type: 'gallery',
        scheme: 's1',
        settings: {
          heading: 'The atelier',
          columns: 3,
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Private viewings',
          text: 'Be the first to see new series and one-of-a-kind pieces.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'bloom',
    name: 'Bloom',
    brand: 'Pip & Co',
    tagline: 'Bright, rounded and playful — made to delight.',
    cat: 'Playful',
    tags: ['Fun', 'Bright'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Free sticker pack with every order ✺'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Bubble',
          bg: '#FFF7FB',
          text: '#3A1D4A',
          muted: '#8A6B95',
          btnBg: '#E84393',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Mint',
          bg: '#EAF8F1',
          text: '#14322A',
          muted: '#5B7C70',
          btnBg: '#10B981',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Grape',
          bg: '#4C2A85',
          text: '#FBEFFF',
          muted: '#C7AEE6',
          btnBg: '#FFD166',
          btnText: '#3A1D4A',
        },
        {
          id: 's4',
          name: 'Sunny',
          bg: '#FFD166',
          text: '#4A2E00',
          muted: '#8A6A1E',
          btnBg: '#4C2A85',
          btnText: '#FFF7FB',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 22,
      space: 1.1,
      shadow: 'lg',
      container: 1240,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Little things, big smiles',
          'Colourful goods for kids and the young at heart. Designed to be loved hard.',
          'Start exploring',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'New drops weekly · Wrapped with care · Happy returns · Made to play',
          speed: 22,
        },
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Pick a world',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Crowd favourites',
          count: 4,
        },
      },
      {
        type: 'multicolumn',
        scheme: 's2',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'countdown',
        scheme: 's3',
        settings: {
          heading: 'Birthday sale ends in',
        },
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Join the club',
          text: 'Surprise treats, early drops and the occasional joke.',
        },
      },
    ],
  },
  {
    id: 'forge',
    name: 'Forge',
    brand: 'FORGE',
    tagline: 'High-contrast streetwear with a hot accent.',
    cat: 'Fashion',
    tags: ['Street', 'Bold'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['DROP 04 — live now while stocks last'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Archivo',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Bone',
          bg: '#EFEAE2',
          text: '#111111',
          muted: '#6E665B',
          btnBg: '#111111',
          btnText: '#EFEAE2',
        },
        {
          id: 's2',
          name: 'Concrete',
          bg: '#DCD6CB',
          text: '#111111',
          muted: '#5F574B',
          btnBg: '#FF4D00',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Tar',
          bg: '#111111',
          text: '#F2EEE6',
          muted: '#9A9388',
          btnBg: '#FF4D00',
          btnText: '#111111',
        },
        {
          id: 's4',
          name: 'Blaze',
          bg: '#FF4D00',
          text: '#111111',
          muted: '#5A2500',
          btnBg: '#111111',
          btnText: '#F2EEE6',
        },
      ],
      button: {
        radius: 0,
        style: 'solid',
      },
      radius: 2,
      space: 0.95,
      shadow: 'none',
      container: 1280,
    },
    sections: [
      {
        type: 'image_banner',
        scheme: 's3',
        settings: {
          minH: 480,
          overlay: 50,
        },
        texts: [
          'Built for the street',
          'Heavyweight basics and limited drops. When it’s gone, it’s gone.',
          'Shop the drop',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'DROP 04 · MEMBERS GET EARLY ACCESS · FREE SHIPPING OVER $120 · NO RESTOCKS',
          speed: 20,
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'The lineup',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Cut heavy, built hard',
          '14oz cotton, double-stitched seams and a fit that holds up wash after wash.',
          'See the specs',
        ],
      },
      {
        type: 'gallery',
        scheme: 's1',
        settings: {
          heading: 'On the block',
          columns: 3,
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Get the drop alerts',
          text: 'Early access codes land here first. Don’t sleep on it.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'coast',
    name: 'Coast',
    brand: 'Saltwater',
    tagline: 'Airy, fresh and calm — clean modern retail.',
    cat: 'Minimal',
    tags: ['Clean', 'Airy'],
    badge: 'Popular',
    announcement: {
      enabled: true,
      messages: ['Carbon-neutral shipping on every order'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Surf',
          bg: '#F5FAFB',
          text: '#0E2A33',
          muted: '#5C7882',
          btnBg: '#0E7C86',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Foam',
          bg: '#E4F2F1',
          text: '#0E2A33',
          muted: '#547069',
          btnBg: '#0E7C86',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Deep',
          bg: '#0E2A33',
          text: '#E8F4F4',
          muted: '#8FB0B3',
          btnBg: '#2BB6AE',
          btnText: '#062028',
        },
        {
          id: 's4',
          name: 'Aqua',
          bg: '#2BB6AE',
          text: '#04221F',
          muted: '#0A4A45',
          btnBg: '#0E2A33',
          btnText: '#E8F4F4',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 16,
      space: 1.15,
      shadow: 'sm',
      container: 1200,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Made for the open air',
          'Lightweight gear and clean basics for life by the water.',
          'Shop new in',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Find your fit',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Fresh this week',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Kinder materials',
          'Recycled fibres and water-based dyes, without cutting corners on feel.',
          'Our promise',
        ],
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Stay in the loop',
          text: 'New arrivals and the odd tide-table tip.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'atlas',
    name: 'Atlas',
    brand: 'Atlas',
    tagline: 'Modern tech retail with an electric indigo.',
    cat: 'Bold',
    tags: ['Modern', 'Tech'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['0% finance available at checkout'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Space Grotesk',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Frost',
          bg: '#F6F7FB',
          text: '#14122B',
          muted: '#5C5A78',
          btnBg: '#4F46E5',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Lilac',
          bg: '#ECEAF8',
          text: '#14122B',
          muted: '#565477',
          btnBg: '#4F46E5',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Nebula',
          bg: '#14122B',
          text: '#ECEBFA',
          muted: '#918FB8',
          btnBg: '#7C6CFF',
          btnText: '#0B0A1A',
        },
        {
          id: 's4',
          name: 'Violet',
          bg: '#7C6CFF',
          text: '#0B0A1A',
          muted: '#241F5A',
          btnBg: '#14122B',
          btnText: '#ECEBFA',
        },
      ],
      button: {
        radius: 12,
        style: 'solid',
      },
      radius: 14,
      space: 1,
      shadow: 'md',
      container: 1280,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Tech that earns its place',
          'Thoughtfully made devices and accessories, reviewed and ready to ship.',
          'Shop the range',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'Free next-day delivery · 2-year warranty · 30-day trial · Trade-in welcome',
          speed: 24,
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Best sellers',
          count: 4,
        },
      },
      {
        type: 'featured_product',
        scheme: 's2',
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Launch alerts',
          text: 'Get notified the moment new gear lands.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'petal',
    name: 'Petal',
    brand: 'Glow Lab',
    tagline: 'Soft, blushing beauty store with airy type.',
    cat: 'Beauty',
    tags: ['Soft', 'Clean'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Free 3-piece sample set with orders over $45'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Blush',
          bg: '#FDF3F2',
          text: '#3A2A2E',
          muted: '#9A7D82',
          btnBg: '#C26E72',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Petal',
          bg: '#F8E6E5',
          text: '#3A2A2E',
          muted: '#8E6F74',
          btnBg: '#C26E72',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Rosewood',
          bg: '#4A2F33',
          text: '#FBEDEC',
          muted: '#C9A6A9',
          btnBg: '#E8B4B0',
          btnText: '#3A2A2E',
        },
        {
          id: 's4',
          name: 'Coral',
          bg: '#E8A6A0',
          text: '#3A2026',
          muted: '#7E4A48',
          btnBg: '#4A2F33',
          btnText: '#FBEDEC',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 20,
      space: 1.2,
      shadow: 'sm',
      container: 1180,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's2',
        settings: {
          minH: 440,
        },
        texts: [
          'Skin that speaks for itself',
          'Clean, dermatologist-tested formulas made for everyday glow.',
          'Shop the ritual',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Kind to skin, always',
          'Vegan, cruelty-free and fragrance-optional. Backed by real results.',
          'Our promise',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Build your routine',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Cult favourites',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Backed by science',
          'Clinically dosed actives, never watered down. Full ingredient lists on every label.',
          'See the studies',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's1',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Glow notes',
          text: 'Skin tips and early access to new drops.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'verdant',
    name: 'Verdant',
    brand: 'Botanica',
    tagline: 'Calm, herbal wellness with deep greens.',
    cat: 'Wellness',
    tags: ['Natural', 'Calm'],
    badge: 'Popular',
    announcement: {
      enabled: true,
      messages: ['Plant-based, third-party tested · Free shipping over $60'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Newsreader',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Linen',
          bg: '#F4F2E9',
          text: '#22301F',
          muted: '#6E7A60',
          btnBg: '#33502F',
          btnText: '#F4F2E9',
        },
        {
          id: 's2',
          name: 'Sage',
          bg: '#E2E8D5',
          text: '#22301F',
          muted: '#637056',
          btnBg: '#33502F',
          btnText: '#F4F2E9',
        },
        {
          id: 's3',
          name: 'Pine',
          bg: '#1F2E1C',
          text: '#E8EEDD',
          muted: '#9FB08C',
          btnBg: '#A7C957',
          btnText: '#1F2E1C',
        },
        {
          id: 's4',
          name: 'Leaf',
          bg: '#A7C957',
          text: '#1B2814',
          muted: '#566B2C',
          btnBg: '#1F2E1C',
          btnText: '#E8EEDD',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 16,
      space: 1.25,
      shadow: 'sm',
      container: 1160,
    },
    sections: [
      {
        type: 'image_banner',
        scheme: 's3',
        settings: {
          minH: 460,
          overlay: 45,
        },
        texts: [
          'Wellness, rooted in plants',
          'Adaptogens, botanicals and daily rituals to help you feel grounded.',
          'Shop remedies',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Sourced with care',
          'Organically grown, ethically harvested and blended in small batches.',
          'Our sourcing',
        ],
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Daily essentials',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Made to fit your day',
          'Tinctures, teas and powders that slot into your morning without the fuss.',
          'Build a ritual',
        ],
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'The grounding list',
          text: 'Seasonal rituals and restock alerts.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'hearth',
    name: 'Hearth',
    brand: 'Maison Living',
    tagline: 'Warm home & interiors with quiet serif tone.',
    cat: 'Home',
    tags: ['Cosy', 'Serif'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['Free interior styling guide with every order'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Newsreader',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Chalk',
          bg: '#F6F2EC',
          text: '#2C2620',
          muted: '#85796A',
          btnBg: '#2C2620',
          btnText: '#F6F2EC',
        },
        {
          id: 's2',
          name: 'Putty',
          bg: '#E8E0D3',
          text: '#2C2620',
          muted: '#776B5B',
          btnBg: '#9C6B3F',
          btnText: '#FFF8EF',
        },
        {
          id: 's3',
          name: 'Walnut',
          bg: '#2C2620',
          text: '#EFE7DA',
          muted: '#A99B88',
          btnBg: '#C99362',
          btnText: '#2C2620',
        },
        {
          id: 's4',
          name: 'Ochre',
          bg: '#C99362',
          text: '#2A2014',
          muted: '#6E4E2C',
          btnBg: '#2C2620',
          btnText: '#EFE7DA',
        },
      ],
      button: {
        radius: 4,
        style: 'outline',
      },
      radius: 8,
      space: 1.2,
      shadow: 'sm',
      container: 1200,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 460,
        },
        texts: [
          'Make every room feel like home',
          'Considered furniture and homeware, built to live with for years.',
          'Shop the collection',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Shop by room',
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Built to last a lifetime',
          'Solid timber, natural fibres and joinery that holds. No flat-pack shortcuts.',
          'How it’s made',
        ],
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'New for the season',
          count: 4,
        },
      },
      {
        type: 'gallery',
        scheme: 's1',
        settings: {
          heading: 'At home with us',
          columns: 3,
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Join the house list',
          text: 'Styling ideas and first looks at new ranges.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'summit',
    name: 'Summit',
    brand: 'Northbound',
    tagline: 'Rugged outdoor gear with a topographic edge.',
    cat: 'Outdoor',
    tags: ['Rugged', 'Bold'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Lifetime repair guarantee on all gear'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Archivo',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Fog',
          bg: '#EEF1ED',
          text: '#1B241F',
          muted: '#5E6B61',
          btnBg: '#1B241F',
          btnText: '#EEF1ED',
        },
        {
          id: 's2',
          name: 'Stone',
          bg: '#DCE0D9',
          text: '#1B241F',
          muted: '#56625A',
          btnBg: '#3E5641',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Spruce',
          bg: '#13201A',
          text: '#E4EBE2',
          muted: '#8DA08F',
          btnBg: '#E2703A',
          btnText: '#13201A',
        },
        {
          id: 's4',
          name: 'Ember',
          bg: '#E2703A',
          text: '#1A0F08',
          muted: '#7A3A18',
          btnBg: '#13201A',
          btnText: '#E4EBE2',
        },
      ],
      button: {
        radius: 6,
        style: 'solid',
      },
      radius: 8,
      space: 1,
      shadow: 'md',
      container: 1280,
    },
    sections: [
      {
        type: 'image_banner',
        scheme: 's3',
        settings: {
          minH: 480,
          overlay: 50,
        },
        texts: [
          'Built for the backcountry',
          'Technical layers and packs tested where the trail ends.',
          'Shop the kit',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'Lifetime repairs · Free shipping over $90 · Tested in the field · Carbon-neutral delivery',
          speed: 22,
        },
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Gear up',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Trail-tested favourites',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Made to be repaired',
          'Every seam, zip and buckle is replaceable. Send it back and we’ll fix it.',
          'Our guarantee',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Field notes',
          text: 'Route guides, gear drops and trail intel.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'cellar',
    name: 'Cellar',
    brand: 'Vin & Co',
    tagline: 'Moody wine & spirits shop with deep claret.',
    cat: 'Food & drink',
    tags: ['Moody', 'Serif'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['Free bottle with your first case · Must be 21+'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'DM Serif Display',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Parchment',
          bg: '#F5EFE6',
          text: '#2A1116',
          muted: '#8A6A6E',
          btnBg: '#5E1622',
          btnText: '#F5EFE6',
        },
        {
          id: 's2',
          name: 'Dusk',
          bg: '#E7DACB',
          text: '#2A1116',
          muted: '#7C5F58',
          btnBg: '#5E1622',
          btnText: '#F5EFE6',
        },
        {
          id: 's3',
          name: 'Claret',
          bg: '#2A0E13',
          text: '#EFD9CC',
          muted: '#B08A82',
          btnBg: '#B8893C',
          btnText: '#2A0E13',
        },
        {
          id: 's4',
          name: 'Gilt',
          bg: '#B8893C',
          text: '#241007',
          muted: '#6A4A18',
          btnBg: '#2A0E13',
          btnText: '#EFD9CC',
        },
      ],
      button: {
        radius: 2,
        style: 'outline',
      },
      radius: 4,
      space: 1.25,
      shadow: 'none',
      container: 1160,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 470,
        },
        texts: [
          'Cellar-worthy, delivered',
          'Hand-picked bottles from small growers, chosen by our sommeliers.',
          'Explore the list',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Chosen, not stocked',
          'We taste everything. If it isn’t worth pouring twice, it doesn’t make the shelf.',
          'Meet the team',
        ],
      },
      {
        type: 'featured_product',
        scheme: 's1',
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'This month’s picks',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'A club worth joining',
          'Six bottles, every season, matched to your taste and notes from the maker.',
          'Join the club',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Cellar notes',
          text: 'New arrivals, tastings and the occasional rare find.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'nouveau',
    name: 'Nouveau',
    brand: 'Atelier 1920',
    tagline: 'Retro art-deco flair with gold geometry.',
    cat: 'Vintage',
    tags: ['Retro', 'Deco'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Hand-numbered editions · Restored & ready to ship'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Ivory',
          bg: '#F3EEE3',
          text: '#1A2230',
          muted: '#6E7585',
          btnBg: '#1A2230',
          btnText: '#F3EEE3',
        },
        {
          id: 's2',
          name: 'Teal',
          bg: '#D6E2DF',
          text: '#10242A',
          muted: '#5A7077',
          btnBg: '#0E5C5C',
          btnText: '#F3EEE3',
        },
        {
          id: 's3',
          name: 'Navy',
          bg: '#101A2C',
          text: '#EDE2C8',
          muted: '#8C90A4',
          btnBg: '#C9A24B',
          btnText: '#101A2C',
        },
        {
          id: 's4',
          name: 'Brass',
          bg: '#C9A24B',
          text: '#1A1408',
          muted: '#665018',
          btnBg: '#101A2C',
          btnText: '#EDE2C8',
        },
      ],
      button: {
        radius: 0,
        style: 'solid',
      },
      radius: 2,
      space: 1.2,
      shadow: 'none',
      container: 1180,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 470,
        },
        texts: [
          'The golden age, restored',
          'Salvaged design objects and reproductions from the deco era.',
          'Browse the archive',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Restored by hand',
          'Each piece is sourced, repaired and re-finished in our workshop before it ships.',
          'The workshop',
        ],
      },
      {
        type: 'gallery',
        scheme: 's2',
        settings: {
          heading: 'The collection',
          columns: 3,
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Just arrived',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: ['One of one', 'Most pieces are unique. When it’s gone, it’s gone for good.', 'How it works'],
      },
      {
        type: 'testimonials',
        scheme: 's1',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'The archive list',
          text: 'Be first to see new finds before they hit the floor.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'pulse',
    name: 'Pulse',
    brand: 'KINETIC',
    tagline: 'Neon-on-black sports & energy, high contrast.',
    cat: 'Bold',
    tags: ['Neon', 'Dark'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['Members get 2x rewards this week only'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Space Grotesk',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Paper',
          bg: '#F2F4F3',
          text: '#08110D',
          muted: '#566159',
          btnBg: '#08110D',
          btnText: '#D7FF3E',
        },
        {
          id: 's2',
          name: 'Ash',
          bg: '#E2E7E4',
          text: '#08110D',
          muted: '#4E5A52',
          btnBg: '#08110D',
          btnText: '#D7FF3E',
        },
        {
          id: 's3',
          name: 'Void',
          bg: '#08110D',
          text: '#EAF3EC',
          muted: '#7F8C83',
          btnBg: '#D7FF3E',
          btnText: '#08110D',
        },
        {
          id: 's4',
          name: 'Volt',
          bg: '#D7FF3E',
          text: '#08110D',
          muted: '#5C6B1E',
          btnBg: '#08110D',
          btnText: '#D7FF3E',
        },
      ],
      button: {
        radius: 8,
        style: 'solid',
      },
      radius: 12,
      space: 0.95,
      shadow: 'lg',
      container: 1280,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Train louder',
          'Performance apparel and supplements engineered to move with you.',
          'Shop performance',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'NEW PR DROP · FREE SHIPPING OVER $75 · MEMBERS SAVE 15% · FUEL YOUR GRIND',
          speed: 20,
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Top sellers',
          count: 4,
        },
      },
      {
        type: 'featured_product',
        scheme: 's3',
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'countdown',
        scheme: 's3',
        settings: {
          heading: 'Restock drops in',
        },
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Join the squad',
          text: 'Drops, training tips and member-only deals.',
        },
      },
    ],
  },
  {
    id: 'prism',
    name: 'Prism',
    brand: 'Editions',
    tagline: 'White-cube gallery shop for art & prints.',
    cat: 'Art',
    tags: ['Gallery', 'Mono'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Limited editions · Hand-signed & numbered'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Archivo',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Gallery',
          bg: '#FFFFFF',
          text: '#111111',
          muted: '#8A8A8A',
          btnBg: '#111111',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Plaster',
          bg: '#F0F0EE',
          text: '#111111',
          muted: '#777772',
          btnBg: '#111111',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Slate',
          bg: '#171717',
          text: '#F2F2F2',
          muted: '#9C9C9C',
          btnBg: '#F2F2F2',
          btnText: '#171717',
        },
        {
          id: 's4',
          name: 'Signal',
          bg: '#FF3B30',
          text: '#FFFFFF',
          muted: '#FFD0CC',
          btnBg: '#111111',
          btnText: '#FFFFFF',
        },
      ],
      button: {
        radius: 0,
        style: 'outline',
      },
      radius: 0,
      space: 1.3,
      shadow: 'none',
      container: 1280,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's1',
        settings: {
          minH: 360,
        },
        texts: [
          'Art for the wall, not the vault',
          'Original prints from emerging artists, released in small numbered editions.',
          'Browse editions',
        ],
      },
      {
        type: 'gallery',
        scheme: 's1',
        settings: {
          heading: 'Current edition',
          columns: 3,
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Available now',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Printed to last centuries',
          'Giclée on archival cotton rag, with a certificate of authenticity in every tube.',
          'On our process',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's3',
        texts: [
          'Supporting living artists',
          'Half of every sale goes straight to the artist. Always.',
          'Meet the roster',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's1',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'New drops, first',
          text: 'Editions sell out fast — get the heads-up.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'ledger',
    name: 'Ledger',
    brand: 'Margin & Co',
    tagline: 'Bookish, ink-on-paper shop for stationery & reads.',
    cat: 'Books',
    tags: ['Paper', 'Serif'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['Free bookmark set with every order'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Newsreader',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Foolscap',
          bg: '#FAF6EC',
          text: '#23211A',
          muted: '#7C7766',
          btnBg: '#23211A',
          btnText: '#FAF6EC',
        },
        {
          id: 's2',
          name: 'Manila',
          bg: '#EDE5D0',
          text: '#23211A',
          muted: '#726C58',
          btnBg: '#1F4A3D',
          btnText: '#FAF6EC',
        },
        {
          id: 's3',
          name: 'Ink',
          bg: '#1B2420',
          text: '#EDE7D6',
          muted: '#9DA197',
          btnBg: '#C9A24A',
          btnText: '#1B2420',
        },
        {
          id: 's4',
          name: 'Forest',
          bg: '#1F4A3D',
          text: '#F1EAD7',
          muted: '#9DB6AC',
          btnBg: '#F1EAD7',
          btnText: '#1F4A3D',
        },
      ],
      button: {
        radius: 2,
        style: 'outline',
      },
      radius: 4,
      space: 1.25,
      shadow: 'none',
      container: 1160,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 420,
        },
        texts: [
          'For people who still dog-ear pages',
          'Curated reads, fountain pens and paper worth writing on.',
          'Shop the shelf',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Browse the aisles',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Staff picks',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Read by humans, not algorithms',
          'Every title is chosen and reviewed by our booksellers. No sponsored shelves.',
          'Our picks',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'A second life for stories',
          'We take trade-ins and donate unsold stock to local libraries.',
          'Trade in books',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'The reading list',
          text: 'Monthly recommendations and new arrivals.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'sprout',
    name: 'Sprout',
    brand: 'Leaf & Loam',
    tagline: 'Fresh, friendly plant shop with crisp greens.',
    cat: 'Garden',
    tags: ['Fresh', 'Friendly'],
    badge: 'Popular',
    announcement: {
      enabled: true,
      messages: ['Happy-plant guarantee · 30 days, no quibbles'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Daylight',
          bg: '#FBFEF8',
          text: '#15301B',
          muted: '#5E7A5F',
          btnBg: '#2E7D32',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Sprout',
          bg: '#E6F4E1',
          text: '#15301B',
          muted: '#587657',
          btnBg: '#2E7D32',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Canopy',
          bg: '#163A22',
          text: '#E7F3E2',
          muted: '#9CC0A0',
          btnBg: '#9CE37D',
          btnText: '#163A22',
        },
        {
          id: 's4',
          name: 'Lime',
          bg: '#9CE37D',
          text: '#12320F',
          muted: '#4E7B33',
          btnBg: '#163A22',
          btnText: '#E7F3E2',
        },
      ],
      button: {
        radius: 24,
        style: 'solid',
      },
      radius: 18,
      space: 1.1,
      shadow: 'sm',
      container: 1200,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's2',
        settings: {
          minH: 420,
        },
        texts: [
          'Greener spaces, zero guesswork',
          'Easy-care houseplants delivered to your door, with care cards for every leaf.',
          'Shop plants',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Find your match',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Beginner-friendly',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'We pick the healthy ones',
          'Hand-selected from our nursery and packed to arrive thriving, not surviving.',
          'How we ship',
        ],
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'Grow with us',
          text: 'Care tips and new plant drops, monthly.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'ember',
    name: 'Ember',
    brand: 'Wick & Ember',
    tagline: 'Cosy candle & fragrance shop, warm and dim.',
    cat: 'Home',
    tags: ['Cosy', 'Warm'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Hand-poured in small batches · Free candle over $70'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Tallow',
          bg: '#F5EEE3',
          text: '#2A211A',
          muted: '#897C6C',
          btnBg: '#2A211A',
          btnText: '#F5EEE3',
        },
        {
          id: 's2',
          name: 'Smoke',
          bg: '#E6DCCC',
          text: '#2A211A',
          muted: '#766A58',
          btnBg: '#9A4F2C',
          btnText: '#FBF2E8',
        },
        {
          id: 's3',
          name: 'Hearth',
          bg: '#211712',
          text: '#F0E2D2',
          muted: '#B09A84',
          btnBg: '#E08A4A',
          btnText: '#211712',
        },
        {
          id: 's4',
          name: 'Flame',
          bg: '#E08A4A',
          text: '#2A140A',
          muted: '#7A4118',
          btnBg: '#211712',
          btnText: '#F0E2D2',
        },
      ],
      button: {
        radius: 2,
        style: 'outline',
      },
      radius: 6,
      space: 1.2,
      shadow: 'none',
      container: 1160,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 440,
        },
        texts: [
          'Light something worth lingering for',
          'Slow-burning soy candles and room scents, poured by hand.',
          'Shop the collection',
        ],
      },
      {
        type: 'rich_text',
        scheme: 's1',
        texts: [
          'Scents with a story',
          'Each fragrance is blended in-house and named for the moment it brings back.',
          'Our scents',
        ],
      },
      {
        type: 'featured_product',
        scheme: 's1',
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Best-loved scents',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Clean burn, clear conscience',
          'Soy and coconut wax, cotton wicks and refillable vessels.',
          'Why soy',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'The slow burn',
          text: 'Seasonal scents and restock news.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'halo',
    name: 'Halo',
    brand: 'Halo Optics',
    tagline: 'Crisp, modern eyewear with clean blue accents.',
    cat: 'Minimal',
    tags: ['Clean', 'Modern'],
    badge: null,
    announcement: {
      enabled: true,
      messages: ['Free home try-on · 5 frames, 5 days, $0'],
      href: '',
      scheme: 's3',
    },
    theme: {
      headingFont: 'Space Grotesk',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Optic',
          bg: '#F8FAFC',
          text: '#0F1B2D',
          muted: '#5E6B7E',
          btnBg: '#0F1B2D',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Haze',
          bg: '#E9EEF4',
          text: '#0F1B2D',
          muted: '#566378',
          btnBg: '#1E6FE0',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Indigo',
          bg: '#0F1B2D',
          text: '#E8EFF8',
          muted: '#8696AC',
          btnBg: '#4D9FFF',
          btnText: '#08111E',
        },
        {
          id: 's4',
          name: 'Azure',
          bg: '#1E6FE0',
          text: '#FFFFFF',
          muted: '#BBD6FF',
          btnBg: '#0F1B2D',
          btnText: '#FFFFFF',
        },
      ],
      button: {
        radius: 10,
        style: 'solid',
      },
      radius: 14,
      space: 1.1,
      shadow: 'sm',
      container: 1240,
    },
    sections: [
      {
        type: 'hero',
        scheme: 's3',
        settings: {
          minH: 420,
        },
        texts: [
          'Frames that fit your face, and your day',
          'Lightweight acetate and titanium eyewear, prescription-ready.',
          'Find your frames',
        ],
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Shop by shape',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'New frames',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'left',
        },
        texts: [
          'Try before you buy',
          'Pick five frames, try them at home for five days, send back the rest free.',
          'How try-on works',
        ],
      },
      {
        type: 'multicolumn',
        scheme: 's1',
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's4',
        settings: {
          heading: 'See what’s new',
          text: 'New frames and fit tips in your inbox.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
  {
    id: 'roam',
    name: 'Roam',
    brand: 'Wayfarer',
    tagline: 'Adventurous travel & luggage with desert tones.',
    cat: 'Bold',
    tags: ['Travel', 'Warm'],
    badge: 'New',
    announcement: {
      enabled: true,
      messages: ['Lifetime warranty · Free shipping worldwide'],
      href: '',
      scheme: 's4',
    },
    theme: {
      headingFont: 'Archivo',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Sand',
          bg: '#F6F0E6',
          text: '#2B211A',
          muted: '#8A7A66',
          btnBg: '#B5481F',
          btnText: '#FFF6EE',
        },
        {
          id: 's2',
          name: 'Dune',
          bg: '#EBDFC9',
          text: '#2B211A',
          muted: '#7E6E52',
          btnBg: '#1C5C63',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Canyon',
          bg: '#2A1812',
          text: '#F3E5D4',
          muted: '#B79A82',
          btnBg: '#E5713B',
          btnText: '#2A1812',
        },
        {
          id: 's4',
          name: 'Clay',
          bg: '#B5481F',
          text: '#FFF1E8',
          muted: '#F0C3AC',
          btnBg: '#2A1812',
          btnText: '#FFF1E8',
        },
      ],
      button: {
        radius: 8,
        style: 'solid',
      },
      radius: 12,
      space: 1.05,
      shadow: 'md',
      container: 1280,
    },
    sections: [
      {
        type: 'image_banner',
        scheme: 's3',
        settings: {
          minH: 480,
          overlay: 42,
        },
        texts: [
          'Pack light, go far',
          'Hard-wearing luggage and travel goods built for the long way round.',
          'Shop the range',
        ],
      },
      {
        type: 'marquee',
        scheme: 's4',
        settings: {
          text: 'Lifetime warranty · Free worldwide shipping · 100-day trial · Built for the road',
          speed: 22,
        },
      },
      {
        type: 'collection_list',
        scheme: 's1',
        settings: {
          heading: 'Gear for the journey',
        },
      },
      {
        type: 'product_grid',
        scheme: 's1',
        settings: {
          heading: 'Carry-on ready',
          count: 4,
        },
      },
      {
        type: 'image_text',
        scheme: 's2',
        settings: {
          imageSide: 'right',
        },
        texts: [
          'Tested on every continent',
          'Dropped, dragged and checked a thousand times so it survives yours.',
          'The torture tests',
        ],
      },
      {
        type: 'testimonials',
        scheme: 's2',
      },
      {
        type: 'newsletter',
        scheme: 's3',
        settings: {
          heading: 'Wander list',
          text: 'Travel tips and new gear, no spam.',
        },
      },
      {
        type: 'faq',
        scheme: 's1',
      },
    ],
  },
];

// ─── Per-theme structural layout ────────────────────────────────────────
// Each theme gets a content archetype (drives the repeating section layouts)
// plus distinct header / hero / footer treatments, so no two themes read as
// the same skeleton recoloured.
//   layoutStyle  editorial · bold · minimal · soft   (content sections)
//   hero         center · left · split · split-rev · minimal
//   header       classic · center · split · minimal
//   footer       columns · minimal · brand
const THEME_LAYOUTS = {
  aperture: { style: 'editorial', hero: 'left', header: 'center', footer: 'brand' },
  vertex: { style: 'bold', hero: 'split', header: 'classic', footer: 'columns' },
  mono: { style: 'minimal', hero: 'minimal', header: 'split', footer: 'minimal' },
  terra: { style: 'soft', hero: 'center', header: 'center', footer: 'brand' },
  lumen: { style: 'editorial', hero: 'split-rev', header: 'center', footer: 'minimal' },
  bloom: { style: 'soft', hero: 'split', header: 'classic', footer: 'columns' },
  forge: { style: 'bold', hero: 'center', header: 'minimal', footer: 'minimal' },
  coast: { style: 'minimal', hero: 'left', header: 'classic', footer: 'columns' },
  atlas: { style: 'bold', hero: 'split', header: 'split', footer: 'brand' },
  petal: { style: 'soft', hero: 'split-rev', header: 'center', footer: 'minimal' },
  verdant: { style: 'editorial', hero: 'center', header: 'center', footer: 'brand' },
  hearth: { style: 'editorial', hero: 'left', header: 'classic', footer: 'columns' },
  summit: { style: 'bold', hero: 'center', header: 'minimal', footer: 'columns' },
  cellar: { style: 'editorial', hero: 'minimal', header: 'center', footer: 'brand' },
  nouveau: { style: 'editorial', hero: 'center', header: 'split', footer: 'minimal' },
  pulse: { style: 'bold', hero: 'split', header: 'minimal', footer: 'columns' },
  prism: { style: 'minimal', hero: 'minimal', header: 'split', footer: 'minimal' },
  ledger: { style: 'editorial', hero: 'left', header: 'center', footer: 'brand' },
  sprout: { style: 'soft', hero: 'split', header: 'classic', footer: 'columns' },
  ember: { style: 'editorial', hero: 'split-rev', header: 'center', footer: 'brand' },
  halo: { style: 'minimal', hero: 'split', header: 'minimal', footer: 'minimal' },
  roam: { style: 'bold', hero: 'left', header: 'classic', footer: 'columns' },
};

/** Header + footer layout for a theme (consumed when seeding chrome on apply). */
export function themeChromeLayout(themeId) {
  const l = THEME_LAYOUTS[themeId] || {};
  return { header: l.header || 'classic', footer: l.footer || 'columns' };
}

// Bake the archetype into each preset's theme (flows through to the published
// settings.theme) and the hero treatment into each preset's hero section.
for (const t of STORE_THEMES) {
  const l = THEME_LAYOUTS[t.id] || {};
  if (t.theme) t.theme.layoutStyle = l.style || 'classic';
  if (l.hero) {
    const hero = (t.sections || []).find((s) => s.type === 'hero');
    if (hero) hero.settings = { ...(hero.settings || {}), layout: l.hero };
  }
}

/**
 * Expand a theme's compact section descriptors into a full, valid section
 * document — fresh ids every call. `texts` map onto the section's heading /
 * paragraph / button blocks where the type has them.
 */
export function themeHomeSections(storeTheme) {
  return (storeTheme.sections || []).map((d) => {
    const section = sectionDefaults(d.type);
    section.scheme = d.scheme || section.scheme;
    if (d.settings) section.settings = { ...section.settings, ...d.settings };
    if (Array.isArray(d.texts)) applyTexts(section, d.texts);
    return section;
  });
}

function applyTexts(section, texts) {
  const [heading, paragraph, buttonLabel] = texts;
  const setBlock = (type, patch) => {
    const b = (section.blocks || []).find((x) => x.type === type);
    if (b) Object.assign(b, patch);
    else if (patch.text) section.blocks = [...(section.blocks || []), { ...blockDefaults(type), ...patch }];
  };
  switch (section.type) {
    case 'hero':
    case 'image_banner':
    case 'rich_text':
    case 'image_text':
      if (heading) setBlock('heading', { text: heading });
      if (paragraph) setBlock('text', { text: paragraph });
      if (buttonLabel) setBlock('button', { text: buttonLabel });
      break;
    case 'newsletter':
      if (heading) section.settings.heading = heading;
      if (paragraph) section.settings.text = paragraph;
      break;
    case 'countdown':
      if (heading) section.settings.heading = heading;
      if (paragraph) section.settings.sublabel = paragraph;
      if (buttonLabel) setBlock('button', { text: buttonLabel });
      break;
    default:
      if (heading && section.settings && 'heading' in section.settings) section.settings.heading = heading;
  }
}

// Runtime guard used by the test suite: every catalogue entry must satisfy
// the document schemas.
const CatalogueEntry = z.object({
  id: z.string(),
  theme: ThemeSchema,
  announcement: AnnouncementSchema.nullable(),
});
export function validateThemeCatalogue() {
  return STORE_THEMES.map((t) =>
    CatalogueEntry.parse({ id: t.id, theme: t.theme, announcement: t.announcement }),
  );
}
