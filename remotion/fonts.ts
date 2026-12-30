// The same typefaces the app loads through next/font in src/app/layout.tsx.
// Fetched from Google Fonts at render time, so rendering needs network access.
import { loadFont as loadGeist } from '@remotion/google-fonts/Geist';
import { loadFont as loadGeistMono } from '@remotion/google-fonts/GeistMono';

export const sans = loadGeist('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
}).fontFamily;

export const mono = loadGeistMono('normal', {
  weights: ['400', '500'],
  subsets: ['latin'],
}).fontFamily;
