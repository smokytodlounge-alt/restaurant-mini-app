import './globals.css';

export const metadata = {
  title: 'Restaurant Menu',
  description: 'Electronic restaurant menu',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
