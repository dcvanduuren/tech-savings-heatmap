import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Source_Code_Pro } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: '--font-sans-primary',
  subsets: ['latin'],
});

const sourceCodePro = Source_Code_Pro({
  variable: '--font-mono-primary',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Kept. | Maximize Your Tech Salary',
  description: 'Visualize your tech salary and relocate for financial freedom.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${plusJakartaSans.variable} ${sourceCodePro.variable} font-sans antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
