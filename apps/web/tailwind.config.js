/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        display: ['"Fraunces"', 'ui-serif', 'serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  safelist: [
    // Sidebar nav section colors (dynamically composed)
    'bg-blue-50',
    'bg-blue-100',
    'text-blue-700',
    'hover:bg-blue-50',
    'hover:text-blue-700',
    'bg-red-50',
    'bg-red-100',
    'text-red-700',
    'hover:bg-red-50',
    'hover:text-red-700',
    'bg-emerald-50',
    'bg-emerald-100',
    'text-emerald-700',
    'hover:bg-emerald-50',
    'hover:text-emerald-700',
    'bg-purple-50',
    'bg-purple-100',
    'text-purple-700',
    'hover:bg-purple-50',
    'hover:text-purple-700',
    'bg-orange-50',
    'bg-orange-100',
    'text-orange-700',
    'hover:bg-orange-50',
    'hover:text-orange-700',
    'bg-slate-50',
    'bg-slate-100',
    'text-slate-700',
    'hover:bg-slate-50',
    'hover:text-slate-700',
  ],
  plugins: [],
};
