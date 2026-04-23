/** @type {import('tailwindcss').Config} */
//
// Theme: Apple-inspired
// Source tokens: https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/apple
//
// All Apple tokens are layered into the existing Tailwind palette so that the
// rest of the codebase can keep using stock utilities (`bg-gray-50`,
// `text-gray-900`, `bg-blue-500`, ...) without any markup changes. The page /
// component structure is intentionally untouched — only the visual tokens
// are remapped.

export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Apple neutral grays. We re-map the entire `gray` ramp so existing
        // utilities (bg-gray-50, text-gray-900, border-gray-100, ...) pick up
        // the Apple palette automatically.
        gray: {
          50:  '#f5f5f7', // light surface (alt sections, cards)
          100: '#ededf2', // button active / dividers
          200: '#d2d2d7', // hairline borders
          300: '#b8b8be',
          400: '#86868b', // tertiary text
          500: '#6e6e73', // secondary text
          600: '#515154',
          700: '#3a3a3c',
          800: '#1d1d1f', // primary text
          900: '#1d1d1f', // primary text (alias)
          950: '#000000', // pure black hero
        },

        // Apple blues. Replaces stock Tailwind blue so any `text-blue-*` /
        // `bg-blue-*` utility lands on the Apple palette.
        blue: {
          50:  '#e6f2ff',
          100: '#cce5ff',
          200: '#99cbff',
          300: '#66b1ff',
          400: '#2997ff', // bright blue (links on dark)
          500: '#0071e3', // Apple Blue — primary CTA
          600: '#0066cc', // link blue (light bg)
          700: '#0058b3',
          800: '#004999',
          900: '#003a80',
        },

        // Semantic alias used by buttons / focus rings.
        primary: {
          50:  '#e6f2ff',
          100: '#cce5ff',
          200: '#99cbff',
          300: '#66b1ff',
          400: '#2997ff',
          500: '#0071e3',
          600: '#0066cc',
          700: '#0058b3',
          800: '#004999',
          900: '#003a80',
        },

        // Kept for legacy refs but shifted toward Apple's neutral language.
        accent: {
          50:  '#f5f5f7',
          100: '#ededf2',
          200: '#d2d2d7',
          300: '#b8b8be',
          400: '#86868b',
          500: '#6e6e73',
          600: '#515154',
          700: '#3a3a3c',
          800: '#1d1d1f',
          900: '#000000',
        },

        // Apple dark surfaces (used by future dark sections / hero blocks).
        appleSurface: {
          1: '#272729',
          2: '#262628',
          3: '#28282a',
          4: '#2a2a2d',
          5: '#242426',
        },
      },

      fontFamily: {
        // SF Pro is shipped natively on Apple platforms via -apple-system /
        // BlinkMacSystemFont. On non-Apple platforms it falls back to the
        // platform UI font, then Helvetica Neue, matching apple.com.
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Icons"',
          'Inter',
          '"Helvetica Neue"',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        heading: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Icons"',
          'Inter',
          '"Helvetica Neue"',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          'Inter',
          '"Helvetica Neue"',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },

      letterSpacing: {
        // Apple's signature tight tracking on display sizes.
        'apple-display': '-0.022em',
        'apple-tight':   '-0.016em',
      },

      borderRadius: {
        // Apple radius scale.
        'apple-sm': '5px',   // micro
        'apple':    '8px',   // standard (buttons, cards)
        'apple-md': '11px',  // search / filter
        'apple-lg': '12px',  // feature panels
        'apple-pill': '980px',
      },

      boxShadow: {
        // Apple card elevation.
        apple: 'rgba(0, 0, 0, 0.22) 3px 5px 30px 0px',
        'apple-sm': 'rgba(0, 0, 0, 0.12) 0px 2px 10px 0px',
      },

      backdropBlur: {
        apple: '20px',
      },

      typography: (theme) => ({
        DEFAULT: {
          css: {
            maxWidth: 'none',
            color: theme('colors.gray.800'),
            a: {
              color: theme('colors.blue.600'),
              textDecoration: 'none',
              '&:hover': {
                color: theme('colors.blue.500'),
                textDecoration: 'underline',
              },
            },
            h1: {
              fontFamily: theme('fontFamily.heading').join(', '),
              fontWeight: '600',
              letterSpacing: '-0.022em',
              color: theme('colors.gray.900'),
            },
            h2: {
              fontFamily: theme('fontFamily.heading').join(', '),
              fontWeight: '600',
              letterSpacing: '-0.022em',
              color: theme('colors.gray.900'),
            },
            h3: {
              fontFamily: theme('fontFamily.heading').join(', '),
              fontWeight: '600',
              letterSpacing: '-0.016em',
              color: theme('colors.gray.900'),
            },
          },
        },
      }),
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
};
